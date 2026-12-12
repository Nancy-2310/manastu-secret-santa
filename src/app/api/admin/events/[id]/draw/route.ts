import { z } from "zod";
import { adminRoute, json, readJson } from "@/lib/http";
import { discardDraw, drawAssignments } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  const { regenerate } = z.object({ regenerate: z.boolean().default(false) }).parse(await readJson(req));
  return json(await drawAssignments(id, { regenerate }));
});

export const DELETE = adminRoute<Ctx>(async (_req, { params }) => {
  await discardDraw(uuidSchema.parse((await params).id));
  return json({ ok: true });
});
