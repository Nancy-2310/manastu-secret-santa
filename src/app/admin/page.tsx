import type { Metadata } from "next";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { EventsHome } from "@/components/admin/EventsHome";
import { SpaceBackdrop } from "@/components/space/SpaceBackdrop";
import { adminConfigured, isAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mission Control", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const configured = adminConfigured();
  const authed = configured && (await isAdmin());
  return (
    <div className="relative isolate min-h-dvh">
      <SpaceBackdrop snow={false} planet={!authed} />
      {authed ? <EventsHome /> : <AdminLogin configured={configured} />}
    </div>
  );
}
