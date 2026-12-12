import { adminRoute, json, readJson } from "@/lib/http";
import { removeParticipant, updateParticipant } from "@/lib/service";
import { participantInput, uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string; pid: string }> };

export const PATCH = adminRoute<Ctx>(async (req, { params }) => {
  const p = await params;
  const p2 = participantInput.parse(await readJson(req));
  return json({ participant: await updateParticipant(uuidSchema.parse(p.id), uuidSchema.parse(p.pid), p2) });
});

export const DELETE = adminRoute<Ctx>(async (_req, { params }) => {
  const p = await params;
  await removeParticipant(uuidSchema.parse(p.id), uuidSchema.parse(p.pid));
  return json({ ok: true });
});
