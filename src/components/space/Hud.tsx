"use client";
import { motion } from "framer-motion";

/** Bracketed section label in the manastuspace.com style: [  ABOUT  ] */
export function SectionTag({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`section-tag ${className}`}>
      <span aria-hidden="true">[</span>
      <span>{children}</span>
      <span aria-hidden="true">]</span>
    </p>
  );
}

/**
 * A tracking reticle with Santa's sleigh in orbit, styled after the
 * "Debris Approaching" marker on manastuspace.com.
 */
export function SleighTracker({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-4 ${className}`}>
      <div className="relative h-20 w-20 shrink-0" aria-hidden="true">
        <div className="absolute inset-0 rounded-full border border-dashed border-gold/70" />
        <div className="absolute inset-3 rounded-full border border-plasma/30" />
        <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-plasma shadow-[0_0_10px_#38B6FF]" />
        <motion.div
          className="absolute inset-0"
          animate={{ rotate: 360 }}
          transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
        >
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-lg drop-shadow-[0_0_6px_rgba(242,193,78,0.8)]">🛷</span>
        </motion.div>
        <div className="absolute -right-6 top-1/2 h-px w-6 bg-gradient-to-r from-gold/70 to-transparent" />
      </div>
      <div className="text-left">
        <p className="flex items-center gap-2 font-display text-sm font-semibold text-snow">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-xmas opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-xmas" />
          </span>
          Santa&apos;s sleigh approaching
        </p>
        <dl className="mt-1.5 grid grid-cols-[auto_auto] gap-x-3 font-display text-[0.7rem] tracking-[0.12em] uppercase">
          <dt className="text-silver/55">Orbit</dt><dd className="text-plasma">Low Earth · 408 km</dd>
          <dt className="text-silver/55">Velocity</dt><dd className="text-plasma">7.66 km/s</dd>
          <dt className="text-silver/55">Cargo</dt><dd className="text-plasma">1 secret per explorer</dd>
        </dl>
      </div>
    </div>
  );
}
