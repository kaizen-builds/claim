"use client";

import { useMemo, useState } from "react";
import { ClaimCard } from "@/components/ClaimCard";
import { Reveal } from "@/components/motion";
import { type ClaimView, phaseOf, repMap } from "@/lib/view";
import type { XProfile } from "@/lib/xProfile";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "waiting", label: "Unclaimed" },
  { id: "live", label: "Live" },
  { id: "price", label: "Price" },
  { id: "unbacked", label: "Wouldn't back it" },
  { id: "settled", label: "Settled" },
] as const;

type Filter = (typeof FILTERS)[number]["id"];

function matches(c: ClaimView, now: number, f: Filter) {
  const p = phaseOf(c, now);
  if (f === "all") return true;
  if (f === "waiting") return p === "waiting";
  if (f === "live") return p === "backed" || p === "settling";
  if (f === "price") return !!c.price;
  if (f === "unbacked") return p === "unbacked" || p === "lapsed";
  return p === "right" || p === "wrong";
}

const RANK: Record<string, number> = { backed: 0, settling: 1, waiting: 2, right: 3, wrong: 4, lapsed: 5, unbacked: 6 };

export function RecordFeed({ claims, now, profiles = {}, odds = {} }: { claims: ClaimView[]; now: number; profiles?: Record<string, XProfile>; odds?: Record<number, number> }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = useMemo(() => {
    const list = claims.filter((c) => matches(c, now, filter));
    return [...list].sort((a, b) => RANK[phaseOf(a, now)] - RANK[phaseOf(b, now)] || b.id - a.id);
  }, [claims, now, filter]);
  const reps = useMemo(() => repMap(claims, now), [claims, now]);

  return (
    <>
      <div className="-mx-5 mt-8 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FILTERS.map((f) => {
          const on = filter === f.id;
          const n = claims.filter((c) => matches(c, now, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold tracking-[-0.02em] transition ${
                on
                  ? "btn-cobalt text-primary-foreground"
                  : "border border-border bg-white text-muted hover:text-foreground"
              }`}
            >
              {f.label}
              <span className={`ml-1.5 font-mono text-[11px] ${on ? "text-white/70" : "text-muted"}`}>{n}</span>
            </button>
          );
        })}
      </div>
      {shown.length === 0 ? (
        <p className="mt-6 text-muted">Nothing in this slice of the record yet.</p>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((c, i) => (
            <Reveal key={c.id} delay={(i % 3) * 90}>
              <ClaimCard claim={c} now={now} profile={profiles[c.handle]} rep={reps[c.handle]} odds={odds[c.id] ?? null} />
            </Reveal>
          ))}
        </div>
      )}
    </>
  );
}
