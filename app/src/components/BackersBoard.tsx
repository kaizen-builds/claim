import Link from "next/link";
import { Avatar, HandleLine } from "@/components/ClaimCard";
import { backersBoard, type ClaimView } from "@/lib/view";
import type { XProfile } from "@/lib/xProfile";

export function BackersBoard({ claims, now, profiles = {} }: { claims: ClaimView[]; now: number; profiles?: Record<string, XProfile> }) {
  const rows = backersBoard(claims, now);
  if (rows.length === 0) return null;
  return (
    <section className="mx-auto w-full max-w-5xl px-5 pt-16">
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Who backs their words</h2>
      <p className="mt-2 max-w-lg text-sm text-[#5C564E]">Handles ranked by how often they actually locked a stake. Walking away is on the record too.</p>
      <ol className="glass mt-6 divide-y divide-[#161412]/8 overflow-hidden rounded-3xl">
        {rows.map((r, i) => {
          const bits = [];
          if (r.backed) bits.push(`backed ${r.backed}`);
          if (r.right) bits.push(`right ${r.right}`);
          if (r.wrong) bits.push(`wrong ${r.wrong}`);
          if (r.unbacked) bits.push(`wouldn't back it ${r.unbacked}`);
          if (r.waiting && bits.length === 0) bits.push(`waiting ${r.waiting}`);
          return (
            <li key={r.handle}>
              <Link href={`/u/${r.handle}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/50 sm:px-5">
                <span className="w-6 text-center font-mono text-sm text-[#5C564E]">{i + 1}</span>
                <Avatar handle={r.handle} size={32} image={profiles[r.handle]?.image} />
                <span className="min-w-0 flex-1">
                  <HandleLine handle={r.handle} profile={profiles[r.handle]} />
                </span>
                <span className="shrink-0 text-right text-xs text-[#5C564E] sm:text-sm">{bits.join(" · ")}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
