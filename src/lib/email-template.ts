import { CELEBRATION } from "./celebration";
import { firstName } from "./messages";

export const INVITE_SUBJECT = "🎄 Your Secret Christmas Mission Awaits — Manastu Space!";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export type InviteEmailInput = {
  participantName: string;
  link: string;
  eventName: string;
  eventDate?: string | null;
  giftBudget?: string | null;
  logoUrl?: string | null;
  /** Animated GIF of Santa's sleigh and reindeer (absolute URL). */
  sleighUrl?: string | null;
};

function prettyDate(d?: string | null) {
  if (!d) return null;
  const dt = new Date(`${d}T00:00:00Z`);
  return dt.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function renderInviteEmail(i: InviteEmailInput) {
  const name = esc(firstName(i.participantName));
  const link = esc(i.link);
  const details = [
    `<strong style="color:#F2C14E;">Celebration:</strong> ${esc(CELEBRATION.when)}`,
    `<strong style="color:#F2C14E;">Gift budget:</strong> ${esc(CELEBRATION.minBudget)}`,
    `<strong style="color:#F2C14E;">Submit your gift:</strong> by ${esc(CELEBRATION.submitBy)} at the ${esc(CELEBRATION.submitWhere)} (final deadline ${esc(CELEBRATION.finalDeadline)})`,
  ];

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light">
<title>${esc(INVITE_SUBJECT)}</title></head>
<body style="margin:0;padding:0;background:#03083C;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">A classified Christmas mission has arrived from Manastu Space Mission Control. Open your gift box to discover who you'll be Secret Santa for.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#03083C;background-image:linear-gradient(180deg,#080E2B 0%,#183256 100%);">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#080E2B;border:1px solid #1f3a66;border-radius:20px;overflow:hidden;">
    <tr><td style="height:6px;background:#D7263D;background-image:repeating-linear-gradient(90deg,#D7263D 0 24px,#F5F7FB 24px 48px);font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr><td align="center" style="padding:36px 32px 8px;">
      ${i.logoUrl ? `<img src="${esc(i.logoUrl)}" width="330" alt="Manastu Space" style="display:block;width:330px;max-width:80%;height:auto;border:0;margin:0 auto 14px;">` : `<div style="font-family:Aptos,'Segoe UI',Arial,sans-serif;font-weight:700;letter-spacing:6px;font-size:14px;color:#FFFFFF;margin-bottom:18px;">MANASTU&nbsp;SPACE</div>`}
      <div style="font-family:Aptos,'Segoe UI',Arial,sans-serif;font-size:12px;letter-spacing:4px;color:#38B6FF;text-transform:uppercase;">Incoming transmission · Priority: Festive</div>
    </td></tr>
    ${i.sleighUrl ? `<tr><td align="center" style="padding:14px 0 0;"><img src="${esc(i.sleighUrl)}" width="600" alt="Santa flying his sleigh, pulled by reindeer, across the night sky" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>` : ""}
    <tr><td align="center" style="padding:8px 32px 0;">
      ${i.sleighUrl ? "" : `<div style="font-size:56px;line-height:1;">🎁</div>`}
      <h1 style="margin:16px 0 4px;font-family:Aptos,'Segoe UI',Arial,sans-serif;font-weight:800;font-size:30px;line-height:1.2;color:#FFFFFF;">Hello Space Explorer${name ? `, ${name}` : ""}!</h1>
      <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#C9D1E0;">${esc(i.eventName)}</p>
    </td></tr>
    <tr><td style="padding:24px 40px 8px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.65;color:#E6ECF7;">
      <p style="margin:0 0 14px;">Christmas is approaching, and a mysterious mission has just arrived at <strong style="color:#FFFFFF;">Manastu Space</strong>.</p>
      <p style="margin:0 0 14px;">You have officially been selected to participate in our <strong style="color:#F2C14E;">Secret Santa</strong> celebration!</p>
      <p style="margin:0 0 14px;">But there's a twist&hellip; your assigned Christmas identity is sealed inside a mysterious gift box, drifting somewhere in low Earth orbit.</p>
      <p style="margin:0;">Click below to unlock your mission:</p>
    </td></tr>
    <tr><td align="center" style="padding:24px 32px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td align="center" bgcolor="#D7263D" style="border-radius:999px;background:#D7263D;background-image:linear-gradient(135deg,#E23A4F,#A8122A);box-shadow:0 0 24px rgba(56,182,255,.35);">
          <a href="${link}" target="_blank" style="display:inline-block;padding:16px 34px;font-family:Aptos,'Segoe UI',Arial,sans-serif;font-weight:700;font-size:15px;letter-spacing:2px;color:#FFFFFF;text-decoration:none;text-transform:uppercase;">🚀 Reveal my Secret Santa mission</a>
        </td></tr></table>
      <p style="margin:14px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#8FA3C4;">This link is personal to you. Please don't forward it.</p>
    </td></tr>
    ${details.length ? `<tr><td style="padding:0 40px 8px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0d1a3d;border:1px solid #1f3a66;border-radius:12px;"><tr><td style="padding:14px 18px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.8;color:#E6ECF7;">${details.join("<br>")}</td></tr></table></td></tr>` : ""}
    <tr><td style="padding:16px 40px 8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.7;color:#E6ECF7;">
      <div style="font-family:Aptos,'Segoe UI',Arial,sans-serif;font-weight:700;font-size:12px;letter-spacing:3px;color:#38B6FF;text-transform:uppercase;margin-bottom:6px;">Mission protocol</div>
      ✦ Keep your assigned identity a secret.<br>
      ✦ Do not reveal your recipient to anyone.<br>
      ✦ Make someone's Christmas unforgettable!
    </td></tr>
    <tr><td align="center" style="padding:28px 32px 36px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#C9D1E0;">
      <em>Mission initiated. Christmas magic loading&hellip;</em><br>
      <strong style="font-family:Aptos,'Segoe UI',Arial,sans-serif;color:#FFFFFF;">Team Manastu Space 🚀</strong>
    </td></tr>
    <tr><td style="padding:14px 24px;background:#050a26;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.6;color:#6f82a6;text-align:center;">
      Button not working? Paste this link into your browser:<br><span style="color:#8FA3C4;word-break:break-all;">${link}</span>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;

  const text = [
    `Hello Space Explorer${name ? `, ${firstName(i.participantName)}` : ""}!`,
    "",
    "Christmas is approaching, and a mysterious mission has just arrived at Manastu Space.",
    "You have officially been selected to participate in our Secret Santa celebration!",
    "",
    "But there's a twist... your assigned Christmas identity is waiting inside a mysterious gift box.",
    "Open the link below to unlock your mission:",
    "",
    i.link,
    "",
    `Celebration: ${CELEBRATION.when}`,
    `Gift budget: ${CELEBRATION.minBudget}`,
    `Submit your gift: by ${CELEBRATION.submitBy} at the ${CELEBRATION.submitWhere} (final deadline ${CELEBRATION.finalDeadline})`,
    "Remember:",
    "* Keep your assigned identity a secret.",
    "* Do not reveal your recipient to anyone.",
    "* Make someone's Christmas unforgettable!",
    "",
    "Mission initiated. Christmas magic loading...",
    "Team Manastu Space 🚀",
  ].join("\n");

  return { subject: INVITE_SUBJECT, html, text };
}
