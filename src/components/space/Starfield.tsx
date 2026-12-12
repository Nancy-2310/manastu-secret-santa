"use client";
import { useEffect, useRef } from "react";

type Star = { x: number; y: number; z: number; r: number; tw: number; hue: number };
type Flake = { x: number; y: number; r: number; vy: number; vx: number; o: number };

/**
 * Lightweight 2D canvas sky: parallax stars, twinkling, snowfall and the odd
 * shooting star. Cheap enough for any phone; freezes for reduced-motion users.
 */
export function Starfield({ snow = true, density = 1, className = "" }: { snow?: boolean; density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, t = 0;
    let stars: Star[] = [];
    let flakes: Flake[] = [];
    let shooting: { x: number; y: number; vx: number; vy: number; life: number } | null = null;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(((w * h) / 4200) * density);
      stars = Array.from({ length: Math.min(n, 600) }, () => ({
        x: Math.random() * w, y: Math.random() * h, z: Math.random() * 0.9 + 0.1,
        r: Math.random() * 1.2 + 0.2, tw: Math.random() * Math.PI * 2,
        hue: Math.random() < 0.12 ? 1 : Math.random() < 0.08 ? 2 : 0,
      }));
      const fn = snow ? Math.min(Math.round((w * h) / 14000), 160) : 0;
      flakes = Array.from({ length: fn }, () => newFlake(true));
    };
    const newFlake = (anywhere = false): Flake => ({
      x: Math.random() * w, y: anywhere ? Math.random() * h : -10, r: Math.random() * 2.2 + 0.6,
      vy: Math.random() * 0.5 + 0.25, vx: Math.random() * 0.3 - 0.15, o: Math.random() * 0.5 + 0.35,
    });
    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / w - 0.5) * 2;
      pointer.ty = (e.clientY / h - 0.5) * 2;
    };

    const draw = () => {
      t += 0.016;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = 0.45 + 0.55 * Math.abs(Math.sin(t * (0.6 + s.z) + s.tw));
        const px = s.x - pointer.x * 14 * s.z;
        const py = s.y - pointer.y * 10 * s.z;
        ctx.globalAlpha = a * (0.4 + s.z * 0.6);
        ctx.fillStyle = s.hue === 1 ? "#9fdcff" : s.hue === 2 ? "#ffe3a0" : "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, s.r * (0.6 + s.z), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(t + f.r) * 0.2;
        if (f.y > h + 10) Object.assign(f, newFlake());
        ctx.globalAlpha = f.o;
        ctx.fillStyle = "#f5f7fb";
        ctx.beginPath();
        ctx.arc(f.x - pointer.x * 6, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!shooting && Math.random() < 0.004) {
        shooting = { x: Math.random() * w * 0.7, y: Math.random() * h * 0.3, vx: 9, vy: 3.5, life: 1 };
      }
      if (shooting) {
        const s = shooting;
        const grad = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 12, s.y - s.vy * 12);
        grad.addColorStop(0, `rgba(255,255,255,${s.life})`);
        grad.addColorStop(1, "rgba(56,182,255,0)");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 12, s.y - s.vy * 12);
        ctx.stroke();
        s.x += s.vx; s.y += s.vy; s.life -= 0.02;
        if (s.life <= 0) shooting = null;
      }
      ctx.globalAlpha = 1;
      if (!reduce) raf = requestAnimationFrame(draw);
    };

    resize();
    draw();
    const ro = new ResizeObserver(() => { resize(); if (reduce) draw(); });
    ro.observe(canvas);
    window.addEventListener("pointermove", onMove, { passive: true });
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [snow, density]);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
