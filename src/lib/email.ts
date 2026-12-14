import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { query } from "./db";
import { emailSettings, siteUrl, smtpSettings, type EmailMode } from "./config";
import { renderInviteEmail } from "./email-template";
import { DomainError, getEvent, issueToken, listParticipants } from "./service";
import { hashToken } from "./tokens";

export const LIVE_CONFIRMATION = "SEND";

type SendArgs = { to: string; subject: string; html: string; text: string; idempotencyKey: string };

/** Send one email through Resend's REST API. */
export async function sendViaResend(args: SendArgs): Promise<{ id: string }> {
  const s = emailSettings();
  if (!s.apiKey) throw new Error("RESEND_API_KEY is not configured");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${s.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": args.idempotencyKey,
    },
    body: JSON.stringify({
      from: s.from,
      to: [args.to],
      subject: args.subject,
      html: args.html,
      text: args.text,
      ...(s.replyTo ? { reply_to: s.replyTo } : {}),
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (!res.ok || !body.id) throw new Error(body.message || body.name || `Resend returned HTTP ${res.status}`);
  return { id: body.id };
}

let transportCache: { key: string; transport: Transporter } | null = null;

/** Send one email over SMTP (Gmail app password, Brevo, Outlook, …). */
export async function sendViaSmtp(args: SendArgs): Promise<{ id: string }> {
  const s = emailSettings();
  const smtp = smtpSettings();
  if (!smtp.host || !smtp.user || !smtp.pass) throw new Error("SMTP_HOST, SMTP_USER and SMTP_PASS must be configured");
  // One pooled connection is reused for a whole batch (much faster for 200+ invites).
  const key = `${smtp.host}|${smtp.port}|${smtp.secure}|${smtp.user}|${smtp.pass}`;
  if (!transportCache || transportCache.key !== key) {
    transportCache?.transport.close();
    transportCache = {
      key,
      transport: nodemailer.createTransport({
        pool: true,
        maxConnections: 1,
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
      }),
    };
  }
  const transport = transportCache.transport;
  const info = await transport.sendMail({
    from: s.from,
    to: args.to,
    subject: args.subject,
    html: args.html,
    text: args.text,
    ...(s.replyTo ? { replyTo: s.replyTo } : {}),
    // Unique per send: stops Gmail from collapsing repeat invitations into one old conversation.
    headers: { "X-Entity-Ref-ID": args.idempotencyKey },
  });
  // Nodemailer resolves even when the server refused some recipients, so check explicitly.
  const rejected = (info.rejected ?? []).map(String);
  if (rejected.length || !(info.accepted ?? []).length) {
    throw new Error(`Mail server refused ${rejected.join(", ") || args.to}: ${info.response ?? "no response"}`);
  }
  return { id: info.messageId };
}

/** The sender for the configured provider. */
export function defaultSender(): (a: SendArgs) => Promise<{ id: string }> {
  return emailSettings().provider === "smtp" ? sendViaSmtp : sendViaResend;
}

export function missionLink(token: string) {
  return `${siteUrl()}/mission/${token}`;
}

export type InviteResult = {
  participantId: string;
  name: string;
  deliveredTo: string | null;
  status: "dry_run" | "test_sent" | "sent" | "failed";
  error?: string;
  /** Advice shown next to a successful send, e.g. a self-send that Gmail hides from the inbox. */
  note?: string;
  /** Only returned in dry-run mode so the organiser can test links without email. */
  link?: string;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Issue fresh links and send invitations.
 *  - dry-run: nothing leaves the server; links are returned to the organiser.
 *  - test:    every email is redirected to EMAIL_TEST_RECIPIENT.
 *  - live:    real participants; requires the explicit confirmation phrase.
 */
export async function sendInvitations(
  eventId: string,
  opts: { participantIds?: string[]; confirm?: string; onlyUnsent?: boolean },
  sender: (a: SendArgs) => Promise<{ id: string }> = defaultSender(),
): Promise<{ mode: EmailMode; results: InviteResult[]; remaining: number }> {
  const s = emailSettings();
  const event = await getEvent(eventId);
  if (event.status !== "locked") throw new DomainError("Finalise (lock) the draw before sending invitations.", 400);
  if (s.mode === "live" && opts.confirm !== LIVE_CONFIRMATION) {
    throw new DomainError(`Live sending requires the confirmation phrase "${LIVE_CONFIRMATION}".`, 400);
  }
  if (s.missing.length) {
    throw new DomainError(
      `Email is not set up on the server. Missing in Vercel → Settings → Environment Variables: ${s.missing.join(", ")}. Add them, then redeploy.`,
      400,
    );
  }

  let targets = await listParticipants(eventId);
  if (opts.participantIds?.length) {
    const wanted = new Set(opts.participantIds);
    targets = targets.filter((p) => wanted.has(p.id));
  }
  if (opts.onlyUnsent) targets = targets.filter((p) => p.invite_status !== "sent");
  if (!targets.length) throw new DomainError("No participants to invite.", 400);
  // Daily caps: Resend free = 100/day, Gmail ≈ 500/day, Brevo free = 300/day.
  const batchLimit = Number(process.env.EMAIL_BATCH_LIMIT ?? (s.provider === "smtp" ? 280 : 90));
  if (targets.length > batchLimit && s.mode !== "dry-run") {
    throw new DomainError(`At most ${batchLimit} invitations per send (free email plans have daily limits). Select fewer participants or send in batches.`, 400);
  }

  const logoUrl = `${siteUrl()}/brand/email-header.png`;
  const results: InviteResult[] = [];
  // Stop well before the serverless time limit (300 s) so a big batch never gets cut off
  // mid-send. Whoever is left stays "not sent"; sending again picks up only those.
  const deadline = Date.now() + Number(process.env.EMAIL_TIME_BUDGET_MS ?? 240_000);
  let remaining = 0;
  for (const [idx, p] of targets.entries()) {
    if (Date.now() > deadline) {
      remaining = targets.length - idx;
      break;
    }
    const token = await issueToken(eventId, p.id);
    const link = missionLink(token);
    const email = renderInviteEmail({
      participantName: p.name,
      link,
      eventName: event.name,
      eventDate: event.event_date,
      giftBudget: event.gift_budget,
      logoUrl,
      sleighUrl: `${siteUrl()}/brand/santa-sleigh.gif`,
    });
    if (s.mode === "dry-run") {
      await query(
        `update participants set invite_status = 'dry_run', invite_sent_at = now(), invite_error = null,
                invite_attempts = invite_attempts + 1 where id = $1`,
        [p.id],
      );
      console.info(`[email dry-run] ${p.email}: ${email.subject}`);
      results.push({ participantId: p.id, name: p.name, deliveredTo: null, status: "dry_run", link });
      continue;
    }
    const to = s.mode === "test" ? s.testRecipient! : p.email;
    const subject = s.mode === "test" ? `[TEST → ${p.name}] ${email.subject}` : email.subject;
    try {
      const { id } = await sender({
        to,
        subject,
        html: email.html,
        text: email.text,
        idempotencyKey: `invite-${p.id}-${hashToken(token).slice(0, 16)}`,
      });
      const status = s.mode === "test" ? "test_sent" : "sent";
      await query(
        `update participants set invite_status = $2, invite_sent_at = now(), invite_error = null,
                invite_message_id = $3, invite_attempts = invite_attempts + 1 where id = $1`,
        [p.id, status, id],
      );
      const self = s.provider === "smtp" && smtpSettings().user?.toLowerCase() === to.toLowerCase();
      results.push({
        participantId: p.id,
        name: p.name,
        deliveredTo: to,
        status,
        ...(self ? { note: "This is the sending Gmail account itself. Gmail files mail you send to yourself under Sent, not Inbox." } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 500) : "Unknown error";
      await query(
        `update participants set invite_status = 'failed', invite_error = $2, invite_attempts = invite_attempts + 1 where id = $1`,
        [p.id, msg],
      );
      results.push({ participantId: p.id, name: p.name, deliveredTo: to, status: "failed", error: msg });
    }
    // Pace sends: Resend has a rate limit and Gmail is wary of rapid bursts.
    await sleep(s.provider === "smtp" ? 250 : 150);
  }
  return { mode: s.mode, results, remaining };
}
