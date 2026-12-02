// Small animated primitives, CSS-only where possible so pages stay fast on phones.
// Patterns adapted from Magic UI (Border Beam, Animated Shiny Text, Marquee, Number Ticker, Bento Grid)
// and Aceternity UI (Spotlight), both MIT.
import type { CSSProperties, ReactNode } from "react";

/** A short beam of light travelling around the parent's border (parent needs `relative` + rounded corners). */
export function BorderBeam({ size = 120, duration = 8, delay = 0, from = "#1B5E2F", to = "#C4A35A" }: { size?: number; duration?: number; delay?: number; from?: string; to?: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent [mask-clip:padding-box,border-box] [mask-composite:intersect] [mask-image:linear-gradient(transparent,transparent),linear-gradient(#000,#000)]"
    >
      <div
        className="absolute aspect-square animate-beam"
        style={{
          width: size,
          offsetPath: "rect(0 auto auto 0 round 24px)",
          background: `linear-gradient(to left, ${from}, ${to}, transparent)`,
          animationDelay: `-${delay}s`,
          "--beam-duration": `${duration}s`,
        } as CSSProperties}
      />
    </div>
  );
}

/** Text with a light sweep across it. */
export function ShinyText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`animate-shine bg-clip-text text-transparent ${className}`}
      style={{ backgroundImage: "linear-gradient(110deg, #5C564E 35%, #1B5E2F 50%, #5C564E 65%)", backgroundSize: "200% 100%" }}
    >
      {children}
    </span>
  );
}

/** Accent gradient text. */
export function GradientText({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`bg-gradient-to-r from-[#1B5E2F] via-[#0F6B4A] to-[#0F5132] bg-clip-text text-transparent ${className}`}>{children}</span>;
}

/** Soft spotlight cone from the top-left, fades in once. */
export function Spotlight({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden className={`pointer-events-none absolute left-1/2 top-0 z-0 h-[140%] w-[160%] animate-spotlight opacity-0 lg:w-[90%] ${className}`} viewBox="0 0 3787 2842" fill="none">
      <g filter="url(#spot)">
        <ellipse cx="1924.71" cy="273.501" rx="1924.71" ry="273.501" transform="matrix(-0.822377 -0.568943 -0.568943 0.822377 3631.88 2291.09)" fill="#C4A35A" fillOpacity="0.35" />
      </g>
      <defs>
        <filter id="spot" x="0.86" y="0.84" width="3785.16" height="2840.26" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="151" />
        </filter>
      </defs>
    </svg>
  );
}

/** Slow-moving aurora glow. */
export function Aurora({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className="absolute -top-1/3 left-1/2 h-[520px] w-[900px] -translate-x-1/2 animate-aurora rounded-full opacity-40 blur-[110px]"
        style={{ background: "conic-gradient(from 90deg, #1B5E2F33, #C4A35A44, #1B5E2F22, #C4A35A33)" }} />
    </div>
  );
}

/** Infinite horizontal scroller; children are rendered twice. */
export function Marquee({ children, duration = 40 }: { children: ReactNode; duration?: number }) {
  return (
    <div className="group relative flex overflow-hidden [--gap:1rem] [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)]" style={{ "--duration": `${duration}s` } as CSSProperties}>
      {[0, 1].map((i) => (
        <div key={i} aria-hidden={i === 1} className="flex shrink-0 animate-marquee gap-[var(--gap)] pr-[var(--gap)] group-hover:[animation-play-state:paused]">
          {children}
        </div>
      ))}
    </div>
  );
}
