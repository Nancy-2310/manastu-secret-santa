import "server-only";

export type EmailMode = "dry-run" | "test" | "live";

export function siteUrl(): string {
  const explicit = process.env.APP_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export function emailMode(): EmailMode {
  const m = (process.env.EMAIL_MODE ?? "dry-run").trim().toLowerCase();
  return m === "live" || m === "test" ? m : "dry-run";
}

export type EmailProvider = "resend" | "smtp";

/** Which service sends email: SMTP (Gmail, Brevo, Outlook…) or Resend. */
export function emailProvider(): EmailProvider {
  const p = (process.env.EMAIL_PROVIDER ?? "").trim().toLowerCase();
  if (p === "smtp" || p === "resend") return p;
  return process.env.SMTP_HOST ? "smtp" : "resend";
}

export function smtpSettings() {
  const port = Number(process.env.SMTP_PORT ?? 587);
  return {
    host: process.env.SMTP_HOST?.trim() || null,
    port,
    secure: (process.env.SMTP_SECURE ?? (port === 465 ? "true" : "false")).toLowerCase() === "true",
    user: process.env.SMTP_USER?.trim() || null,
    // Gmail shows app passwords in groups of 4 with spaces; strip them.
    pass: process.env.SMTP_PASS?.replace(/\s+/g, "") || null,
  };
}

export function emailSettings() {
  const provider = emailProvider();
  const smtp = smtpSettings();
  return {
    mode: emailMode(),
    provider,
    /** True when the chosen provider has the credentials it needs. */
    configured: provider === "smtp" ? Boolean(smtp.host && smtp.user && smtp.pass) : Boolean(process.env.RESEND_API_KEY?.trim()),
    apiKey: process.env.RESEND_API_KEY?.trim() || null,
    from: process.env.EMAIL_FROM?.trim() || "Manastu Space Mission Control <onboarding@resend.dev>",
    replyTo: process.env.EMAIL_REPLY_TO?.trim() || null,
    testRecipient: process.env.EMAIL_TEST_RECIPIENT?.trim() || null,
  };
}
