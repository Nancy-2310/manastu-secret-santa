import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorJson, handleError, json, readJson, sameOrigin } from "@/lib/http";
import { revealMission } from "@/lib/service";

const body = z.object({ token: z.string().min(1).max(100) });

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Cross-origin request blocked", 403);
    const { token } = body.parse(await readJson(req));
    const r = await revealMission(token);
    if (!r.ok) {
      const status = r.state === "invalid" ? 404 : r.state === "expired" ? 410 : 409;
      return errorJson(r.state, status);
    }
    return json(r);
  } catch (err) {
    return handleError(err);
  }
}
