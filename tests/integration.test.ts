import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { rawQuery, resetDatabase, TEST_DB } from "./helpers/db";

process.env.DATABASE_URL = TEST_DB;
process.env.APP_URL = "https://santa.example.test";

const svc = await import("@/lib/service");
const { sendInvitations, LIVE_CONFIRMATION } = await import("@/lib/email");
const { assignmentsCsv, assignmentsXlsx, EXPORT_HEADERS } = await import("@/lib/export");
const { hashToken } = await import("@/lib/tokens");

const SAMPLE = [
  ["Nancy", "nancy.test@example.com"],
  ["Alex", "alex.test@example.com"],
  ["Sarah", "sarah.test@example.com"],
  ["Michael", "michael.test@example.com"],
  ["Emily", "emily.test@example.com"],
  ["Daniel", "daniel.test@example.com"],
] as const;

async function sampleEvent(lock = true) {
  const ev = await svc.createEvent({ name: "Test Santa", event_date: "2026-12-24", gift_budget: "₹1,000", welcome_message: null, reveal_message: null, revisit_message: null, links_expire_at: null });
  await svc.importParticipants(ev.id, SAMPLE.map(([name, email]) => ({ name, email })), "replace");
  await svc.drawAssignments(ev.id);
  if (lock) await svc.lockEvent(ev.id);
  return ev;
}

/** Issue one link per participant (what sending invitations does). */
async function issueAll(eventId: string) {
  const ps = await svc.listParticipants(eventId);
  const out: Record<string, string> = {};
  for (const p of ps) out[p.name] = await svc.issueToken(eventId, p.id);
  return out;
}

beforeAll(async () => {
  await resetDatabase();
});
beforeEach(async () => {
  await rawQuery("delete from events");
  process.env.EMAIL_MODE = "dry-run";
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_TEST_RECIPIENT;
});

describe("draw & persistence", () => {
  it("1. all six participants receive unique invitation tokens (only hashes stored)", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    expect(new Set(Object.values(tokens)).size).toBe(6);
    const rows = await rawQuery<{ token_hash: string }>("select token_hash from participants where event_id = $1", [ev.id]);
    expect(new Set(rows.map((r) => r.token_hash)).size).toBe(6);
    for (const t of Object.values(tokens)) {
      expect(rows.some((r) => r.token_hash === t)).toBe(false); // plain token never stored
      expect(rows.some((r) => r.token_hash === hashToken(t))).toBe(true);
    }
  });

  it("2–4. nobody gets themselves, every recipient exactly once, persisted in DB", async () => {
    const ev = await sampleEvent();
    const rows = await rawQuery<{ giver_id: string; receiver_id: string }>("select giver_id, receiver_id from assignments where event_id = $1", [ev.id]);
    expect(rows).toHaveLength(6);
    expect(new Set(rows.map((r) => r.giver_id)).size).toBe(6);
    expect(new Set(rows.map((r) => r.receiver_id)).size).toBe(6);
    for (const r of rows) expect(r.giver_id).not.toBe(r.receiver_id);
  });

  it("database constraints reject self-assignment, duplicate recipients and cross-event pairs", async () => {
    const ev = await sampleEvent(false);
    const ps = await svc.listParticipants(ev.id);
    await rawQuery("delete from assignments where event_id = $1", [ev.id]);
    await expect(rawQuery("insert into assignments (event_id, giver_id, receiver_id) values ($1,$2,$2)", [ev.id, ps[0].id])).rejects.toThrow(/no_self/);
    await rawQuery("insert into assignments (event_id, giver_id, receiver_id) values ($1,$2,$3)", [ev.id, ps[0].id, ps[1].id]);
    await expect(rawQuery("insert into assignments (event_id, giver_id, receiver_id) values ($1,$2,$3)", [ev.id, ps[2].id, ps[1].id])).rejects.toThrow(/receiver_uq/);
    const other = await sampleEvent(false);
    await svc.discardDraw(other.id);
    const ops = await svc.listParticipants(other.id);
    await expect(rawQuery("insert into assignments (event_id, giver_id, receiver_id) values ($1,$2,$3)", [ev.id, ps[3].id, ops[0].id])).rejects.toThrow(/foreign key/);
  });

  it("refuses to redraw without explicit regenerate, and never after lock", async () => {
    const ev = await sampleEvent(false);
    await expect(svc.drawAssignments(ev.id)).rejects.toThrow(/already exist/);
    await svc.drawAssignments(ev.id, { regenerate: true });
    await svc.lockEvent(ev.id);
    const before = await rawQuery("select giver_id, receiver_id from assignments where event_id = $1 order by giver_id", [ev.id]);
    await expect(svc.drawAssignments(ev.id, { regenerate: true })).rejects.toThrow(/locked/);
    await expect(svc.discardDraw(ev.id)).rejects.toThrow(/Locked/);
    // even direct SQL can't tamper with locked assignments
    await expect(rawQuery("delete from assignments where event_id = $1", [ev.id])).rejects.toThrow(/locked/);
    await expect(rawQuery("update assignments set receiver_id = giver_id where event_id = $1", [ev.id])).rejects.toThrow(/immutable/);
    await expect(rawQuery("update events set status = 'draft' where id = $1", [ev.id])).rejects.toThrow(/cannot be unlocked/);
    const after = await rawQuery("select giver_id, receiver_id from assignments where event_id = $1 order by giver_id", [ev.id]);
    expect(after).toEqual(before);
  });

  it("participants are frozen once drawn", async () => {
    const ev = await sampleEvent(false);
    await expect(svc.addParticipant(ev.id, { name: "Late", email: "late@example.com" })).rejects.toThrow(/Discard the draw/);
    await svc.discardDraw(ev.id);
    await svc.addParticipant(ev.id, { name: "Late", email: "late@example.com" });
    expect(await svc.listParticipants(ev.id)).toHaveLength(7);
  });

  it("8a. concurrent draw requests produce exactly one assignment set", async () => {
    const ev = await svc.createEvent({ name: "Race", event_date: null, gift_budget: null, welcome_message: null, reveal_message: null, revisit_message: null, links_expire_at: null });
    await svc.importParticipants(ev.id, SAMPLE.map(([name, email]) => ({ name, email })), "replace");
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => svc.drawAssignments(ev.id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rows = await rawQuery("select 1 from assignments where event_id = $1", [ev.id]);
    expect(rows).toHaveLength(6);
  });
});

describe("participant missions", () => {
  it("5. each participant only sees their own assignment; recipient hidden until reveal", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    const map = new Map((await svc.listAssignments(ev.id)).map((a) => [a.giver_name, a.receiver_name]));
    for (const [name, token] of Object.entries(tokens)) {
      const before = await svc.getMission(token);
      expect(before.state).toBe("ready");
      expect(before.state === "ready" && before.recipientName).toBeNull();
      expect(JSON.stringify(before)).not.toContain(map.get(name)!);
      const r = await svc.revealMission(token);
      expect(r.ok && r.recipientName).toBe(map.get(name));
      expect(r.ok && r.firstReveal).toBe(true);
    }
  });

  it("6–7. refresh / another device never regenerates; same recipient every time", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    const first = await svc.revealMission(tokens.Nancy);
    expect(first.ok).toBe(true);
    for (let i = 0; i < 5; i++) {
      const again = await svc.revealMission(tokens.Nancy); // e.g. another browser
      expect(again.ok && again.recipientName).toBe(first.ok && first.recipientName);
      expect(again.ok && again.firstReveal).toBe(false);
      const view = await svc.getMission(tokens.Nancy, { trackView: true }); // page refresh
      expect(view.state).toBe("revealed");
      expect(view.state === "revealed" && view.recipientName).toBe(first.ok && first.recipientName);
    }
    const [{ view_count }] = await rawQuery<{ view_count: number }>("select view_count from participants where token_hash = $1", [hashToken(tokens.Nancy)]);
    expect(view_count).toBe(5);
  });

  it("8b. simultaneous reveal requests: one first-reveal, all identical", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    const results = await Promise.all(Array.from({ length: 12 }, () => svc.revealMission(tokens.Sarah)));
    const names = new Set(results.map((r) => (r.ok ? r.recipientName : "ERR")));
    expect(names.size).toBe(1);
    expect(results.filter((r) => r.ok && r.firstReveal)).toHaveLength(1);
    const revealed = await rawQuery("select revealed_at from assignments where event_id = $1 and revealed_at is not null", [ev.id]);
    expect(revealed).toHaveLength(1);
  });

  it("9. invalid, rotated and pre-lock tokens cannot reveal anything", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    expect((await svc.revealMission("not-a-token")).ok).toBe(false);
    expect((await svc.revealMission("A".repeat(43))).ok).toBe(false);
    expect((await svc.getMission("A".repeat(43))).state).toBe("invalid");
    // rotating a link invalidates the old one
    const nancy = (await svc.listParticipants(ev.id)).find((p) => p.name === "Nancy")!;
    const fresh = await svc.issueToken(ev.id, nancy.id);
    expect((await svc.revealMission(tokens.Nancy)).ok).toBe(false);
    expect((await svc.revealMission(fresh)).ok).toBe(true);
    // links cannot be issued before lock
    const draft = await sampleEvent(false);
    const p = (await svc.listParticipants(draft.id))[0];
    await expect(svc.issueToken(draft.id, p.id)).rejects.toThrow(/locked/);
  });

  it("expired links show the expired state and cannot reveal", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    await svc.updateEvent(ev.id, { links_expire_at: new Date(Date.now() - 60_000).toISOString() });
    expect((await svc.getMission(tokens.Alex)).state).toBe("expired");
    const r = await svc.revealMission(tokens.Alex);
    expect(r.ok).toBe(false);
  });
});

describe("organiser record & exports", () => {
  it("10–11. dashboard has the full mapping; CSV and XLSX match the database", async () => {
    const ev = await sampleEvent();
    const tokens = await issueAll(ev.id);
    await svc.revealMission(tokens.Emily);
    const dash = await svc.getDashboard(ev.id);
    expect(dash.assignments).toHaveLength(6);
    expect(dash.stats.revealed).toBe(1);
    const db = await rawQuery<{ g: string; ge: string; r: string; re: string }>(
      `select g.name g, g.email ge, r.name r, r.email re from assignments a join participants g on g.id=a.giver_id join participants r on r.id=a.receiver_id where a.event_id=$1`,
      [ev.id],
    );
    const csv = assignmentsCsv(dash.assignments).replace(/^﻿/, "").trim().split("\r\n");
    expect(csv[0]).toBe(EXPORT_HEADERS.join(","));
    expect(csv).toHaveLength(7);
    for (const row of db) expect(csv).toContainEqual(expect.stringContaining(`${row.g},${row.ge},${row.r},${row.re},`));
    expect(csv.find((l) => l.startsWith("Emily,"))).toMatch(/Revealed/);
    expect(csv.find((l) => l.startsWith("Nancy,"))).toMatch(/Pending$/);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await assignmentsXlsx(dash.event, dash.assignments)) as unknown as ArrayBuffer);
    const ws = wb.getWorksheet("Secret Santa Mapping")!;
    expect(ws.getRow(3).values).toEqual([undefined, ...EXPORT_HEADERS]);
    const xlsxRows = [] as string[][];
    for (let i = 4; i <= ws.rowCount; i++) xlsxRows.push((ws.getRow(i).values as string[]).slice(1, 5));
    expect(xlsxRows).toHaveLength(6);
    for (const row of db) expect(xlsxRows).toContainEqual([row.g, row.ge, row.r, row.re]);
  });
});

describe("12. email invitations", () => {
  it("dry-run mode sends nothing and returns working links", async () => {
    const ev = await sampleEvent();
    const calls: unknown[] = [];
    const r = await sendInvitations(ev.id, {}, async (a) => { calls.push(a); return { id: "x" }; });
    expect(calls).toHaveLength(0);
    expect(r.results).toHaveLength(6);
    for (const x of r.results) {
      expect(x.status).toBe("dry_run");
      const token = x.link!.split("/mission/")[1];
      expect((await svc.getMission(token)).state).toBe("ready");
    }
  });

  it("test mode redirects every email to the test inbox, each with a unique link", async () => {
    process.env.EMAIL_MODE = "test";
    process.env.RESEND_API_KEY = "re_test_dummy";
    process.env.EMAIL_TEST_RECIPIENT = "organiser-inbox@example.com";
    const ev = await sampleEvent();
    const sent: { to: string; subject: string; html: string }[] = [];
    const r = await sendInvitations(ev.id, {}, async (a) => { sent.push(a); return { id: `msg_${sent.length}` }; });
    expect(r.results.every((x) => x.status === "test_sent")).toBe(true);
    expect(sent.every((s) => s.to === "organiser-inbox@example.com")).toBe(true);
    expect(sent.some((s) => s.to.endsWith("@example.com") && s.to.includes(".test@"))).toBe(false);
    const links = sent.map((s) => s.html.match(/https:\/\/santa\.example\.test\/mission\/[A-Za-z0-9_-]{43}/)![0]);
    expect(new Set(links).size).toBe(6);
    expect(sent[0].subject).toMatch(/^\[TEST → /);
  });

  it("live mode requires the explicit confirmation phrase and records failures", async () => {
    process.env.EMAIL_MODE = "live";
    process.env.RESEND_API_KEY = "re_test_dummy";
    const ev = await sampleEvent();
    await expect(sendInvitations(ev.id, {}, async () => ({ id: "x" }))).rejects.toThrow(/confirmation phrase/);
    let n = 0;
    const r = await sendInvitations(ev.id, { confirm: LIVE_CONFIRMATION }, async () => {
      if (++n === 2) throw new Error("Resend: rate limited");
      return { id: `m${n}` };
    });
    expect(r.results.filter((x) => x.status === "sent")).toHaveLength(5);
    expect(r.results.filter((x) => x.status === "failed")).toHaveLength(1);
    // retry only unsent
    const retry = await sendInvitations(ev.id, { confirm: LIVE_CONFIRMATION, onlyUnsent: true }, async () => ({ id: "ok" }));
    expect(retry.results).toHaveLength(1);
  });

  it("cannot send before the draw is locked", async () => {
    const ev = await sampleEvent(false);
    await expect(sendInvitations(ev.id, {}, async () => ({ id: "x" }))).rejects.toThrow(/lock/);
  });
});
