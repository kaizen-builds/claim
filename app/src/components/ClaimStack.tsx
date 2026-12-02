"use client";

import { useEffect, useRef, useState } from "react";

const steps = [
  { k: "01", label: "The take", title: "A take goes on the record", body: "Paste a post or the words. Claim drafts what was said, by when, and how it settles. The quote, the author and the source are fixed." },
  { k: "02", label: "24h back window", title: "One day to back it", body: "The author locks a stake behind their words, or their profile says they wouldn't back it. Permanently. Once it's backed, anyone can fade it." },
  { k: "03", label: "Settlement", title: "Nobody picks the winner", body: "Price calls settle from Pyth inside the program at the deadline. Funds sit with the program, not with us, and pay out the moment it's settled." },
];

const N = 81;
const FLAT_Y = 94;
const WIGGLE = Array.from({ length: N }, (_, i) => 118 + 36 * Math.sin(i * 0.145 + 0.5) + 13 * Math.sin(i * 0.465 + 1.2) - (i / N) * 10);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const pathAt = (snap: number) => WIGGLE.map((y, i) => `${i ? "L" : "M"}${i * 5} ${(y + (FLAT_Y - y) * snap).toFixed(1)}`).join(" ");

export function ClaimStack() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const line = useRef<SVGPathElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = section.current, st = stage.current, ln = line.current;
    if (!el || !st || !ln) return;
    const apply = (p: number) => {
      const snap = clamp((p - 0.72) / 0.18);
      const e = 1 - Math.pow(1 - snap, 3);
      st.style.setProperty("--draw", clamp((p - 0.04) / 0.62).toFixed(4));
      st.style.setProperty("--win", clamp((p - 0.34) / 0.3).toFixed(4));
      st.style.setProperty("--snap", e.toFixed(4));
      ln.setAttribute("d", pathAt(e));
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply(1);
      return;
    }
    let raf = 0, last = -1;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = clamp(-r.top / Math.max(1, total));
      apply(p);
      const a = p < 0.36 ? 0 : p < 0.7 ? 1 : 2;
      if (a !== last) { last = a; setActive(a); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section ref={section} className="relative h-[230vh] motion-reduce:h-auto md:h-[260vh]">
      <div className="sticky top-0 flex h-[100svh] items-center motion-reduce:static motion-reduce:h-auto motion-reduce:py-20">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-2 px-5 sm:px-8 md:grid-cols-[0.9fr_1.1fr] md:gap-10">
          <ol className="relative order-2 md:order-1">
            {steps.map((s, n) => (
              <li
                key={s.k}
                className={`transition-all duration-500 max-md:absolute max-md:inset-x-0 max-md:top-0 md:py-5 ${
                  n === active ? "opacity-100 max-md:translate-y-0" : "md:opacity-30 max-md:pointer-events-none max-md:translate-y-3 max-md:opacity-0"
                } ${n > 0 ? "md:border-t md:border-border" : ""}`}
              >
                <div className="font-mono text-xs uppercase tracking-[0.16em] text-primary">{s.k} · {s.label}</div>
                <h3 className="display mt-3 text-[1.75rem] sm:text-[2.4rem]">{s.title}</h3>
                <p className={`mt-3 max-w-md text-[16px] leading-relaxed text-muted transition-all duration-500 sm:text-[17px] ${n === active ? "md:max-h-40 md:opacity-100" : "md:max-h-0 md:overflow-hidden md:opacity-0"}`}>{s.body}</p>
              </li>
            ))}
            <li aria-hidden className="invisible md:hidden">
              <div className="font-mono text-xs">x</div>
              <h3 className="display mt-3 text-[1.75rem]">One day to back it</h3>
              <p className="mt-3 text-[16px] leading-relaxed">{steps[1].body}</p>
            </li>
          </ol>

          <div ref={stage} className="relative order-1 [--draw:0] [--snap:0] [--win:0] md:order-2">
            <div className="relative overflow-hidden rounded-[1.5rem] border border-border bg-white p-5 shadow-[0_40px_80px_-50px_rgba(35,64,200,0.35)] sm:p-7">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-gold-fg sm:text-[11px]">
                <span>Claim #15</span>
                <span className="rounded border border-gold/50 bg-tag px-1.5 py-0.5">Demo · illustration</span>
              </div>
              <p className="mt-4 font-serif text-[1.55rem] leading-[1.05] sm:text-[2rem]">
                <span className="text-primary">&ldquo;</span>SOL is above $100 on Dec&nbsp;31, 2026 (UTC).<span className="text-primary">&rdquo;</span>
              </p>
              <svg viewBox="0 0 400 190" className="mt-5 w-full overflow-visible" role="img" aria-label="A price line drawing across the window, then snapping to a straight settled line">
                {[30, 70, 110, 150].map((y) => <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="#E2DCCF" strokeWidth="1" />)}
                <rect x="0" y="0" height="190" fill="#2340C8" fillOpacity="0.07" style={{ width: "calc(var(--win) * 150px)" }} />
                <line x1="150" x2="150" y1="0" y2="190" stroke="#2340C8" strokeWidth="1" strokeDasharray="3 4" style={{ opacity: "var(--win)" }} />
                <line x1="0" x2="400" y1="110" y2="110" stroke="#0C0D14" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="5 5" />
                <text x="2" y="104" className="fill-muted font-mono" fontSize="9" letterSpacing="1.2">$100</text>
                <text x="154" y="14" className="fill-primary font-mono" fontSize="9" letterSpacing="1.2" style={{ opacity: "var(--win)" }}>24H BACK WINDOW ENDS</text>
                <path ref={line} d={pathAt(0)} fill="none" stroke="#0C0D14" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: "calc(1 - var(--draw))" }} />
                <path d={`M0 ${FLAT_Y} H400`} fill="none" stroke="#2340C8" strokeWidth="2.5" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: 1, strokeDashoffset: "calc(1 - var(--snap))" }} />
                <text x="398" y="82" textAnchor="end" className="fill-primary font-mono" fontSize="10" letterSpacing="1.6" style={{ opacity: "var(--snap)" }}>SETTLED</text>
              </svg>
              <div className="mt-5 grid grid-cols-3 gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-muted sm:text-[11px]">
                {steps.map((s, n) => (
                  <div key={s.k} className={`border-t-2 pt-2 transition-colors duration-500 ${n <= active ? "border-primary text-foreground" : "border-border"}`}>{s.k} {s.label}</div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between font-mono text-[12px]">
                <span className="text-muted">author&apos;s stake</span>
                <span className="tabular-nums">40 dUSDC</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full origin-left rounded-full bg-primary" style={{ transform: "scaleX(var(--win))" }} /></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
