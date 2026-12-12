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

export function emailSettings() {
  return {
    mode: emailMode(),
    apiKey: process.env.RESEND_API_KEY?.trim() || null,
    from: process.env.EMAIL_FROM?.trim() || "Manastu Space Mission Control <onboarding@resend.dev>",
    replyTo: process.env.EMAIL_REPLY_TO?.trim() || null,
    testRecipient: process.env.EMAIL_TEST_RECIPIENT?.trim() || null,
  };
}
