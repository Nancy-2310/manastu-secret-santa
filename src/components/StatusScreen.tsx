import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { SpaceBackdrop } from "@/components/space/SpaceBackdrop";

/** Full-screen themed message used for invalid/expired links, 404s and errors. */
export function StatusScreen({ eyebrow, title, emoji, children, action }: {
  eyebrow: string; title: string; emoji: string; children: React.ReactNode; action?: React.ReactNode;
}) {
  return (
    <div className="relative min-h-dvh">
      <SpaceBackdrop />
      <header className="px-4 py-4 sm:px-8">
        <Link href="/" aria-label="Manastu Space Secret Santa home"><Logo /></Link>
      </header>
      <main id="main" className="flex min-h-[calc(100dvh-90px)] items-center justify-center px-4 pb-12">
        <section className="glass w-full max-w-xl rounded-3xl px-6 py-12 text-center sm:px-12">
          <Logo variant="emblem" className="mx-auto mb-3 !h-12 opacity-80" />
          <div className="mx-auto mb-4 animate-float text-6xl" aria-hidden="true">{emoji}</div>
          <p className="font-display text-[0.7rem] tracking-[0.45em] text-plasma uppercase glow-plasma">{eyebrow}</p>
          <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">{title}</h1>
          <div className="mx-auto mt-4 max-w-md space-y-3 text-silver">{children}</div>
          {action && <div className="mt-8">{action}</div>}
        </section>
      </main>
    </div>
  );
}
