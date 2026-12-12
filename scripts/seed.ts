/* Create a sample event with the six fictional development participants. */
import { connect } from "./_env";

export const SAMPLE_PARTICIPANTS = [
  ["Nancy", "nancy.test@example.com"],
  ["Alex", "alex.test@example.com"],
  ["Sarah", "sarah.test@example.com"],
  ["Michael", "michael.test@example.com"],
  ["Emily", "emily.test@example.com"],
  ["Daniel", "daniel.test@example.com"],
] as const;

const EVENT_NAME = "Manastu Space Secret Santa 2026 (Sample)";

async function main() {
  const db = await connect();
  try {
    const existing = await db.query(`select id from events where name = $1`, [EVENT_NAME]);
    if (existing.rowCount) {
      console.log(`Sample event already exists (${existing.rows[0].id}). Nothing to do.`);
      return;
    }
    const year = new Date().getFullYear();
    const ev = await db.query<{ id: string }>(
      `insert into events (name, event_date, gift_budget) values ($1, $2, $3) returning id`,
      [EVENT_NAME, `${year}-12-24`, "₹1,000"],
    );
    for (const [name, email] of SAMPLE_PARTICIPANTS) {
      await db.query(`insert into participants (event_id, name, email) values ($1, $2, $3)`, [ev.rows[0].id, name, email]);
    }
    console.log(`Created sample event ${ev.rows[0].id} with ${SAMPLE_PARTICIPANTS.length} fictional participants.`);
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error("Seed failed:", e.message);
  process.exit(1);
});
