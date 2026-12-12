import { adminRoute, json, readJson } from "@/lib/http";
import { createEvent, listEvents } from "@/lib/service";
import { eventInput } from "@/lib/validation";

export const GET = adminRoute(async () => json({ events: await listEvents() }));

export const POST = adminRoute(async (req) => {
  const input = eventInput.parse(await readJson(req));
  return json({ event: await createEvent(input) }, 201);
});
