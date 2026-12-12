import { z } from "zod";

const trimmed = (max: number) => z.string().trim().max(max);

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ message: "Enter a valid email address" }));

export const participantInput = z.object({
  name: trimmed(100).min(1, "Name is required").regex(/^[^<>]*$/, "Name cannot contain < or >"),
  email: emailSchema,
});
export type ParticipantInput = z.infer<typeof participantInput>;

const optionalText = (max: number) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((v) => (typeof v === "string" ? v.trim() : v))
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v == null || v.length <= max, `Must be ${max} characters or fewer`);

export const eventInput = z.object({
  name: trimmed(120).min(1, "Event name is required"),
  event_date: z
    .union([z.iso.date(), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  gift_budget: optionalText(60),
  welcome_message: optionalText(2000),
  reveal_message: optionalText(2000),
  revisit_message: optionalText(2000),
  links_expire_at: z
    .union([z.iso.datetime({ offset: true }), z.iso.datetime({ local: true }), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
});
export type EventInput = z.infer<typeof eventInput>;
export const eventPatch = eventInput.partial();

export const uuidSchema = z.uuid();

export function formatZodError(err: z.ZodError): string {
  return err.issues.map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message)).join("; ");
}
