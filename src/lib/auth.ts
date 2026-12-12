import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { query } from "./db";

export const ADMIN_COOKIE = "santa_admin";
const SESSION_HOURS = 8;

function secretKey(): Uint8Array {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("ADMIN_SESSION_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 12 && (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32);
}

/** Constant-time password comparison (hash first so lengths always match). */
export function passwordMatches(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || expected.length < 12) return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function createSessionToken(): Promise<string> {
  return new SignJWT({ role: "organizer" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .setAudience("manastu-santa-admin")
    .sign(secretKey());
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      audience: "manastu-santa-admin",
      algorithms: ["HS256"],
    });
    return payload.role === "organizer";
  } catch {
    return false;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/",
  maxAge: SESSION_HOURS * 3600,
};

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(ADMIN_COOKIE)?.value);
}

/** Login throttling: max 5 failed attempts per IP per 15 minutes. */
export function ipHash(ip: string): string {
  return createHash("sha256").update(`${ip}|${process.env.ADMIN_SESSION_SECRET ?? ""}`).digest("hex");
}

export async function tooManyFailedLogins(ipH: string): Promise<boolean> {
  const { rows } = await query<{ n: string }>(
    `select count(*)::text as n from admin_login_attempts
      where ip_hash = $1 and success = false and created_at > now() - interval '15 minutes'`,
    [ipH],
  );
  return Number(rows[0]?.n ?? 0) >= 5;
}

export async function recordLogin(ipH: string, success: boolean) {
  await query(`insert into admin_login_attempts (ip_hash, success) values ($1, $2)`, [ipH, success]);
  await query(`delete from admin_login_attempts where created_at < now() - interval '1 day'`);
}
