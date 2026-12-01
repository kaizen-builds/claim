// Solana Action for a claim: GET describes it (Blink card), POST returns an unsigned
// transaction to back it (author) or fade it (anyone else).
import { address, createNoopSigner, isAddress, type Instruction } from "@solana/kit";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstructionAsync, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { findProfilePda, getBackClaimInstructionAsync, getFadeInstructionAsync } from "@/claim-client";
import { ACTION_HEADERS, actionError, actionJson, unsignedTx } from "@/lib/server/actions";
import { chainNow, getClaim, getProfile, rpc } from "@/lib/server/chain";
import { DUSDC_MINT, fmtUsdc } from "@/lib/solana";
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
