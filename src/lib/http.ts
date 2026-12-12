import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { isAdmin } from "./auth";
import { DomainError } from "./service";
import { formatZodError } from "./validation";

export const noStore = { "Cache-Control": "no-store, max-age=0" };

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: noStore });
}

export function errorJson(message: string, status: number) {
  return json({ error: message }, status);
}

/** Same-origin check for state-changing requests (defence in depth with SameSite=strict). */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.method === "GET" || req.method === "HEAD";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Wrap an admin route: requires a valid organizer session and same-origin writes. */
export function adminRoute<C>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      if (!(await isAdmin())) return errorJson("Unauthorized", 401);
      if (req.method !== "GET" && !sameOrigin(req)) return errorJson("Cross-origin request blocked", 403);
      return await handler(req, ctx);
    } catch (err) {
      return handleError(err);
    }
  };
}

export function handleError(err: unknown) {
  if (err instanceof ZodError) return errorJson(formatZodError(err), 400);
  if (err instanceof DomainError) return errorJson(err.message, err.status);
  const pgErr = err as { code?: string; message?: string; constraint?: string };
  if (pgErr?.code === "23505") {
    return errorJson(
      pgErr.constraint === "participants_event_email_uq"
        ? "A participant with this email already exists in this event"
        : "Duplicate value",
      409,
    );
  }
  if (pgErr?.code === "P0001") return errorJson(pgErr.message ?? "Not allowed", 409);
  if (pgErr?.code === "22P02") return errorJson("Invalid identifier", 400);
  console.error(err);
  return errorJson("Something went wrong on the server", 500);
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new DomainError("Request body must be valid JSON", 400);
  }
}
