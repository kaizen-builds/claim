// Pyth price feeds a price claim can settle on. Feed ids are Pyth's (same on
// every chain). `push` is the sponsored push-feed account on Solana (shard 0),
// which Pyth keeps updated and anyone can read for free. On devnet only SOL/USD
// is refreshed often enough to settle automatically; the others need a posted
// update from Hermes (needs a PYTH_API_KEY).
export type Feed = { symbol: string; name: string; feedId: string; push: string; aliases: string[]; devnetLive: boolean };

export const FEEDS: Feed[] = [
  { symbol: "SOL", name: "SOL/USD", feedId: "ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d", push: "7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE", aliases: ["sol", "solana", "$sol"], devnetLive: true },
  { symbol: "BTC", name: "BTC/USD", feedId: "e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43", push: "4cSM2e6rvbGQUFiJbqytoVMi5GgghSMr8LwVrT9VPSPo", aliases: ["btc", "bitcoin", "$btc", "xbt"], devnetLive: false },
  { symbol: "ETH", name: "ETH/USD", feedId: "ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace", push: "42amVS4KgzR9rA28tkVYqVXjq9Qa8dcZQMbH5EYFX6XC", aliases: ["eth", "ether", "ethereum", "$eth"], devnetLive: false },
];

export const feedBySymbol = (s: string) => FEEDS.find((f) => f.symbol === s.toUpperCase());
export const feedById = (hex: string) => FEEDS.find((f) => f.feedId === hex.replace(/^0x/, "").toLowerCase());

/** "72.5" -> { threshold: 725n, expo: -1 }. Exact, no floats. */
export function toFixedPoint(value: string | number): { threshold: bigint; expo: number } | null {
  const s = String(value).replace(/[,_$\s]/g, "");
  const m = s.match(/^(\d+)(?:\.(\d{1,8}))?$/);
  if (!m) return null;
  const frac = (m[2] ?? "").replace(/0+$/, "");
  const threshold = BigInt(m[1] + frac);
  return threshold > 0n ? { threshold, expo: -frac.length } : null;
}

export function formatFixed(v: bigint, expo: number) {
  if (expo >= 0) return (v * 10n ** BigInt(expo)).toLocaleString("en-US");
  const neg = v < 0n;
  const s = (neg ? -v : v).toString().padStart(-expo + 1, "0");
  const int = s.slice(0, s.length + expo);
  const frac = s.slice(s.length + expo).replace(/0+$/, "");
  return (neg ? "-" : "") + Number(int).toLocaleString("en-US") + (frac ? "." + frac : "");
}

export const priceSource = (f: Feed) => `Pyth ${f.name}, first price published in the 5 minutes after the deadline`;
