import { z } from "zod";
import { parseParticipantsCsv } from "@/lib/csv";
import { adminRoute, errorJson, json, readJson } from "@/lib/http";
import { importParticipants } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };
const body = z.object({
  csv: z.string().min(1).max(200_000),
  mode: z.enum(["append", "replace"]).default("append"),
  dryRun: z.boolean().default(false),
});

export const POST = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  const { csv, mode, dryRun } = body.parse(await readJson(req));
  const { participants, errors } = parseParticipantsCsv(csv);
  if (errors.length) return json({ error: "The CSV has problems. Nothing was imported.", errors }, 400);
  if (!participants.length) return errorJson("The CSV has no participant rows.", 400);
  if (dryRun) return json({ preview: participants });
  const result = await importParticipants(id, participants, mode);
  return json(result);
});
