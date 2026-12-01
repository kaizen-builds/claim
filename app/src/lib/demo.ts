// DEMO DATA. Illustrative only: these handles, takes and amounts are made up
// for the preview and are labelled as demo everywhere they appear.
// Real claims will be read from the devnet program.

export type Status = "waiting" | "backed" | "unbacked" | "right" | "wrong";

export type DemoClaim = {
  id: number;
  handle: string;
  text: string;
  source: string;
  stake: number; // dUSDC
  faded: number; // dUSDC
  faders: number;
  status: Status;
  timeLabel: string;
};

export const demoClaims: DemoClaim[] = [
  {
    id: 0,
    handle: "demo_alice",
    text: "ETH flips $5k before January. Easy.",
    source: "CoinGecko ETH/USD daily close, Dec 31",
    stake: 50,
    faded: 35,
    faders: 4,
    status: "backed",
    timeLabel: "29 days left",
  },
  {
    id: 1,
    handle: "demo_bob",
    text: "SOL above $300 by Dec 31. Not even close.",
    source: "Pyth SOL/USD at 23:59 UTC, Dec 31",
    stake: 25,
    faded: 0,
    faders: 0,
    status: "waiting",
    timeLabel: "18h 42m to back it",
  },
  {
    id: 2,
    handle: "demo_carol",
    text: "This memecoin does 10x by Friday. Screenshot this.",
    source: "Birdeye price at 00:00 UTC, Friday",
    stake: 100,
    faded: 0,
    faders: 0,
    status: "unbacked",
    timeLabel: "Window closed",
  },
];

export const statusCopy: Record<Status, { label: string; tone: string }> = {
  waiting: { label: "Waiting on the author", tone: "bg-amber-100 text-amber-900" },
  backed: { label: "Backed", tone: "bg-emerald-100 text-emerald-900" },
  unbacked: { label: "Wouldn't back it", tone: "bg-rose-100 text-rose-900" },
  right: { label: "Backed and right", tone: "bg-emerald-100 text-emerald-900" },
  wrong: { label: "Backed and wrong", tone: "bg-stone-200 text-stone-800" },
};
