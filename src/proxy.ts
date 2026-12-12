import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic guard: bounce obviously unauthenticated requests to admin APIs early.
 * Every admin route ALSO verifies the signed session itself (see lib/http.ts),
 * so this is defence in depth, not the only check.
 */
export function proxy(req: NextRequest) {
  const hasCookie = Boolean(req.cookies.get("santa_admin")?.value);
  const { pathname } = req.nextUrl;
  const open = pathname === "/api/admin/login" || pathname === "/api/admin/logout";
  if (!hasCookie && !open) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/admin/:path*"] };
