"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Logo } from "@/components/brand/Logo";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="relative min-h-dvh bg-[radial-gradient(ellipse_at_top,#183256_0%,#080E2B_45%,#02041A_100%)]">
      <header className="px-4 py-4 sm:px-8"><Logo /></header>
      <main id="main" className="flex min-h-[calc(100dvh-90px)] items-center justify-center px-4">
        <section className="glass w-full max-w-xl rounded-3xl px-6 py-12 text-center sm:px-12">
          <div className="mb-4 text-6xl" aria-hidden="true">☄️</div>
          <p className="font-display text-[0.7rem] tracking-[0.45em] text-plasma uppercase">Turbulence detected</p>
          <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">Something went wrong on our side</h1>
          <p className="mt-4 text-silver">Mission control hit a small asteroid. Your assignment is safe, so please try again.</p>
          <div className="mt-8 flex justify-center gap-3">
            <button type="button" onClick={reset} className="btn-primary">Try again</button>
            <Link href="/" className="btn-ghost">Home</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
