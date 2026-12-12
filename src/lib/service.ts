import "server-only";
import type { PoolClient } from "pg";
import { query, tx } from "./db";
import { assertValidAssignments, generateAssignments } from "./derangement";
import { hashToken, isWellFormedToken, newInviteToken } from "./tokens";
import type { EventInput, ParticipantInput } from "./validation";

export class DomainError extends Error {
  constructor(message: string, public status = 409) {
    super(message);
  }
}

export type EventStatus = "draft" | "drawn" | "locked";

export type EventRow = {
  id: string;
  name: string;
  event_date: string | null;
  gift_budget: string | null;
  welcome_message: string | null;
  reveal_message: string | null;
  revisit_message: string | null;
  links_expire_at: string | null;
  status: EventStatus;
  drawn_at: string | null;
  locked_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ParticipantRow = {
  id: string;
  event_id: string;
  name: string;
  email: string;
  has_link: boolean;
  token_issued_at: string | null;
  invite_status: "not_sent" | "dry_run" | "test_sent" | "sent" | "failed";
  invite_sent_at: string | null;
  invite_error: string | null;
  invite_attempts: number;
  first_viewed_at: string | null;
  last_viewed_at: string | null;
  view_count: number;
  created_at: string;
};

export type AssignmentRecord = {
  giver_id: string;
  giver_name: string;
  giver_email: string;
  receiver_id: string;
  receiver_name: string;
  receiver_email: string;
  assigned_at: string;
  revealed_at: string | null;
  invite_status: ParticipantRow["invite_status"];
};

const EVENT_COLS = `id, name, to_char(event_date, 'YYYY-MM-DD') as event_date, gift_budget, welcome_message,
  reveal_message, revisit_message, links_expire_at, status, drawn_at, locked_at, created_at, updated_at`;

const PARTICIPANT_COLS = `id, event_id, name, email, (token_hash is not null) as has_link, token_issued_at,
  invite_status, invite_sent_at, invite_error, invite_attempts, first_viewed_at, last_viewed_at, view_count, created_at`;

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export async function listEvents() {
  const { rows } = await query<EventRow & { participant_count: number; revealed_count: number }>(
    `select e.id, e.name, to_char(e.event_date, 'YYYY-MM-DD') as event_date, e.gift_budget, e.status,
            e.drawn_at, e.locked_at, e.created_at, e.updated_at,
       (select count(*)::int from participants p where p.event_id = e.id) as participant_count,
       (select count(*)::int from assignments a where a.event_id = e.id and a.revealed_at is not null) as revealed_count
       from events e order by e.created_at desc`,
  );
  return rows;
}

export async function createEvent(input: EventInput): Promise<EventRow> {
  const { rows } = await query<EventRow>(
    `insert into events (name, event_date, gift_budget, welcome_message, reveal_message, revisit_message, links_expire_at)
     values ($1, $2, $3, $4, $5, $6, $7) returning ${EVENT_COLS}`,
    [input.name, input.event_date, input.gift_budget ?? null, input.welcome_message ?? null,
     input.reveal_message ?? null, input.revisit_message ?? null, input.links_expire_at],
  );
  return rows[0];
}

export async function getEvent(id: string): Promise<EventRow> {
  const { rows } = await query<EventRow>(`select ${EVENT_COLS} from events where id = $1`, [id]);
  if (!rows[0]) throw new DomainError("Event not found", 404);
  return rows[0];
}

const EDITABLE_EVENT_FIELDS = [
  "name", "event_date", "gift_budget", "welcome_message", "reveal_message", "revisit_message", "links_expire_at",
] as const;

export async function updateEvent(id: string, patch: Partial<EventInput>): Promise<EventRow> {
  const sets: string[] = [];
  const vals: unknown[] = [];
  for (const key of EDITABLE_EVENT_FIELDS) {
    if (key in patch) {
      vals.push((patch as Record<string, unknown>)[key] ?? null);
      sets.push(`${key} = $${vals.length}`);
    }
  }
  if (!sets.length) return getEvent(id);
  vals.push(id);
  const { rows } = await query<EventRow>(
    `update events set ${sets.join(", ")} where id = $${vals.length} returning ${EVENT_COLS}`,
    vals,
  );
  if (!rows[0]) throw new DomainError("Event not found", 404);
  return rows[0];
}

export async function deleteEvent(id: string, confirmName: string) {
  const ev = await getEvent(id);
  if (ev.status === "locked" && confirmName.trim() !== ev.name) {
    throw new DomainError("Type the exact event name to delete a locked event", 400);
  }
  await query(`delete from events where id = $1`, [id]);
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------

export async function listParticipants(eventId: string): Promise<ParticipantRow[]> {
  const { rows } = await query<ParticipantRow>(
    `select ${PARTICIPANT_COLS} from participants where event_id = $1 order by created_at, name`,
    [eventId],
  );
  return rows;
}

async function lockDraftEvent(client: PoolClient, eventId: string) {
  const { rows } = await client.query<{ status: EventStatus }>(
    `select status from events where id = $1 for update`,
    [eventId],
  );
  if (!rows[0]) throw new DomainError("Event not found", 404);
  if (rows[0].status !== "draft") {
    throw new DomainError(
      rows[0].status === "locked"
        ? "This event is locked. Participants can no longer be changed."
        : "Assignments already exist. Discard the draw before changing participants.",
    );
  }
}

export async function addParticipant(eventId: string, p: ParticipantInput): Promise<ParticipantRow> {
  return tx(async (c) => {
    await lockDraftEvent(c, eventId);
    const { rows } = await c.query<ParticipantRow>(
      `insert into participants (event_id, name, email) values ($1, $2, $3) returning ${PARTICIPANT_COLS}`,
      [eventId, p.name, p.email],
    );
    return rows[0];
  });
}

export async function importParticipants(eventId: string, list: ParticipantInput[], mode: "append" | "replace") {
  return tx(async (c) => {
    await lockDraftEvent(c, eventId);
    if (mode === "replace") await c.query(`delete from participants where event_id = $1`, [eventId]);
    let inserted = 0;
    const skipped: string[] = [];
    for (const p of list) {
      const r = await c.query(
        `insert into participants (event_id, name, email) values ($1, $2, $3)
         on conflict (event_id, lower(email)) do nothing`,
        [eventId, p.name, p.email],
      );
      if (r.rowCount) inserted++;
      else skipped.push(p.email);
    }
    return { inserted, skipped };
  });
}

export async function updateParticipant(eventId: string, pid: string, p: ParticipantInput) {
  return tx(async (c) => {
    await lockDraftEvent(c, eventId);
    const { rows } = await c.query<ParticipantRow>(
      `update participants set name = $3, email = $4 where id = $2 and event_id = $1 returning ${PARTICIPANT_COLS}`,
      [eventId, pid, p.name, p.email],
    );
    if (!rows[0]) throw new DomainError("Participant not found", 404);
    return rows[0];
  });
}

export async function removeParticipant(eventId: string, pid: string) {
  return tx(async (c) => {
    await lockDraftEvent(c, eventId);
    const r = await c.query(`delete from participants where id = $2 and event_id = $1`, [eventId, pid]);
    if (!r.rowCount) throw new DomainError("Participant not found", 404);
  });
}

// ---------------------------------------------------------------------------
// The draw
// ---------------------------------------------------------------------------

/**
 * Generate the complete assignment set for an event in one transaction.
 * The event row is locked FOR UPDATE, so concurrent draw requests are
 * serialised: the second one sees status 'drawn' and is rejected.
 * Re-drawing is only possible with an explicit `regenerate: true`, and never
 * once the event is locked.
 */
export async function drawAssignments(eventId: string, opts: { regenerate?: boolean } = {}) {
  return tx(async (c) => {
    const { rows } = await c.query<{ status: EventStatus }>(
      `select status from events where id = $1 for update`,
      [eventId],
    );
    if (!rows[0]) throw new DomainError("Event not found", 404);
    const status = rows[0].status;
    if (status === "locked") throw new DomainError("Assignments are locked and can never be regenerated.");
    if (status === "drawn") {
      if (!opts.regenerate) throw new DomainError("Assignments already exist. Use regenerate to explicitly redraw.");
      await c.query(`delete from assignments where event_id = $1`, [eventId]);
    }
    const parts = await c.query<{ id: string }>(`select id from participants where event_id = $1`, [eventId]);
    const ids = parts.rows.map((r) => r.id);
    if (ids.length < 3) throw new DomainError("Add at least 3 participants before drawing.", 400);
    const pairs = generateAssignments(ids);
    await c.query(
      `insert into assignments (event_id, giver_id, receiver_id)
       select $1, g, r from unnest($2::uuid[], $3::uuid[]) as t(g, r)`,
      [eventId, pairs.map((p) => p.giver), pairs.map((p) => p.receiver)],
    );
    await c.query(`update events set status = 'drawn', drawn_at = now() where id = $1`, [eventId]);
    return { count: pairs.length };
  });
}

/** Throw away an un-finalised draw so participants can be edited again. */
export async function discardDraw(eventId: string) {
  return tx(async (c) => {
    const { rows } = await c.query<{ status: EventStatus }>(`select status from events where id = $1 for update`, [eventId]);
    if (!rows[0]) throw new DomainError("Event not found", 404);
    if (rows[0].status === "locked") throw new DomainError("Locked assignments can never be discarded.");
    await c.query(`delete from assignments where event_id = $1`, [eventId]);
    await c.query(`update events set status = 'draft', drawn_at = null where id = $1`, [eventId]);
  });
}

/** Finalise the draw. After this, assignments are permanent (also enforced by DB triggers). */
export async function lockEvent(eventId: string) {
  return tx(async (c) => {
    const { rows } = await c.query<{ status: EventStatus }>(`select status from events where id = $1 for update`, [eventId]);
    if (!rows[0]) throw new DomainError("Event not found", 404);
    if (rows[0].status === "locked") throw new DomainError("This event is already locked.");
    if (rows[0].status !== "drawn") throw new DomainError("Generate assignments before locking.", 400);
    const parts = await c.query<{ id: string }>(`select id from participants where event_id = $1`, [eventId]);
    const pairs = await c.query<{ giver_id: string; receiver_id: string }>(
      `select giver_id, receiver_id from assignments where event_id = $1`,
      [eventId],
    );
    assertValidAssignments(
      parts.rows.map((r) => r.id),
      pairs.rows.map((r) => ({ giver: r.giver_id, receiver: r.receiver_id })),
    );
    await c.query(`update events set status = 'locked', locked_at = now() where id = $1`, [eventId]);
  });
}

export async function listAssignments(eventId: string): Promise<AssignmentRecord[]> {
  const { rows } = await query<AssignmentRecord>(
    `select g.id as giver_id, g.name as giver_name, g.email as giver_email,
            r.id as receiver_id, r.name as receiver_name, r.email as receiver_email,
            a.created_at as assigned_at, a.revealed_at, g.invite_status
       from assignments a
       join participants g on g.id = a.giver_id
       join participants r on r.id = a.receiver_id
      where a.event_id = $1
      order by lower(g.name)`,
    [eventId],
  );
  return rows;
}

// ---------------------------------------------------------------------------
// Invitation tokens
// ---------------------------------------------------------------------------

/**
 * Issue a fresh invitation token for a participant. Only the hash is stored;
 * the plain token is returned once so it can go into the email/link.
 * Issuing a new token invalidates the previous link.
 */
export async function issueToken(eventId: string, pid: string, client?: PoolClient): Promise<string> {
  const run = client ?? { query: (t: string, v: unknown[]) => query(t, v) };
  const token = newInviteToken();
  const r = await run.query(
    `update participants p set token_hash = $3, token_issued_at = now()
       from events e
      where p.id = $2 and p.event_id = $1 and e.id = p.event_id and e.status = 'locked'`,
    [eventId, pid, hashToken(token)],
  );
  if (!r.rowCount) throw new DomainError("Links can only be issued for participants of a locked event.");
  return token;
}

// ---------------------------------------------------------------------------
// Participant mission (public, token-authenticated)
// ---------------------------------------------------------------------------

export type MissionView =
  | { state: "invalid" }
  | { state: "expired"; participantName: string; eventName: string }
  | { state: "pending"; participantName: string; eventName: string }
  | {
      state: "ready" | "revealed";
      participantName: string;
      eventName: string;
      eventDate: string | null;
      giftBudget: string | null;
      welcomeMessage: string | null;
      revealMessage: string | null;
      revisitMessage: string | null;
      /** Only present when state === 'revealed'. */
      recipientName: string | null;
      revealedAt: string | null;
    };

type MissionRow = {
  participant_name: string;
  event_name: string;
  event_date: string | null;
  gift_budget: string | null;
  welcome_message: string | null;
  reveal_message: string | null;
  revisit_message: string | null;
  links_expire_at: Date | null;
  status: EventStatus;
  has_assignment: boolean;
  revealed_at: Date | null;
  recipient_name: string | null;
};

async function loadMission(tokenHash: string, trackView: boolean): Promise<MissionRow | null> {
  if (trackView) {
    await query(
      `update participants set view_count = view_count + 1,
              first_viewed_at = coalesce(first_viewed_at, now()), last_viewed_at = now()
        where token_hash = $1`,
      [tokenHash],
    );
  }
  const { rows } = await query<MissionRow>(
    `select p.name as participant_name, e.name as event_name, to_char(e.event_date, 'YYYY-MM-DD') as event_date,
            e.gift_budget, e.welcome_message, e.reveal_message, e.revisit_message, e.links_expire_at, e.status,
            (a.id is not null) as has_assignment, a.revealed_at,
            case when a.revealed_at is not null then r.name end as recipient_name
       from participants p
       join events e on e.id = p.event_id
       left join assignments a on a.giver_id = p.id
       left join participants r on r.id = a.receiver_id
      where p.token_hash = $1`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

function toView(row: MissionRow | null): MissionView {
  if (!row) return { state: "invalid" };
  const base = { participantName: row.participant_name, eventName: row.event_name };
  if (row.links_expire_at && row.links_expire_at.getTime() < Date.now()) return { state: "expired", ...base };
  if (row.status !== "locked" || !row.has_assignment) return { state: "pending", ...base };
  const revealed = row.revealed_at !== null;
  return {
    state: revealed ? "revealed" : "ready",
    ...base,
    eventDate: row.event_date,
    giftBudget: row.gift_budget,
    welcomeMessage: row.welcome_message,
    revealMessage: row.reveal_message,
    revisitMessage: row.revisit_message,
    recipientName: revealed ? row.recipient_name : null,
    revealedAt: row.revealed_at ? row.revealed_at.toISOString() : null,
  };
}

/** Look up a mission by its invitation token. Never returns the recipient before it is revealed. */
export async function getMission(token: string, opts: { trackView?: boolean } = {}): Promise<MissionView> {
  if (!isWellFormedToken(token)) return { state: "invalid" };
  return toView(await loadMission(hashToken(token), opts.trackView ?? false));
}

/**
 * Reveal the (already generated) assignment for this token.
 * A single conditional UPDATE marks it revealed exactly once, so concurrent
 * requests from several tabs/devices all get the same recipient and only one
 * of them is the "first" reveal. Nothing is ever regenerated here.
 */
export async function revealMission(token: string): Promise<
  | { ok: true; firstReveal: boolean; recipientName: string; revealedAt: string }
  | { ok: false; state: "invalid" | "expired" | "pending" }
> {
  if (!isWellFormedToken(token)) return { ok: false, state: "invalid" };
  const h = hashToken(token);
  const first = await query(
    `update assignments a set revealed_at = now()
       from participants p, events e
      where p.token_hash = $1 and a.giver_id = p.id and e.id = p.event_id
        and e.status = 'locked' and a.revealed_at is null
        and (e.links_expire_at is null or e.links_expire_at > now())`,
    [h],
  );
  const view = toView(await loadMission(h, false));
  if (view.state !== "revealed") {
    return { ok: false, state: view.state === "ready" ? "pending" : view.state };
  }
  return {
    ok: true,
    firstReveal: (first.rowCount ?? 0) > 0,
    recipientName: view.recipientName!,
    revealedAt: view.revealedAt!,
  };
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

export async function getDashboard(eventId: string) {
  const [event, participants, assignments] = await Promise.all([
    getEvent(eventId),
    listParticipants(eventId),
    listAssignments(eventId),
  ]);
  const stats = {
    participants: participants.length,
    invited: participants.filter((p) => p.invite_status === "sent").length,
    testInvited: participants.filter((p) => p.invite_status === "test_sent" || p.invite_status === "dry_run").length,
    failed: participants.filter((p) => p.invite_status === "failed").length,
    viewed: participants.filter((p) => p.first_viewed_at).length,
    revealed: assignments.filter((a) => a.revealed_at).length,
    assigned: assignments.length,
  };
  return { event, participants, assignments, stats };
}
