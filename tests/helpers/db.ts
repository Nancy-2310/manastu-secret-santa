import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

/**
 * Integration tests run against a real PostgreSQL database.
 * Set TEST_DATABASE_URL (it is WIPED on every run). Defaults to a local DB.
 */
export const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/santa_test";

export async function resetDatabase() {
  const c = new Client({ connectionString: TEST_DB });
  await c.connect();
  try {
    await c.query("drop schema public cascade; create schema public;");
    const dir = join(process.cwd(), "supabase", "migrations");
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
      await c.query(readFileSync(join(dir, f), "utf8"));
    }
  } finally {
    await c.end();
  }
}

export async function rawQuery<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: TEST_DB });
  await c.connect();
  try {
    return (await c.query(sql, params)).rows as T[];
  } finally {
    await c.end();
  }
}
