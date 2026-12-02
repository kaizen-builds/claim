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
  waiting: { label: "Waiting on the author", tone: "bg-amber-100 text-amber-900" },
  lapsed: { label: "Wouldn't back it", tone: "bg-rose-100 text-rose-900" },
  backed: { label: "Backed", tone: "bg-emerald-100 text-emerald-900" },
  settling: { label: "Awaiting resolution", tone: "bg-sky-100 text-sky-900" },
  unbacked: { label: "Wouldn't back it", tone: "bg-rose-100 text-rose-900" },
  right: { label: "Backed and right", tone: "bg-emerald-100 text-emerald-900" },
  wrong: { label: "Backed and wrong", tone: "bg-stone-200 text-stone-800" },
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
