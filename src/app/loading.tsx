export default function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,#183256_0%,#080E2B_45%,#02041A_100%)]" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5">
        <div className="relative h-20 w-20">
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-plasma border-r-gold [animation-duration:1.4s]" />
          <div className="absolute inset-3 animate-spin rounded-full border-2 border-transparent border-b-xmas [animation-direction:reverse]" />
          <div className="absolute inset-0 grid place-items-center text-2xl">🎁</div>
        </div>
        <p className="font-display text-xs tracking-[0.4em] text-silver uppercase">Establishing uplink…</p>
      </div>
    </div>
  );
}
