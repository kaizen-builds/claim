// End-to-end check against a running app + cluster (localnet by default).
// Exercises the same Codama instructions the UI sends, plus the app's API routes
// (faucet, demo handle link) and the rendered pages.
// Usage: APP_URL=http://localhost:3311 RPC_URL=http://127.0.0.1:8899 npx tsx scripts/e2e.ts
import {
  address, appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc,
  createSolanaRpcSubscriptions, createTransactionMessage, generateKeyPairSigner, getBase64Decoder, getUtf8Encoder,
  lamports, pipe, sendAndConfirmTransactionFactory, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signBytes, signTransactionMessageWithSigners, getSignatureFromTransaction,
  type Instruction, type KeyPairSigner, getProgramDerivedAddress, getU64Encoder,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { readFileSync } from "node:fs";
import {
  CLAIM_PROGRAM_ADDRESS, fetchConfig, fetchClaim, fetchProfile, findConfigPda, findProfilePda,
  getBackClaimInstructionAsync, getClaimAuthorPayoutInstructionAsync, getClaimPayoutInstructionAsync,
  getCreateClaimInstructionAsync, getExpireUnbackedInstruction, getFadeInstructionAsync, getResolveInstruction, ClaimStatus,
} from "../src/claim-client";
import { linkMessage } from "../src/lib/linkMessage";

const APP = process.env.APP_URL ?? "http://localhost:3311";
const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8899";
const ws = (u: string) => { const x = new URL(u); x.protocol = x.protocol === "https:" ? "wss:" : "ws:"; if (x.port) x.port = String(Number(x.port) + 1); return x.toString(); };
const rpc = createSolanaRpc(RPC_URL);
const rpcSubscriptions = createSolanaRpcSubscriptions(ws(RPC_URL));
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const MINT = address(env.NEXT_PUBLIC_DUSDC_MINT);

let passed = 0;
function ok(cond: unknown, msg: string) {
  if (!cond) throw new Error("FAIL: " + msg);
  passed++;
  console.log("  ✔", msg);
}
async function send(payer: KeyPairSigner, ixs: Instruction[]) {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(payer, m), (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m), (m) => appendTransactionMessageInstructions(ixs, m));
  const signed = await signTransactionMessageWithSigners(msg);
  await sendAndConfirm(signed as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
  return getSignatureFromTransaction(signed);
}
const post = async (path: string, body: unknown) => {
  const r = await fetch(APP + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, json: await r.json() };
};
const ata = async (owner: string) => (await findAssociatedTokenPda({ owner: address(owner), mint: MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0];
const bal = async (owner: string) => Number((await rpc.getTokenAccountBalance(await ata(owner), { commitment: "confirmed" }).send()).value.amount) / 1e6;
const claimPda = async (id: number) => (await getProgramDerivedAddress({ programAddress: CLAIM_PROGRAM_ADDRESS, seeds: [getUtf8Encoder().encode("claim"), getU64Encoder().encode(BigInt(id))] }))[0];
const chainNow = async () => Number(await rpc.getBlockTime(await rpc.getSlot().send()).send());
const waitChain = async (t: number) => { while ((await chainNow()) < t) await sleep(1000); };
const page = async (path: string, expect?: string) => {
  // devnet RPC nodes can lag a few seconds behind each other: poll briefly for the expected text
  let t = "";
  for (let i = 0; i < 15; i++) {
    t = await (await fetch(APP + path)).text();
    if (!expect || t.includes(expect)) break;
    await sleep(2000);
  }
  return t;
};

async function main() {
  const ops = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(env.OPS_SECRET)));
  const [alice, f1, f2, creator] = await Promise.all([1, 2, 3, 4].map(() => generateKeyPairSigner()));
  const tag = Math.random().toString(36).slice(2, 6);
  const authorHandle = `e2e_a${tag}`;
  const ghostHandle = `e2e_g${tag}`;

  console.log("faucet");
  await send(ops, [getTransferSolInstruction({ source: ops, destination: creator.address, amount: lamports(30_000_000n) })]); // no airdrops on devnet
  for (const w of [alice, f1, f2]) {
    const r = await post("/api/faucet", { wallet: w.address });
    ok(r.status === 200 && r.json.dusdc === 100 && r.json.sol > 0, `faucet gave ${w.address.slice(0, 4)} 100 dUSDC + fee SOL`);
  }
  ok((await post("/api/faucet", { wallet: alice.address })).status === 429, "faucet rate-limits repeat requests");
  ok((await bal(alice.address)) === 100, "alice holds 100 dUSDC");

  console.log("create");
  const cfg = await fetchConfig(rpc, (await findConfigPda())[0]);
  const backWindow = Number(cfg.data.backWindow);
  const id0 = Number(cfg.data.claimCount);
  const resolvesAt = (await chainNow()) + backWindow + 30;
  for (const [i, h, text] of [[id0, authorHandle, "ETH flips $5k before January. Easy."], [id0 + 1, ghostHandle, "SOL above $300 by Dec 31."]] as const) {
    await send(creator, [await getCreateClaimInstructionAsync({ creator, claim: await claimPda(i), mint: MINT, handle: h, text, source: "CoinGecko daily close", postUrl: "", resolver: ops.address, stake: 50_000_000n, resolvesAt: BigInt(resolvesAt) })]);
  }
  ok((await fetchClaim(rpc, await claimPda(id0))).data.status === ClaimStatus.Open, `claims #${id0} and #${id0 + 1} created, open`);
  ok((await page(`/c/${id0}`)).includes("Waiting on the author"), "claim page renders the live on-chain claim");

  console.log("demo link");
  const msg = getUtf8Encoder().encode(linkMessage(authorHandle, alice.address));
  const badSig = getBase64Decoder().decode(await signBytes(f1.keyPair.privateKey, msg));
  ok((await post("/api/link", { wallet: alice.address, handle: authorHandle, signature: badSig })).status === 401, "link rejects a signature from another wallet");
  const sig = getBase64Decoder().decode(await signBytes(alice.keyPair.privateKey, msg));
  const link = await post("/api/link", { wallet: alice.address, handle: authorHandle, signature: sig });
  ok(link.status === 200, "link accepts the wallet's own signed message");
  ok((await fetchProfile(rpc, (await findProfilePda({ handle: authorHandle }))[0])).data.wallet === alice.address, "profile now points at alice's wallet");

  console.log("back + fade");
  const [profileA] = await findProfilePda({ handle: authorHandle });
  await send(alice, [await getBackClaimInstructionAsync({ author: alice, profile: profileA, claim: await claimPda(id0), authorToken: await ata(alice.address), mint: MINT })]);
  ok((await bal(alice.address)) === 50, "backing locked 50 dUSDC");
  await send(f1, [await getFadeInstructionAsync({ fader: f1, profile: profileA, claim: await claimPda(id0), faderToken: await ata(f1.address), mint: MINT, amount: 20_000_000n })]);
  await send(f2, [await getFadeInstructionAsync({ fader: f2, profile: profileA, claim: await claimPda(id0), faderToken: await ata(f2.address), mint: MINT, amount: 30_000_000n })]);
  const c = await fetchClaim(rpc, await claimPda(id0));
  ok(c.data.fadeTotal === 50_000_000n && c.data.faders === 2, "two faders matched the full stake");
  const relink = getBase64Decoder().decode(await signBytes(f1.keyPair.privateKey, getUtf8Encoder().encode(linkMessage(authorHandle, f1.address))));
  ok((await post("/api/link", { wallet: f1.address, handle: authorHandle, signature: relink })).status === 409, "handle with money locked can't be re-linked");
  ok((await page(`/c/${id0}`, "Backed")).includes("Backed"), "claim page shows Backed");

  console.log(`waiting ~${backWindow}s for the back window`);
  await waitChain(Number(c.data.backBy));
  const [profileG] = await findProfilePda({ handle: ghostHandle });
  ok((await page(`/c/${id0 + 1}`, "Wouldn")).includes("Wouldn"), "lapsed claim page shows wouldn't back it");
  await send(creator, [getExpireUnbackedInstruction({ profile: profileG, claim: await claimPda(id0 + 1) })]);
  ok((await fetchProfile(rpc, profileG)).data.unbacked === 1, `@${ghostHandle} stamped "wouldn't back it" on-chain`);
  ok((await page(`/u/${ghostHandle}`)).includes("wouldn"), "profile page shows the record");

  console.log("resolve + payouts");
  await waitChain(resolvesAt);
  await send(ops, [getResolveInstruction({ resolver: ops, profile: profileA, claim: await claimPda(id0), authorRight: false, evidence: "https://www.coingecko.com/en/coins/ethereum/historical_data" })]);
  await send(f1, [await getClaimPayoutInstructionAsync({ fader: f1, claim: await claimPda(id0), faderToken: await ata(f1.address), mint: MINT })]);
  await send(f2, [await getClaimPayoutInstructionAsync({ fader: f2, claim: await claimPda(id0), faderToken: await ata(f2.address), mint: MINT })]);
  await send(alice, [await getClaimAuthorPayoutInstructionAsync({ author: alice, profile: profileA, claim: await claimPda(id0), authorToken: await ata(alice.address), mint: MINT })]);
  ok((await bal(f1.address)) === 120 && (await bal(f2.address)) === 130 && (await bal(alice.address)) === 50, "payouts: faders 2x (120, 130), author keeps 50");
  ok((await page(`/c/${id0}`, "Backed and wrong")).includes("Backed and wrong"), "claim page shows Backed and wrong");
  console.log(`\n${passed} checks passed`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
