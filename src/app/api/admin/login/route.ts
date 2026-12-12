import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE, adminConfigured, createSessionToken, ipHash, passwordMatches,
  recordLogin, sessionCookieOptions, tooManyFailedLogins,
} from "@/lib/auth";
import { errorJson, handleError, json, readJson, sameOrigin } from "@/lib/http";

const body = z.object({ password: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Cross-origin request blocked", 403);
    if (!adminConfigured()) {
      return errorJson("Admin access is not configured. Set ADMIN_PASSWORD (12+ chars) and ADMIN_SESSION_SECRET (32+ chars).", 503);
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
    const ipH = ipHash(ip);
    if (await tooManyFailedLogins(ipH)) return errorJson("Too many attempts. Try again in 15 minutes.", 429);
    const { password } = body.parse(await readJson(req));
    const ok = passwordMatches(password);
    await recordLogin(ipH, ok);
    if (!ok) {
      await new Promise((r) => setTimeout(r, 400));
      return errorJson("Incorrect password", 401);
    }
    const res = json({ ok: true });
    res.cookies.set(ADMIN_COOKIE, await createSessionToken(), sessionCookieOptions);
    return res;
  } catch (err) {
    return handleError(err);
  }
}
