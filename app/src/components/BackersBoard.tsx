import Link from "next/link";
import { Avatar, HandleLine } from "@/components/ClaimCard";
import { Reveal } from "@/components/motion";
import { backersBoard, type ClaimView } from "@/lib/view";
import type { XProfile } from "@/lib/xProfile";

export function BackersBoard({ claims, now, profiles = {} }: { claims: ClaimView[]; now: number; profiles?: Record<string, XProfile> }) {
  const rows = backersBoard(claims, now);
  if (rows.length === 0) return null;
  return (
    <section id="board" className="mx-auto grid w-full max-w-6xl scroll-mt-24 items-center gap-10 px-5 pt-24 sm:px-8 sm:pt-32 md:grid-cols-[0.8fr_1.2fr] md:gap-20">
      <Reveal>
        <p className="eyebrow">The board</p>
        <h2 className="display mt-3 text-[2.3rem] sm:text-[3rem]">Who actually backs their words</h2>
        <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-muted">
          Handles ranked by how often they locked a stake. Walking away is on the record too.
        </p>
      </Reveal>
      <ol className="panel overflow-hidden rounded-[2rem] p-3 sm:p-4">
        {rows.slice(0, 6).map((r, i) => {
          const bits = [];
          if (r.backed) bits.push(`backed ${r.backed}`);
          if (r.right) bits.push(`right ${r.right}`);
          if (r.wrong) bits.push(`wrong ${r.wrong}`);
          if (r.unbacked) bits.push(`wouldn't ${r.unbacked}`);
          if (r.waiting && bits.length === 0) bits.push(`waiting ${r.waiting}`);
          return (
            <Reveal as="li" key={r.handle} delay={i * 70}>
              <Link href={`/u/${r.handle}`} className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/70 sm:gap-4 sm:px-4">
                <span className="w-7 font-mono text-sm text-gold-fg">{String(i + 1).padStart(2, "0")}</span>
                <Avatar handle={r.handle} size={36} image={profiles[r.handle]?.image} />
                <span className="min-w-0 flex-1">
                  <HandleLine handle={r.handle} profile={profiles[r.handle]} />
                </span>
                <span className="shrink-0 text-right font-mono text-[11px] text-muted sm:text-xs">{bits.join(" · ")}</span>
              </Link>
            </Reveal>
          );
        })}
      </ol>
    </section>
  );
}
