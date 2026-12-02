import Link from "next/link";
import { fmtUsdc, isDemoHandle } from "@/lib/solana";
import { type ClaimView, type Phase, phaseCopy, phaseOf, timeLeft } from "@/lib/view";

export function StatusPill({ phase }: { phase: Phase }) {
  const s = phaseCopy[phase];
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${s.tone}`}>{s.label}</span>;
}

export function DemoTag({ handle }: { handle: string }) {
  if (!isDemoHandle(handle)) return null;
  return <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-amber-800">demo</span>;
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

export function ClaimCard({ claim, now }: { claim: ClaimView; now: number }) {
  const phase = phaseOf(claim, now);
  const unbacked = phase === "unbacked" || phase === "lapsed";
  return (
    <Link
      href={`/c/${claim.id}`}
      className="group relative block rounded-3xl border border-stone-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-[0_12px_40px_-20px_rgba(0,0,0,0.35)]"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm text-stone-500">
          @{claim.handle} <DemoTag handle={claim.handle} />
          {claim.price && <span className="rounded-full border border-sky-200 px-2 py-0.5 text-xs text-sky-800">Pyth {claim.price.pair}</span>}
        </span>
        <StatusPill phase={phase} />
      </div>
      <p className={`font-serif mt-4 text-2xl leading-snug ${unbacked ? "text-stone-400" : "text-stone-900"}`}>“{claim.text}”</p>
      <div className="mt-6 flex items-end justify-between text-sm">
        <div>
          <div className="font-mono text-stone-900">{fmtUsdc(claim.stake)} dUSDC</div>
          <div className="text-stone-500">{unbacked ? "never locked" : claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded` : "stake"}</div>
        </div>
        {!unbacked && <div className="text-right text-stone-500">{clockLine(claim, phase, now)}</div>}
      </div>
      {unbacked && (
        <span className="pointer-events-none absolute bottom-7 right-6 rotate-[-6deg] rounded-md border-2 border-rose-500 px-3 py-1 font-mono text-sm uppercase tracking-widest text-rose-600 opacity-90">
          wouldn&apos;t back it
        </span>
      )}
    </Link>
  );
}
