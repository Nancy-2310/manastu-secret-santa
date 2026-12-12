import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";

declare global {
  var __santaPool: Pool | undefined;
}

function buildPool(): Pool {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not configured");
  const url = new URL(raw);
  const sslMode = (process.env.DATABASE_SSL ?? (isLocalHost(url.hostname) ? "disable" : "require")).toLowerCase();
  url.searchParams.delete("sslmode");
  const ca = process.env.DATABASE_SSL_CA?.replace(/\\n/g, "\n");
  return new Pool({
    connectionString: url.toString(),
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    ssl:
      sslMode === "disable"
        ? undefined
        : ca
          ? { ca, rejectUnauthorized: true }
          : { rejectUnauthorized: false },
  });
}

function isLocalHost(host: string) {
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function pool(): Pool {
  if (!globalThis.__santaPool) globalThis.__santaPool = buildPool();
  return globalThis.__santaPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return pool().query<T>(text, params);
}

/** Run `fn` inside a single database transaction. Rolls back on any error. */
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
