// Devnet end-to-end for Pyth auto-settlement. Creates two SOL/USD price claims
// (one that must be right, one that must be wrong), backs and fades them, waits
// for the deadline, then settles both through the app's /api/settle route,
// which calls resolve_with_pyth with Pyth's sponsored SOL/USD push-feed account.
// The backing window is shortened for the run and restored to 24h afterwards.
// Usage: APP_URL=http://localhost:3311 RPC_URL=https://api.devnet.solana.com npx tsx scripts/e2e-pyth.ts
import {
  address, appendTransactionMessageInstructions, getAddressEncoder, getProgramDerivedAddress, createKeyPairSignerFromBytes, createSolanaRpc, createSolanaRpcSubscriptions,
  createTransactionMessage, generateKeyPairSigner, pipe, sendAndConfirmTransactionFactory, setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners, type Instruction, type KeyPairSigner,
} from "@solana/kit";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { readFileSync } from "node:fs";
import {
  ClaimStatus, fetchClaim, fetchConfig, findConfigPda, findProfilePda, getBackClaimInstructionAsync, getClaimAuthorPayoutInstructionAsync,
  getClaimPayoutInstructionAsync, getCreatePriceClaimInstructionAsync, getFadeInstructionAsync, getLinkHandleInstructionAsync,
  getSetBackWindowInstruction, fetchPriceTerms, CLAIM_PROGRAM_ADDRESS,
} from "../src/claim-client";
import { findClaimPda } from "../src/lib/solana";
import { FEEDS } from "../src/lib/feeds";

const APP = process.env.APP_URL ?? "http://localhost:3311";
const RPC_URL = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const rpc = createSolanaRpc(RPC_URL);
const ws = new URL(RPC_URL); ws.protocol = ws.protocol === "https:" ? "wss:" : "ws:"; if (ws.port) ws.port = String(Number(ws.port) + 1);
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(ws.toString()) });
const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const MINT = address(env.NEXT_PUBLIC_DUSDC_MINT);
const SOL = FEEDS.find((f) => f.symbol === "SOL")!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
function ok(cond: unknown, msg: string) { if (!cond) throw new Error("FAIL: " + msg); passed++; console.log("  ✔", msg); }
async function send(payer: KeyPairSigner, ixs: Instruction[]) {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(payer, m), (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m), (m) => appendTransactionMessageInstructions(ixs, m));
  await sendAndConfirm((await signTransactionMessageWithSigners(msg)) as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
}
const post = async (path: string, body?: unknown) => {
  const r = await fetch(APP + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const ata = async (o: string) => (await findAssociatedTokenPda({ owner: address(o), mint: MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0];
const bal = async (o: string) => Number((await rpc.getTokenAccountBalance(await ata(o), { commitment: "confirmed" }).send()).value.amount) / 1e6;
const chainNow = async () => Number(await rpc.getBlockTime(await rpc.getSlot({ commitment: "confirmed" }).send()).send());
const page = async (path: string, expect: string) => { let t = ""; for (let i = 0; i < 15; i++) { t = await (await fetch(APP + path)).text(); if (t.includes(expect)) break; await sleep(2000); } return t; };

async function main() {
  const ops = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(env.OPS_SECRET)));
  const [config] = await findConfigPda();
  const setWindow = (s: number) => send(ops, [getSetBackWindowInstruction({ admin: ops, config, backWindow: BigInt(s) })]);

  console.log("draft");
  const d = await post("/api/draft", { text: "SOL is going above $1 by next week. Lock it in." });
  ok(d.status === 200 && d.json.draft.kind === "price" && d.json.draft.price.symbol === "SOL" && d.json.draft.price.threshold === "1", "drafter turns a SOL call into Pyth SOL/USD > $1 terms");

  const [author, fader] = await Promise.all([generateKeyPairSigner(), generateKeyPairSigner()]);
  for (const w of [author, fader]) ok((await post("/api/faucet", { wallet: w.address })).status === 200, `faucet funded ${w.address.slice(0, 4)}`);
  const tag = Math.random().toString(36).slice(2, 6);
  const handle = `e2e_p${tag}`;
  await send(ops, [await getLinkHandleInstructionAsync({ attestor: ops, wallet: author.address, handle })]);
  const [profile] = await findProfilePda({ handle });

  await setWindow(20);
  try {
    const cfg = await fetchConfig(rpc, config);
    const id0 = Number(cfg.data.claimCount);
    const resolvesAt = (await chainNow()) + 20 + 25;
    const feedId = Uint8Array.from(Buffer.from(SOL.feedId, "hex"));
    const claims: { id: number; addr: Awaited<ReturnType<typeof findClaimPda>>; above: boolean }[] = [];
    for (const [i, above] of [[0, true], [1, false]] as const) {
      const addr = await findClaimPda(id0 + i);
      await send(ops, [await getCreatePriceClaimInstructionAsync({
        creator: ops, claim: addr, mint: MINT, handle, text: `SOL is ${above ? "above" : "below"} $1 at the deadline.`, source: "Pyth SOL/USD", postUrl: "",
        feedId, threshold: 1n, expo: 0, above, stake: 10_000_000n, resolvesAt: BigInt(resolvesAt),
      })]);
      claims.push({ id: id0 + i, addr, above });
    }
    const [termsPda] = await getProgramDerivedAddress({ programAddress: CLAIM_PROGRAM_ADDRESS, seeds: [new TextEncoder().encode("terms"), getAddressEncoder().encode(claims[0].addr)] });
    const terms = await fetchPriceTerms(rpc, termsPda);
    ok(Buffer.from(terms.data.feedId).toString("hex") === SOL.feedId && terms.data.threshold === 1n && terms.data.above, `claim #${claims[0].id} stores Pyth feed, threshold and direction on-chain`);
    ok((await fetchClaim(rpc, claims[0].addr)).data.resolver === "11111111111111111111111111111111", "price claims have no human resolver");

    for (const c of claims) {
      await send(author, [await getBackClaimInstructionAsync({ author, profile, claim: c.addr, authorToken: await ata(author.address), mint: MINT })]);
      await send(fader, [await getFadeInstructionAsync({ fader, profile, claim: c.addr, faderToken: await ata(fader.address), mint: MINT, amount: 5_000_000n })]);
    }
    ok((await bal(author.address)) === 80 && (await bal(fader.address)) === 90, "both claims backed (2×10) and faded (2×5)");
    const early = await post(`/api/settle/${claims[0].id}`);
    ok(early.status === 425, "settling before the deadline is refused");

    console.log("waiting for the deadline and a fresh Pyth price");
    while ((await chainNow()) < resolvesAt) await sleep(2000);
    for (const c of claims) {
      let r = await post(`/api/settle/${c.id}`);
      for (let i = 0; i < 30 && r.status === 425; i++) { await sleep(5000); r = await post(`/api/settle/${c.id}`); }
      ok(r.status === 200 && r.json.signature, `claim #${c.id} settled from Pyth (SOL ≈ $${Number(r.json.price).toFixed(2)})`);
    }
    const [a, b] = await Promise.all(claims.map((c) => fetchClaim(rpc, c.addr)));
    ok(a.data.status === ClaimStatus.Resolved && a.data.authorRight && b.data.status === ClaimStatus.Resolved && !b.data.authorRight, "above-$1 claim right, below-$1 claim wrong");
    ok((await post(`/api/settle/${claims[0].id}`)).status === 409, "can't settle twice");

    await send(author, [await getClaimAuthorPayoutInstructionAsync({ author, profile, claim: claims[0].addr, authorToken: await ata(author.address), mint: MINT })]);
    await send(author, [await getClaimAuthorPayoutInstructionAsync({ author, profile, claim: claims[1].addr, authorToken: await ata(author.address), mint: MINT })]);
    await send(fader, [await getClaimPayoutInstructionAsync({ fader, claim: claims[1].addr, faderToken: await ata(fader.address), mint: MINT })]);
    ok((await bal(author.address)) === 100 && (await bal(fader.address)) === 100, "payouts: author +15/-5, fader -5/+10 (even money)");
    ok((await page(`/c/${claims[0].id}`, "Pyth price at the deadline")).includes("Pyth price at the deadline"), "claim page shows the settling Pyth price");
  } finally {
    await setWindow(86400);
    console.log("back window restored to 24h");
  }
  console.log(`\n${passed} checks passed`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
