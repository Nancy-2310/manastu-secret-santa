import type { Metadata } from "next";
import { Landing } from "@/components/Landing";
import { SpaceBackdrop } from "@/components/space/SpaceBackdrop";

export const metadata: Metadata = {
  title: "Secret Santa Mission · Manastu Space",
  alternates: { canonical: "/" },
};

export default function Home() {
  const now = new Date();
  const year = now.getMonth() === 11 && now.getDate() > 25 ? now.getFullYear() + 1 : now.getFullYear();
  return (
    <div className="relative isolate min-h-dvh">
      <SpaceBackdrop />
      <Landing christmas={`${year}-12-25`} />
    </div>
  );
}
