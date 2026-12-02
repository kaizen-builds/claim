import assert from "node:assert/strict";
import { test } from "node:test";
import { marketIdForClaim, minOut, quoteBuy, stateOf, type MarketSnap } from "../src/lib/market";
import { FULL_BACK_WINDOW, isDemoTiming, repLine, repOf, type ClaimView } from "../src/lib/view";

// A fresh 50% market: L0 such that reserves x = y = L·φ(0) for 200 mUSDC of liquidity, 1 day out.
const now = 1_800_000_000;
const T = 86_400;
const L = 200e6 / (2 * 0.3989422804014327) ; // pool value at 50% is L·φ(0); reserves sum ≈ 2·L·φ(0)
const snap: MarketSnap = {
  address: "x", marketId: 1, endTs: now + T, lastAccrualTs: now,
  lZero: L / Math.sqrt(T), reserveYes: L * 0.3989422804014327, reserveNo: L * 0.3989422804014327,
  resolved: false, winningSide: 0,
};

test("fresh market prices at 50%", () => {
  assert.ok(Math.abs(stateOf(snap, now).price - 0.5) < 1e-9);
});

test("fading moves odds down, backing moves them up, both with positive impact", () => {
  const fade = quoteBuy(snap, "no", 20e6, now);
  const back = quoteBuy(snap, "yes", 20e6, now);
  assert.ok(fade.after < 0.5 && back.after > 0.5);
  assert.ok(fade.impactPct > 0 && back.impactPct > 0);
  // symmetric at 50%
  assert.ok(Math.abs(fade.shares - back.shares) <= 1);
  // fee is 2% of the input
  assert.equal(fade.fee, 400_000);
  // shares exceed the stake at ~50% odds (each pays 1 if right)
  assert.ok(fade.shares > 20e6 && fade.shares < 40e6);
});

test("bigger trades get worse prices (price impact grows with size)", () => {
  const small = quoteBuy(snap, "no", 5e6, now);
  const big = quoteBuy(snap, "no", 100e6, now);
  assert.ok(big.avgPrice > small.avgPrice);
  assert.ok(big.impactPct > small.impactPct);
  assert.ok(big.after < small.after);
});

test("liquidity thins near the deadline: same trade, more impact", () => {
  const early = quoteBuy(snap, "no", 20e6, now);
  const late = quoteBuy(snap, "no", 20e6, now + T - 600);
  assert.ok(late.impactPct > early.impactPct);
});

test("closed or resolved markets refuse quotes", () => {
  assert.throws(() => quoteBuy(snap, "yes", 1e6, now + T));
  assert.throws(() => quoteBuy({ ...snap, resolved: true, winningSide: 2 }, "yes", 1e6, now));
  assert.equal(stateOf({ ...snap, resolved: true, winningSide: 2 }, now).price, 0);
});

test("minOut leaves 1% slippage", () => {
  const q = quoteBuy(snap, "yes", 10e6, now);
  assert.equal(minOut(q), Math.floor(q.shares * 0.99));
});

test("market ids are deterministic, per claim, and fit in u48", () => {
  const a = marketIdForClaim("P", 8);
  assert.equal(a, marketIdForClaim("P", 8));
  assert.notEqual(a, marketIdForClaim("P", 9));
  assert.ok(a >= 0 && a < 2 ** 48 && Number.isInteger(a));
});

const claim = (id: number, over: Partial<ClaimView>): ClaimView => ({
  id, address: String(id), creator: "c", handle: "alice", text: "t", source: "s", postUrl: "", resolver: "r", backer: null,
  stake: 10e6, createdAt: now - 2 * T, backBy: now - T, resolvesAt: now + T, fadeTotal: 0, faders: 0, status: "open",
  authorRight: false, resolvedAt: 0, evidence: "", authorPaid: false, price: null, ...over,
});

test("reputation: backed vs ducked counts, pending stays out of the ducked count", () => {
  const claims = [
    claim(1, { status: "backed" }),
    claim(2, { status: "unbacked" }),
    claim(3, { status: "open" }), // window closed → lapsed → ducked
    claim(4, { status: "open", backBy: now + 60 }), // window still open → pending ("Unclaimed")
    claim(5, { status: "resolved", authorRight: true }),
    claim(6, { handle: "bob", status: "backed" }),
  ];
  const r = repOf(claims, "alice", now);
  assert.deepEqual([r.backed, r.ducked, r.pending, r.right], [2, 2, 1, 1]);
  assert.equal(r.staked, 20e6);
  assert.equal(r.hitRate, null); // hidden until 5 settled
  assert.equal(repLine(r), "2 backed, 2 ducked");
});

test("reputation: hit rate appears after 5 settled claims", () => {
  const claims = [1, 2, 3, 4, 5].map((i) => claim(i, { status: "resolved", authorRight: i <= 3 }));
  const r = repOf(claims, "alice", now);
  assert.equal(r.hitRate, 0.6);
  assert.equal(repLine(r), "5 backed, 0 ducked, 60% hit");
});

test("demo timing flags short back windows only", () => {
  assert.equal(isDemoTiming(claim(1, { createdAt: now, backBy: now + FULL_BACK_WINDOW })), false);
  assert.equal(isDemoTiming(claim(1, { createdAt: now, backBy: now + 120 })), true);
});
