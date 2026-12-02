"use client";

import Link from "next/link";
import { fmtUsdc, isDemoHandle } from "@/lib/solana";
import { avatarHue, avatarInitial, type XProfile } from "@/lib/xProfile";
import { type ClaimView, type Phase, phaseCopy, phaseOf, stanceOf, timeLeft, windowLeftPct } from "@/lib/view";

export function StatusPill({ phase }: { phase: Phase }) {
  const s = phaseCopy[phase];
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-medium ${s.tone}`}>{s.label}</span>;
}

export function DemoTag({ handle }: { handle: string }) {
  if (!isDemoHandle(handle)) return null;
  return <span className="rounded-md border border-amber-800/25 bg-amber-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-amber-900">demo</span>;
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
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-[#161412]/10"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, hsl(${h} 70% 45%), hsl(${(h + 60) % 360} 70% 25%))` }}
    >
      {avatarInitial(handle)}
    </span>
  );
}

export function Avatar({ handle, size = 32, image }: { handle: string; size?: number; image?: string | null }) {
  const src = !isDemoHandle(handle) && image ? image : null;
  if (!src) return <InitialsAvatar handle={handle} size={size} />;
  return (
    <span className="relative inline-flex shrink-0 overflow-hidden rounded-full ring-1 ring-[#161412]/10" style={{ width: size, height: size }}>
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
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-label="Verified" className="shrink-0 text-[#1B5E2F]">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="M5 8.2 7 10.2 11.2 5.8" stroke="#F4EEDD" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HandleLine({ handle, profile, size = "sm" }: { handle: string; profile?: XProfile | null; size?: "sm" | "md" }) {
  const name = !isDemoHandle(handle) ? profile?.name : null;
  const verified = !isDemoHandle(handle) && !!profile?.verified;
  return (
    <span className="min-w-0">
      <span className={`flex items-center gap-1.5 ${size === "md" ? "text-base" : "text-sm"}`}>
        <span className="truncate font-medium text-[#161412]">{name || `@${handle}`}</span>
        {verified && <VerifiedMark size={size === "md" ? 15 : 13} />}
        <DemoTag handle={handle} />
      </span>
      {name && <span className="block truncate text-xs text-[#5C564E]">@{handle}</span>}
    </span>
  );
}


/** Two-sided back/fade split, or a depleting window if the author hasn't backed yet. */
export function StanceBar({ claim, phase, now, large = false }: { claim: ClaimView; phase: Phase; now: number; large?: boolean }) {
  const unbacked = phase === "unbacked" || phase === "lapsed";
  if (unbacked) return null;
  if (phase === "waiting") {
    const left = windowLeftPct(claim.backBy, claim.createdAt, now);
    return (
      <div className={large ? "mt-6" : "mt-5"}>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className={`font-mono font-semibold tabular-nums text-[#161412] ${large ? "text-2xl" : "text-base"}`}>{timeLeft(claim.backBy, now)}</div>
            <div className="text-xs text-[#5C564E]">to back it</div>
          </div>
          <div className="font-mono text-xs text-[#5C564E]">{fmtUsdc(claim.stake)} dUSDC at stake</div>
        </div>
        <div className={`mt-2 overflow-hidden rounded-full bg-[#161412]/10 ${large ? "h-2" : "h-1.5"}`}>
          <div className="h-full rounded-full bg-[#1B5E2F]" style={{ width: `${left}%` }} />
        </div>
      </div>
    );
  }
  const { backPct, fadePct } = stanceOf(claim);
  return (
    <div className={large ? "mt-6" : "mt-5"}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className={`font-semibold tabular-nums text-[#1B5E2F] ${large ? "text-2xl" : "text-base"}`}>{backPct}%</div>
          <div className="text-xs text-[#5C564E]">backed · {fmtUsdc(claim.stake)} dUSDC</div>
        </div>
        <div className="text-right">
          <div className={`font-semibold tabular-nums text-rose-800 ${large ? "text-2xl" : "text-base"}`}>{fadePct}%</div>
          <div className="text-xs text-[#5C564E]">faded · {fmtUsdc(claim.fadeTotal)} dUSDC{claim.faders ? ` · ${claim.faders} ${claim.faders === 1 ? "person" : "people"}` : ""}</div>
        </div>
      </div>
      <div className={`mt-2 flex overflow-hidden rounded-full bg-[#161412]/10 ${large ? "h-2.5" : "h-2"}`}>
        <div className="h-full bg-[#1B5E2F]" style={{ width: `${backPct}%` }} />
        <div className="h-full bg-rose-800/80" style={{ width: `${fadePct}%` }} />
      </div>
      {large && (phase === "backed" || phase === "settling") && (
        <p className="mt-2 text-xs text-[#5C564E]">{clockLine(claim, phase, now)}{claim.faders ? ` · ${claim.faders} ${claim.faders === 1 ? "person" : "people"} faded` : ""}</p>
      )}
    </div>
  );
}

export function ClaimCard({ claim, now, profile }: { claim: ClaimView; now: number; profile?: XProfile | null }) {
  const phase = phaseOf(claim, now);
  const unbacked = phase === "unbacked" || phase === "lapsed";
  return (
    <Link
      href={`/c/${claim.id}`}
      className="glass group relative block overflow-hidden rounded-3xl p-5 transition duration-300 hover:-translate-y-0.5 hover:border-[#161412]/15"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-[#1B5E2F]/0 blur-3xl transition duration-500 group-hover:bg-[#1B5E2F]/10" />
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-sm text-[#5C564E]">
          <Avatar handle={claim.handle} size={26} image={profile?.image} />
          <HandleLine handle={claim.handle} profile={profile} />
        </span>
        <StatusPill phase={phase} />
      </div>
      <p className={`mt-4 text-lg font-medium leading-snug tracking-tight ${unbacked ? "text-[#5C564E] line-through decoration-rose-700/50" : "text-[#161412]"}`}>{claim.text}</p>
      {claim.price && (
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-sky-800/20 bg-sky-50 px-2 py-0.5 text-[11px] text-sky-900">
          <span className="h-1 w-1 rounded-full bg-sky-800" /> Settles via Pyth {claim.price.pair}
        </span>
      )}
      {!unbacked && <StanceBar claim={claim} phase={phase} now={now} />}
      {unbacked && (
        <div className="mt-5 pr-28 font-mono text-sm text-[#5C564E]">{fmtUsdc(claim.stake)} dUSDC never locked</div>
      )}
      {unbacked && (
        <span className="pointer-events-none absolute bottom-5 right-5 rotate-[-5deg] rounded-md border border-rose-800/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-rose-800">
          wouldn&apos;t back it
        </span>
      )}
    </Link>
  );
}
