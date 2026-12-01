import Link from "next/link";
import { DemoClaim, statusCopy } from "@/lib/demo";

export function StatusPill({ status }: { status: DemoClaim["status"] }) {
  const s = statusCopy[status];
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${s.tone}`}>
      {s.label}
    </span>
  );
}

export function ClaimCard({ claim }: { claim: DemoClaim }) {
  const unbacked = claim.status === "unbacked";
  return (
    <Link
      href={`/c/${claim.id}`}
      className="group relative block rounded-3xl border border-stone-200 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-[0_12px_40px_-20px_rgba(0,0,0,0.35)]"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm text-stone-500">@{claim.handle}</span>
        <StatusPill status={claim.status} />
      </div>
      <p className={`font-serif mt-4 text-2xl leading-snug ${unbacked ? "text-stone-400" : "text-stone-900"}`}>
        “{claim.text}”
      </p>
      <div className="mt-6 flex items-end justify-between text-sm">
        <div>
          <div className="font-mono text-stone-900">{claim.stake} dUSDC</div>
          <div className="text-stone-500">{unbacked ? "never locked" : "stake"}</div>
        </div>
        {!unbacked && <div className="text-right text-stone-500">{claim.timeLabel}</div>}
      </div>
      {unbacked && (
        <span className="pointer-events-none absolute bottom-7 right-6 rotate-[-6deg] rounded-md border-2 border-rose-500 px-3 py-1 font-mono text-sm uppercase tracking-widest text-rose-600 opacity-90">
          wouldn&apos;t back it
        </span>
      )}
    </Link>
  );
}
