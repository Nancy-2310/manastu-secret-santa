"use client";
import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { Logo } from "@/components/brand/Logo";
import { Countdown } from "@/components/Countdown";
import { CssGiftBox } from "@/components/mission/CssGiftBox";
import { SectionTag, SleighTracker } from "@/components/space/Hud";

const steps = [
  { icon: "📡", title: "Transmission received", body: "Every explorer gets a personal, encrypted mission link by email. One link, one person, one secret." },
  { icon: "🚀", title: "Ignite the gift", body: "Hold the thrusters, launch the lid and watch your Secret Santa assignment decrypt among the stars." },
  { icon: "🤫", title: "Keep it classified", body: "Your mission is locked in mission control. Revisit any time from any device. It will never change." },
];

export function Landing({ christmas }: { christmas: string }) {
  const hero = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const giftY = useTransform(scrollYProgress, [0, 1], [0, 160]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-4 backdrop-blur-md sm:px-8">
        <Logo />
        <Link href="/admin" className="btn-ghost shrink-0 whitespace-nowrap !py-2 text-[0.7rem]">Organiser login</Link>
      </header>

      <main id="main">
        <section ref={hero} className="relative mx-auto grid min-h-[calc(100dvh-72px)] max-w-6xl items-center gap-10 px-4 pb-16 sm:px-8 lg:grid-cols-[1.1fr_0.9fr]">
          <motion.div style={{ y: textY, opacity: fade }} className="text-center lg:text-left">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-10 flex justify-center lg:justify-start">
              <SleighTracker />
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <SectionTag>Christmas Mission {christmas.slice(0, 4)}</SectionTag>
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.8 }} className="mt-5 font-display text-4xl leading-[1.05] font-black tracking-tight sm:text-6xl lg:text-7xl">
              The universe has a <span className="text-gold-gradient">Christmas secret…</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.8 }} className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-silver sm:text-lg lg:mx-0">
              Welcome to the <span className="text-plasma">Manastu Space Secret Santa</span>, an intergalactic gift-delivery mission. A mysterious gift box is drifting in orbit with your Christmas assignment sealed inside.
            </motion.p>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-8 flex flex-col items-center gap-4 sm:flex-row lg:justify-start">
              <a href="#how" className="btn-plasma whitespace-nowrap">Activate thrusters ↓</a>
              <p className="text-sm text-silver/70">📬 Got an invitation? Open your personal link from the email.</p>
            </motion.div>
          </motion.div>
          <motion.div style={{ y: giftY }} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, duration: 1 }} className="flex flex-col items-center gap-8">
            <CssGiftBox charge={0} opened={false} reduced={false} />
            <Countdown date={christmas} label="Christmas launch in" />
          </motion.div>
        </section>

        <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-8">
          <SectionTag className="justify-center">How it works</SectionTag>
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} className="mt-4 text-center font-display text-3xl font-extrabold sm:text-4xl">
            Mission <span className="text-plasma">sequence</span>
          </motion.h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <motion.article
                key={s.title}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ delay: i * 0.15, duration: 0.7 }}
                whileHover={{ y: -6 }}
                className="glass group rounded-3xl p-7"
              >
                <div className="flex items-center justify-between">
                  <span className="text-4xl" aria-hidden="true">{s.icon}</span>
                  <span className="font-display text-xs tracking-[0.3em] text-plasma">STAGE 0{i + 1}</span>
                </div>
                <h3 className="mt-5 font-display text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-silver">{s.body}</p>
                <div className="mt-6 h-px w-full bg-gradient-to-r from-plasma/0 via-plasma/60 to-plasma/0 opacity-40 transition-opacity group-hover:opacity-100" />
              </motion.article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 pb-24 sm:px-8">
          <motion.div initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, amount: 0.4 }} className="glass relative overflow-hidden rounded-3xl p-8 text-center sm:p-12">
            <div className="festive-lights absolute inset-x-0 top-0" aria-hidden="true" />
            <SectionTag className="mt-4 justify-center">Rules of engagement</SectionTag>
            <h2 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">Mission <span className="text-plasma">protocol</span></h2>
            <ul className="mx-auto mt-6 grid max-w-2xl gap-3 text-left text-silver sm:grid-cols-3 sm:text-center">
              <li className="rounded-2xl bg-white/5 p-4">✦ Keep your assigned identity a secret.</li>
              <li className="rounded-2xl bg-white/5 p-4">✦ Never reveal your recipient to anyone.</li>
              <li className="rounded-2xl bg-white/5 p-4">✦ Make someone&apos;s Christmas unforgettable!</li>
            </ul>
          </motion.div>
        </section>
      </main>

      <footer className="border-t border-white/5 px-4 py-8 text-center text-xs text-silver/50">
        Made with 🎄 and green propulsion by Team Manastu Space ·{" "}
        <a href="https://manastuspace.com/" className="text-plasma hover:underline" rel="noopener noreferrer" target="_blank">manastuspace.com</a>
      </footer>
    </>
  );
}
