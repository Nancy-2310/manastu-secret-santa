import { SANTA_SLEIGH_SVG } from "./santaSvg";

/** Santa's sleigh and reindeer flying across the sky with a sparkle trail. Decorative. */
export function SantaSleigh({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`santa-flight pointer-events-none fixed left-0 top-[76px] z-40 w-[170px] sm:top-[12vh] sm:w-[240px] ${className}`}>
      <div className="santa-bob relative">
        <div className="santa-trail absolute right-[96%] top-[55%] h-[3px] w-[38vw] -translate-y-1/2" />
        <div dangerouslySetInnerHTML={{ __html: SANTA_SLEIGH_SVG }} className="drop-shadow-[0_0_14px_rgba(242,193,78,0.35)]" />
      </div>
    </div>
  );
}
