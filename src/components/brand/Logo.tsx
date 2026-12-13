/* eslint-disable @next/next/no-img-element */
/**
 * Official Manastu Space logo (files in /public/brand, cut from the brand artwork).
 *  - tone "light": white logo for dark backgrounds (default)
 *  - tone "dark":  navy logo for light backgrounds
 *  - variant "lockup":  emblem + wordmark side by side (headers)
 *  - variant "stacked": the full logo as designed (hero areas, emails)
 *  - variant "emblem":  the orbit emblem alone
 */
type Props = { className?: string; tone?: "light" | "dark"; variant?: "lockup" | "stacked" | "emblem"; compact?: boolean };

export function Logo({ className = "", tone = "light", variant = "lockup", compact = false }: Props) {
  const c = tone === "light" ? "white" : "navy";
  if (variant === "stacked") {
    return <img src={`/brand/manastu-logo-${c}.png`} alt="Manastu Space" className={`h-auto w-48 ${className}`} />;
  }
  if (variant === "emblem" || compact) {
    return <img src={`/brand/manastu-emblem-${c}.png`} alt="Manastu Space" className={`h-9 w-auto ${className}`} />;
  }
  return (
    <span className={`inline-flex items-center gap-3 ${className}`} aria-label="Manastu Space" role="img">
      <img src={`/brand/manastu-emblem-${c}.png`} alt="" className="h-8 w-auto sm:h-10" />
      <img src={`/brand/manastu-wordmark-${c}.png`} alt="" className="hidden h-auto w-[120px] min-[360px]:block sm:w-[170px]" />
    </span>
  );
}
