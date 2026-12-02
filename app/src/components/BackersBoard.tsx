import Link from "next/link";
import { Avatar, HandleLine } from "@/components/ClaimCard";
import { backersBoard, type ClaimView } from "@/lib/view";
import type { XProfile } from "@/lib/xProfile";

export function BackersBoard({ claims, now, profiles = {} }: { claims: ClaimView[]; now: number; profiles?: Record<string, XProfile> }) {
  const rows = backersBoard(claims, now);
  if (rows.length === 0) return null;
  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 py-20 lg:grid-cols-2 lg:gap-16">
      <div>
        <p className="eyebrow">The board</p>
        <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.03em] sm:text-5xl">Who actually backs their words.</h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
          Handles ranked by how often they locked a stake. Walking away is on the record too.
        </p>
      </div>
      <ol className="overflow-hidden rounded-[1.75rem] bg-inverse text-inverse-fg">
        {rows.slice(0, 8).map((r, i) => {
          const bits = [];
          if (r.backed) bits.push(`backed ${r.backed}`);
          if (r.right) bits.push(`right ${r.right}`);
          if (r.wrong) bits.push(`wrong ${r.wrong}`);
          if (r.unbacked) bits.push(`wouldn't ${r.unbacked}`);
          if (r.waiting && bits.length === 0) bits.push(`waiting ${r.waiting}`);
          return (
            <li key={r.handle} className={i > 0 ? "border-t border-white/10" : ""}>
              <Link href={`/u/${r.handle}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-white/5 sm:px-5">
                <span className="w-6 text-center text-sm text-white/50">{String(i + 1).padStart(2, "0")}</span>
                <Avatar handle={r.handle} size={32} image={profiles[r.handle]?.image} />
                <span className="min-w-0 flex-1">
                  <HandleLine handle={r.handle} profile={profiles[r.handle]} inverted />
                </span>
                <span className="shrink-0 text-right text-xs text-white/55 sm:text-sm">{bits.join(" · ")}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
