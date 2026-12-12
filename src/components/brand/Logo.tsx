/**
 * Manastu Space wordmark. To use the official logo file instead, drop it in
 * /public/brand/ and set NEXT_PUBLIC_LOGO_URL (e.g. /brand/manastu-logo.png).
 */
export function Logo({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const official = process.env.NEXT_PUBLIC_LOGO_URL;
  if (official) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={official} alt="Manastu Space" className={`h-9 w-auto ${className}`} />;
  }
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} aria-label="Manastu Space">
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <radialGradient id="lg-core" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#7fd1ff" />
            <stop offset="60%" stopColor="#38B6FF" />
            <stop offset="100%" stopColor="#183256" />
          </radialGradient>
        </defs>
        <ellipse cx="32" cy="34" rx="29" ry="10" fill="none" stroke="#C9D1E0" strokeOpacity=".55" strokeWidth="2" transform="rotate(-18 32 34)" />
        <circle cx="32" cy="32" r="13" fill="url(#lg-core)" />
        <path d="M5 40 A29 10 -18 0 0 59 28" fill="none" stroke="#FFFFFF" strokeWidth="2.4" transform="rotate(0)" strokeLinecap="round" />
        <circle cx="54" cy="22" r="3" fill="#F2C14E" />
      </svg>
      {!compact && (
        <span className="font-display leading-none">
          <span className="block text-[0.95rem] font-bold tracking-[0.32em] text-white">MANASTU</span>
          <span className="block text-[0.62rem] font-semibold tracking-[0.62em] text-plasma">SPACE</span>
        </span>
      )}
    </span>
  );
}
