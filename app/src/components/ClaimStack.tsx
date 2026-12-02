"use client";

import { useEffect, useRef, useState } from "react";

const steps = [
  { k: "01", label: "The take", title: "A take goes on the record", body: "Paste a post or the words. Claim drafts what was said, by when, and how it settles. The quote, the author and the source are fixed." },
  { k: "02", label: "24h back window", title: "One day to back it", body: "The author locks a stake behind their words, or their profile says they wouldn't back it. Permanently. Once it's backed, anyone can fade it." },
  { k: "03", label: "Settlement", title: "Nobody picks the winner", body: "Price calls settle from Pyth inside the program at the deadline. Funds sit with the program, not with us, and pay out the moment it's settled." },
];

/** Iso transform shared by every layer; the vertical offset is driven by --p (0..1). */
const ISO = "rotateX(58deg) rotateZ(-42deg)";

function Layer({ i, children, edge, face }: { i: number; children: React.ReactNode; edge: string; face: string }) {
  // i = 0 top, 2 bottom. Collapsed gap 14px, expanded gap var(--gap).
  return (
    <div
      className="absolute left-1/2 top-1/2 h-[var(--s)] w-[var(--s)] will-change-transform"
      style={{
        transform: `translate(-50%, -50%) translateY(calc((${i} - 1) * (14px + (var(--gap) - 14px) * var(--p)))) ${ISO}`,
        zIndex: 10 - i,
      }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-[28px] border" style={{ background: face, borderColor: edge, boxShadow: `0 10px 0 ${edge}, 0 30px 40px -20px rgba(72,60,20,0.35)` }}>
        {children}
      </div>
    </div>
  );
}

export function ClaimStack() {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = section.current, st = stage.current;
    if (!el || !st) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      st.style.setProperty("--p", "1");
      return;
    }
    let raf = 0, last = -1;
    const tick = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
      // separate over the first 55%, then hold while the steps read through
      const sep = Math.min(1, p / 0.55);
      const eased = 1 - Math.pow(1 - sep, 3);
      st.style.setProperty("--p", eased.toFixed(4));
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
                <div className="font-mono text-xs uppercase tracking-[0.16em] text-gold-fg">{s.k} · {s.label}</div>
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

          <div
            ref={stage}
            className="relative order-1 h-[52svh] min-h-[340px] [--gap:84px] [--p:0] [--s:210px] sm:[--gap:110px] sm:[--s:280px] md:order-2 md:h-[640px] md:[--gap:150px] md:[--s:340px]"
          >
            {/* Bottom: settlement, dot rain */}
            <Layer i={2} edge="#4A5A12" face="#FFF7EC">
              <div className="absolute inset-0 opacity-90 [background-image:radial-gradient(#E0A23A_1.1px,transparent_1.4px)] [background-size:12px_12px] [mask-image:linear-gradient(135deg,transparent_10%,#000_60%)]" />
              <div className="absolute inset-5 rounded-[18px] border border-dashed border-[#4A5A12]/35" />
            </Layer>
            {/* Middle: the 24h window, a drafting grid and a ring */}
            <Layer i={1} edge="#B9A27E" face="#F4EBDD">
              <div className="panel absolute inset-0" />
              <div className="absolute left-1/2 top-1/2 h-[46%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: "conic-gradient(#5A7015 0 calc(var(--p) * 300deg), #E6D9C3 0)" }}>
                <div className="absolute inset-[14%] rounded-full bg-[#F4EBDD]" />
              </div>
              {[0, 1, 2, 3].map((n) => (
                <div key={n} className="absolute h-[16%] w-[22%] rounded-lg border border-[#B9A27E]/60 bg-white/80" style={{ left: `${8 + (n % 2) * 66}%`, top: `${8 + Math.floor(n / 2) * 70}%` }} />
              ))}
            </Layer>
            {/* Top: the take, a quote card with the amber stake tab */}
            <Layer i={0} edge="#DAA038" face="#FFFFFF">
              <div className="absolute left-[10%] top-[12%] font-serif text-[9rem] leading-[0.8] text-gold/80 italic">“</div>
              {[0, 1, 2].map((n) => (
                <div key={n} className="absolute left-[12%] h-[7%] rounded-full bg-[#EFE2CC]" style={{ top: `${42 + n * 13}%`, width: `${[72, 60, 44][n]}%` }} />
              ))}
              <div className="absolute right-[10%] top-[12%] h-[18%] w-[18%] rounded-[30%] bg-amber" />
            </Layer>

            {/* Leader-line labels, fade in as the layers part */}
            {steps.map((s, n) => (
              <div
                key={s.k}
                className="pointer-events-none absolute z-20 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-gold-fg transition-opacity duration-300 sm:text-[11px]"
                style={{
                  top: `calc(50% + (${n} - 1) * (14px + (var(--gap) - 14px) * var(--p)))`,
                  [n === 1 ? "left" : "right"]: "0",
                  opacity: `calc(var(--p) * 1.4 - 0.3)`,
                  flexDirection: n === 1 ? "row" : "row-reverse",
                }}
              >
                <span className={`rounded-md bg-white/95 px-1.5 py-0.5 shadow-sm ${n === active ? "text-foreground" : ""}`}>{s.label}</span>
                <span className="h-px w-8 bg-gold/60 sm:w-14" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
