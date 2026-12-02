import { fmtUsdc } from "@/lib/solana";

// Serializable view of on-chain state, safe to pass from server to client components.
export type ClaimView = {
  id: number;
  address: string;
  creator: string;
  handle: string;
  text: string;
  source: string;
  postUrl: string;
  resolver: string;
  backer: string | null;
  stake: number; // base units
  createdAt: number;
  backBy: number;
  resolvesAt: number;
  fadeTotal: number;
  faders: number;
  status: "open" | "backed" | "unbacked" | "resolved";
  authorRight: boolean;
  resolvedAt: number;
  evidence: string;
  authorPaid: boolean;
  /** Set for price claims: settled from Pyth, no human resolver. */
  price: PriceView | null;
};

export type PriceView = {
  feedId: string;
  symbol: string;
  pair: string;
  above: boolean;
  threshold: string; // exact decimal
  settledPrice: string | null;
  publishTime: number;
};

export type ProfileView = {
  handle: string;
  wallet: string | null;
  claims: number;
  backed: number;
  unbacked: number;
  right: number;
  wrong: number;
  activeStakes: number;
};

/** What the UI shows, accounting for time (e.g. an Open claim past its window). */
export type Phase = "waiting" | "lapsed" | "backed" | "settling" | "unbacked" | "right" | "wrong";

export function phaseOf(c: ClaimView, nowSec: number): Phase {
  switch (c.status) {
    case "open":
      return nowSec >= c.backBy ? "lapsed" : "waiting";
    case "backed":
      return nowSec >= c.resolvesAt ? "settling" : "backed";
    case "unbacked":
      return "unbacked";
    case "resolved":
      return c.authorRight ? "right" : "wrong";
  }
}

export const phaseCopy: Record<Phase, { label: string; tone: string }> = {
  waiting: { label: "Waiting on the author", tone: "bg-amber-100 text-amber-900 ring-1 ring-amber-800/20" },
  lapsed: { label: "Wouldn't back it", tone: "bg-rose-50 text-rose-800 ring-1 ring-rose-800/20" },
  backed: { label: "Backed", tone: "bg-[#1B5E2F]/10 text-[#1B5E2F] ring-1 ring-[#1B5E2F]/20" },
  settling: { label: "Awaiting result", tone: "bg-sky-50 text-sky-900 ring-1 ring-sky-800/20" },
  unbacked: { label: "Wouldn't back it", tone: "bg-rose-50 text-rose-800 ring-1 ring-rose-800/20" },
  right: { label: "Backed and right", tone: "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-800/20" },
  wrong: { label: "Backed and wrong", tone: "bg-[#161412]/5 text-[#4A453E] ring-1 ring-[#161412]/10" },
};

export function timeLeft(toSec: number, nowSec: number) {
  let s = Math.max(0, toSec - nowSec);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

/** Share of stake vs fade, for the two-sided bar. */
export function stanceOf(c: ClaimView) {
  const total = c.stake + c.fadeTotal;
  const fadePct = total > 0 ? Math.round((c.fadeTotal / total) * 100) : 0;
  return { backPct: 100 - fadePct, fadePct, total };
}

/** Percent of a window still left (0–100). */
export function windowLeftPct(toSec: number, fromSec: number, nowSec: number) {
  const w = Math.max(1, toSec - fromSec);
  return Math.max(0, Math.min(100, ((toSec - nowSec) / w) * 100));
}

export type ActivityItem = { key: string; handle: string; line: string };

/** Live tape lines derived from on-chain claim state. No invented events. */
export function activityOf(claims: ClaimView[], nowSec: number): ActivityItem[] {
  const out: ActivityItem[] = [];
  for (const c of claims) {
    const phase = phaseOf(c, nowSec);
    if (phase === "waiting") out.push({ key: `${c.id}-wait`, handle: c.handle, line: "put a take on the record" });
    else if (phase === "backed" || phase === "settling") {
      out.push({ key: `${c.id}-back`, handle: c.handle, line: `backed it with ${fmtUsdc(c.stake)} dUSDC` });
      if (c.fadeTotal > 0) {
        const who = c.faders === 1 ? "1 person faded" : `${c.faders} people faded`;
        out.push({ key: `${c.id}-fade`, handle: c.handle, line: `${who} ${fmtUsdc(c.fadeTotal)} dUSDC` });
      }
    } else if (phase === "unbacked" || phase === "lapsed") {
      out.push({ key: `${c.id}-out`, handle: c.handle, line: "wouldn't back it" });
    } else if (phase === "right") out.push({ key: `${c.id}-ok`, handle: c.handle, line: "backed it, and was right" });
    else if (phase === "wrong") out.push({ key: `${c.id}-no`, handle: c.handle, line: "backed it, and was wrong" });
  }
  return out;
}

export type BoardRow = { handle: string; backed: number; unbacked: number; right: number; wrong: number; waiting: number };

export function backersBoard(claims: ClaimView[], nowSec: number): BoardRow[] {
  const map = new Map<string, BoardRow>();
  for (const c of claims) {
    const r = map.get(c.handle) ?? { handle: c.handle, backed: 0, unbacked: 0, right: 0, wrong: 0, waiting: 0 };
    const phase = phaseOf(c, nowSec);
    if (phase === "waiting") r.waiting++;
    else if (phase === "unbacked" || phase === "lapsed") r.unbacked++;
    else if (phase === "right") { r.backed++; r.right++; }
    else if (phase === "wrong") { r.backed++; r.wrong++; }
    else { r.backed++; }
    map.set(c.handle, r);
  }
  return [...map.values()].sort((a, b) => b.backed - a.backed || b.right - a.right || a.unbacked - b.unbacked || a.handle.localeCompare(b.handle)).slice(0, 5);
}
