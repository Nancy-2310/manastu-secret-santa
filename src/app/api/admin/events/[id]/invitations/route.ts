import { z } from "zod";
import { emailSettings } from "@/lib/config";
import { LIVE_CONFIRMATION, sendInvitations } from "@/lib/email";
import { adminRoute, json, readJson } from "@/lib/http";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const maxDuration = 300; // ~200 SMTP sends fit comfortably

export const GET = adminRoute<Ctx>(async () => {
  const s = emailSettings();
  return json({
    mode: s.mode,
    from: s.from,
    provider: s.provider,
    hasApiKey: s.configured,
    missing: s.missing,
    testRecipient: s.mode === "test" ? s.testRecipient : null,
    liveConfirmation: LIVE_CONFIRMATION,
  });
});

const body = z.object({
  participantIds: z.array(uuidSchema).max(500).optional(),
  confirm: z.string().max(100).optional(),
  onlyUnsent: z.boolean().optional(),
});

export const POST = adminRoute<Ctx>(async (req, { params }) => {
  const id = uuidSchema.parse((await params).id);
  return json(await sendInvitations(id, body.parse(await readJson(req))));
});
