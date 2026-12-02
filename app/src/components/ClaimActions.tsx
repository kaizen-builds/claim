"use client";

import { address, getBase64Decoder, getUtf8Encoder } from "@solana/kit";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  fetchMaybePosition,
  findPositionPda,
  findProfilePda,
  getBackClaimInstructionAsync,
  getClaimAuthorPayoutInstructionAsync,
  getClaimPayoutInstructionAsync,
  getExpireUnbackedInstruction,
  getFadeInstructionAsync,
} from "@/claim-client";
import { client } from "@/app/providers";
import { linkMessage } from "@/lib/linkMessage";
import { DUSDC_MINT, explorerTx, fmtUsdc } from "@/lib/solana";
import { useWalletTools } from "@/lib/useWalletTools";
import type { ClaimView, Phase } from "@/lib/view";

type Pos = { amount: number; claimed: boolean } | null;

const btn = "w-full rounded-full py-4 text-base font-medium text-[#161412] disabled:opacity-40";

export function ClaimActions({ claim, phase, profileWallet }: { claim: ClaimView; phase: Phase; profileWallet: string | null }) {
  const router = useRouter();
  const t = useWalletTools();
  const { me, signer, dusdc, busy, error, run, faucet, lastSig } = t;
  const [position, setPosition] = useState<Pos>(null);
  const remaining = claim.stake - claim.fadeTotal;
  const [amount, setAmount] = useState(String(Math.min(10, remaining / 1e6)));

  const loadPosition = useCallback(async () => {
    if (!me) return setPosition(null);
    const [pda] = await findPositionPda({ claim: address(claim.address), fader: address(me) });
    const p = await fetchMaybePosition(client.rpc, pda);
    setPosition(p.exists ? { amount: Number(p.data.amount), claimed: p.data.claimed } : null);
  }, [me, claim.address]);
  useEffect(() => {
    // Load this wallet's fade position whenever the wallet changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadPosition();
  }, [loadPosition]);

  const mint = DUSDC_MINT!;
  const claimAddr = address(claim.address);
  const myAta = async () => (await findAssociatedTokenPda({ owner: address(me!), mint, tokenProgram: TOKEN_PROGRAM_ADDRESS }))[0];
  const profile = async () => (await findProfilePda({ handle: claim.handle }))[0];
  const done = async (sig: string | null) => {
    if (sig) {
      await loadPosition();
      router.refresh();
    }
  };

  const isAuthor = !!me && me === profileWallet;
  const isBacker = !!me && me === claim.backer;
  const [linking, setLinking] = useState(false);
  const [linkErr, setLinkErr] = useState<string | null>(null);

  async function link() {
    if (!me) return;
    setLinking(true);
    setLinkErr(null);
    try {
      const sigBytes = await client.wallet.signMessage(getUtf8Encoder().encode(linkMessage(claim.handle, me)));
      const r = await fetch("/api/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ wallet: me, handle: claim.handle, signature: getBase64Decoder().decode(sigBytes) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      router.refresh();
    } catch (e) {
      setLinkErr((e as Error).message);
    } finally {
      setLinking(false);
    }
  }

  const needFunds = (need: number) =>
    dusdc !== null && dusdc < need ? (
      <button onClick={faucet} disabled={busy !== null} className="mt-3 w-full rounded-full border border-[#161412]/10 bg-white/50 py-3 text-sm font-medium text-[#161412]">
        {busy === "faucet" ? "Minting test dUSDC…" : `You have ${fmtUsdc(dusdc)} dUSDC. Get 100 test dUSDC`}
      </button>
    ) : null;

  let body: React.ReactNode = null;
  if (!me) {
    body = (
      <div className="space-y-3">
        {(phase === "waiting" || phase === "backed") && (
          <div className="grid grid-cols-2 gap-3">
            <div className={`rounded-2xl px-4 py-4 text-center ${phase === "backed" ? "bg-[#1B5E2F]/10 ring-1 ring-[#1B5E2F]/15 text-[#1B5E2F]" : "bg-[#C8FF3D] text-[#161412]"}`}>
              <div className="text-sm font-semibold">{phase === "backed" ? "Backed" : "Back it"}</div>
              <div className="mt-1 font-mono text-xs opacity-80">{fmtUsdc(claim.stake)} dUSDC</div>
            </div>
            <div className={`rounded-2xl px-4 py-4 text-center ring-1 ${phase === "backed" ? "bg-rose-50 ring-rose-800/20 text-rose-800" : "bg-white/40 ring-[#161412]/10 text-[#5C564E]"}`}>
              <div className="text-sm font-semibold">Fade it</div>
              <div className="mt-1 font-mono text-xs opacity-80">{phase === "waiting" ? "Opens once they back it" : `Up to ${fmtUsdc(remaining)} open`}</div>
            </div>
          </div>
        )}
        <p className="rounded-3xl glass p-5 text-center text-sm text-[#5C564E]">Connect a wallet to back, fade or settle this claim.</p>
      </div>
    );
  } else if (phase === "waiting") {
    body = isAuthor ? (
      <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            disabled={busy !== null || (dusdc ?? 0) < claim.stake}
            onClick={async () =>
              done(await run("back", async () => [
                await getBackClaimInstructionAsync({ author: signer!, profile: await profile(), claim: claimAddr, authorToken: await myAta(), mint }),
              ]))
            }
            className={`${btn} bg-[#C8FF3D] !text-[#161412] font-semibold shadow-[0_1px_0_rgba(22,20,18,0.06),0_8px_20px_-10px_rgba(27,94,47,0.45)]`}
          >
            {busy === "back" ? "Confirm in your wallet…" : `Back it: lock ${fmtUsdc(claim.stake)} dUSDC`}
          </button>
          <div className="rounded-full border border-[#161412]/10 bg-white/40 px-5 py-4 text-center text-sm text-[#5C564E]">Fade it opens once this is backed</div>
        </div>
        {needFunds(claim.stake)}
      </>
    ) : (
      <div className="glass rounded-3xl p-6">
        <p className="text-[#5C564E]">
          Only @{claim.handle} can back this.{" "}
          {profileWallet ? "Their wallet is already linked." : "Are you them? Link this wallet first."}
        </p>
        {!profileWallet && (
          <>
            <button onClick={link} disabled={linking} className="mt-4 w-full rounded-full bg-[#C8FF3D] !text-[#161412] font-semibold shadow-[0_1px_0_rgba(22,20,18,0.06),0_8px_20px_-10px_rgba(27,94,47,0.45)] py-3 text-sm font-medium text-[#161412] disabled:opacity-40">
              {linking ? "Sign the message in your wallet…" : `I'm @${claim.handle}: link this wallet`}
            </button>
            <p className="mt-2 text-xs text-amber-900">Demo step: there&apos;s no X sign-in yet, so on devnet any unlinked handle can be claimed.</p>
            {linkErr && <p className="mt-2 text-sm text-rose-800">{linkErr}</p>}
          </>
        )}
      </div>
    );
  } else if (phase === "lapsed") {
    body = (
      <button
        disabled={busy !== null}
        onClick={async () => done(await run("expire", async () => [getExpireUnbackedInstruction({ profile: await profile(), claim: claimAddr })]))}
        className={`${btn} bg-rose-500/10 ring-1 ring-rose-500/20`}
      >
        {busy === "expire" ? "Confirm in your wallet…" : `Stamp it: @${claim.handle} wouldn't back it`}
      </button>
    );
  } else if (phase === "backed") {
    body = isBacker ? (
      <p className="rounded-3xl bg-emerald-400/10 ring-1 ring-emerald-400/20 p-6 text-emerald-900">You backed this. {fmtUsdc(remaining)} dUSDC of your stake is still open to faders.</p>
    ) : remaining <= 0 ? (
      <p className="rounded-3xl bg-white/50 p-6 text-[#5C564E]">The author&apos;s stake is fully matched. No room left to fade.</p>
    ) : (
      <>
        <div className="flex gap-3">
          <input
            type="number"
            min="0.01"
            max={remaining / 1e6}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-32 rounded-full border border-[#161412]/10 bg-white/50 px-5 font-mono outline-none focus:border-[#1B5E2F]"
          />
          <button
            disabled={busy !== null || !(Number(amount) > 0) || Number(amount) * 1e6 > remaining || (dusdc ?? 0) < Number(amount) * 1e6}
            onClick={async () =>
              done(await run("fade", async () => [
                await getFadeInstructionAsync({
                  fader: signer!,
                  profile: await profile(),
                  claim: claimAddr,
                  faderToken: await myAta(),
                  mint,
                  amount: BigInt(Math.round(Number(amount) * 1e6)),
                }),
              ]))
            }
            className={`${btn} flex-1 bg-[#C8FF3D] !text-[#161412] font-semibold shadow-[0_1px_0_rgba(22,20,18,0.06),0_8px_20px_-10px_rgba(27,94,47,0.45)]`}
          >
            {busy === "fade" ? "Confirm in your wallet…" : `Fade @${claim.handle}`}
          </button>
        </div>
        <p className="mt-2 text-sm text-[#5C564E]">Even money: if they&apos;re wrong you get 2× back. Up to {fmtUsdc(remaining)} dUSDC is open.</p>
        {position && <p className="mt-1 text-sm text-[#5C564E]">You&apos;ve faded {fmtUsdc(position.amount)} dUSDC so far.</p>}
        {needFunds(Number(amount) * 1e6)}
      </>
    );
  } else if (phase === "settling" && claim.price) {
    body = <SettleWithPyth id={claim.id} pair={claim.price.pair} onDone={() => router.refresh()} />;
  } else if (phase === "settling") {
    body = <p className="rounded-3xl bg-sky-400/10 ring-1 ring-sky-400/20 p-6 text-sky-900">The deadline has passed. Waiting for the named resolver to settle it using: {claim.source}.</p>;
  } else if (phase === "right" || phase === "wrong") {
    const authorGets = phase === "right" ? claim.stake + claim.fadeTotal : claim.stake - claim.fadeTotal;
    body = (
      <div className="space-y-3">
        {isBacker && !claim.authorPaid && (
          <button
            disabled={busy !== null}
            onClick={async () =>
              done(await run("author", async () => [
                await getClaimAuthorPayoutInstructionAsync({ author: signer!, profile: await profile(), claim: claimAddr, authorToken: await myAta(), mint }),
              ]))
            }
            className={`${btn} bg-emerald-400 !text-[#161412] font-semibold`}
          >
            {busy === "author" ? "Confirm in your wallet…" : `Collect ${fmtUsdc(authorGets)} dUSDC`}
          </button>
        )}
        {position && !position.claimed && (
          <button
            disabled={busy !== null}
            onClick={async () =>
              done(await run("payout", async () => [
                await getClaimPayoutInstructionAsync({ fader: signer!, claim: claimAddr, faderToken: await myAta(), mint }),
              ]))
            }
            className={`${btn} bg-[#C8FF3D] !text-[#161412] font-semibold shadow-[0_1px_0_rgba(22,20,18,0.06),0_8px_20px_-10px_rgba(27,94,47,0.45)]`}
          >
            {busy === "payout" ? "Confirm in your wallet…" : phase === "wrong" ? `Collect ${fmtUsdc(position.amount * 2)} dUSDC` : "Close your position (author was right)"}
          </button>
        )}
        {!(isBacker && !claim.authorPaid) && !(position && !position.claimed) && (
          <p className="rounded-3xl glass p-6 text-center text-[#5C564E]">Settled. Nothing left for this wallet to collect.</p>
        )}
      </div>
    );
  }

  return (
    <section className="mt-8">
      {body}
      {error && <p className="mt-3 text-sm text-rose-800">{error}</p>}
      {lastSig && (
        <a href={explorerTx(lastSig)} target="_blank" className="mt-3 block text-center text-sm text-[#5C564E] underline">
          View the last transaction
        </a>
      )}
    </section>
  );
}

function SettleWithPyth({ id, pair, onDone }: { id: number; pair: string; onDone: () => void }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [msg, setMsg] = useState("");
  return (
    <div className="space-y-3 rounded-3xl bg-sky-400/10 ring-1 ring-sky-400/20 p-6 text-sky-900">
      <p>The deadline has passed. The program reads the Pyth {pair} price and settles it. Anyone can trigger it.</p>
      <button
        disabled={state === "busy"}
        onClick={async () => {
          setState("busy");
          const r = await fetch(`/api/settle/${id}`, { method: "POST" });
          const j = await r.json().catch(() => ({}));
          if (r.ok) onDone();
          else { setState("error"); setMsg(j.error ?? "Couldn't settle yet."); }
        }}
        className={`${btn} bg-sky-400 !text-[#161412] font-semibold`}
      >
        {state === "busy" ? "Reading Pyth…" : "Settle from Pyth"}
      </button>
      {state === "error" && <p className="text-sm">{msg}</p>}
    </div>
  );
}
