import "server-only";

export type EmailMode = "dry-run" | "test" | "live";

/**
 * Reads an env var forgivingly: trims whitespace, removes wrapping quotes and a
 * pasted "NAME=" prefix (an easy mistake when copying KEY=value lines into
 * the Vercel "Value" box).
 */
export function env(name: string): string | undefined {
  let v = process.env[name];
  if (v == null) return undefined;
  const unquote = (x: string) => {
    x = x.trim();
    return x.length >= 2 && ((x.startsWith('"') && x.endsWith('"')) || (x.startsWith("'") && x.endsWith("'"))) ? x.slice(1, -1).trim() : x;
  };
  v = unquote(v);
  if (v.toUpperCase().startsWith(`${name}=`)) v = unquote(v.slice(name.length + 1));
  return v === "" ? undefined : v;
}

export function siteUrl(): string {
  const explicit = env("APP_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export function emailMode(): EmailMode {
  const m = (env("EMAIL_MODE") ?? "dry-run").toLowerCase();
  return m === "live" || m === "test" ? m : "dry-run";
}

export type EmailProvider = "resend" | "smtp";

/** Which service sends email: SMTP (Gmail, Brevo, Outlook…) or Resend. */
export function emailProvider(): EmailProvider {
  const p = (env("EMAIL_PROVIDER") ?? "").toLowerCase();
  if (p === "smtp") return "smtp";
  // Any SMTP setting means SMTP, unless a Resend key was explicitly chosen.
  const anySmtp = Boolean(env("SMTP_HOST") || env("SMTP_USER") || env("SMTP_PASS"));
  if (p === "resend") return env("RESEND_API_KEY") || !anySmtp ? "resend" : "smtp";
  return anySmtp || !env("RESEND_API_KEY") ? "smtp" : "resend";
}

export function smtpSettings() {
  const port = Number(env("SMTP_PORT") ?? 587);
  return {
    // Gmail addresses need no SMTP_HOST: default to Gmail's server.
    host: env("SMTP_HOST") ?? (/@(gmail|googlemail)\.com$/i.test(env("SMTP_USER") ?? "") ? "smtp.gmail.com" : null),
    port,
    secure: (env("SMTP_SECURE") ?? (port === 465 ? "true" : "false")).toLowerCase() === "true",
    user: env("SMTP_USER") ?? null,
    // Gmail shows app passwords in groups of 4 with spaces; strip them.
    pass: env("SMTP_PASS")?.replace(/\s+/g, "") || null,
  };
}

export function emailSettings() {
  const provider = emailProvider();
  const smtp = smtpSettings();
  const mode = emailMode();
  const from =
    env("EMAIL_FROM") ||
    (provider === "smtp" && smtp.user?.includes("@") ? `Manastu Space Mission Control <${smtp.user}>` : "Manastu Space Mission Control <onboarding@resend.dev>");
  const fromAddress = from.match(/<([^>]+)>/)?.[1] ?? (from.includes("@") ? from : null);
  // Test mode sends to EMAIL_TEST_RECIPIENT, else to the sending account itself.
  const testRecipient = env("EMAIL_TEST_RECIPIENT") ?? (provider === "smtp" ? smtp.user : null) ?? (fromAddress && !fromAddress.endsWith("@resend.dev") ? fromAddress : null);
  const missing: string[] = [];
  if (mode !== "dry-run") {
    if (provider === "smtp") {
      if (!smtp.host) missing.push("SMTP_HOST");
      if (!smtp.user) missing.push("SMTP_USER");
      if (!smtp.pass) missing.push("SMTP_PASS");
    } else if (!env("RESEND_API_KEY")) missing.push("RESEND_API_KEY");
    if (mode === "test" && !testRecipient) missing.push("EMAIL_TEST_RECIPIENT");
  }
  return {
    mode,
    /** Env var names (never values) that still need setting for this mode. */
    missing,
    provider,
    /** True when the chosen provider has the credentials it needs. */
    configured: provider === "smtp" ? Boolean(smtp.host && smtp.user && smtp.pass) : Boolean(env("RESEND_API_KEY")),
    apiKey: env("RESEND_API_KEY") ?? null,
    from,
    replyTo: env("EMAIL_REPLY_TO") ?? null,
    testRecipient,
  };
}
