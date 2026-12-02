// The claim's pm-AMM fade market. GET: market state (+ a wallet's balances).
// POST {op}: "buy" / "claim" return instructions for the wallet to sign; "ensure" opens the
// market for a backed claim; "faucet" drips devnet mUSDC to trade with.
import { isAddress, type Instruction } from "@solana/kit";
import { NextResponse } from "next/server";
import { chainNow, getClaim } from "@/lib/server/chain";
import { balancesOf, buyIxs, claimIxs, ensureMarket, getMarket, marketFaucet } from "@/lib/server/market";

const wire = (ixs: Instruction[]) =>
  ixs.map((ix) => ({
    programAddress: ix.programAddress,
    accounts: (ix.accounts ?? []).map((a) => ({ address: a.address, role: a.role })),
    data: Buffer.from(ix.data ?? new Uint8Array()).toString("base64"),
  }));

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(req: Request, ctx: RouteContext<"/api/market/[id]">) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return bad("Bad id", 404);
  const account = new URL(req.url).searchParams.get("account");
  const [market, now] = await Promise.all([getMarket(Number(id)), chainNow()]);
  const balances = account && isAddress(account) ? await balancesOf(account, market) : null;
  return NextResponse.json({ market, now, balances }, { headers: { "cache-control": "no-store" } });
}

const lastEnsure = new Map<string, number>();

export async function POST(req: Request, ctx: RouteContext<"/api/market/[id]">) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return bad("Bad id", 404);
  const body = (await req.json().catch(() => ({}))) as { op?: string; account?: string; side?: string; amount?: number };
  const now = await chainNow();
  try {
    if (body.op === "ensure") {
      if (Date.now() - (lastEnsure.get(id) ?? 0) < 20_000) return bad("Already opening.", 429);
      lastEnsure.set(id, Date.now());
      const claim = await getClaim(Number(id));
      if (!claim) return bad("Claim not found", 404);
      return NextResponse.json(await ensureMarket(claim, now));
    }
    if (!body.account || !isAddress(body.account)) return bad("Send a valid wallet address.");
    if (body.op === "faucet") {
      const r = await marketFaucet(body.account);
      return r.ok ? NextResponse.json(r) : bad(r.error ?? "Faucet failed", 429);
    }
    if (body.op === "buy") {
      const side = body.side === "yes" || body.side === "no" ? body.side : null;
      const amount = Math.round(Number(body.amount) * 1e6);
      if (!side || !(amount >= 100_000)) return bad("Pick a side and at least 0.1 mUSDC.");
      const claim = await getClaim(Number(id));
      if (claim?.status !== "backed" || now >= claim.resolvesAt) return bad("Trading is closed for this claim.");
      const { quote, instructions } = await buyIxs(body.account, Number(id), side, amount, now);
      return NextResponse.json({ quote, instructions: wire(instructions) });
    }
    if (body.op === "claim") return NextResponse.json({ instructions: wire(await claimIxs(body.account, Number(id))) });
    return bad("Unknown op");
  } catch (e) {
    return bad((e as Error).message.split("\n")[0], 409);
  }
}
