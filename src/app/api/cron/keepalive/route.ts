import type { NextRequest } from "next/server";
import { query } from "@/lib/db";
import { errorJson, json } from "@/lib/http";

/** Daily ping (Vercel Cron) so the free Supabase project isn't paused for inactivity. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return errorJson("Unauthorized", 401);
  await query("select 1");
  return json({ ok: true, at: new Date().toISOString() });
}
