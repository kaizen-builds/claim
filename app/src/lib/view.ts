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
  waiting: { label: "Waiting on the author", tone: "bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/20" },
  lapsed: { label: "Wouldn't back it", tone: "bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/20" },
  backed: { label: "Backed", tone: "bg-[#c8ff3d]/10 text-[#d9ff7a] ring-1 ring-[#c8ff3d]/25" },
  settling: { label: "Awaiting result", tone: "bg-sky-400/10 text-sky-300 ring-1 ring-sky-400/20" },
  unbacked: { label: "Wouldn't back it", tone: "bg-rose-500/10 text-rose-300 ring-1 ring-rose-500/20" },
  right: { label: "Backed and right", tone: "bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/20" },
  wrong: { label: "Backed and wrong", tone: "bg-white/5 text-stone-300 ring-1 ring-white/10" },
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
