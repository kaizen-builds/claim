import * as anchor from "@anchor-lang/core";
import { Program, BN } from "@anchor-lang/core";
import {
  createMint,
  createAccount,
  mintTo,
  getAccount,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import { Connection, Keypair, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { assert } from "chai";
import { Claim } from "../target/types/claim";

const USDC = (n: number) => new BN(n * 1_000_000);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("claim: put up or shut up", () => {
  const env = anchor.AnchorProvider.env();
  const provider = new anchor.AnchorProvider(
    new Connection(env.connection.rpcEndpoint, "confirmed"),
    env.wallet,
    { commitment: "confirmed", preflightCommitment: "confirmed" }
  );
  anchor.setProvider(provider);
  const program = anchor.workspace.claim as Program<Claim>;
  const conn = provider.connection;
  const admin = (provider.wallet as anchor.Wallet).payer;

  const attestor = Keypair.generate();
  const fakeAttestor = Keypair.generate();
  const resolver = Keypair.generate();
  const alice = Keypair.generate(); // author who backs
  const fader1 = Keypair.generate();
  const fader2 = Keypair.generate();
  const rando = Keypair.generate();

  const BACK_WINDOW = 4; // seconds (24h on devnet)
  let mint: PublicKey;
  const ata: Record<string, PublicKey> = {};

  const pda = (seeds: (Buffer | Uint8Array)[]) =>
    PublicKey.findProgramAddressSync(seeds, program.programId)[0];
  const configPda = pda([Buffer.from("config")]);
  const profilePda = (h: string) => pda([Buffer.from("profile"), Buffer.from(h)]);
  const claimPda = (id: number) =>
    pda([Buffer.from("claim"), new BN(id).toArrayLike(Buffer, "le", 8)]);
  const vaultPda = (c: PublicKey) => pda([Buffer.from("vault"), c.toBuffer()]);
  const positionPda = (c: PublicKey, f: PublicKey) =>
    pda([Buffer.from("position"), c.toBuffer(), f.toBuffer()]);

  const chainNow = async () => {
    const slot = await conn.getSlot();
    return (await conn.getBlockTime(slot))!;
  };
  const waitUntilChain = async (t: number) => {
    while ((await chainNow()) < t) await sleep(500);
  };
  const bal = async (k: PublicKey) => Number((await getAccount(conn, k)).amount) / 1e6;

  async function expectErr(p: Promise<unknown>, code: string) {
    try {
      await p;
    } catch (e) {
      assert.include(String(e) + JSON.stringify((e as any).logs ?? ""), code);
      return;
    }
    assert.fail(`expected ${code}`);
  }

  const create = (id: number, handle: string, stake: BN, resolvesAt: number, text = "ETH flips $5k before January. Easy.") =>
    program.methods
      .createClaim(handle, text, "CoinGecko ETH/USD daily close", "https://x.com/demo/status/1", resolver.publicKey, stake, new BN(resolvesAt))
      .accountsPartial({
        creator: admin.publicKey,
        config: configPda,
        profile: profilePda(handle),
        claim: claimPda(id),
        vault: vaultPda(claimPda(id)),
        mint,
      })
      .rpc();

  const back = (id: number, handle: string, who: Keypair) =>
    program.methods
      .backClaim()
      .accountsPartial({
        author: who.publicKey,
        config: configPda,
        profile: profilePda(handle),
        claim: claimPda(id),
        vault: vaultPda(claimPda(id)),
        authorToken: ata[who.publicKey.toBase58()],
        mint,
      })
      .signers([who])
      .rpc();

  const fade = (id: number, handle: string, who: Keypair, amount: BN) =>
    program.methods
      .fade(amount)
      .accountsPartial({
        fader: who.publicKey,
        config: configPda,
        profile: profilePda(handle),
        claim: claimPda(id),
        position: positionPda(claimPda(id), who.publicKey),
        vault: vaultPda(claimPda(id)),
        faderToken: ata[who.publicKey.toBase58()],
        mint,
      })
      .signers([who])
      .rpc();

  const resolve = (id: number, handle: string, who: Keypair, right: boolean) =>
    program.methods
      .resolve(right, "https://www.coingecko.com/en/coins/ethereum/historical_data")
      .accountsPartial({ resolver: who.publicKey, profile: profilePda(handle), claim: claimPda(id) })
      .signers([who])
      .rpc();

  const faderPayout = (id: number, who: Keypair) =>
    program.methods
      .claimPayout()
      .accountsPartial({
        fader: who.publicKey,
        config: configPda,
        claim: claimPda(id),
        position: positionPda(claimPda(id), who.publicKey),
        vault: vaultPda(claimPda(id)),
        faderToken: ata[who.publicKey.toBase58()],
        mint,
      })
      .signers([who])
      .rpc();

  const authorPayout = (id: number, handle: string, who: Keypair) =>
    program.methods
      .claimAuthorPayout()
      .accountsPartial({
        author: who.publicKey,
        config: configPda,
        profile: profilePda(handle),
        claim: claimPda(id),
        vault: vaultPda(claimPda(id)),
        authorToken: ata[who.publicKey.toBase58()],
        mint,
      })
      .signers([who])
      .rpc();

  const link = (handle: string, wallet: Keypair) =>
    program.methods
      .linkHandle(handle)
      .accountsPartial({ wallet: wallet.publicKey, attestor: attestor.publicKey, config: configPda, profile: profilePda(handle) })
      .signers([attestor])
      .rpc();

  let resolvesAt: number;

  before(async () => {
    for (const kp of [attestor, fakeAttestor, resolver, alice, fader1, fader2, rando]) {
      const sig = await conn.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL);
      await conn.confirmTransaction(sig, "confirmed");
    }
    mint = await createMint(conn, admin, admin.publicKey, null, 6);
    for (const kp of [alice, fader1, fader2, rando]) {
      const a = await createAccount(conn, admin, mint, kp.publicKey);
      ata[kp.publicKey.toBase58()] = a;
      await mintTo(conn, admin, mint, a, admin, 100_000_000);
    }
  });

  it("initializes config with a back window and attestor", async () => {
    await program.methods
      .initialize(new BN(BACK_WINDOW), attestor.publicKey)
      .accountsPartial({ admin: admin.publicKey, config: configPda, mint })
      .rpc();
    const c = await program.account.config.fetch(configPda);
    assert.equal(c.backWindow.toNumber(), BACK_WINDOW);
    assert.ok(c.attestor.equals(attestor.publicKey));
    assert.ok(c.mint.equals(mint));
  });

  it("only the admin can change the back window, and it must be positive", async () => {
    await expectErr(
      program.methods.setBackWindow(new BN(99)).accountsPartial({ admin: rando.publicKey, config: configPda }).signers([rando]).rpc(),
      "ConstraintHasOne"
    );
    await expectErr(
      program.methods.setBackWindow(new BN(0)).accountsPartial({ admin: admin.publicKey, config: configPda }).rpc(),
      "InvalidBackWindow"
    );
    await program.methods.setBackWindow(new BN(BACK_WINDOW + 1)).accountsPartial({ admin: admin.publicKey, config: configPda }).rpc();
    assert.equal((await program.account.config.fetch(configPda)).backWindow.toNumber(), BACK_WINDOW + 1);
    await program.methods.setBackWindow(new BN(BACK_WINDOW)).accountsPartial({ admin: admin.publicKey, config: configPda }).rpc();
  });

  it("refuses to link a handle without the real attestor", async () => {
    await expectErr(
      program.methods
        .linkHandle("alice")
        .accountsPartial({ wallet: alice.publicKey, attestor: fakeAttestor.publicKey, config: configPda, profile: profilePda("alice") })
        .signers([fakeAttestor])
        .rpc(),
      "NotAttestor"
    );
  });

  it("the attestor links @alice to her wallet (and pays for it)", async () => {
    await program.methods
      .linkHandle("alice")
      .accountsPartial({ wallet: alice.publicKey, attestor: attestor.publicKey, config: configPda, profile: profilePda("alice") })
      .signers([attestor])
      .rpc();
    const p = await program.account.profile.fetch(profilePda("alice"));
    assert.equal(p.handle, "alice");
    assert.ok(p.wallet.equals(alice.publicKey));
  });

  it("rejects bad handles and deadlines inside the back window", async () => {
    const now = await chainNow();
    await expectErr(create(0, "Alice", USDC(50), now + 60), "InvalidHandle");
    await expectErr(create(0, "alice", USDC(50), now + 1), "InvalidDeadline");
    await expectErr(create(0, "alice", new BN(0), now + 60), "InvalidStake");
  });

  it("creates three claims (two on @alice, one on @bob who has no wallet)", async () => {
    resolvesAt = (await chainNow()) + BACK_WINDOW + 10;
    await create(0, "alice", USDC(50), resolvesAt);
    await create(1, "bob", USDC(25), resolvesAt, "SOL above $300 by Dec 31.");
    await create(2, "alice", USDC(10), resolvesAt, "BTC dominance under 50% this month.");
    const c0 = await program.account.claim.fetch(claimPda(0));
    assert.deepEqual(c0.status, { open: {} });
    assert.equal(c0.handle, "alice");
    assert.equal(c0.source, "CoinGecko ETH/USD daily close");
    assert.ok(c0.resolver.equals(resolver.publicKey));
    assert.equal(c0.backBy.toNumber() - c0.createdAt.toNumber(), BACK_WINDOW);
    const cfg = await program.account.config.fetch(configPda);
    assert.equal(cfg.claimCount.toNumber(), 3);
    const pb = await program.account.profile.fetch(profilePda("bob"));
    assert.ok(pb.wallet.equals(PublicKey.default));
  });

  it("only the linked author can back", async () => {
    await expectErr(back(0, "alice", rando), "NotAuthor");
  });

  it("@alice backs claims 0 and 2: stake moves into the vault", async () => {
    await back(0, "alice", alice);
    await back(2, "alice", alice);
    assert.equal(await bal(vaultPda(claimPda(0))), 50);
    assert.equal(await bal(vaultPda(claimPda(2))), 10);
    const c0 = await program.account.claim.fetch(claimPda(0));
    assert.deepEqual(c0.status, { backed: {} });
    const p = await program.account.profile.fetch(profilePda("alice"));
    assert.equal(p.backed, 2);
    await expectErr(back(0, "alice", alice), "NotOpen");
  });

  it("a handle with money locked can't be re-linked to another wallet", async () => {
    const p = await program.account.profile.fetch(profilePda("alice"));
    assert.equal(p.activeStakes, 2);
    await expectErr(link("alice", rando), "HandleLocked");
    await link("alice", alice); // re-linking the same wallet is a no-op and allowed
    const c0 = await program.account.claim.fetch(claimPda(0));
    assert.ok(c0.backer.equals(alice.publicKey));
  });

  it("@bob's claim can't be expired while the window is open", async () => {
    await expectErr(
      program.methods.expireUnbacked().accountsPartial({ profile: profilePda("bob"), claim: claimPda(1) }).rpc(),
      "BackWindowOpen"
    );
  });

  it("faders take the other side, capped at the stake; the author can't fade", async () => {
    await expectErr(fade(0, "alice", alice, USDC(5)), "AuthorCannotFade");
    await fade(0, "alice", fader1, USDC(15));
    await fade(0, "alice", fader1, USDC(5)); // tops up the same position
    await fade(0, "alice", fader2, USDC(30));
    await expectErr(fade(0, "alice", rando, USDC(1)), "FadeExceedsStake");
    await fade(2, "alice", fader1, USDC(4));
    await expectErr(fade(1, "bob", fader1, USDC(1)), "NotBacked");
    const c0 = await program.account.claim.fetch(claimPda(0));
    assert.equal(c0.fadeTotal.toNumber(), 50_000_000);
    assert.equal(c0.faders, 2);
    const pos = await program.account.position.fetch(positionPda(claimPda(0), fader1.publicKey));
    assert.equal(pos.amount.toNumber(), 20_000_000);
    assert.equal(await bal(vaultPda(claimPda(0))), 100);
  });

  it("can't resolve early, and only the named resolver can resolve", async () => {
    await expectErr(resolve(0, "alice", resolver, false), "TooEarly");
    await expectErr(resolve(0, "alice", rando, false), "NotResolver");
  });

  it("after the window, @bob is permanently marked 'wouldn't back it'", async () => {
    const c1 = await program.account.claim.fetch(claimPda(1));
    await waitUntilChain(c1.backBy.toNumber());
    await program.methods.expireUnbacked().accountsPartial({ profile: profilePda("bob"), claim: claimPda(1) }).rpc();
    const after = await program.account.claim.fetch(claimPda(1));
    assert.deepEqual(after.status, { unbacked: {} });
    const pb = await program.account.profile.fetch(profilePda("bob"));
    assert.equal(pb.unbacked, 1);
    await expectErr(
      program.methods.expireUnbacked().accountsPartial({ profile: profilePda("bob"), claim: claimPda(1) }).rpc(),
      "NotOpen"
    );
  });

  it("fading closes at the deadline", async () => {
    await waitUntilChain(resolvesAt);
    await expectErr(fade(2, "alice", fader2, USDC(1)), "FadingClosed");
  });

  it("claim 0: resolver says @alice was wrong; faders get 2x, vault empties", async () => {
    await resolve(0, "alice", resolver, false);
    const c0 = await program.account.claim.fetch(claimPda(0));
    assert.deepEqual(c0.status, { resolved: {} });
    assert.equal(c0.authorRight, false);
    assert.include(c0.evidence, "coingecko");

    const f1 = await bal(ata[fader1.publicKey.toBase58()]);
    const f2 = await bal(ata[fader2.publicKey.toBase58()]);
    const a = await bal(ata[alice.publicKey.toBase58()]);
    await faderPayout(0, fader1);
    await faderPayout(0, fader2);
    await authorPayout(0, "alice", alice); // fully matched: 0 back
    assert.equal(await bal(ata[fader1.publicKey.toBase58()]), f1 + 40);
    assert.equal(await bal(ata[fader2.publicKey.toBase58()]), f2 + 60);
    assert.equal(await bal(ata[alice.publicKey.toBase58()]), a);
    assert.equal(await bal(vaultPda(claimPda(0))), 0);
    await expectErr(faderPayout(0, fader1), "AlreadyPaid");
    await expectErr(authorPayout(0, "alice", alice), "AlreadyPaid");
  });

  it("claim 2: resolver says @alice was right; she takes stake + fades", async () => {
    await expectErr(authorPayout(2, "alice", alice), "NotResolved");
    await resolve(2, "alice", resolver, true);
    const a = await bal(ata[alice.publicKey.toBase58()]);
    const f1 = await bal(ata[fader1.publicKey.toBase58()]);
    await expectErr(authorPayout(2, "alice", rando), "NotAuthor");
    await authorPayout(2, "alice", alice);
    await faderPayout(2, fader1); // settles at 0
    assert.equal(await bal(ata[alice.publicKey.toBase58()]), a + 14);
    assert.equal(await bal(ata[fader1.publicKey.toBase58()]), f1);
    assert.equal(await bal(vaultPda(claimPda(2))), 0);
  });

  it("@alice's public record: 2 backed, 1 right, 1 wrong; @bob: 1 wouldn't back it", async () => {
    const pa = await program.account.profile.fetch(profilePda("alice"));
    assert.deepInclude(
      { claims: pa.claims, backed: pa.backed, unbacked: pa.unbacked, right: pa.right, wrong: pa.wrong },
      { claims: 2, backed: 2, unbacked: 0, right: 1, wrong: 1 }
    );
    const pb = await program.account.profile.fetch(profilePda("bob"));
    assert.deepInclude(
      { claims: pb.claims, backed: pb.backed, unbacked: pb.unbacked },
      { claims: 1, backed: 0, unbacked: 1 }
    );
  });

  it("once every author payout is collected, the handle can be re-linked", async () => {
    const p = await program.account.profile.fetch(profilePda("alice"));
    assert.equal(p.activeStakes, 0);
    await link("alice", rando);
    const after = await program.account.profile.fetch(profilePda("alice"));
    assert.ok(after.wallet.equals(rando.publicKey));
  });
});
