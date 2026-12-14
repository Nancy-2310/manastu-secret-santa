"use client";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Countdown } from "@/components/Countdown";
import { Starfield } from "@/components/space/Starfield";
import { EarthHorizon, HudRulers } from "@/components/space/SpaceBackdrop";
import { SectionTag } from "@/components/space/Hud";
import { DEFAULT_MESSAGES, firstName } from "@/lib/messages";
import { audio } from "./audio";
import { CssGiftBox } from "./CssGiftBox";
import { DecryptText } from "./DecryptText";
import type { SceneStage, Tier } from "./MissionScene";

const MissionScene = dynamic(() => import("./MissionScene"), { ssr: false, loading: () => null });

export type MissionProps = {
  token: string;
  participantName: string;
  eventName: string;
  eventDate: string | null;
  giftBudget: string | null;
  welcomeMessage: string | null;
  revealMessage: string | null;
  revisitMessage: string | null;
  initial: { revealed: true; recipientName: string } | { revealed: false };
};

type Render = "pending" | "3d" | "lite";

function detectRender(): { render: Render; tier: Tier; reduced: boolean } {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pref = localStorage.getItem("santa-render");
  let webgl = false;
  try {
    const c = document.createElement("canvas");
    webgl = Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webgl = false;
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2 || nav.connection?.saveData === true;
  const mobile = window.matchMedia("(max-width: 768px)").matches || /Mobi|Android/i.test(navigator.userAgent);
  const tier: Tier = mobile || (nav.hardwareConcurrency ?? 8) <= 4 ? "low" : "high";
  if (pref === "lite") return { render: "lite", tier, reduced };
  if (pref === "3d" && webgl) return { render: "3d", tier, reduced };
  return { render: webgl && !reduced && !weak ? "3d" : "lite", tier, reduced };
}

const HOLD_MS = 1400;

export function MissionExperience(props: MissionProps) {
  const explorer = firstName(props.participantName);
  const [stage, setStage] = useState<SceneStage>(props.initial.revealed ? "revealed" : "welcome");
  const [mode, setMode] = useState<"first" | "revisit">(props.initial.revealed ? "revisit" : "first");
  const [recipient, setRecipient] = useState<string | null>(props.initial.revealed ? props.initial.recipientName : null);
  const [render, setRender] = useState<Render>("pending");
  const [tier, setTier] = useState<Tier>("high");
  const [reduced, setReduced] = useState(false);
  const [sound, setSound] = useState(false);
  const [charge, setCharge] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [classified, setClassified] = useState(false);
  const holdRef = useRef<{ start: number; raf: number } | null>(null);
  const liveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = detectRender();
    setRender(d.render);
    setTier(d.tier);
    setReduced(d.reduced);
    return () => audio().setEnabled(false);
  }, []);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    audio().setEnabled(next);
    if (next) audio().sfx("chime");
  };

  const toggleRender = () => {
    const next = render === "3d" ? "lite" : "3d";
    localStorage.setItem("santa-render", next);
    setRender(next);
  };

  const go = (s: SceneStage) => {
    audio().sfx("whoosh");
    setStage(s);
  };

  const ignite = useCallback(async () => {
    if (stage !== "gift") return;
    audio().stopCharge();
    audio().sfx("burst");
    setCharge(0);
    setError(null);
    setStage("opening");
    const minDelay = new Promise((r) => setTimeout(r, reduced ? 300 : 2300));
    try {
      const res = await fetch("/api/mission/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: props.token }),
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      await minDelay;
      if (!res.ok) {
        setStage("gift");
        setError(
          data.error === "expired"
            ? "This mission link has expired. Please contact the organiser."
            : data.error === "invalid"
              ? "This mission link is no longer valid. A newer invitation may have been sent to you."
              : "Mission control couldn't confirm your assignment. Please try again in a moment.",
        );
        return;
      }
      setRecipient(data.recipientName);
      setMode(data.firstReveal ? "first" : "revisit");
      setStage("revealed");
      audio().sfx("chime");
    } catch {
      await minDelay;
      setStage("gift");
      setError("Connection to mission control was lost. Check your internet and try again.");
    }
  }, [stage, props.token, reduced]);

  // Hold-to-ignite interaction
  const startHold = () => {
    if (stage !== "gift" || holdRef.current) return;
    audio().startCharge();
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / HOLD_MS);
      setCharge(p);
      if (p >= 1) {
        holdRef.current = null;
        void ignite();
        return;
      }
      if (holdRef.current) holdRef.current.raf = requestAnimationFrame(tick);
    };
    holdRef.current = { start, raf: requestAnimationFrame(tick) };
  };
  const [letGo, setLetGo] = useState(false);
  const letGoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelHold = () => {
    if (!holdRef.current) return;
    cancelAnimationFrame(holdRef.current.raf);
    holdRef.current = null;
    audio().stopCharge();
    setCharge(0);
    // Released too early: tell them clearly to keep holding.
    setLetGo(true);
    if (letGoTimer.current) clearTimeout(letGoTimer.current);
    letGoTimer.current = setTimeout(() => setLetGo(false), 4000);
  };

  useEffect(() => {
    liveRef.current?.focus();
  }, [stage]);

  const welcomeText = props.welcomeMessage || DEFAULT_MESSAGES.welcome;
  const revealText = props.revealMessage || DEFAULT_MESSAGES.reveal;
  const revisitText = props.revisitMessage || DEFAULT_MESSAGES.revisit;

  return (
    <div className="relative min-h-dvh overflow-hidden bg-void text-snow">
      {/* Background layer */}
      <div className="fixed inset-0">
        {render === "3d" ? (
          <MissionScene stage={stage} charge={charge} tier={tier} onDegrade={() => setRender("lite")} />
        ) : (
          <div className="absolute inset-0 bg-[linear-gradient(155deg,#102545_0%,#080E2B_38%,#020313_75%)]">
            <EarthHorizon className="-bottom-[62vmin] -left-[30vmin] h-[110vmin] w-[110vmin] opacity-80" />
            <Starfield />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,3,19,0.75)_100%)]" />
        <HudRulers />
      </div>

      {/* Top bar */}
      <header className="relative z-20 flex items-center justify-between px-4 py-4 sm:px-8">
        <Logo />
        <div className="flex items-center gap-2">
          <button type="button" onClick={toggleRender} className="btn-ghost !px-3 !py-2 text-[0.7rem]" aria-pressed={render === "lite"} aria-label={render === "3d" ? "Switch to lite mode" : "Switch to 3D mode"} title="Switch between full 3D and a lighter, battery-friendly mode">
            {render === "3d" ? <>⚡<span className="hidden sm:inline"> Lite mode</span></> : <>✨<span className="hidden sm:inline"> 3D mode</span></>}
          </button>
          <button type="button" onClick={toggleSound} className="btn-ghost !px-3 !py-2 text-[0.7rem]" aria-pressed={sound} aria-label={sound ? "Mute music and sound effects" : "Play music and sound effects"}>
            {sound ? <>🔊<span className="hidden sm:inline"> Sound on</span></> : <>🔇<span className="hidden sm:inline"> Sound off</span></>}
          </button>
        </div>
      </header>

      <div ref={liveRef} tabIndex={-1} className="sr-only" aria-live="polite">
        {stage === "welcome" && "Welcome screen"}
        {stage === "briefing" && "Mission briefing"}
        {stage === "gift" && "Gift box. Hold the ignite button to open your gift."}
        {stage === "opening" && "Opening your gift…"}
        {stage === "revealed" && recipient && `You are the Secret Santa for ${recipient}`}
      </div>

      <main className="relative z-10 flex min-h-[calc(100dvh-80px)] items-center justify-center px-4 pb-10">
        <AnimatePresence mode="wait">
          {stage === "welcome" && (
            <Panel key="welcome" side={render === "3d"}>
              <SectionTag className="justify-center">Incoming transmission</SectionTag>
              <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold tracking-wide sm:text-5xl">
                THE UNIVERSE HAS A<br />
                <span className="text-gold-gradient">CHRISTMAS SECRET…</span>
              </h1>
              <p className="mt-6 font-display text-xl font-semibold sm:text-2xl">Welcome, Space Explorer {explorer}! 🚀</p>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-silver sm:text-base">{welcomeText}</p>
              {props.eventDate && (
                <div className="mt-6">
                  <Countdown date={props.eventDate} />
                </div>
              )}
              <button type="button" className="btn-primary mt-8" onClick={() => { audio().sfx("click"); go("briefing"); }}>
                Initiate Christmas mission
              </button>
              <p className="mt-4 text-xs text-silver/60">{props.eventName}</p>
            </Panel>
          )}

          {stage === "briefing" && (
            <Panel key="briefing" side={render === "3d"}>
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-xmas/50 bg-xmas/15 px-3 py-1 font-display text-[0.65rem] font-bold tracking-[0.35em] text-[#ff8b98] uppercase">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-xmas" /> Classified briefing
              </div>
              <h2 className="mt-5 font-display text-2xl font-extrabold sm:text-4xl">Your mission is classified.</h2>
              <Typewriter
                className="mx-auto mt-4 max-w-lg text-base leading-relaxed text-silver sm:text-lg"
                text="Somewhere in the Manastu universe, someone is waiting for a little Christmas magic. Are you ready to discover who?"
              />
              <dl className="glass mx-auto mt-6 grid max-w-md grid-cols-2 gap-x-4 gap-y-2 rounded-2xl p-4 text-left text-xs sm:text-sm">
                <dt className="text-silver/60">Mission</dt><dd className="font-display font-semibold">Operation Silent Night</dd>
                <dt className="text-silver/60">Orbit</dt><dd className="font-display font-semibold">Low Earth Festive Orbit</dd>
                <dt className="text-silver/60">Propulsion</dt><dd className="font-display font-semibold">100% green Christmas cheer</dd>
                <dt className="text-silver/60">Payload</dt><dd className="font-display font-semibold">1 gift · {props.giftBudget ? `budget ${props.giftBudget}` : "pure joy"}</dd>
              </dl>
              <button type="button" className="btn-primary mt-8" onClick={() => { audio().sfx("click"); go("gift"); }}>
                Unlock my mission
              </button>
            </Panel>
          )}

          {(stage === "gift" || stage === "opening") && (
            <Panel key="gift" wide bare>
              <div className="flex min-h-[70dvh] flex-col items-center justify-between">
                <div>
                  <p className="font-display text-[0.7rem] tracking-[0.5em] text-plasma uppercase glow-plasma">Payload acquired</p>
                  <h2 className="mt-3 font-display text-2xl font-extrabold sm:text-4xl">
                    {stage === "opening" ? "Ignition! Opening your gift…" : "Your mission is inside this gift"}
                  </h2>
                </div>
                {render !== "3d" ? <CssGiftBox charge={charge} opened={stage === "opening"} reduced={reduced} /> : <div className="h-56 sm:h-72" aria-hidden="true" />}
                <div className="flex flex-col items-center">
                  {error && (
                    <p role="alert" className="mb-4 max-w-md rounded-xl border border-xmas/50 bg-xmas/15 px-4 py-3 text-sm">
                      {error}
                    </p>
                  )}
                  {stage === "gift" && (
                    <>
                      <IgniteButton charge={charge} letGo={letGo} onStart={() => { setLetGo(false); startHold(); }} onCancel={cancelHold} />
                      <button type="button" onClick={() => void ignite()} className="mt-4 text-sm text-silver underline decoration-dotted underline-offset-4 hover:text-plasma">
                        Prefer a single tap? Open instantly
                      </button>
                    </>
                  )}
                </div>
              </div>
            </Panel>
          )}

          {stage === "revealed" && recipient && (
            <RevealPanel
              key="revealed"
              mode={mode}
              explorer={explorer}
              recipient={recipient}
              message={mode === "first" ? revealText : revisitText}
              eventDate={props.eventDate}
              giftBudget={props.giftBudget}
              classified={classified}
              onToggleClassified={() => { audio().sfx("click"); setClassified((c) => !c); }}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function Panel({ children, wide = false, bare = false, side = false }: { children: React.ReactNode; wide?: boolean; bare?: boolean; side?: boolean }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 30, filter: "blur(8px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, y: -30, filter: "blur(8px)" }}
      transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
      className={`w-full text-center ${wide ? "max-w-3xl" : "max-w-2xl"} ${side ? "lg:mr-[34%] lg:max-w-xl" : ""} ${bare ? "" : "glass rounded-3xl px-6 py-10 sm:px-12 sm:py-14"}`}
    >
      {children}
    </motion.section>
  );
}

function Typewriter({ text, className }: { text: string; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setN(text.length);
      return;
    }
    const id = setInterval(() => {
      setN((v) => {
        if (v >= text.length) {
          clearInterval(id);
          return v;
        }
        if (v % 3 === 0) audio().sfx("tick");
        return v + 1;
      });
    }, 28);
    return () => clearInterval(id);
  }, [text]);
  return (
    <p className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, n)}
        <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse bg-plasma" />
      </span>
    </p>
  );
}

function IgniteButton({ charge, letGo, onStart, onCancel }: { charge: number; letGo: boolean; onStart: () => void; onCancel: () => void }) {
  const R = 46;
  const circ = 2 * Math.PI * R;
  const charging = charge > 0;
  return (
    <div className="flex flex-col items-center">
      {/* Big, unmissable instruction above the button */}
      <motion.div
        aria-hidden="true"
        className={`mb-4 flex items-center gap-2 rounded-full border-2 px-5 py-2.5 font-display text-base font-extrabold tracking-[0.12em] uppercase shadow-[0_0_30px_rgba(242,193,78,0.45)] sm:text-lg ${
          letGo ? "border-xmas bg-xmas text-white" : "border-gold bg-gold text-orbit"
        }`}
        animate={charging ? { scale: 1 } : { scale: [1, 1.07, 1] }}
        transition={charging ? { duration: 0.2 } : { duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
      >
        {letGo ? <>✋ Keep holding!</> : charging ? <>🔥 Keep holding…</> : <>👇 Press &amp; hold</>}
      </motion.div>
      <button
        type="button"
        aria-label="Open your gift: press and hold this button until the ring fills up"
        className="group relative grid h-36 w-36 touch-none select-none place-items-center rounded-full"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onStart(); }}
        onPointerUp={onCancel}
        onPointerCancel={onCancel}
        onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); onStart(); } }}
        onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") onCancel(); }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {!charging && <span className="absolute -inset-3 animate-ping rounded-full border-2 border-gold/60 [animation-duration:1.6s]" aria-hidden="true" />}
        <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(215,38,61,0.95),rgba(168,18,42,0.95))] shadow-[0_0_40px_rgba(215,38,61,0.7),0_0_80px_rgba(242,193,78,0.3)] transition-transform group-active:scale-95" style={{ transform: `scale(${1 + charge * 0.12})` }} />
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={R} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="4" />
          <circle cx="50" cy="50" r={R} fill="none" stroke="#F2C14E" strokeWidth="5" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - charge)} style={{ filter: "drop-shadow(0 0 6px #F2C14E)" }} />
        </svg>
        <span className="relative font-display text-sm leading-tight font-extrabold tracking-[0.12em] text-white uppercase">
          {charging ? <span className="text-2xl">{Math.round(charge * 100)}%</span> : <>Press<br />&amp; hold<br /><span className="text-lg">👆</span></>}
        </span>
      </button>
      <p className="mt-4 max-w-xs text-center font-display text-sm font-semibold text-snow sm:text-base" aria-live="polite">
        {letGo
          ? "You let go too early. Press and keep holding until the gold ring is full."
          : charging
            ? "Thrusters charging… don't let go until the ring is full!"
            : "Keep your finger (or mouse) pressed down until the gold ring fills up."}
      </p>
    </div>
  );
}

function RevealPanel({ mode, explorer, recipient, message, eventDate, giftBudget, classified, onToggleClassified }: {
  mode: "first" | "revisit"; explorer: string; recipient: string; message: string; eventDate: string | null;
  giftBudget: string | null; classified: boolean; onToggleClassified: () => void;
}) {
  const [decrypted, setDecrypted] = useState(mode === "revisit");
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.92, y: 30 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1], delay: mode === "first" ? 0.2 : 0 }}
      className="glass w-full max-w-2xl rounded-3xl !bg-[linear-gradient(160deg,rgba(24,50,86,0.72),rgba(8,14,43,0.86))] px-6 py-10 text-center sm:px-12 sm:py-12"
    >
      <div className="festive-lights -mt-4 mb-6 opacity-80" aria-hidden="true" />
      {mode === "first" ? (
        <>
          <motion.div
            initial={{ opacity: 0, letterSpacing: "0.1em" }}
            animate={{ opacity: 1, letterSpacing: "0.35em" }}
            transition={{ duration: 1.2 }}
            className="inline-block rounded-full border border-plasma/50 bg-plasma/10 px-4 py-1.5 font-display text-[0.7rem] font-bold text-plasma uppercase glow-plasma"
          >
            Mission successfully assigned!
          </motion.div>
          <h1 className="mt-5 font-display text-2xl font-extrabold sm:text-3xl">Congratulations, Space Explorer {explorer}! 🎄</h1>
          <p className="mt-2 text-silver">Your Christmas mission has officially been assigned. This Christmas, you are the Secret Santa for…</p>
        </>
      ) : (
        <>
          <div className="inline-block rounded-full border border-gold/50 bg-gold/10 px-4 py-1.5 font-display text-[0.7rem] font-bold tracking-[0.35em] text-gold uppercase">
            Mission already underway
          </div>
          <h1 className="mt-5 font-display text-2xl font-extrabold sm:text-3xl">Well, well, Space Explorer {explorer}! 🎅</h1>
          <p className="mt-2 text-silver">Looks like your Christmas mission has already been assigned! You are officially the Secret Santa for:</p>
        </>
      )}

      <div className="relative my-8">
        <div className="absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(242,193,78,0.35),transparent)] blur-2xl" aria-hidden="true" />
        <div className={`relative transition-all duration-500 ${classified ? "blur-xl select-none" : ""}`} aria-hidden={classified}>
          {mode === "first" ? (
            <DecryptText text={recipient} duration={1800} onDone={() => setDecrypted(true)} className="block font-display text-4xl font-black tracking-wide text-gold-gradient sm:text-6xl" />
          ) : (
            <span className="block font-display text-4xl font-black tracking-wide text-gold-gradient sm:text-6xl">{recipient}</span>
          )}
        </div>
        {classified && (
          <div className="absolute inset-0 grid place-items-center">
            <span className="-rotate-6 rounded-md border-4 border-xmas px-5 py-1 font-display text-2xl font-black tracking-[0.3em] text-xmas uppercase shadow-[0_0_30px_rgba(215,38,61,0.5)] sm:text-3xl">
              Classified
            </span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {decrypted && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <div className="mx-auto max-w-lg space-y-3 text-sm leading-relaxed text-silver sm:text-base">
              {message.split(/\n+/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
            <dl className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3 text-left text-xs sm:text-sm">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <dt className="text-silver/60">Mission status</dt>
                <dd className="font-display font-bold text-plasma">{mode === "first" ? "ASSIGNED SUCCESSFULLY 🚀" : "UNDERWAY 🛰️"}</dd>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                <dt className="text-silver/60">Clearance</dt>
                <dd className="font-display font-bold">Top secret · eyes only</dd>
              </div>
              {giftBudget && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <dt className="text-silver/60">Gift budget</dt>
                  <dd className="font-display font-bold text-gold">{giftBudget}</dd>
                </div>
              )}
              {eventDate && (
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <dt className="text-silver/60">Gift launch</dt>
                  <dd className="font-display font-bold">{new Date(`${eventDate}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</dd>
                </div>
              )}
            </dl>
            {eventDate && (
              <div className="mt-6">
                <Countdown date={eventDate} />
              </div>
            )}
            <button type="button" onClick={onToggleClassified} className="btn-primary mt-8" aria-pressed={classified}>
              {classified ? "🔓 Show my mission again" : "🤫 My mission is classified"}
            </button>
            <p className="mt-4 text-xs text-silver/60">
              Keep the secret. Spread the magic. You can reopen this link any time; your mission will always be the same.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
