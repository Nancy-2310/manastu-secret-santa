/* Apply SQL migrations in supabase/migrations in order (idempotent). */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { connect } from "./_env";

async function main() {
  const db = await connect();
  try {
    await db.query(`create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
    await db.query(`alter table public.schema_migrations enable row level security`);
    const dir = join(process.cwd(), "supabase", "migrations");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    const done = new Set((await db.query<{ name: string }>(`select name from public.schema_migrations`)).rows.map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) {
        console.log(`✓ ${f} (already applied)`);
        continue;
      }
      await db.query("begin");
      try {
        await db.query(readFileSync(join(dir, f), "utf8"));
        await db.query(`insert into public.schema_migrations (name) values ($1)`, [f]);
        await db.query("commit");
        console.log(`✓ ${f} applied`);
      } catch (e) {
        await db.query("rollback");
        throw e;
      }
    }
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error("Migration failed:", e.message);
  process.exit(1);
});
