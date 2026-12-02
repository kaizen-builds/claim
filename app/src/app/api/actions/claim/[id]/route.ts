// Solana Action for a claim: GET describes it (Blink card), POST returns an unsigned
// transaction: the author backs it; anyone backs or fades it on the claim's pm-AMM market.
import { address, createNoopSigner, isAddress, type Instruction } from "@solana/kit";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstructionAsync, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { findProfilePda, getBackClaimInstructionAsync, getFadeInstructionAsync } from "@/claim-client";
import { ACTION_HEADERS, actionError, actionJson, unsignedTx } from "@/lib/server/actions";
import { chainNow, getClaim, getProfile, rpc } from "@/lib/server/chain";
import { DUSDC_MINT, fmtUsdc } from "@/lib/solana";
import { buyIxs, claimIxs, getMarket } from "@/lib/server/market";
import { pct, quoteBuy, stateOf } from "@/lib/market";
import { phaseOf } from "@/lib/view";

const origin = (req: Request) => {
  const u = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? u.host;
  return `${proto}://${host}`;
};

export async function GET(req: Request, ctx: RouteContext<"/api/actions/claim/[id]">) {
  const { id } = await ctx.params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return actionError("Claim not found", 404);
  const phase = phaseOf(claim, await chainNow());
  const base = origin(req);
  const href = (q: string) => `${base}/api/actions/claim/${id}?${q}`;
  const remaining = (claim.stake - claim.fadeTotal) / 1e6;
  const title = `@${claim.handle}: “${claim.text}”`;
  const common = { type: "action", icon: `${base}/api/og/claim/${id}`, title };

  if (phase === "waiting") {
    return actionJson({
      ...common,
      label: "Back it",
      description: `@${claim.handle} has until the clock runs out to lock ${fmtUsdc(claim.stake)} dUSDC behind this, or it goes on their record as "wouldn't back it". Settled by: ${claim.source}. Devnet test money.`,
      links: { actions: [{ type: "transaction", label: `I'm @${claim.handle}: lock ${fmtUsdc(claim.stake)} dUSDC`, href: href("action=back") }] },
    });
  }
  const now = await chainNow();
  const market = phase === "backed" || phase === "right" || phase === "wrong" ? await getMarket(claim.id).catch(() => null) : null;
  if (phase === "backed" && market && stateOf(market, now).open) {
    const yes = stateOf(market, now).price;
    const q = (side: "yes" | "no") => quoteBuy(market, side, 10e6, now);
    const [qy, qn] = [q("yes"), q("no")];
    return actionJson({
      ...common,
      label: "Fade",
      description: `Live odds on the pm-AMM: ${pct(yes)} they're right, ${pct(1 - yes)} they're wrong. 10 mUSDC fading moves it to ${pct(qn.after)} (impact ${qn.impactPct.toFixed(1)}%); backing moves it to ${pct(qy.after)} (impact ${qy.impactPct.toFixed(1)}%). Each share pays 1 mUSDC if your side wins. Settled by: ${claim.source}. Devnet test money.`,
      links: {
        actions: [
          { type: "transaction", label: "Back 10", href: href("action=buy&side=yes&amount=10") },
          { type: "transaction", label: "Fade 10", href: href("action=buy&side=no&amount=10") },
          { type: "transaction", label: "Fade 50", href: href("action=buy&side=no&amount=50") },
          { type: "transaction", label: "Fade", href: href("action=buy&side=no&amount={amount}"), parameters: [{ name: "amount", label: "mUSDC to fade", type: "number", required: true, min: 0.1 }] },
          { type: "external-link", label: "Need test mUSDC?", href: `${base}/c/${id}` },
        ],
      },
    });
  }
  if (market?.resolved) {
    return actionJson({
      ...common,
      label: "Collect",
      description: `Settled: ${market.winningSide === 1 ? "Back" : "Fade"} shares pay 1 mUSDC each. Holders can collect here.`,
      links: { actions: [{ type: "transaction", label: "Collect winnings", href: href("action=collect") }] },
    });
  }
  if (phase === "backed" && remaining > 0) {
    const preset = [1, 5, 10].filter((n) => n <= remaining);
    return actionJson({
      ...common,
      label: "Fade",
      description: `Backed with ${fmtUsdc(claim.stake)} dUSDC. Think they're wrong? Fade at even money: you get 2× if they are. ${remaining} dUSDC still open. Settled by: ${claim.source}. Devnet test money.`,
      links: {
        actions: [
          ...preset.map((n) => ({ type: "transaction", label: `Fade ${n}`, href: href(`action=fade&amount=${n}`) })),
          { type: "transaction", label: "Fade", href: href("action=fade&amount={amount}"), parameters: [{ name: "amount", label: `dUSDC (max ${remaining})`, type: "number", required: true, min: 0.01, max: remaining }] },
          { type: "external-link", label: "Need test dUSDC?", href: `${base}/c/${id}` },
        ],
      },
    });
  }
  const label = phase === "unbacked" || phase === "lapsed" ? "Wouldn't back it" : phase === "right" ? "Backed and right" : phase === "wrong" ? "Backed and wrong" : "Closed";
  return actionJson({ ...common, label, disabled: true, description: `This claim is closed (${label.toLowerCase()}). See the record on Claim.` });
}

export async function POST(req: Request, ctx: RouteContext<"/api/actions/claim/[id]">) {
  const { id } = await ctx.params;
  const url = new URL(req.url);
  const { account } = (await req.json().catch(() => ({}))) as { account?: string };
  if (!account || !isAddress(account)) return actionError("Missing or invalid account");
  if (!DUSDC_MINT) return actionError("Not configured", 503);
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return actionError("Claim not found", 404);
  const phase = phaseOf(claim, await chainNow());
  const user = createNoopSigner(address(account));
  const [profile] = await findProfilePda({ handle: claim.handle });
  const [ata] = await findAssociatedTokenPda({ owner: user.address, mint: DUSDC_MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const balance = await rpc.getTokenAccountBalance(ata).send().then((b) => Number(b.value.amount)).catch(() => 0);
  const ixs: Instruction[] = [];

  if (url.searchParams.get("action") === "back") {
    if (phase !== "waiting") return actionError("This claim can't be backed anymore.");
    const p = await getProfile(claim.handle);
    if (p?.wallet !== account) return actionError(`Only @${claim.handle}'s linked wallet can back this. Link it on the claim page first.`);
    if (balance < claim.stake) return actionError(`You need ${fmtUsdc(claim.stake)} dUSDC. Grab test dUSDC on the claim page.`);
    ixs.push(await getBackClaimInstructionAsync({ author: user, profile, claim: address(claim.address), authorToken: ata, mint: DUSDC_MINT }));
    return actionJson({ type: "transaction", transaction: await unsignedTx(user.address, ixs), message: `Locked ${fmtUsdc(claim.stake)} dUSDC behind it. Now anyone can fade you.` });
  }

  const act = url.searchParams.get("action");
  if (act === "buy" || act === "collect") {
    try {
      if (act === "collect") return actionJson({ type: "transaction", transaction: await unsignedTx(user.address, await claimIxs(account, claim.id)), message: "Winnings collected." });
      const side = url.searchParams.get("side") === "yes" ? "yes" : "no";
      const amt = Math.round(Number(url.searchParams.get("amount")) * 1e6);
      if (phase !== "backed") return actionError("Trading is closed for this claim.");
      if (!(amt >= 100_000)) return actionError("Enter at least 0.1 mUSDC.");
      const { quote, instructions } = await buyIxs(account, claim.id, side, amt, await chainNow());
      return actionJson({
        type: "transaction",
        transaction: await unsignedTx(user.address, instructions),
        message: `${side === "yes" ? "Backed" : "Faded"} @${claim.handle}: ${(quote.shares / 1e6).toFixed(2)} shares, odds now ${pct(quote.after)} right.`,
      });
    } catch (e) {
      return actionError((e as Error).message.split("\n")[0]);
    }
  }

  const amount = Math.round(Number(url.searchParams.get("amount")) * 1e6);
  if (!(amount > 0)) return actionError("Enter an amount above zero.");
  if (phase !== "backed") return actionError("Fading is closed for this claim.");
  if (amount > claim.stake - claim.fadeTotal) return actionError(`Only ${fmtUsdc(claim.stake - claim.fadeTotal)} dUSDC is left to fade.`);
  if (account === claim.backer) return actionError("You can't fade your own claim.");
  if (balance < amount) return actionError("Not enough test dUSDC. Grab some on the claim page.");
  ixs.push(await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: user, owner: user.address, mint: DUSDC_MINT }));
  ixs.push(await getFadeInstructionAsync({ fader: user, profile, claim: address(claim.address), faderToken: ata, mint: DUSDC_MINT, amount: BigInt(amount) }));
  return actionJson({ type: "transaction", transaction: await unsignedTx(user.address, ixs), message: `Faded @${claim.handle} for ${fmtUsdc(amount)} dUSDC.` });
}

export function OPTIONS() {
  return new Response(null, { headers: ACTION_HEADERS });
}
