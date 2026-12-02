"use client";

import Lenis from "lenis";
import { lineY, spreadAt } from "@/components/lineField";
import { createElement, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Inertia scrolling site-wide. Off under reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    if (reduced()) return;
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true, anchors: { offset: -88 } });
    let id = 0;
    const raf = (t: number) => {
      lenis.raf(t);
      id = requestAnimationFrame(raf);
    };
    id = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
    };
  }, []);
  return null;
}

/** Fade-up once when scrolled into view. `delay` in ms staggers siblings. */
export function Reveal({
  children,
  as = "div",
  delay = 0,
  className = "",
  style,
}: {
  children: ReactNode;
  as?: string;
  delay?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!el) return;
    if (reduced()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [el]);
  return createElement(
    as,
    {
      ref: setEl,
      className: `${className} transition-[opacity,transform] duration-[650ms] ease-[cubic-bezier(0.2,0.7,0.2,1)] ${shown ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"}`,
      style: { ...style, transitionDelay: `${delay}ms` },
    },
    children,
  );
}

/** Cycles a word in place with a short slide. */
export function RotatingWord({ words, className = "" }: { words: string[]; className?: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced()) return;
    const t = setInterval(() => setI((n) => (n + 1) % words.length), 2400);
    return () => clearInterval(t);
  }, [words.length]);
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), "");
  return (
    <span className={`relative inline-grid align-bottom ${className}`}>
      <span className="invisible col-start-1 row-start-1">{longest}</span>
      {words.map((w, n) => (
        <span
          key={w}
          aria-hidden={n !== i}
          className={`col-start-1 row-start-1 transition-all duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] ${
            n === i ? "translate-y-0 opacity-100 blur-0" : n === (i + words.length - 1) % words.length ? "-translate-y-[0.45em] opacity-0 blur-[2px]" : "translate-y-[0.45em] opacity-0 blur-[2px]"
          }`}
        >
          {w}
        </span>
      ))}
    </span>
  );
}

/**
 * Hero background: fine hairlines flow like a live price chart, then snap onto one straight
 * "settled" line and release again. Pauses offscreen; a still frame under reduced motion.
 */
export function LineField({ className = "", lines = 30, tone = "ink", settle = 0.8, label = true }: { className?: string; lines?: number; tone?: "ink" | "light"; settle?: number; label?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let w = 0, h = 0, dpr = 1, raf = 0, visible = true;
    const t0 = performance.now();
    const ink = tone === "ink" ? "12,13,20" : "246,242,234";
    const accent = tone === "ink" ? "35,64,200" : "140,163,255";
    const size = () => {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const count = w < 640 ? Math.round(lines * 0.7) : lines;
      const spread = spreadAt(t);
      const settleY = h * settle;
      const step = w < 640 ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const hot = i % 7 === 3;
        ctx.beginPath();
        for (let x = 0; x <= w + step; x += step) {
          const y = lineY(i, count, x, w, h, t, spread, settleY);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = hot ? `rgba(${accent},${0.55 + 0.3 * (1 - spread)})` : `rgba(${ink},${0.17 + 0.12 * (1 - spread)})`;
        ctx.lineWidth = hot ? 1.2 : 1;
        ctx.stroke();
      }
      if (label && spread < 0.04) {
        ctx.font = "500 10px ui-monospace, monospace";
        ctx.textAlign = "right";
        ctx.fillStyle = `rgba(${accent},0.9)`;
        ctx.fillText("SETTLED", w - 24, settleY - 10);
      }
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      draw((performance.now() - t0) / 1000);
    };
    size();
    if (reduced()) {
      draw(3.2);
    } else {
      raf = requestAnimationFrame(loop);
    }
    const ro = new ResizeObserver(() => { size(); if (reduced()) draw(3.2); });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [lines, tone, settle, label]);
  return <canvas ref={ref} aria-hidden className={className} />;
}
