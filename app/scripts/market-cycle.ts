// Full devnet cycle of a claim's fade market: link → create (5.5 min deadline) → author backs →
// market opens → trader fades (NO) and author backs on the market (YES) → deadline → resolver
// settles "author wrong" → outcome mirrored into the pm-AMM market → trader redeems winnings.
// Usage: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/market-cycle.ts
import {
  appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createTransactionMessage, generateKeyPairSigner,
  getSignatureFromTransaction, lamports, pipe, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners, sendAndConfirmTransactionFactory, createSolanaRpcSubscriptions, type Instruction, type KeyPairSigner,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstructionAsync, getMintToInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { readFileSync } from "node:fs";
import { fetchConfig, findConfigPda, findProfilePda, getBackClaimInstructionAsync, getCreateClaimInstructionAsync, getLinkHandleInstructionAsync, getResolveInstruction } from "@/claim-client";
import { chainNow, getClaim, rpc } from "@/lib/server/chain";
import { balancesOf, buyIxs, claimIxs, ensureMarket, getMarket, marketFaucet, mirrorResolution } from "@/lib/server/market";
import { getOps, sendAsOps } from "@/lib/server/ops";
import { setBackWindow } from "./demo-timing";
import { pct, stateOf } from "@/lib/market";
import { DUSDC_MINT, RPC_URL, findClaimPda, wsUrl } from "@/lib/solana";

async function main() {

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(wsUrl(RPC_URL)) });
async function send(payer: KeyPairSigner, ixs: Instruction[]) {
  const { value: bh } = await rpc.getLatestBlockhash().send();
  const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(payer, m), (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m), (m) => appendTransactionMessageInstructions(ixs, m));
  const signed = await signTransactionMessageWithSigners(msg);
  await sendAndConfirm(signed as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
  return getSignatureFromTransaction(signed);
}
const check = (c: unknown, m: string) => { if (!c) throw new Error("FAIL: " + m); console.log("  ✔", m); };

const ops = await getOps();
const mint = DUSDC_MINT!;
const trader = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync("/workspace/claim/keys/market-trader.json", "utf8"))));
const author = await generateKeyPairSigner();
const handle = `e2e_m${Date.now().toString(36).slice(-6)}`;

await sendAsOps([getTransferSolInstruction({ source: ops, destination: author.address, amount: lamports(60_000_000n) })]);
const [authorAta] = await findAssociatedTokenPda({ owner: author.address, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS });
await sendAsOps([
  await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: ops, owner: author.address, mint }),
  getMintToInstruction({ mint, token: authorAta, mintAuthority: ops, amount: 20_000_000n }),
  await getLinkHandleInstructionAsync({ attestor: ops, wallet: author.address, handle }),
]);
const cfg = await fetchConfig(rpc, (await findConfigPda())[0]);
const id = Number(cfg.data.claimCount);
const resolvesAt = (await chainNow()) + 330;
const [profile] = await findProfilePda({ handle });
await setBackWindow(60); // demo timing for this one claim, restored right after
try {
  await sendAsOps([await getCreateClaimInstructionAsync({ creator: ops, claim: await findClaimPda(id), mint, handle, text: "Market cycle test: SOL stays above $1 for five minutes.", source: "Claim resolver, e2e", postUrl: "", resolver: ops.address, stake: 10_000_000n, resolvesAt: BigInt(resolvesAt) })]);
} finally {
  await setBackWindow(86_400);
}
await send(author, [await getBackClaimInstructionAsync({ author, profile, claim: await findClaimPda(id), authorToken: authorAta, mint })]);
const claim = (await getClaim(id))!;
check(claim.status === "backed", `claim #${id} @${handle} backed`);

const m0 = await ensureMarket(claim, await chainNow());
check(m0.created, `market opened ${m0.address}`);
const b = await balancesOf(trader.address, null);
if (b.musdc < 30e6) {
  await marketFaucet(trader.address);
  await sleep(4000);
}
const p0 = stateOf((await getMarket(id))!, await chainNow()).price;
const fade = await buyIxs(trader.address, id, "no", 25e6, await chainNow());
await send(trader, fade.instructions);
const p1 = stateOf((await getMarket(id))!, await chainNow()).price;
check(p1 < p0, `fade moved YES ${pct(p0)} → ${pct(p1)} (${(fade.quote.shares / 1e6).toFixed(2)} NO shares, impact ${fade.quote.impactPct.toFixed(1)}%)`);

console.log("  … waiting for the deadline");
while ((await chainNow()) < resolvesAt + 2) await sleep(5000);
await sendAsOps([getResolveInstruction({ resolver: ops, profile, claim: await findClaimPda(id), authorRight: false, evidence: "https://claimonsol.vercel.app/e2e" })]);
const settled = (await getClaim(id))!;
check(settled.status === "resolved" && !settled.authorRight, "resolver settled: author wrong");
const mr = await mirrorResolution(settled, await chainNow());
check(mr.ok, "outcome mirrored into the pm-AMM market (NO wins)");
check((await getMarket(id))!.winningSide === 2, "market.winningSide = NO");

const before = (await balancesOf(trader.address, await getMarket(id))).musdc;
await send(trader, await claimIxs(trader.address, id));
const after = (await balancesOf(trader.address, await getMarket(id))).musdc;
check(after - before >= fade.quote.shares * 0.99, `fader redeemed ${((after - before) / 1e6).toFixed(2)} mUSDC for 25 in`);
console.log("ok");

}
main().catch((e) => { console.error(e); process.exit(1); });
