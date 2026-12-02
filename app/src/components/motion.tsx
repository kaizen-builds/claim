"use client";

import Lenis from "lenis";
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
 * Animated halftone: a grid of amber squares whose size follows a slow, drifting
 * field of blocky clusters. Thins toward the bottom. Pauses offscreen.
 */
export function HaloDots({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = reduced();
    let w = 0, h = 0, dpr = 1, cell = 10, id = 0, visible = true;
    const seeds = [[0.08, 0.22, 0.22], [0.9, 0.1, 0.22], [0.06, 0.82, 0.26], [0.86, 0.68, 0.24], [0.24, 0.5, 0.16], [0.72, 0.94, 0.18], [0.97, 0.4, 0.16]].map(([x, y, s], k) => ({ x, y, s, p: k * 1.7 }));
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      cell = w < 640 ? 11 : 10;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const tt = t / 1000;
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      for (let j = 0; j < rows; j++) {
        const y = j * cell + cell / 2;
        const fade = 1 - Math.pow(y / h, 1.6) * 0.9;
        for (let i = 0; i < cols; i++) {
          const x = i * cell + cell / 2;
          // blocky: sample the field on a coarse 4x4-cell lattice
          const bx = (Math.floor(i / 4) * 4 * cell) / w, by = (Math.floor(j / 4) * 4 * cell) / h;
          let v = 0;
          for (const s of seeds) {
            const cx = s.x + Math.sin(tt * 0.09 + s.p) * 0.18, cy = s.y + Math.cos(tt * 0.07 + s.p * 1.3) * 0.16;
            const d = Math.max(Math.abs(bx - cx) * (w / h > 1 ? 1 : 0.6), Math.abs(by - cy)) / s.s;
            v = Math.max(v, 1 - d);
          }
          // keep the center column clear for the headline
          const cx0 = w >= 1024 ? 0.3 : 0.5, cr = w >= 1024 ? 0.2 : 0.44;
          const center = Math.abs(x / w - cx0);
          v *= center < cr ? Math.pow(center / cr, w >= 1024 ? 1 : 2) * (w >= 1024 ? 0.5 : 0.35) : 1;
          v *= fade;
          // per-dot dither so edges break up like halftone
          const n = (Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1;
          if (v <= 0.04 || Math.abs(n) > v * 2.1) continue;
          const sz = v > 0.5 ? 4 : v > 0.25 ? 3 : 2;
          ctx.globalAlpha = Math.min(1, 0.5 + v);
          ctx.fillStyle = Math.abs(n) < 0.1 ? "#C9B79A" : "#F5A623";
          ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
        }
      }
      ctx.globalAlpha = 1;
    };
    const loop = (t: number) => {
      if (visible) draw(t);
      id = requestAnimationFrame(loop);
    };
    resize();
    if (still) draw(0);
    else id = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => { resize(); if (still) draw(0); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    return () => { cancelAnimationFrame(id); ro.disconnect(); io.disconnect(); };
  }, []);
  return <canvas ref={ref} aria-hidden className={`pointer-events-none ${className}`} />;
}
