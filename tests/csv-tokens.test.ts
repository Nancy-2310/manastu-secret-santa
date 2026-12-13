import { describe, expect, it } from "vitest";
import { csvCell, parseParticipantsCsv, toCsv } from "@/lib/csv";
import { hashToken, isWellFormedToken, newInviteToken } from "@/lib/tokens";
import { renderInviteEmail, INVITE_SUBJECT } from "@/lib/email-template";

describe("participant CSV", () => {
  it("parses the template format, trims and lowercases emails", () => {
    const r = parseParticipantsCsv("﻿Full Name,Email Address\n Nancy , Nancy.Test@Example.com \nAlex,alex.test@example.com\n\n");
    expect(r.errors).toEqual([]);
    expect(r.participants).toEqual([
      { name: "Nancy", email: "nancy.test@example.com" },
      { name: "Alex", email: "alex.test@example.com" },
    ]);
  });
  it("accepts common header variants", () => {
    expect(parseParticipantsCsv("name,email\nA,a@x.io").participants).toHaveLength(1);
  });
  it("reports bad rows and duplicates with row numbers", () => {
    const r = parseParticipantsCsv("Full Name,Email Address\nA,not-an-email\n,b@x.io\nC,c@x.io\nC2,C@x.io\nEvil <script>,e@x.io");
    expect(r.errors.map((e) => e.row)).toEqual([2, 3, 5, 6]);
  });
  it("rejects missing headers", () => {
    expect(parseParticipantsCsv("foo,bar\n1,2").errors[0].message).toMatch(/header/);
  });
  it("escapes CSV and neutralises formula injection", () => {
    expect(csvCell('He said "hi", ok')).toBe('"He said ""hi"", ok"');
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(toCsv([["a", "b"]])).toBe("a,b\r\n");
  });
});

describe("invitation tokens", () => {
  it("are 256-bit, URL-safe and unique", () => {
    const set = new Set(Array.from({ length: 5000 }, () => newInviteToken()));
    expect(set.size).toBe(5000);
    for (const t of set) expect(isWellFormedToken(t)).toBe(true);
  });
  it("hash deterministically to 64 hex chars", () => {
    expect(hashToken("abc")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });
  it("rejects malformed tokens", () => {
    for (const t of ["", "short", "x".repeat(44), "../../etc/passwd", null, 42]) expect(isWellFormedToken(t)).toBe(false);
  });
});

describe("invitation email template", () => {
  it("includes the link, subject and escapes HTML in names", () => {
    const e = renderInviteEmail({ participantName: "<b>Nancy</b> Q", link: "https://x.io/mission/abc", eventName: "Xmas & Co" });
    expect(e.subject).toBe(INVITE_SUBJECT);
    expect(e.html).toContain("https://x.io/mission/abc");
    expect(e.html).not.toContain("<b>Nancy</b>");
    expect(e.html).toContain("Xmas &amp; Co");
    expect(e.text).toContain("https://x.io/mission/abc");
    expect(e.html).not.toMatch(/recipient name/i);
  });
});

describe("env()", () => {
  it("forgives quotes and pasted NAME= prefixes", async () => {
    const { env } = await import("@/lib/config");
    process.env.SMTP_HOST = ' "SMTP_HOST=smtp.gmail.com" ';
    expect(env("SMTP_HOST")).toBe("smtp.gmail.com");
    process.env.SMTP_HOST = "SMTP_HOST=smtp.gmail.com";
    expect(env("SMTP_HOST")).toBe("smtp.gmail.com");
    process.env.SMTP_HOST = "'smtp.gmail.com'";
    expect(env("SMTP_HOST")).toBe("smtp.gmail.com");
    process.env.SMTP_HOST = "   ";
    expect(env("SMTP_HOST")).toBeUndefined();
    delete process.env.SMTP_HOST;
  });
});

describe("emailSettings fallbacks", () => {
  it("uses SMTP with Gmail defaults and sends test mail to the Gmail account", async () => {
    const { emailSettings } = await import("@/lib/config");
    const keys = ["EMAIL_MODE", "EMAIL_PROVIDER", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM", "EMAIL_TEST_RECIPIENT", "RESEND_API_KEY"];
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) delete process.env[k];
    process.env.EMAIL_MODE = "test";
    process.env.SMTP_USER = "santa.test@gmail.com";
    process.env.SMTP_PASS = "abcd efgh ijkl mnop";
    const s = emailSettings();
    expect(s.provider).toBe("smtp");
    expect(s.missing).toEqual([]);
    expect(s.testRecipient).toBe("santa.test@gmail.com");
    expect(s.from).toContain("<santa.test@gmail.com>");
    for (const k of keys) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  });
});
