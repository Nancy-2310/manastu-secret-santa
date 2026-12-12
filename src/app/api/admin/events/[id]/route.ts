import { z } from "zod";
import { adminRoute, json, readJson } from "@/lib/http";
import { deleteEvent, getDashboard, updateEvent } from "@/lib/service";
import { eventPatch, uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = adminRoute<Ctx>(async (_req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  return json(await getDashboard(id));
});

export const PATCH = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  const patch = eventPatch.parse(await readJson(req));
  return json({ event: await updateEvent(id, patch) });
});

export const DELETE = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  const { confirmName } = z.object({ confirmName: z.string().max(200).default("") }).parse(await readJson(req));
  await deleteEvent(id, confirmName);
  return json({ ok: true });
});
