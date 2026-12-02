import Link from "next/link";
import { fmtUsdc, isDemoHandle } from "@/lib/solana";
import { type ClaimView, type Phase, phaseCopy, phaseOf, timeLeft } from "@/lib/view";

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

export function Avatar({ handle, size = 32 }: { handle: string; size?: number }) {
  let h = 0;
  for (const ch of handle) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-[#161412]/10"
      style={{ width: size, height: size, fontSize: size * 0.42, background: `linear-gradient(135deg, hsl(${h} 70% 45%), hsl(${(h + 60) % 360} 70% 25%))` }}
    >
      {handle.replace(/^demo_/, "")[0]?.toUpperCase()}
    </span>
  );
}

export function ClaimCard({ claim, now }: { claim: ClaimView; now: number }) {
  const phase = phaseOf(claim, now);
  const unbacked = phase === "unbacked" || phase === "lapsed";
  const pct = claim.stake ? Math.round((claim.fadeTotal / claim.stake) * 100) : 0;
  return (
    <Link
      href={`/c/${claim.id}`}
      className="glass group relative block overflow-hidden rounded-3xl p-5 transition duration-300 hover:-translate-y-0.5 hover:border-[#161412]/15"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-[#1B5E2F]/0 blur-3xl transition duration-500 group-hover:bg-[#1B5E2F]/10" />
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-sm text-[#5C564E]">
          <Avatar handle={claim.handle} size={26} />
          <span className="truncate">@{claim.handle}</span>
          <DemoTag handle={claim.handle} />
        </span>
        <StatusPill phase={phase} />
      </div>
      <p className={`mt-4 text-lg font-medium leading-snug tracking-tight ${unbacked ? "text-[#5C564E] line-through decoration-rose-700/50" : "text-[#161412]"}`}>{claim.text}</p>
      {claim.price && (
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-sky-800/20 bg-sky-50 px-2 py-0.5 text-[11px] text-sky-900">
          <span className="h-1 w-1 rounded-full bg-sky-800" /> Settles via Pyth {claim.price.pair}
        </span>
      )}
      <div className="mt-5 flex items-end justify-between text-sm">
        <div>
          <div className="font-mono text-base text-[#161412]">{fmtUsdc(claim.stake)} <span className="text-[#161412]0">dUSDC</span></div>
          <div className="text-xs text-[#161412]0">{unbacked ? "never locked" : claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded` : "stake"}</div>
        </div>
        {!unbacked && <div className="text-right text-xs text-[#161412]0">{clockLine(claim, phase, now)}</div>}
      </div>
      {(phase === "backed" || phase === "settling") && (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#161412]/10">
          <div className="h-full rounded-full bg-gradient-to-r from-[#1B5E2F] to-[#C4A35A]" style={{ width: `${pct}%` }} />
        </div>
      )}
      {unbacked && (
        <span className="pointer-events-none absolute bottom-5 right-5 rotate-[-5deg] rounded-md border border-rose-800/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-rose-800">
          wouldn&apos;t back it
        </span>
      )}
    </Link>
  );
}
