import { CELEBRATION } from "@/lib/celebration";

/** Date, budget and gift-submission details, in place of a countdown. */
export function CelebrationDetails({ className = "" }: { className?: string }) {
  const items = [
    { label: "Secret Santa celebration", value: CELEBRATION.when, tone: "text-snow" },
    { label: "Gift budget", value: CELEBRATION.minBudget, tone: "text-gold" },
    { label: "Submit your gift", value: `By ${CELEBRATION.submitBy} at the ${CELEBRATION.submitWhere}`, tone: "text-snow" },
    { label: "Final deadline", value: CELEBRATION.finalDeadline, tone: "text-plasma" },
  ];
  return (
    <dl className={`mx-auto grid w-full max-w-md grid-cols-1 gap-3 text-left text-sm sm:grid-cols-2 ${className}`}>
      {items.map((i) => (
        <div key={i.label} className="rounded-xl border border-white/10 bg-white/5 p-3">
          <dt className="text-xs text-silver/70">{i.label}</dt>
          <dd className={`mt-0.5 font-display font-bold ${i.tone}`}>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One-line celebration date badge. */
export function CelebrationDate({ className = "" }: { className?: string }) {
  return (
    <div className={`glass inline-flex flex-col items-center rounded-2xl px-5 py-3 text-center ${className}`}>
      <span className="text-xs text-silver/70">Secret Santa celebration</span>
      <span className="mt-0.5 font-display text-base font-bold text-snow sm:text-lg">🎄 {CELEBRATION.when}</span>
    </div>
  );
}
