import { adminRoute, json, readJson } from "@/lib/http";
import { addParticipant } from "@/lib/service";
import { participantInput, uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  const p = participantInput.parse(await readJson(req));
  return json({ participant: await addParticipant(id, p) }, 201);
});
