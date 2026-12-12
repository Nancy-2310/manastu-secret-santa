/**
 * End-to-end HTTP tests against a running app (npm run build && npm start).
 *   E2E_BASE_URL=http://localhost:3000 E2E_ADMIN_PASSWORD=... npm run test:e2e
 * Uses the app's own database: it creates (and leaves) an event named "E2E …".
 * EMAIL_MODE must be dry-run on the server under test.
 */
import { beforeAll, describe, expect, it } from "vitest";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "local-dev-password-123";
const ORIGIN = { Origin: BASE };
let cookie = "";
let eventId = "";
let links: Record<string, string> = {};

const SAMPLE_CSV = "Full Name,Email Address\nNancy,nancy.test@example.com\nAlex,alex.test@example.com\nSarah,sarah.test@example.com\nMichael,michael.test@example.com\nEmily,emily.test@example.com\nDaniel,daniel.test@example.com\n";

async function admin(path: string, init: RequestInit & { json?: unknown } = {}) {
  const { json, ...rest } = init;
  return fetch(BASE + path, {
    ...rest,
    headers: { ...ORIGIN, Cookie: cookie, ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
    redirect: "manual",
  });
}

describe("admin API is locked down", () => {
  const routes: [string, string][] = [
    ["GET", "/api/admin/events"],
    ["POST", "/api/admin/events"],
    ["GET", "/api/admin/events/00000000-0000-4000-8000-000000000000"],
    ["GET", "/api/admin/events/00000000-0000-4000-8000-000000000000/export?format=csv"],
    ["GET", "/api/admin/events/00000000-0000-4000-8000-000000000000/export?format=xlsx"],
    ["POST", "/api/admin/events/00000000-0000-4000-8000-000000000000/draw"],
    ["POST", "/api/admin/events/00000000-0000-4000-8000-000000000000/invitations"],
  ];
  it.each(routes)("%s %s → 401 without a session", async (method, path) => {
    const r = await fetch(BASE + path, { method, headers: ORIGIN });
    expect(r.status).toBe(401);
  });
  it("rejects a forged session cookie", async () => {
    const forged = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoib3JnYW5pemVyIn0.invalidsignature";
    const r = await fetch(BASE + "/api/admin/events", { headers: { Cookie: `santa_admin=${forged}` } });
    expect(r.status).toBe(401);
  });
  it("rejects cross-origin login and wrong passwords", async () => {
    const x = await fetch(BASE + "/api/admin/login", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ password: PASSWORD }) });
    expect(x.status).toBe(403);
    const bad = await fetch(BASE + "/api/admin/login", { method: "POST", headers: { ...ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ password: "wrong-password-xx" }) });
    expect(bad.status).toBe(401);
  });
});

describe("organiser flow + participant links over HTTP", () => {
  beforeAll(async () => {
    const r = await fetch(BASE + "/api/admin/login", { method: "POST", headers: { ...ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ password: PASSWORD }) });
    expect(r.status).toBe(200);
    const set = r.headers.get("set-cookie")!;
    expect(set).toMatch(/HttpOnly/i);
    expect(set).toMatch(/SameSite=Strict/i);
    cookie = set.split(";")[0];
  });

  it("creates an event, imports the CSV, draws, locks and issues links", async () => {
    const ev = await admin("/api/admin/events", { method: "POST", json: { name: `E2E ${new Date().toISOString()}`, event_date: "2026-12-24", gift_budget: "₹1,000" } });
    expect(ev.status).toBe(201);
    eventId = (await ev.json()).event.id;
    expect((await admin(`/api/admin/events/${eventId}/participants/import`, { method: "POST", json: { csv: SAMPLE_CSV, mode: "replace" } })).status).toBe(200);
    // cross-origin write with a valid cookie is still blocked
    const csrf = await fetch(BASE + `/api/admin/events/${eventId}/draw`, { method: "POST", headers: { Cookie: cookie, Origin: "https://evil.example", "Content-Type": "application/json" }, body: "{}" });
    expect(csrf.status).toBe(403);
    expect((await admin(`/api/admin/events/${eventId}/invitations`, { method: "POST", json: {} })).status).toBe(400); // not locked
    expect((await admin(`/api/admin/events/${eventId}/draw`, { method: "POST", json: {} })).status).toBe(200);
    expect((await admin(`/api/admin/events/${eventId}/draw`, { method: "POST", json: {} })).status).toBe(409); // no silent redraw
    expect((await admin(`/api/admin/events/${eventId}/lock`, { method: "POST" })).status).toBe(200);
    expect((await admin(`/api/admin/events/${eventId}/draw`, { method: "POST", json: { regenerate: true } })).status).toBe(409);
    const inv = await admin(`/api/admin/events/${eventId}/invitations`, { method: "POST", json: {} });
    expect(inv.status).toBe(200);
    const body = await inv.json();
    expect(body.mode).toBe("dry-run");
    links = Object.fromEntries(body.results.map((x: { name: string; link: string }) => [x.name, x.link.replace(/^https?:\/\/[^/]+/, BASE)]));
    expect(new Set(Object.values(links)).size).toBe(6);
  });

  it("mission page never contains the recipient before the reveal, and is private", async () => {
    const dash = await (await admin(`/api/admin/events/${eventId}`)).json();
    const recipientOf = new Map<string, string>(dash.assignments.map((a: { giver_name: string; receiver_name: string }) => [a.giver_name, a.receiver_name]));
    const r = await fetch(links.Nancy);
    expect(r.status).toBe(200);
    expect(r.headers.get("x-robots-tag")).toMatch(/noindex/);
    expect(r.headers.get("referrer-policy")).toBe("no-referrer");
    expect(r.headers.get("cache-control")).toMatch(/no-store/);
    const html = await r.text();
    expect(html).toContain("Nancy");
    expect(html).not.toContain(recipientOf.get("Nancy")!);
  });

  it("reveal returns only this participant's recipient; refresh shows the same one", async () => {
    const dash = await (await admin(`/api/admin/events/${eventId}`)).json();
    const recipientOf = new Map<string, string>(dash.assignments.map((a: { giver_name: string; receiver_name: string }) => [a.giver_name, a.receiver_name]));
    const token = links.Alex.split("/mission/")[1];
    const [a, b] = await Promise.all([
      fetch(BASE + "/api/mission/reveal", { method: "POST", headers: { ...ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ token }) }),
      fetch(BASE + "/api/mission/reveal", { method: "POST", headers: { ...ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ token }) }),
    ]);
    const ja = await a.json();
    const jb = await b.json();
    expect(ja.recipientName).toBe(recipientOf.get("Alex"));
    expect(jb.recipientName).toBe(ja.recipientName);
    expect([ja.firstReveal, jb.firstReveal].filter(Boolean)).toHaveLength(1);
    expect(Object.keys(ja).sort()).toEqual(["firstReveal", "ok", "recipientName", "revealedAt"]);
    const again = await (await fetch(links.Alex, { headers: { "User-Agent": "OtherDevice/1.0" } })).text();
    expect(again).toContain("Well, well");
    expect(again).toContain(ja.recipientName);
  });

  it("invalid tokens reveal nothing", async () => {
    const r = await fetch(BASE + "/api/mission/reveal", { method: "POST", headers: { ...ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ token: "A".repeat(43) }) });
    expect(r.status).toBe(404);
    const page = await (await fetch(BASE + "/mission/" + "A".repeat(43))).text();
    expect(page).toContain("find this mission");
    const xo = await fetch(BASE + "/api/mission/reveal", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ token: links.Emily.split("/mission/")[1] }) });
    expect(xo.status).toBe(403);
  });

  it("exports contain the full mapping from the database", async () => {
    const dash = await (await admin(`/api/admin/events/${eventId}`)).json();
    const csvRes = await admin(`/api/admin/events/${eventId}/export?format=csv`);
    expect(csvRes.headers.get("content-disposition")).toMatch(/attachment; filename="secret-santa-.*\.csv"/);
    const lines = (await csvRes.text()).replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe("Secret Santa Name,Secret Santa Email,Recipient Name,Recipient Email,Assignment Date,Reveal Status");
    for (const a of dash.assignments) expect(lines.some((l: string) => l.startsWith(`${a.giver_name},${a.giver_email},${a.receiver_name},${a.receiver_email},`))).toBe(true);
    expect(lines.find((l: string) => l.startsWith("Alex,"))).toMatch(/Revealed/);
    const x = await admin(`/api/admin/events/${eventId}/export?format=xlsx`);
    expect(x.headers.get("content-type")).toMatch(/spreadsheetml/);
    expect((await x.arrayBuffer()).byteLength).toBeGreaterThan(5000);
  });
});
