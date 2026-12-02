// Seeds clearly-labelled DEMO claims (handles start with "demo_") so the feed isn't empty.
// Every claim is a real on-chain account; the handles and takes are made up.
// Usage: RPC_URL=... npx tsx scripts/seed.ts        (create)
//        RPC_URL=... CLUSTER=localnet npx tsx scripts/seed.ts stamp  (stamp lapsed demo claims)
import {
  address, appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc, createSolanaRpcSubscriptions,
  createTransactionMessage, generateKeyPairSigner, getProgramDerivedAddress, getU64Encoder, getUtf8Encoder, lamports, pipe,
  sendAndConfirmTransactionFactory, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners, type Instruction, type KeyPairSigner,
} from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import { findAssociatedTokenPda, getCreateAssociatedTokenIdempotentInstructionAsync, getMintToInstruction, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { readFileSync } from "node:fs";
import {
  CLAIM_PROGRAM_ADDRESS, ClaimStatus, fetchConfig, findConfigPda, findProfilePda, getBackClaimInstructionAsync, getClaimDecoder,
  getCreateClaimInstructionAsync, getCreatePriceClaimInstructionAsync, getExpireUnbackedInstruction, getFadeInstructionAsync, getLinkHandleInstructionAsync,
} from "../src/claim-client";

const RPC_URL = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const ws = (u: string) => { const x = new URL(u); x.protocol = x.protocol === "https:" ? "wss:" : "ws:"; if (x.port) x.port = String(Number(x.port) + 1); return x.toString(); };
const rpc = createSolanaRpc(RPC_URL);
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(ws(RPC_URL)) });
const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const MINT = address(env.NEXT_PUBLIC_DUSDC_MINT);

async function send(payer: KeyPairSigner, ixs: Instruction[]) {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(payer, m), (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m), (m) => appendTransactionMessageInstructions(ixs, m));
  await sendAndConfirm((await signTransactionMessageWithSigners(msg)) as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
}
const claimPda = async (id: number) => (await getProgramDerivedAddress({ programAddress: CLAIM_PROGRAM_ADDRESS, seeds: [getUtf8Encoder().encode("claim"), getU64Encoder().encode(BigInt(id))] }))[0];
const ata = async (owner: string) => (await findAssociatedTokenPda({ owner: address(owner), mint: MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0];

async function fund(ops: KeyPairSigner, who: KeyPairSigner) {
  await send(ops, [
    getTransferSolInstruction({ source: ops, destination: who.address, amount: lamports(20_000_000n) }),
    await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: ops, owner: who.address, mint: MINT }),
    getMintToInstruction({ mint: MINT, token: await ata(who.address), mintAuthority: ops, amount: 100_000_000n }),
  ]);
}

async function main() {
  const ops = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(env.OPS_SECRET)));
  if (process.argv[2] === "stamp") {
    const cfg = await fetchConfig(rpc, (await findConfigPda())[0]);
    const now = Number(await rpc.getBlockTime(await rpc.getSlot().send()).send());
    for (let i = 0; i < Number(cfg.data.claimCount); i++) {
      const info = await rpc.getAccountInfo(await claimPda(i), { encoding: "base64" }).send();
      const c = getClaimDecoder().decode(Buffer.from(info.value!.data[0], "base64"));
      if (c.handle.startsWith("demo_") && c.status === ClaimStatus.Open && now >= Number(c.backBy)) {
        await send(ops, [getExpireUnbackedInstruction({ profile: (await findProfilePda({ handle: c.handle }))[0], claim: await claimPda(i) })]);
        console.log(`stamped #${i} @${c.handle}: wouldn't back it`);
      }
    }
    return;
  }

  const cfg = await fetchConfig(rpc, (await findConfigPda())[0]);
  let id = Number(cfg.data.claimCount);
  const dec31 = BigInt(Date.UTC(2026, 11, 31, 23, 59) / 1000);
  const create = async (handle: string, text: string, source: string, stake: number, resolvesAt: bigint) => {
    const claim = await claimPda(id);
    await send(ops, [await getCreateClaimInstructionAsync({ creator: ops, claim, mint: MINT, handle, text, source, postUrl: "", resolver: ops.address, stake: BigInt(stake * 1e6), resolvesAt })]);
    console.log(`created #${id} @${handle}`);
    return { id: id++, claim };
  };

  // SEED_PRICE=1 adds one DEMO price claim that Pyth settles on its own.
  if (process.env.SEED_PRICE) {
    const claim = await claimPda(id);
    await send(ops, [await getCreatePriceClaimInstructionAsync({
      creator: ops, claim, mint: MINT, handle: "demo_frank", text: "SOL is above $100 on Dec 31, 2026 (UTC).",
      source: "Pyth SOL/USD, first price published in the 5 minutes after the deadline", postUrl: "",
      feedId: Uint8Array.from(Buffer.from("ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d", "hex")),
      threshold: 100n, expo: 0, above: true, stake: 40_000_000n, resolvesAt: dec31,
    })]);
    console.log(`created #${id} @demo_frank (Pyth price claim)`);
    return;
  }
  // Lapses (no one backs it): becomes "wouldn't back it" after the window.
  if (!process.env.SEED_EXTRA) await create("demo_carol", "This memecoin does 10x by Friday. Screenshot this.", "Birdeye price at 00:00 UTC, Friday", 100, dec31);
  // Waiting on the author (SEED_EXTRA=1 adds only this one).
  await create(process.env.SEED_EXTRA ? "demo_erin" : "demo_bob", "SOL above $300 by Dec 31. Not even close.", "Pyth SOL/USD at 23:59 UTC, Dec 31 2026", 25, dec31);
  if (process.env.SEED_EXTRA) return;
  // Backed and faded.
  const alice = await generateKeyPairSigner();
  const [f1, f2] = [await generateKeyPairSigner(), await generateKeyPairSigner()];
  for (const w of [alice, f1, f2]) await fund(ops, w);
  const [profileA] = await findProfilePda({ handle: "demo_alice" });
  await send(ops, [await getLinkHandleInstructionAsync({ attestor: ops, wallet: alice.address, handle: "demo_alice" })]);
  const a = await create("demo_alice", "ETH flips $5k before January. Easy.", "CoinGecko ETH/USD daily close, Dec 31 2026", 50, dec31);
  await send(alice, [await getBackClaimInstructionAsync({ author: alice, profile: profileA, claim: a.claim, authorToken: await ata(alice.address), mint: MINT })]);
  await send(f1, [await getFadeInstructionAsync({ fader: f1, profile: profileA, claim: a.claim, faderToken: await ata(f1.address), mint: MINT, amount: 15_000_000n })]);
  await send(f2, [await getFadeInstructionAsync({ fader: f2, profile: profileA, claim: a.claim, faderToken: await ata(f2.address), mint: MINT, amount: 20_000_000n })]);
  console.log(`backed #${a.id} and faded 35 of 50`);
}
main().catch((e) => { console.error(e); process.exit(1); });
