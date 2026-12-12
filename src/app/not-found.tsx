import Link from "next/link";
import { StatusScreen } from "@/components/StatusScreen";

export default function NotFound() {
  return (
    <StatusScreen
      eyebrow="Error 404 · Lost in space"
      emoji="🧑‍🚀"
      title="This page drifted out of orbit"
      action={<Link href="/" className="btn-primary">Return to base</Link>}
    >
      <p>The coordinates you entered don&apos;t match any known location in the Manastu universe.</p>
    </StatusScreen>
  );
}
