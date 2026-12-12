import { adminRoute, json } from "@/lib/http";
import { lockEvent } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = adminRoute<Ctx>(async (_req, { params }) => {
  await lockEvent(uuidSchema.parse((await params).id));
  return json({ ok: true });
});
