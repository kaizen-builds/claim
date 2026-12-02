// Server side of the fade market: creates, reads, trades and resolves the pm-AMM market for a claim.
// The ops key is the market authority (it seeds liquidity and earns the creator half of the 2% fee),
// and it mirrors the claim's on-chain outcome (Pyth or resolver) into resolve_market.
import { AnchorProvider, Wallet } from "@anchor-lang/core";
import { PmAmmClient, i80f48ToNumber } from "@pm-amm/sdk";
import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, type TransactionInstruction } from "@solana/web3.js";
import { AccountRole, address, type Instruction } from "@solana/kit";
import { MUSDC_MINT, PM_AMM_PROGRAM, marketIdForClaim, marketName, minOut, quoteBuy, stateOf, type MarketSnap, type Side } from "@/lib/market";
import { PROGRAM_ID, RPC_URL } from "@/lib/solana";
import type { ClaimView } from "@/lib/view";

const PROTOCOL_DAO = new PublicKey("4qXyczAr5DuBVaHUwmZT5Xt6hgQ6RwqBYcFGtrv8QEph");
export const SEED_USDC = Number(process.env.MARKET_SEED_USDC ?? 200); // liquidity the ops key seeds per market
const conn = new Connection(RPC_URL, "confirmed");
const mint = new PublicKey(MUSDC_MINT);
const program = new PublicKey(PM_AMM_PROGRAM);

let ro: PmAmmClient | null = null;
export const readClient = () => (ro ??= PmAmmClient.readOnly(conn, program, mint));

let rw: PmAmmClient | null = null;
function opsClient() {
  if (!process.env.OPS_SECRET) throw new Error("OPS_SECRET is not set");
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(process.env.OPS_SECRET)));
  return (rw ??= PmAmmClient.fromProvider(new AnchorProvider(conn, new Wallet(kp), { commitment: "confirmed" }), program, mint));
}

export const marketPdaFor = (claimId: number) => readClient().marketPda(marketIdForClaim(PROGRAM_ID, claimId));

export async function getMarket(claimId: number): Promise<MarketSnap | null> {
  const pda = marketPdaFor(claimId);
  const m = await readClient().fetchMarket(pda).catch(() => null);
  if (!m) return null;
  return {
    address: pda.toBase58(),
    marketId: m.marketId.toNumber(),
    endTs: m.endTs.toNumber(),
    lastAccrualTs: m.lastAccrualTs.toNumber(),
    lZero: i80f48ToNumber(m.lZero),
    reserveYes: i80f48ToNumber(m.reserveYes),
    reserveNo: i80f48ToNumber(m.reserveNo),
    resolved: m.resolved,
    winningSide: m.winningSide,
  };
}

/** web3.js instruction -> Kit instruction (same accounts and data). */
export function toKit(ix: TransactionInstruction): Instruction {
  return {
    programAddress: address(ix.programId.toBase58()),
    accounts: ix.keys.map((k) => ({
      address: address(k.pubkey.toBase58()),
      role: k.isSigner ? (k.isWritable ? AccountRole.WRITABLE_SIGNER : AccountRole.READONLY_SIGNER) : k.isWritable ? AccountRole.WRITABLE : AccountRole.READONLY,
    })),
    data: new Uint8Array(ix.data),
  };
}

/** Create the claim's market (idempotent): ends at the claim deadline, seeded at 50% by the ops key. */
export async function ensureMarket(claim: ClaimView, nowSec: number): Promise<{ created: boolean; address: string; signature?: string }> {
  const existing = await getMarket(claim.id);
  if (existing) return { created: false, address: existing.address };
  if (claim.status !== "backed") throw new Error("Only backed claims get a market.");
  if (claim.resolvesAt - nowSec < 300) throw new Error("Too close to the deadline to open a market.");
  const c = opsClient();
  const authority = c.walletPubkey();
  const marketId = marketIdForClaim(PROGRAM_ID, claim.id);
  const market = c.marketPda(marketId);
  // Keep the ops wallet stocked with devnet mUSDC for seeding (faucet: 1,000 per hour).
  if ((await balancesOf(authority.toBase58(), null)).musdc < SEED_USDC * 1e6) {
    const f = await marketFaucet(authority.toBase58());
    if (!f.ok) throw new Error(`Ops wallet needs mUSDC to seed the market: ${f.error}`);
    await new Promise((r) => setTimeout(r, 3000));
  }
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    await c.ix.initializeMarket({ authority, marketId, endTs: claim.resolvesAt, name: marketName(claim.id, claim.handle), initialPriceBps: 5000, collateralMint: mint } as Parameters<typeof c.ix.initializeMarket>[0]),
    createAssociatedTokenAccountIdempotentInstruction(authority, getAssociatedTokenAddressSync(mint, authority), authority, mint),
    await c.ix.depositLiquidity({ signer: authority, market, amount: SEED_USDC * 1e6, collateralMint: mint } as Parameters<typeof c.ix.depositLiquidity>[0]),
  ];
  const signature = await c.sendIxs(ixs);
  return { created: true, address: market.toBase58(), signature };
}

/** Instructions for a user to buy `side` with `amount` raw mUSDC (fee payer = user). */
export async function buyIxs(user: string, claimId: number, side: Side, amount: number, nowSec: number) {
  const snap = await getMarket(claimId);
  if (!snap) throw new Error("This claim has no market yet.");
  const q = quoteBuy(snap, side, amount, nowSec);
  const c = readClient();
  const me = new PublicKey(user);
  const market = new PublicKey(snap.address);
  const ops = new PublicKey(process.env.NEXT_PUBLIC_RESOLVER!);
  const ata = (m: PublicKey, owner: PublicKey) => createAssociatedTokenAccountIdempotentInstruction(me, getAssociatedTokenAddressSync(m, owner, true), owner, m);
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
    ata(c.yesMint(market), me),
    ata(c.noMint(market), me),
    ata(mint, me),
    ata(mint, PROTOCOL_DAO),
    ata(mint, ops),
    await c.ix.swap({ signer: me, market, direction: side === "yes" ? "usdcToYes" : "usdcToNo", amountIn: amount, minOutput: minOut(q), creatorAuthority: ops, collateralMint: mint } as Parameters<typeof c.ix.swap>[0]),
  ];
  return { quote: q, instructions: ixs.map(toKit) };
}

/** Instructions to redeem winning tokens 1:1 after the market resolves. */
export async function claimIxs(user: string, claimId: number) {
  const snap = await getMarket(claimId);
  if (!snap?.resolved) throw new Error("The market hasn't settled yet.");
  const c = readClient();
  const me = new PublicKey(user);
  const market = new PublicKey(snap.address);
  const ata = (m: PublicKey) => createAssociatedTokenAccountIdempotentInstruction(me, getAssociatedTokenAddressSync(m, me), me, m);
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }),
    ata(c.yesMint(market)),
    ata(c.noMint(market)),
    ata(mint),
    await c.ix.claimWinnings({ signer: me, market, collateralMint: mint } as Parameters<typeof c.ix.claimWinnings>[0]),
  ];
  return ixs.map(toKit);
}

/** A wallet's mUSDC and outcome-token balances for this claim's market (raw units). */
export async function balancesOf(user: string, snap: MarketSnap | null) {
  const c = readClient();
  const me = new PublicKey(user);
  const keys = [getAssociatedTokenAddressSync(mint, me)];
  if (snap) {
    const market = new PublicKey(snap.address);
    keys.push(getAssociatedTokenAddressSync(c.yesMint(market), me), getAssociatedTokenAddressSync(c.noMint(market), me));
  }
  const infos = await conn.getMultipleParsedAccounts(keys).catch(() => ({ value: [] as null[] }));
  const amt = (i: number) => {
    const v = infos.value[i] as { data?: { parsed?: { info?: { tokenAmount?: { amount?: string } } } } } | null | undefined;
    return Number(v?.data?.parsed?.info?.tokenAmount?.amount ?? 0);
  };
  return { musdc: amt(0), yes: snap ? amt(1) : 0, no: snap ? amt(2) : 0 };
}

/** Mirror a resolved claim into its market. Market must be past endTs (= claim deadline). */
export async function mirrorResolution(claim: ClaimView, nowSec: number) {
  if (claim.status !== "resolved") return { ok: false as const, error: "Claim isn't settled." };
  const snap = await getMarket(claim.id);
  if (!snap) return { ok: false as const, error: "No market." };
  if (snap.resolved) return { ok: true as const, already: true };
  if (nowSec < snap.endTs) return { ok: false as const, error: "Market hasn't reached its end time." };
  const signature = await opsClient().send.resolveMarket(new PublicKey(snap.address), claim.authorRight ? "yes" : "no");
  return { ok: true as const, signature };
}

/** Devnet faucet for the market's collateral (1,000 mUSDC, 1 per wallet per hour). */
export async function marketFaucet(wallet: string): Promise<{ ok: boolean; amount?: number; error?: string }> {
  const r = await fetch("https://pm-amm-devnet.vercel.app/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet }), signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r) return { ok: false, error: "Faucet unreachable." };
  const j = (await r.json().catch(() => ({}))) as { amount?: number; error?: string };
  return r.ok ? { ok: true, amount: j.amount ?? 1000 } : { ok: false, error: j.error ?? `Faucet said ${r.status}` };
}

/** YES odds for many claims' markets in one RPC call (only claims that have a market). */
export async function oddsFor(claims: ClaimView[], nowSec: number): Promise<Record<number, number>> {
  const ids = claims.filter((c) => c.status === "backed" || c.status === "resolved").map((c) => c.id);
  if (!ids.length) return {};
  const ns = readClient().program.account as unknown as { market: { fetchMultiple(a: PublicKey[]): Promise<(Parameters<typeof toSnapFields>[0] | null)[]> } };
  const accs = await ns.market.fetchMultiple(ids.map(marketPdaFor)).catch(() => []);
  const out: Record<number, number> = {};
  accs.forEach((m, i) => {
    if (m) out[ids[i]] = stateOf({ address: "", marketId: 0, ...toSnapFields(m) }, nowSec).price;
  });
  return out;
}

function toSnapFields(m: { endTs: { toNumber(): number }; lastAccrualTs: { toNumber(): number }; lZero: unknown; reserveYes: unknown; reserveNo: unknown; resolved: boolean; winningSide: number }) {
  return {
    endTs: m.endTs.toNumber(),
    lastAccrualTs: m.lastAccrualTs.toNumber(),
    lZero: i80f48ToNumber(m.lZero as never),
    reserveYes: i80f48ToNumber(m.reserveYes as never),
    reserveNo: i80f48ToNumber(m.reserveNo as never),
    resolved: m.resolved,
    winningSide: m.winningSide,
  };
}
