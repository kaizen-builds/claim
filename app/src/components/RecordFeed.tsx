"use client";

import { useMemo, useState } from "react";
import { ClaimCard } from "@/components/ClaimCard";
import { type ClaimView, phaseOf } from "@/lib/view";
import type { XProfile } from "@/lib/xProfile";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "waiting", label: "Waiting" },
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

export function RecordFeed({ claims, now, profiles = {} }: { claims: ClaimView[]; now: number; profiles?: Record<string, XProfile> }) {
  const [filter, setFilter] = useState<Filter>("all");
  const shown = useMemo(() => {
    const list = claims.filter((c) => matches(c, now, filter));
    return [...list].sort((a, b) => RANK[phaseOf(a, now)] - RANK[phaseOf(b, now)] || b.id - a.id);
  }, [claims, now, filter]);

  return (
    <>
      <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FILTERS.map((f) => {
          const on = filter === f.id;
          const n = claims.filter((c) => matches(c, now, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                on
                  ? "bg-[#1B5E2F] text-[#F4EEDD]"
                  : "border border-[#161412]/10 bg-white/40 text-[#5C564E] hover:border-[#161412]/20 hover:text-[#161412]"
              }`}
            >
              {f.label}
              <span className={`ml-1.5 font-mono text-[11px] ${on ? "text-[#F4EEDD]/80" : "text-[#5C564E]"}`}>{n}</span>
            </button>
          );
        })}
      </div>
      {shown.length === 0 ? (
        <p className="mt-6 text-[#5C564E]">Nothing in this slice of the record yet.</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {shown.map((c, i) => (
            <div key={c.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
              <ClaimCard claim={c} now={now} profile={profiles[c.handle]} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
