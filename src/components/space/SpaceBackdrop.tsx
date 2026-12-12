import { Starfield } from "./Starfield";

/** Deep-space gradient + aurora ribbons + glowing planet + starfield. */
export function SpaceBackdrop({ snow = true, planet = true }: { snow?: boolean; planet?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[radial-gradient(ellipse_at_top,#183256_0%,#080E2B_45%,#02041A_100%)]">
      <div className="absolute -left-1/4 top-[-20%] h-[70vh] w-[90vw] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(56,182,255,0.22),transparent)] blur-3xl" />
      <div className="absolute -right-1/4 top-[10%] h-[60vh] w-[70vw] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(215,38,61,0.14),transparent)] blur-3xl [animation-delay:-6s]" />
      <div className="absolute bottom-[-30%] left-[10%] h-[60vh] w-[80vw] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(242,193,78,0.08),transparent)] blur-3xl [animation-delay:-12s]" />
      {planet && (
        <div className="absolute -bottom-[38vmin] -right-[22vmin] h-[80vmin] w-[80vmin] rounded-full bg-[radial-gradient(circle_at_30%_30%,#2b5d93_0%,#183256_35%,#080E2B_70%)] shadow-[0_0_120px_30px_rgba(56,182,255,0.18),inset_-30px_-40px_80px_rgba(2,4,26,0.9)] opacity-80" />
      )}
      <Starfield snow={snow} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(2,4,26,0.7)_100%)]" />
    </div>
  );
}
