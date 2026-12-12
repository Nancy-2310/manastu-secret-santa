import { missionLink } from "@/lib/email";
import { adminRoute, json } from "@/lib/http";
import { issueToken } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string; pid: string }> };

/** Issue a fresh personal link (invalidates any previous link for this participant). */
export const POST = adminRoute<Ctx>(async (_req, { params }) => {
  const p = await params;
  const token = await issueToken(uuidSchema.parse(p.id), uuidSchema.parse(p.pid));
  return json({ link: missionLink(token) });
});
