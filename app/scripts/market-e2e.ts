// Devnet check of the fade market: opens the pm-AMM market for a backed claim, then a fresh
// trader buys YES (back) and NO (fade) through the same instructions the app and Blink use.
// Asserts each fill matches the off-chain quote within 1% and that odds move with flow.
// Usage: npx tsx --env-file=.env.local scripts/market-e2e.ts <claimId>
import {
  appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createTransactionMessage, getSignatureFromTransaction,
  pipe, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
  sendAndConfirmTransactionFactory, createSolanaRpcSubscriptions, type Instruction,
} from "@solana/kit";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { chainNow, getClaim, rpc } from "@/lib/server/chain";
import { balancesOf, buyIxs, ensureMarket, getMarket, marketFaucet } from "@/lib/server/market";
import { pct, stateOf } from "@/lib/market";
import { RPC_URL, wsUrl } from "@/lib/solana";
import { Keypair } from "@solana/web3.js";
import { lamports } from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import { getOps, sendAsOps } from "@/lib/server/ops";

async function main() {

const id = Number(process.argv[2] ?? 8);
const KEY = "/workspace/claim/keys/market-trader.json"; // devnet-only throwaway trader
if (!existsSync(KEY)) writeFileSync(KEY, JSON.stringify(Array.from(Keypair.generate().secretKey)));
const trader = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(KEY, "utf8"))));
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(wsUrl(RPC_URL)) });

async function send(ixs: Instruction[]) {
  const { value: bh } = await rpc.getLatestBlockhash().send();
  const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(trader, m), (m) => setTransactionMessageLifetimeUsingBlockhash(bh, m), (m) => appendTransactionMessageInstructions(ixs, m));
  const signed = await signTransactionMessageWithSigners(msg);
  await sendAndConfirm(signed as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
  return getSignatureFromTransaction(signed);
}

const claim = await getClaim(id);
if (!claim) throw new Error("no claim");
console.log(`claim #${id} @${claim.handle} ${claim.status}`);
console.log("market:", await ensureMarket(claim, await chainNow()));
let bal = await balancesOf(trader.address, await getMarket(id));
if (bal.musdc < 100e6) {
  console.log("faucet:", await marketFaucet(trader.address));
  await new Promise((r) => setTimeout(r, 4000));
}
if ((await rpc.getBalance(trader.address).send()).value < 20_000_000n) await sendAsOps([getTransferSolInstruction({ source: await getOps(), destination: trader.address, amount: lamports(50_000_000n) })]);
console.log("trader", trader.address, "SOL", Number((await rpc.getBalance(trader.address).send()).value) / 1e9);

for (const [side, amt] of [["yes", 20], ["no", 50]] as const) {
  const now = await chainNow();
  const before = stateOf((await getMarket(id))!, now).price;
  bal = await balancesOf(trader.address, await getMarket(id));
  const { quote, instructions } = await buyIxs(trader.address, id, side, amt * 1e6, now);
  const sig = await send(instructions);
  const m = (await getMarket(id))!;
  const after = stateOf(m, await chainNow()).price;
  const got = (await balancesOf(trader.address, m))[side] - bal[side];
  const err = Math.abs(got - quote.shares) / quote.shares;
  console.log(`${side === "yes" ? "BACK" : "FADE"} ${amt} mUSDC -> ${(got / 1e6).toFixed(3)} shares (quote ${(quote.shares / 1e6).toFixed(3)}, off ${(err * 100).toFixed(2)}%), impact ${quote.impactPct.toFixed(2)}%, YES ${pct(before)} -> ${pct(after)}  ${sig}`);
  if (err > 0.01) throw new Error("fill differs from quote by >1%");
  if (side === "yes" ? !(after > before) : !(after < before)) throw new Error("odds didn't move with flow");
}
console.log("ok");

}
main().catch((e) => { console.error(e); process.exit(1); });
