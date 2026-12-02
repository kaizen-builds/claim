"use client";

import Link from "next/link";
import { fmtUsdc, isDemoHandle } from "@/lib/solana";
import { avatarHue, avatarInitial, type XProfile } from "@/lib/xProfile";
import { type ClaimView, type Phase, type Rep, isDemoTiming, phaseCopy, phaseOf, repLine, stanceOf, timeLeft, windowLeftPct } from "@/lib/view";

export function StatusPill({ phase }: { phase: Phase }) {
  const s = phaseCopy[phase];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[12px] font-medium ${s.tone}`}>{s.label}</span>;
}

/** Reputation badge for the author line: "7 backed, 3 ducked" (+ hit rate after 5 settled). */
export function RepBadge({ rep }: { rep?: Rep | null }) {
  if (!rep || rep.backed + rep.ducked === 0) return null;
  const tone = rep.ducked > rep.backed ? "border-no/40 text-no-fg" : "border-yes/30 text-yes-fg";
  return (
    <span title="From on-chain claims: backed vs ducked, hit rate after 5 settled" className={`inline-flex shrink-0 items-center rounded-md border bg-white/70 px-1.5 py-0.5 font-mono text-[10px] tracking-tight ${tone}`}>
      {repLine(rep)}
    </span>
  );
}

export function DemoTimingTag({ claim }: { claim: ClaimView }) {
  if (!isDemoTiming(claim)) return null;
  return <span className="rounded-md bg-primary/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-primary">demo timing</span>;
}

export function DemoTag({ handle }: { handle: string }) {
  if (!isDemoHandle(handle)) return null;
  return <span className="rounded-md border border-gold/45 bg-tag px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-gold-fg">demo</span>;
}

export function clockLine(c: ClaimView, phase: Phase, now: number) {
  switch (phase) {
    case "waiting":
      return `${timeLeft(c.backBy, now)} to back it`;
    case "backed":
      return `${timeLeft(c.resolvesAt, now)} left`;
    case "settling":
      return "Deadline passed";
    case "lapsed":
    case "unbacked":
      return "Window closed";
    default:
      return "Settled";
  }
}

export function InitialsAvatar({ handle, size = 32 }: { handle: string; size?: number }) {
  const h = avatarHue(handle);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-black/10"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, hsl(${h} 60% 46%), hsl(${(h + 30) % 360} 60% 26%))` }}
    >
      {avatarInitial(handle)}
    </span>
  );
}

export function Avatar({ handle, size = 32, image }: { handle: string; size?: number; image?: string | null }) {
  const src = !isDemoHandle(handle) && image ? image : null;
  if (!src) return <InitialsAvatar handle={handle} size={size} />;
  return (
    <span className="relative inline-flex shrink-0 overflow-hidden rounded-full ring-1 ring-black/10" style={{ width: size, height: size }}>
      {/* third-party hosts vary; a plain img plus initials fallback is more reliable than a remotePatterns allow-list */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-cover"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
          const sib = e.currentTarget.nextElementSibling;
          if (sib) (sib as HTMLElement).style.display = "flex";
        }}
      />
      <span className="hidden h-full w-full">
        <InitialsAvatar handle={handle} size={size} />
      </span>
    </span>
  );
}

export function VerifiedMark({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-label="Verified" className="shrink-0 text-yes">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M5 8.2 7 10.2 11.2 5.8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HandleLine({ handle, profile, size = "sm", inverted = false, rep }: { handle: string; profile?: XProfile | null; size?: "sm" | "md"; inverted?: boolean; rep?: Rep | null }) {
  const name = !isDemoHandle(handle) ? profile?.name : null;
  const verified = !isDemoHandle(handle) && !!profile?.verified;
  return (
    <span className="min-w-0">
      <span className={`flex items-center gap-1.5 ${size === "md" ? "text-base" : "text-sm"}`}>
        <span className={`truncate font-medium ${inverted ? "text-white" : "text-foreground"}`}>{name || `@${handle}`}</span>
        {verified && <VerifiedMark size={size === "md" ? 15 : 13} />}
        <DemoTag handle={handle} />
      </span>
      {name && <span className={`block truncate text-xs ${inverted ? "text-white/55" : "text-muted"}`}>@{handle}</span>}
      {rep && <span className="mt-1 block"><RepBadge rep={rep} /></span>}
    </span>
  );
}


/** Two-sided back/fade split, or a depleting window if the author hasn't backed yet. */
export function StanceBar({ claim, phase, now, large = false, odds = null }: { claim: ClaimView; phase: Phase; now: number; large?: boolean; odds?: number | null }) {
  const unbacked = phase === "unbacked" || phase === "lapsed";
  if (unbacked) return null;
  if (phase === "waiting") {
    const left = windowLeftPct(claim.backBy, claim.createdAt, now);
    return (
      <div className={large ? "mt-6" : "mt-5"}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className={`font-mono font-semibold tabular-nums text-foreground ${large ? "text-2xl" : "text-base"}`}>{timeLeft(claim.backBy, now)}</div>
            <div className="flex items-center gap-1.5 text-xs text-muted">to back it <DemoTimingTag claim={claim} /></div>
          </div>
          <div className="font-mono text-xs text-muted">{fmtUsdc(claim.stake)} dUSDC at stake</div>
        </div>
        <div className={`mt-2 overflow-hidden rounded-full bg-muted-bg ${large ? "h-2" : "h-1.5"}`}>
          <div className="h-full rounded-full bg-yes" style={{ width: `${left}%` }} />
        </div>
      </div>
    );
  }
  if (odds !== null && odds !== undefined) {
    const y = Math.round(odds * 100);
    return (
      <div className={large ? "mt-6" : "mt-5"}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className={`font-semibold tabular-nums text-yes-fg ${large ? "text-2xl" : "text-base"}`}>{y}%</div>
            <div className="text-xs text-muted">say they&apos;re right</div>
          </div>
          <div className="text-right">
            <div className={`font-semibold tabular-nums text-no-fg ${large ? "text-2xl" : "text-base"}`}>{100 - y}%</div>
            <div className="text-xs text-muted">say they&apos;re wrong</div>
          </div>
        </div>
        <div className={`mt-2 flex overflow-hidden rounded-full bg-muted-bg ${large ? "h-2.5" : "h-2"}`}>
          <div className="h-full bg-yes" style={{ width: `${y}%` }} />
          <div className="h-full bg-no" style={{ width: `${100 - y}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">pm-AMM odds · {clockLine(claim, phase, now)} · {fmtUsdc(claim.stake)} dUSDC bond</p>
      </div>
    );
  }
  const { backPct, fadePct } = stanceOf(claim);
  return (
    <div className={large ? "mt-6" : "mt-5"}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className={`font-semibold tabular-nums text-yes-fg ${large ? "text-2xl" : "text-base"}`}>{backPct}%</div>
          <div className="text-xs text-muted">backed · {fmtUsdc(claim.stake)} dUSDC</div>
        </div>
        <div className="text-right">
          <div className={`font-semibold tabular-nums text-no-fg ${large ? "text-2xl" : "text-base"}`}>{fadePct}%</div>
          <div className="text-xs text-muted">faded · {fmtUsdc(claim.fadeTotal)} dUSDC{claim.faders ? ` · ${claim.faders} ${claim.faders === 1 ? "person" : "people"}` : ""}</div>
        </div>
      </div>
      <div className={`mt-2 flex overflow-hidden rounded-full bg-muted-bg ${large ? "h-2.5" : "h-2"}`}>
        <div className="h-full bg-yes" style={{ width: `${backPct}%` }} />
        <div className="h-full bg-no" style={{ width: `${fadePct}%` }} />
      </div>
      {large && (phase === "backed" || phase === "settling") && (
        <p className="mt-2 text-xs text-muted">{clockLine(claim, phase, now)}{claim.faders ? ` · ${claim.faders} ${claim.faders === 1 ? "person" : "people"} faded` : ""}</p>
      )}
    </div>
  );
}

export function ClaimCard({ claim, now, profile, rep, odds = null }: { claim: ClaimView; now: number; profile?: XProfile | null; rep?: Rep | null; odds?: number | null }) {
  const phase = phaseOf(claim, now);
  const unbacked = phase === "unbacked" || phase === "lapsed";
  return (
    <Link
      href={`/c/${claim.id}`}
      className="glass group relative block overflow-hidden rounded-[1.75rem] p-6 transition duration-300 hover:-translate-y-0.5 hover:border-gold/50"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
          <Avatar handle={claim.handle} size={26} image={profile?.image} />
          <HandleLine handle={claim.handle} profile={profile} rep={rep} />
        </span>
        <StatusPill phase={phase} />
      </div>
      <p className={`mt-5 font-serif text-[1.6rem] font-normal leading-[1.1] tracking-[-0.01em] ${unbacked ? "text-muted line-through decoration-no/50" : "text-foreground"}`}>{claim.text}</p>
      {claim.price && (
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-tag px-2.5 py-0.5 font-mono text-[11px] text-gold-fg">
          <span className="h-1 w-1 rounded-full bg-primary" /> Settles via Pyth {claim.price.pair}
        </span>
      )}
      {!unbacked && <StanceBar claim={claim} phase={phase} now={now} odds={odds} />}
      {unbacked && (
        <div className="mt-5 pr-28 font-mono text-sm text-muted">{fmtUsdc(claim.stake)} dUSDC never locked</div>
      )}
      {unbacked && (
        <span className="pointer-events-none absolute bottom-5 right-5 rotate-[-5deg] rounded-md border border-no/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-no-fg">
          wouldn&apos;t back it
        </span>
      )}
    </Link>
  );
}
