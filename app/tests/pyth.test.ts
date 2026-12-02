// Program tests for Pyth auto-settlement, run in LiteSVM against the built
// program (anchor/target/deploy/claim.so). Price updates are hand-written
// PriceUpdateV2 accounts owned by the Pyth receiver, and the clock is warped
// past each deadline, so every edge of resolve_with_pyth is covered offline.
// Run: npm run test:program  (after `anchor build`)
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  address, appendTransactionMessageInstructions, createTransactionMessage, generateKeyPairSigner, lamports, pipe,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
  getProgramDerivedAddress, getU64Encoder, getUtf8Encoder, getAddressEncoder, type Address, type Instruction, type KeyPairSigner,
} from "@solana/kit";
import { LiteSVM, FailedTransactionMetadata } from "litesvm";
import { getCreateAccountInstruction } from "@solana-program/system";
import {
  TOKEN_PROGRAM_ADDRESS, getInitializeMint2Instruction, getMintSize, findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstructionAsync, getMintToInstruction,
} from "@solana-program/token";
import {
  CLAIM_PROGRAM_ADDRESS, getInitializeInstructionAsync, getLinkHandleInstructionAsync, getCreatePriceClaimInstructionAsync,
  getCreateClaimInstructionAsync, getBackClaimInstructionAsync, getFadeInstructionAsync, getResolveWithPythInstructionAsync,
  getResolveInstruction, getClaimAuthorPayoutInstructionAsync, getClaimPayoutInstructionAsync, findProfilePda,
  decodeClaim, decodePriceTerms, ClaimStatus,
} from "../src/claim-client";

const SO = fileURLToPath(new URL("../../anchor/target/deploy/claim.so", import.meta.url));
const RECEIVER = address("rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ");
const DISC = [34, 241, 35, 99, 157, 126, 244, 205];
const SOL_FEED = Uint8Array.from(Buffer.from("ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d", "hex"));
const BTC_FEED = Uint8Array.from(Buffer.from("e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43", "hex"));
const BACK_WINDOW = 60n;

function priceUpdate(o: { feed?: Uint8Array; price: bigint; expo?: number; publishTime: bigint; level?: "full" | "partial" }) {
  const full = (o.level ?? "full") === "full";
  const d = Buffer.alloc(full ? 134 : 135);
  d.set(DISC, 0);
  let i = 40;
  if (full) d[i++] = 1; else { d[i++] = 0; d[i++] = 5; }
  d.set(o.feed ?? SOL_FEED, i); i += 32;
  d.writeBigInt64LE(o.price, i); i += 8;
  d.writeBigUInt64LE(1000n, i); i += 8; // conf
  d.writeInt32LE(o.expo ?? -8, i); i += 4;
  d.writeBigInt64LE(o.publishTime, i); i += 8;
  d.writeBigInt64LE(o.publishTime - 1n, i); i += 8; // prev publish
  return new Uint8Array(d);
}

class World {
  svm = new LiteSVM();
  constructor() { this.svm.addProgramFromFile(CLAIM_PROGRAM_ADDRESS, SO); }
  now() { return this.svm.getClock().unixTimestamp; }
  warp(to: bigint) { const c = this.svm.getClock(); c.unixTimestamp = to; c.slot += 10n; this.svm.setClock(c); this.svm.expireBlockhash(); }
  async send(payer: KeyPairSigner, ixs: Instruction[]) {
    const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(payer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash({ blockhash: this.svm.latestBlockhash(), lastValidBlockHeight: 0n }, m),
      (m) => appendTransactionMessageInstructions(ixs, m));
    const r = this.svm.sendTransaction(await signTransactionMessageWithSigners(msg));
    this.svm.expireBlockhash();
    return r;
  }
  async ok(payer: KeyPairSigner, ixs: Instruction[]) {
    const r = await this.send(payer, ixs);
    if (r instanceof FailedTransactionMetadata) throw new Error("tx failed:\n" + r.meta().logs().join("\n"));
    return r;
  }
  async fails(payer: KeyPairSigner, ixs: Instruction[], error: string) {
    const r = await this.send(payer, ixs);
    assert.ok(r instanceof FailedTransactionMetadata, `expected failure ${error}`);
    const logs = r.meta().logs().join("\n");
    assert.match(logs, new RegExp(error), logs);
  }
  setPrice(addr: Address, data: Uint8Array, owner: Address = RECEIVER) {
    this.svm.setAccount({ address: addr, programAddress: owner, lamports: lamports(10_000_000n), data, executable: false, space: BigInt(data.length) });
  }
  data(addr: Address) { const a = this.svm.getAccount(addr); assert.ok(a.exists); return a.data; }
}

async function setup() {
  const w = new World();
  const [ops, author, fader, mint] = await Promise.all([0, 1, 2, 3].map(() => generateKeyPairSigner()));
  for (const k of [ops, author, fader]) w.svm.airdrop(k.address, lamports(10_000_000_000n));
  const space = BigInt(getMintSize());
  await w.ok(ops, [
    getCreateAccountInstruction({ payer: ops, newAccount: mint, lamports: lamports(w.svm.minimumBalanceForRentExemption(space)), space, programAddress: TOKEN_PROGRAM_ADDRESS }),
    getInitializeMint2Instruction({ mint: mint.address, decimals: 6, mintAuthority: ops.address }),
    await getInitializeInstructionAsync({ admin: ops, mint: mint.address, backWindow: BACK_WINDOW, attestor: ops.address }),
  ]);
  const ata = async (o: Address) => (await findAssociatedTokenPda({ owner: o, mint: mint.address, tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0];
  for (const k of [author, fader]) {
    await w.ok(ops, [
      await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: ops, owner: k.address, mint: mint.address }),
      getMintToInstruction({ mint: mint.address, token: await ata(k.address), mintAuthority: ops, amount: 100_000_000n }),
    ]);
  }
  const balance = (o: Address) => ata(o).then((a) => Buffer.from(w.data(a)).readBigUInt64LE(64));
  let nextId = 0n;
  const claimPda = async (id: bigint) => (await getProgramDerivedAddress({ programAddress: CLAIM_PROGRAM_ADDRESS, seeds: [getUtf8Encoder().encode("claim"), getU64Encoder().encode(id)] }))[0];
  const termsPda = async (c: Address) => (await getProgramDerivedAddress({ programAddress: CLAIM_PROGRAM_ADDRESS, seeds: [getUtf8Encoder().encode("terms"), getAddressEncoder().encode(c)] }))[0];

  /** SOL above (or below) $70, backed with 10 and faded with 4. */
  async function backedPriceClaim(handle: string, opts: { above?: boolean; feed?: Uint8Array } = {}) {
    const id = nextId++;
    const claim = await claimPda(id);
    const resolvesAt = w.now() + BACK_WINDOW + 60n;
    await w.ok(ops, [await getLinkHandleInstructionAsync({ attestor: ops, wallet: author.address, handle })]);
    await w.ok(ops, [await getCreatePriceClaimInstructionAsync({
      creator: ops, claim, mint: mint.address, handle, text: "SOL closes above $70", source: "Pyth SOL/USD", postUrl: "",
      feedId: opts.feed ?? SOL_FEED, threshold: 70n, expo: 0, above: opts.above ?? true, stake: 10_000_000n, resolvesAt,
    })]);
    const [profile] = await findProfilePda({ handle });
    await w.ok(author, [await getBackClaimInstructionAsync({ author, profile, claim, authorToken: await ata(author.address), mint: mint.address })]);
    await w.ok(fader, [await getFadeInstructionAsync({ fader, profile, claim, faderToken: await ata(fader.address), mint: mint.address, amount: 4_000_000n })]);
    return { id, claim, profile, resolvesAt, terms: await termsPda(claim) };
  }
  return { w, ops, author, fader, mint, ata, balance, backedPriceClaim, claimPda };
}

const PRICE_ACCT = async () => (await generateKeyPairSigner()).address;

test("price claim stores its Pyth terms and closes the manual resolver path", async () => {
  const s = await setup();
  const c = await s.backedPriceClaim("alice");
  const claim = decodeClaim(s.w.svm.getAccount(c.claim) as never).data;
  assert.equal(claim.resolver, "11111111111111111111111111111111");
  assert.equal(claim.status, ClaimStatus.Backed);
  const terms = decodePriceTerms(s.w.svm.getAccount(c.terms) as never).data;
  assert.deepEqual(Uint8Array.from(terms.feedId), SOL_FEED);
  assert.equal(terms.threshold, 70n);
  assert.equal(terms.above, true);
  s.w.warp(c.resolvesAt + 1n);
  await s.w.fails(s.ops, [getResolveInstruction({ resolver: s.ops, profile: c.profile, claim: c.claim, authorRight: false, evidence: "x" })], "NotResolver|ConstraintHasOne");
});

test("settles author-right from a Pyth price after the deadline and pays out", async () => {
  const s = await setup();
  const c = await s.backedPriceClaim("alice");
  const px = await PRICE_ACCT();
  s.w.setPrice(px, priceUpdate({ price: 7_236_500_149n, publishTime: c.resolvesAt + 5n }));
  const ix = await getResolveWithPythInstructionAsync({ profile: c.profile, claim: c.claim, priceUpdate: px });
  await s.w.fails(s.ops, [ix], "TooEarly");
  s.w.warp(c.resolvesAt + 10n);
  const anyone = await generateKeyPairSigner();
  s.w.svm.airdrop(anyone.address, lamports(1_000_000_000n));
  await s.w.ok(anyone, [ix]); // permissionless
  const claim = decodeClaim(s.w.svm.getAccount(c.claim) as never).data;
  assert.equal(claim.status, ClaimStatus.Resolved);
  assert.equal(claim.authorRight, true);
  assert.equal(claim.evidence, `pyth:${px}`);
  const terms = decodePriceTerms(s.w.svm.getAccount(c.terms) as never).data;
  assert.equal(terms.settledPrice, 7_236_500_149n);
  assert.equal(terms.settledExpo, -8);
  assert.equal(terms.publishTime, c.resolvesAt + 5n);
  const before = await s.balance(s.author.address);
  await s.w.ok(s.author, [await getClaimAuthorPayoutInstructionAsync({ author: s.author, profile: c.profile, claim: c.claim, authorToken: await s.ata(s.author.address), mint: s.mint.address })]);
  assert.equal((await s.balance(s.author.address)) - before, 14_000_000n); // stake 10 + faded 4
  await s.w.fails(s.ops, [ix], "NotBacked"); // can't settle twice
});

test("below-threshold claims settle author-wrong and faders collect", async () => {
  const s = await setup();
  const c = await s.backedPriceClaim("bob", { above: false });
  const px = await PRICE_ACCT();
  s.w.setPrice(px, priceUpdate({ price: 7_236_500_149n, publishTime: c.resolvesAt }));
  s.w.warp(c.resolvesAt + 1n);
  await s.w.ok(s.ops, [await getResolveWithPythInstructionAsync({ profile: c.profile, claim: c.claim, priceUpdate: px })]);
  assert.equal(decodeClaim(s.w.svm.getAccount(c.claim) as never).data.authorRight, false);
  const before = await s.balance(s.fader.address);
  await s.w.ok(s.fader, [await getClaimPayoutInstructionAsync({ fader: s.fader, claim: c.claim, faderToken: await s.ata(s.fader.address), mint: s.mint.address })]);
  assert.equal((await s.balance(s.fader.address)) - before, 8_000_000n); // even money
});

test("rejects forged, partial, wrong-feed and out-of-window price updates", async () => {
  const s = await setup();
  const c = await s.backedPriceClaim("carol");
  s.w.warp(c.resolvesAt + 400n);
  const resolveWith = async (data: Uint8Array, owner?: Address) => {
    const px = await PRICE_ACCT();
    s.w.setPrice(px, data, owner);
    return getResolveWithPythInstructionAsync({ profile: c.profile, claim: c.claim, priceUpdate: px });
  };
  const good = { price: 9_000_000_000n, publishTime: c.resolvesAt + 30n };
  await s.w.fails(s.ops, [await resolveWith(priceUpdate(good), s.ops.address)], "NotPythAccount|ConstraintOwner");
  await s.w.fails(s.ops, [await resolveWith(priceUpdate({ ...good, level: "partial" }))], "PartialVerification");
  await s.w.fails(s.ops, [await resolveWith(priceUpdate({ ...good, feed: BTC_FEED }))], "WrongFeed");
  await s.w.fails(s.ops, [await resolveWith(priceUpdate({ ...good, publishTime: c.resolvesAt - 1n }))], "PriceOutsideWindow");
  await s.w.fails(s.ops, [await resolveWith(priceUpdate({ ...good, publishTime: c.resolvesAt + 301n }))], "PriceOutsideWindow");
  const bad = priceUpdate(good); bad[0] = 0;
  await s.w.fails(s.ops, [await resolveWith(bad)], "NotPythAccount");
  await s.w.ok(s.ops, [await resolveWith(priceUpdate({ ...good, publishTime: c.resolvesAt + 300n }))]); // window edge is inclusive
});

test("non-price claims still use the named resolver", async () => {
  const s = await setup();
  const id = 0n;
  const claim = await s.claimPda(id);
  await s.w.ok(s.ops, [await getCreateClaimInstructionAsync({
    creator: s.ops, claim, mint: s.mint.address, handle: "dave", text: "The launch ships before Friday", source: "Project blog",
    postUrl: "", resolver: s.ops.address, stake: 5_000_000n, resolvesAt: s.w.now() + BACK_WINDOW + 60n,
  })]);
  const c = decodeClaim(s.w.svm.getAccount(claim) as never).data;
  assert.equal(c.resolver, s.ops.address);
  assert.equal(c.status, ClaimStatus.Open);
});
