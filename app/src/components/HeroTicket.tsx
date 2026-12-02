"use client";

// Hero piece: a timeline post gets tagged, turns into a claim ticket, and is stamped once the author backs it.
// Illustration only, using the DEMO seed claim. Static final frame under prefers-reduced-motion.
import { useEffect, useRef, useState } from "react";

const STEPS = [2600, 1500, 3000, 4900]; // post, tagged, ticket, stamped (12s loop, matches the line field)

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function HeroTicket() {
  const root = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState(0);
  const [tick, setTick] = useState(0);
  const [live, setLive] = useState(true);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      const id = window.setTimeout(() => { setPhase(3); setLive(false); }, 0);
      return () => window.clearTimeout(id);
    }
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.1 });
    io.observe(el);
    let p = 0;
    let t: number;
    const next = () => {
      t = window.setTimeout(() => {
        if (visible) { p = (p + 1) % STEPS.length; setPhase(p); }
        next();
      }, STEPS[p]);
    };
    next();
    const clock = window.setInterval(() => { if (visible) setTick((x) => x + 1); }, 1000);
    return () => { window.clearTimeout(t); window.clearInterval(clock); io.disconnect(); };
  }, []);

  const left = 24 * 3600 - 1 - (live ? tick % 3600 : 0) - 42;
  const clock = `${pad(Math.floor(left / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
  const ticket = phase >= 2;
  const ease = "transition-all duration-700 ease-[cubic-bezier(.2,.8,.2,1)]";

  return (
    <div ref={root} className="relative mx-auto min-h-[25.5rem] w-full max-w-[27.5rem] select-none [perspective:1400px] sm:min-h-[26rem]" aria-label="Example: a post becomes a claim and gets backed (demo)">
      <div className="relative">
      {/* ghost cards behind, like a stack of tickets */}
      <div aria-hidden className={`absolute inset-x-6 top-6 bottom-0 rounded-[1.75rem] border border-border bg-tan/70 ${ease} ${ticket ? "translate-y-5 rotate-[5deg]" : "translate-y-2 rotate-[2deg]"}`} />
      <div aria-hidden className={`absolute inset-x-3 top-3 bottom-0 rounded-[1.75rem] border border-border bg-sand ${ease} ${ticket ? "translate-y-2.5 rotate-[2.5deg]" : "translate-y-1 rotate-1"}`} />

      <div
        className={`relative overflow-hidden rounded-[1.75rem] border bg-white shadow-[0_40px_80px_-40px_rgba(74,90,18,0.45)] ${ease} ${
          ticket ? "-rotate-[2deg] border-gold/60" : "rotate-0 border-border"
        } ${phase === 3 ? "animate-[thud_.45s_ease-out]" : ""}`}
      >
        {/* ticket header */}
        <div className={`grid ${ease} ${ticket ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="overflow-hidden">
            <div className="flex items-center justify-between bg-primary px-6 py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white/80">
              <span>Claim #15</span>
              <span className="rounded-md bg-white/15 px-1.5 py-0.5">Demo</span>
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#5B77E8,#1B33A6)] font-medium text-white">F</span>
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-2 text-[15px] font-semibold">
                demo_frank <span className="rounded border border-gold/50 bg-tag px-1 font-mono text-[9px] tracking-[0.12em] text-gold-fg">DEMO</span>
              </div>
              <div className="text-[13px] text-muted">@demo_frank · {ticket ? "said" : "2m"}</div>
            </div>
            <svg aria-hidden viewBox="0 0 24 24" className={`ml-auto h-4 w-4 fill-foreground ${ease} ${ticket ? "opacity-0" : "opacity-80"}`}><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.9-6.4L6.3 22H3.2l7.3-8.3L1 2h6.3l4.4 5.9L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" /></svg>
          </div>

          {/* the take: plain post text, then set as a quote */}
          <div className="relative mt-4 min-h-[4.6rem]">
            <p className={`text-[17px] leading-snug ${ease} ${ticket ? "-translate-y-1 opacity-0 blur-sm" : "opacity-100"}`}>
              SOL is above $100 on Dec 31. Not even close. Screenshot this.
            </p>
            <p className={`absolute inset-0 font-serif text-[2rem] leading-[1.02] tracking-[-0.01em] ${ease} ${ticket ? "opacity-100" : "translate-y-2 opacity-0 blur-sm"}`}>
              <span className="text-gold">&ldquo;</span>SOL is above $100 on Dec&nbsp;31, 2026 (UTC).<span className="text-gold">&rdquo;</span>
            </p>
          </div>

          {/* tag reply */}
          <div className={`grid ${ease} ${phase === 1 ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="overflow-hidden">
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-cream px-3 py-2.5 text-[14px]">
                <span className="text-muted">↳</span>
                <span className="font-semibold text-primary">@claimonsol</span>
                <span className="text-muted">put this on the record</span>
                <span className="ml-auto h-2 w-2 animate-twinkle rounded-full bg-primary" />
              </div>
            </div>
          </div>

          {/* ticket body */}
          <div className={`grid ${ease} ${ticket ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
            <div className="overflow-hidden">
              <div className="relative my-5">
                <div className="border-t-2 border-dashed border-border" />
                <span className="absolute -left-9 -top-3 h-6 w-6 rounded-full border border-gold/60 bg-cream" />
                <span className="absolute -right-9 -top-3 h-6 w-6 rounded-full border border-gold/60 bg-cream" />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 font-mono text-[12px]">
                <div><dt className="uppercase tracking-[0.14em] text-gold-fg">Settles by</dt><dd className="mt-1 text-foreground">Pyth SOL/USD</dd></div>
                <div><dt className="uppercase tracking-[0.14em] text-gold-fg">Back window</dt><dd className="mt-1 tabular-nums text-foreground">{phase === 3 ? "closed" : clock}</dd></div>
              </dl>
              <div className="mt-5">
                <div className="flex justify-between font-mono text-[12px]"><span className="text-muted">author&apos;s stake</span><span className="tabular-nums">{phase === 3 ? "40" : "0"} dUSDC</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand">
                  <div className={`h-full rounded-full bg-[linear-gradient(90deg,#5B77E8,#2340C8)] transition-[width] duration-[900ms] ease-out ${phase === 3 ? "w-full" : "w-[6%]"}`} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* stamp */}
        <div
          aria-hidden={phase !== 3}
          className={`pointer-events-none absolute right-5 top-[5.4rem] rounded-xl border-[3px] border-primary bg-[#EEF1FD]/70 px-3.5 py-1.5 font-mono text-[17px] font-bold uppercase tracking-[0.18em] text-primary mix-blend-multiply ${
            phase === 3 ? "rotate-[-11deg] scale-100 opacity-90 transition-all duration-200 ease-[cubic-bezier(.3,1.6,.5,1)]" : "rotate-[-20deg] scale-[2.4] opacity-0"
          }`}
        >
          Backed
        </div>
      </div>
      </div>

      {/* leader labels */}
      <div aria-hidden className="pointer-events-none absolute -left-2 top-[38%] hidden -translate-x-full items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted xl:flex">
        <span className={ease + (phase >= 1 ? " text-foreground" : "")}>the take</span><span className="h-px w-10 bg-border" />
      </div>
      <div aria-hidden className={`pointer-events-none absolute -right-2 bottom-[22%] hidden translate-x-full items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] xl:flex ${ease} ${ticket ? "opacity-100" : "opacity-0"}`}>
        <span className="h-px w-10 bg-border" /><span className={phase === 3 ? "text-primary" : "text-muted"}>{phase === 3 ? "backed" : "24h to back it"}</span>
      </div>
    </div>
  );
}
