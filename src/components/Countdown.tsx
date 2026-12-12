"use client";
import { useEffect, useState } from "react";

function parts(target: number) {
  const diff = Math.max(0, target - Date.now());
  return {
    done: diff === 0,
    d: Math.floor(diff / 86_400_000),
    h: Math.floor((diff / 3_600_000) % 24),
    m: Math.floor((diff / 60_000) % 60),
    s: Math.floor((diff / 1000) % 60),
  };
}

/** Countdown to a date (YYYY-MM-DD, local midnight). Renders nothing until mounted to avoid hydration drift. */
export function Countdown({ date, label = "Gift launch in" }: { date: string; label?: string }) {
  const target = new Date(`${date}T00:00:00`).getTime();
  const [p, setP] = useState<ReturnType<typeof parts> | null>(null);
  useEffect(() => {
    setP(parts(target));
    const id = setInterval(() => setP(parts(target)), 1000);
    return () => clearInterval(id);
  }, [target]);
  if (!p) return <div className="h-[74px]" />;
  if (p.done) return <p className="font-display text-sm tracking-[0.3em] text-gold uppercase">🎄 It&apos;s gift day! Mission go! 🎄</p>;
  const cells = [
    ["Days", p.d],
    ["Hours", p.h],
    ["Min", p.m],
    ["Sec", p.s],
  ] as const;
  return (
    <div role="timer" aria-label={`${label} ${p.d} days ${p.h} hours ${p.m} minutes`}>
      <p className="mb-2 text-center font-display text-[0.65rem] tracking-[0.4em] text-silver/70 uppercase">{label}</p>
      <div className="flex justify-center gap-2 sm:gap-3">
        {cells.map(([l, v]) => (
          <div key={l} className="glass min-w-[60px] rounded-xl px-2 py-2 text-center sm:min-w-[68px]">
            <div className="font-display text-xl font-bold tabular-nums text-white sm:text-2xl">{String(v).padStart(2, "0")}</div>
            <div className="text-[0.6rem] tracking-[0.2em] text-plasma uppercase">{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
