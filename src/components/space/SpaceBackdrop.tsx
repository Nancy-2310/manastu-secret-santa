import { Starfield } from "./Starfield";
import { SantaSleigh } from "./SantaSleigh";

/**
 * Earth seen from low orbit, in the style of manastuspace.com: a large planet
 * rising from a corner with a thin Plasma Blue atmosphere rim.
 */
export function EarthHorizon({ className = "" }: { className?: string }) {
  return (
    <div className={`absolute rounded-full ${className}`}>
      {/* atmosphere glow */}
      <div className="absolute -inset-[3%] rounded-full bg-[radial-gradient(closest-side,transparent_88%,rgba(56,182,255,0.35)_95%,transparent_100%)] blur-md" />
      {/* planet body */}
      <div className="absolute inset-0 overflow-hidden rounded-full bg-[radial-gradient(circle_at_72%_22%,#4a8fd6_0%,#1f5596_16%,#0f2c57_38%,#061334_62%,#020313_82%)] shadow-[0_0_90px_18px_rgba(56,182,255,0.22),inset_-40px_40px_90px_rgba(2,3,19,0.95)]">
        {/* soft cloud bands */}
        <div className="absolute inset-0 animate-[spin_240s_linear_infinite] opacity-40 bg-[radial-gradient(ellipse_18%_6%_at_62%_30%,rgba(255,255,255,0.55),transparent),radial-gradient(ellipse_22%_5%_at_75%_42%,rgba(255,255,255,0.4),transparent),radial-gradient(ellipse_14%_4%_at_55%_18%,rgba(255,255,255,0.45),transparent),radial-gradient(ellipse_20%_5%_at_80%_58%,rgba(255,255,255,0.3),transparent)]" />
        {/* night-side city lights */}
        <div className="absolute inset-0 opacity-60 bg-[radial-gradient(circle_at_30%_70%,rgba(242,193,78,0.5)_0_1px,transparent_2px),radial-gradient(circle_at_38%_62%,rgba(242,193,78,0.45)_0_1px,transparent_2px),radial-gradient(circle_at_26%_58%,rgba(242,193,78,0.4)_0_1px,transparent_2px),radial-gradient(circle_at_44%_74%,rgba(242,193,78,0.45)_0_1px,transparent_2px),radial-gradient(circle_at_34%_80%,rgba(242,193,78,0.35)_0_1px,transparent_2px)]" />
        {/* terminator: day side lit from the top right */}
        <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_85%_10%,rgba(140,210,255,0.28),transparent_45%)]" />
      </div>
    </div>
  );
}

/** Instrument-style ruler ticks along the left and bottom edges, as on manastuspace.com. */
export function HudRulers() {
  const tick = "rgba(201,209,224,0.28)";
  const major = "rgba(201,209,224,0.5)";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
      <div
        className="absolute bottom-16 left-4 top-24 w-3"
        style={{
          backgroundImage: `repeating-linear-gradient(to bottom, ${major} 0 1px, transparent 1px 80px), repeating-linear-gradient(to bottom, ${tick} 0 1px, transparent 1px 10px)`,
          backgroundSize: "12px 100%, 6px 100%",
          backgroundRepeat: "no-repeat",
        }}
      />
      <div
        className="absolute bottom-4 left-10 right-10 h-3"
        style={{
          backgroundImage: `repeating-linear-gradient(to right, ${major} 0 1px, transparent 1px 80px), repeating-linear-gradient(to right, ${tick} 0 1px, transparent 1px 10px)`,
          backgroundSize: "100% 12px, 100% 6px",
          backgroundPosition: "bottom, bottom",
          backgroundRepeat: "no-repeat",
        }}
      />
    </div>
  );
}

/** Deep-space backdrop matching manastuspace.com: near-black navy, Earth horizon, HUD rulers, stars and snow. */
export function SpaceBackdrop({ snow = true, planet = true }: { snow?: boolean; planet?: boolean }) {
  return (
    <>
    <SantaSleigh />
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[linear-gradient(155deg,#102545_0%,#080E2B_38%,#020313_75%)]">
      <div className="absolute -left-1/4 top-[-20%] h-[70vh] w-[90vw] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(56,182,255,0.16),transparent)] blur-3xl" />
      <div className="absolute -right-1/4 top-[10%] h-[60vh] w-[70vw] animate-aurora rounded-full bg-[radial-gradient(closest-side,rgba(215,38,61,0.1),transparent)] blur-3xl [animation-delay:-6s]" />
      {planet && <EarthHorizon className="-bottom-[62vmin] -left-[30vmin] h-[110vmin] w-[110vmin] opacity-90" />}
      <Starfield snow={snow} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(2,3,19,0.75)_100%)]" />
      <HudRulers />
    </div>
    </>
  );
}
