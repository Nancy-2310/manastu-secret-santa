import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EventDashboard } from "@/components/admin/EventDashboard";
import { SpaceBackdrop } from "@/components/space/SpaceBackdrop";
import { adminConfigured, isAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validation";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Event dashboard", robots: { index: false, follow: false } };

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  if (!adminConfigured() || !(await isAdmin())) redirect("/admin");
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  return (
    <div className="relative isolate min-h-dvh">
      <SpaceBackdrop snow={false} planet={false} />
      <EventDashboard id={id} />
    </div>
  );
}
