"use client";
import { motion } from "framer-motion";

/** 2D/CSS fallback gift box for devices without WebGL, low-power mode or reduced motion. */
export function CssGiftBox({ charge, opened, reduced }: { charge: number; opened: boolean; reduced: boolean }) {
  return (
    <div className="relative mx-auto h-56 w-56 sm:h-64 sm:w-64" aria-hidden="true">
      <div
        className="absolute inset-0 rounded-full blur-3xl transition-opacity"
        style={{ background: "radial-gradient(circle, rgba(242,193,78,0.55), rgba(56,182,255,0.15) 55%, transparent 70%)", opacity: 0.35 + charge * 0.6 + (opened ? 0.5 : 0) }}
      />
      <motion.div
        className="absolute inset-x-6 bottom-4 top-16"
        animate={reduced ? undefined : opened ? { y: 20, scale: 0.92 } : { y: [0, -10, 0], rotate: charge ? [-charge * 3, charge * 3, -charge * 3] : 0 }}
        transition={opened ? { duration: 0.6 } : { duration: charge ? 0.12 : 4, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* body */}
        <div className="absolute inset-0 rounded-xl bg-[linear-gradient(145deg,#e8475b,#a8122a)] shadow-[inset_-12px_-16px_30px_rgba(0,0,0,0.35),0_20px_50px_rgba(215,38,61,0.35)]" />
        <div className="absolute inset-y-0 left-1/2 w-7 -translate-x-1/2 bg-[linear-gradient(90deg,#c9962a,#f7dc8c,#c9962a)] shadow-[0_0_16px_rgba(242,193,78,0.7)]" />
        <div className="absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 bg-[linear-gradient(180deg,#c9962a,#f7dc8c,#c9962a)] shadow-[0_0_16px_rgba(242,193,78,0.7)]" />
        {opened && (
          <motion.div
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={{ duration: 0.8 }}
            className="absolute -top-40 left-1/2 h-48 w-28 origin-bottom -translate-x-1/2 bg-[linear-gradient(0deg,rgba(242,193,78,0.85),transparent)] blur-md"
          />
        )}
      </motion.div>
      {/* lid */}
      <motion.div
        className="absolute inset-x-3 top-10 h-12"
        animate={opened ? { y: -220, rotate: 35, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
        transition={{ duration: reduced ? 0.01 : 1.1, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <div className="absolute inset-0 rounded-lg bg-[linear-gradient(145deg,#f0566a,#b5182f)] shadow-[0_8px_18px_rgba(0,0,0,0.35)]" />
        <div className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-[linear-gradient(90deg,#c9962a,#f7dc8c,#c9962a)]" />
        <div className="absolute -top-8 left-1/2 flex -translate-x-1/2 gap-1">
          <div className="h-10 w-12 -rotate-[25deg] rounded-full border-[7px] border-gold shadow-[0_0_12px_rgba(242,193,78,0.8)]" />
          <div className="h-10 w-12 rotate-[25deg] rounded-full border-[7px] border-gold shadow-[0_0_12px_rgba(242,193,78,0.8)]" />
        </div>
      </motion.div>
      {opened && !reduced && (
        <div className="absolute inset-0">
          {Array.from({ length: 28 }).map((_, i) => {
            const a = (i / 28) * Math.PI * 2;
            const d = 110 + (i % 4) * 30;
            return (
              <motion.span
                key={i}
                className="absolute left-1/2 top-1/3 h-2 w-2 rounded-full"
                style={{ background: ["#F2C14E", "#38B6FF", "#D7263D", "#F5F7FB"][i % 4], boxShadow: "0 0 10px currentColor" }}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d - 40, opacity: 0, scale: 0.3 }}
                transition={{ duration: 1.6, ease: "easeOut" }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
