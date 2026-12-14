import { siteUrl } from "@/lib/config";
import { renderInviteEmail } from "@/lib/email-template";
import { adminRoute, noStore } from "@/lib/http";
import { getEvent } from "@/lib/service";
import { uuidSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = adminRoute<Ctx>(async (_req, { params }) => {
  const event = await getEvent(uuidSchema.parse((await params).id));
  const { html } = renderInviteEmail({
    participantName: "Nancy Explorer",
    link: `${siteUrl()}/mission/EXAMPLE-LINK-PREVIEW-ONLY`,
    eventName: event.name,
    eventDate: event.event_date,
    giftBudget: event.gift_budget,
    logoUrl: `${siteUrl()}/brand/email-header.png`,
    sleighUrl: `${siteUrl()}/brand/santa-sleigh.gif`,
  });
  return new Response(html, {
    headers: { ...noStore, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "script-src 'none'" },
  });
});
