import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SMTPServer } from "smtp-server";
import type { AddressInfo } from "node:net";
import { rawQuery, resetDatabase, TEST_DB } from "./helpers/db";

process.env.DATABASE_URL = TEST_DB;
process.env.APP_URL = "https://santa.example.test";

const received: { to: string[]; data: string; user?: string }[] = [];
let server: SMTPServer;

beforeAll(async () => {
  await resetDatabase();
  server = new SMTPServer({
    authOptional: false,
    secure: false,
    disabledCommands: ["STARTTLS"],
    onAuth(auth, _s, cb) {
      if (auth.username === "santa@gmail.com" && auth.password === "abcdabcdabcdabcd") cb(null, { user: auth.username });
      else cb(new Error("Invalid login"));
    },
    onData(stream, session, cb) {
      let data = "";
      stream.on("data", (c) => (data += c.toString()));
      stream.on("end", () => {
        received.push({ to: session.envelope.rcptTo.map((r) => r.address), data, user: String(session.user) });
        cb();
      });
    },
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.server.address() as AddressInfo).port;
  Object.assign(process.env, {
    EMAIL_PROVIDER: "smtp",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(port),
    SMTP_SECURE: "false",
    SMTP_USER: "santa@gmail.com",
    SMTP_PASS: "abcd abcd abcd abcd", // Gmail-style spaced app password
    EMAIL_FROM: "Manastu Space Mission Control <santa@gmail.com>",
  });
});
afterAll(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  for (const k of ["EMAIL_PROVIDER", "SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM", "EMAIL_MODE", "EMAIL_TEST_RECIPIENT"]) delete process.env[k];
});

describe("SMTP provider (Gmail / Brevo style)", () => {
  it("sends one invitation per participant with a unique link, to the right inbox", async () => {
    const svc = await import("@/lib/service");
    const { sendInvitations, LIVE_CONFIRMATION } = await import("@/lib/email");
    await rawQuery("delete from events");
    const ev = await svc.createEvent({ name: "SMTP test", event_date: null, gift_budget: null, welcome_message: null, reveal_message: null, revisit_message: null, links_expire_at: null });
    await svc.importParticipants(ev.id, [
      { name: "Nancy", email: "nancy.test@example.com" },
      { name: "Alex", email: "alex.test@example.com" },
      { name: "Sarah", email: "sarah.test@example.com" },
    ], "replace");
    await svc.drawAssignments(ev.id);
    await svc.lockEvent(ev.id);

    process.env.EMAIL_MODE = "test";
    process.env.EMAIL_TEST_RECIPIENT = "organiser@example.com";
    const t = await sendInvitations(ev.id, {});
    expect(t.results.every((r) => r.status === "test_sent")).toBe(true);
    expect(received.map((m) => m.to[0])).toEqual(["organiser@example.com", "organiser@example.com", "organiser@example.com"]);

    received.length = 0;
    process.env.EMAIL_MODE = "live";
    const l = await sendInvitations(ev.id, { confirm: LIVE_CONFIRMATION });
    expect(l.results.every((r) => r.status === "sent")).toBe(true);
    expect(received.map((m) => m.to[0]).sort()).toEqual(["alex.test@example.com", "nancy.test@example.com", "sarah.test@example.com"]);
    const links = received.map((m) => m.data.replace(/=\r?\n/g, "").match(/santa\.example\.test\/mission\/([A-Za-z0-9_-]{43})/)![1]);
    expect(new Set(links).size).toBe(3);
    for (const token of links) expect((await svc.getMission(token)).state).toBe("ready");
  });

  it("records a failure when SMTP login is wrong", async () => {
    const svc = await import("@/lib/service");
    const { sendInvitations, LIVE_CONFIRMATION } = await import("@/lib/email");
    process.env.SMTP_PASS = "wrong";
    process.env.EMAIL_MODE = "live";
    const [ev] = await rawQuery<{ id: string }>("select id from events limit 1");
    const p = (await svc.listParticipants(ev.id))[0];
    const r = await sendInvitations(ev.id, { participantIds: [p.id], confirm: LIVE_CONFIRMATION });
    expect(r.results[0].status).toBe("failed");
    expect(r.results[0].error).toMatch(/Invalid login|auth/i);
    process.env.SMTP_PASS = "abcdabcdabcdabcd";
  });
});
