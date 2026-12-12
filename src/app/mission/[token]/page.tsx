import type { Metadata } from "next";
import { StatusScreen } from "@/components/StatusScreen";
import { MissionExperience } from "@/components/mission/MissionExperience";
import { getMission } from "@/lib/service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your classified mission",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function MissionPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const view = await getMission(token, { trackView: true });

  if (view.state === "invalid") {
    return (
      <StatusScreen eyebrow="Signal lost" emoji="🛰️" title="We couldn't find this mission">
        <p>This invitation link is invalid or has been replaced by a newer one.</p>
        <p>Please open the most recent Secret Santa email from Manastu Space, or ask the organiser to resend your invitation.</p>
      </StatusScreen>
    );
  }
  if (view.state === "expired") {
    return (
      <StatusScreen eyebrow="Mission archived" emoji="❄️" title="This mission link has expired">
        <p>Hi {view.participantName}, the {view.eventName} reveal window has closed.</p>
        <p>If you still need your assignment, please contact the organiser.</p>
      </StatusScreen>
    );
  }
  if (view.state === "pending") {
    return (
      <StatusScreen eyebrow="Countdown in progress" emoji="⏳" title={`Hold tight, ${view.participantName.split(" ")[0]}!`}>
        <p>Mission control is still preparing the {view.eventName} draw.</p>
        <p>Your mission will be ready soon. Check back when you receive your official invitation.</p>
      </StatusScreen>
    );
  }

  return (
    <MissionExperience
      token={token}
      participantName={view.participantName}
      eventName={view.eventName}
      eventDate={view.eventDate}
      giftBudget={view.giftBudget}
      welcomeMessage={view.welcomeMessage}
      revealMessage={view.revealMessage}
      revisitMessage={view.revisitMessage}
      initial={view.state === "revealed" && view.recipientName ? { revealed: true, recipientName: view.recipientName } : { revealed: false }}
    />
  );
}
