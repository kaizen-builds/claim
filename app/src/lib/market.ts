// The fade market for a backed claim: a binary pm-AMM market (the PREDICT pm-AMM program on devnet).
// YES = the author is right ("Back"), NO = the author is wrong ("Fade").
// Pure helpers only (no chain deps) so the claim page, the Blink and tests share one quote.
// Curve math follows the dynamic pm-AMM: x = L(uΦ(u)+φ(u)−u), y = L(uΦ(u)+φ(u)), u = (y−x)/L,
// with L_eff = L0·√(T−t). Mirrors the program's swap math, 2% fee on the USDC leg included.
import { capitalPhi, phi } from "@pm-amm/sdk/math";

export const PM_AMM_PROGRAM = "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y";
export const MUSDC_MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"; // devnet mock USDC, 6 dp
export const FEE_BPS = 200;

export type Side = "yes" | "no";

/** Plain-number snapshot of a pm-AMM Market account (raw 6-dp units, I80F48 already converted). */
export type MarketSnap = {
  address: string;
  marketId: number;
  endTs: number;
  lastAccrualTs: number;
  lZero: number;
  reserveYes: number;
  reserveNo: number;
  resolved: boolean;
  winningSide: number; // 0 unresolved, 1 YES, 2 NO
};

/** Deterministic u48 market id per claim (FNV-1a), so the market PDA needs no database. */
export function marketIdForClaim(claimProgram: string, claimId: number): number {
  const s = `claimonsol/${claimProgram}/${claimId}`;
  let h = 0xcbf29ce484222325n;
  for (const ch of new TextEncoder().encode(s)) {
    h ^= BigInt(ch);
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return Number(h & 0xffffffffffffn);
}

export const marketName = (claimId: number, handle: string) => `Claim #${claimId}: is @${handle} right?`.slice(0, 64);

export type State = { x: number; y: number; L: number; price: number; secondsLeft: number; open: boolean };

/** Market state at `now` (reserves rescaled from the last accrual like the program does). */
export function stateOf(m: MarketSnap, now: number): State {
  const secondsLeft = Math.max(m.endTs - now, 0);
  const L = m.lZero * Math.sqrt(Math.max(m.endTs - now, 1));
  const lLast = m.lZero * Math.sqrt(Math.max(m.endTs - m.lastAccrualTs, 1));
  const k = lLast > 0 ? L / lLast : 0;
  const x = m.reserveYes * k;
  const y = m.reserveNo * k;
  const price = m.winningSide === 1 ? 1 : m.winningSide === 2 ? 0 : L > 0 ? capitalPhi((y - x) / L) : 0.5;
  return { x, y, L, price, secondsLeft, open: !m.resolved && secondsLeft > 0 };
}

const base = (u: number) => u * capitalPhi(u) + phi(u);
function solve(f: (u: number) => number, target: number, increasing: boolean) {
  let lo = -40, hi = 40;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (increasing ? f(mid) < target : f(mid) > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
const xFromY = (y: number, L: number) => y - L * solve(base, y / L, true);
const yFromX = (x: number, L: number) => x + L * solve((v) => base(v) - v, x / L, false);

export type Quote = {
  /** Outcome tokens received (each pays 1 mUSDC if that side wins), raw units. */
  shares: number;
  fee: number;
  /** Average price paid per share (0..1). */
  avgPrice: number;
  /** YES probability before and after the trade. */
  before: number;
  after: number;
  /** How far the average fill sits above the pre-trade price of that side, in %. */
  impactPct: number;
};

/** Exact quote for buying `side` with `amountIn` raw mUSDC. */
export function quoteBuy(m: MarketSnap, side: Side, amountIn: number, now: number): Quote {
  const s = stateOf(m, now);
  if (!s.open) throw new Error("This market is closed.");
  const fee = Math.floor((amountIn * FEE_BPS) / 10_000);
  const d = amountIn - fee;
  let shares: number, x2: number, y2: number;
  if (side === "yes") {
    // Mint d pairs, sell the NO into the pool, take YES out.
    y2 = s.y + d;
    x2 = xFromY(y2, s.L);
    shares = Math.max(Math.floor(d + (s.x - x2)), 0);
  } else {
    x2 = s.x + d;
    y2 = yFromX(x2, s.L);
    shares = Math.max(Math.floor(d + (s.y - y2)), 0);
  }
  const after = capitalPhi((y2 - x2) / s.L);
  const sidePrice = side === "yes" ? s.price : 1 - s.price;
  const avgPrice = shares > 0 ? amountIn / shares : 1;
  return { shares, fee, avgPrice, before: s.price, after, impactPct: sidePrice > 0 ? Math.max(0, (avgPrice / sidePrice - 1) * 100) : 0 };
}

/** 1% slippage floor for minOutput. */
export const minOut = (q: Quote, bps = 100) => Math.floor((q.shares * (10_000 - bps)) / 10_000);

export const pct = (p: number) => `${Math.round(p * 100)}%`;
export const ODDS_NOTE = "Odds come from the pm-AMM curve: every trade moves them, and liquidity thins as the deadline nears.";
