import { existsSync } from "node:fs";
import { Client } from "pg";

export function loadEnv() {
  for (const f of [".env.local", ".env"]) if (existsSync(f)) process.loadEnvFile(f);
}

export async function connect(): Promise<Client> {
  loadEnv();
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not set (put it in .env.local)");
  const url = new URL(raw);
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  const ssl = (process.env.DATABASE_SSL ?? (local ? "disable" : "require")) !== "disable";
  url.searchParams.delete("sslmode");
  const client = new Client({ connectionString: url.toString(), ssl: ssl ? { rejectUnauthorized: false } : undefined });
  await client.connect();
  return client;
}
