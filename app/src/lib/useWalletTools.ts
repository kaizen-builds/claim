"use client";

import { useConnectedWallet } from "@solana/kit-plugin-wallet/react";
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { address, type Instruction } from "@solana/kit";
import { useCallback, useEffect, useState } from "react";
import { client } from "@/app/providers";
import { DUSDC_MINT } from "@/lib/solana";
import { friendlyError } from "@/lib/errors";

export function useWalletTools() {
  const connected = useConnectedWallet(client);
  const me = connected?.account.address ?? null;
  const [dusdc, setDusdc] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastSig, setLastSig] = useState<string | null>(null);

  const refreshBalance = useCallback(async () => {
    if (!me || !DUSDC_MINT) return setDusdc(null);
    const [ata] = await findAssociatedTokenPda({ owner: address(me), mint: DUSDC_MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS });
    try {
      const b = await client.rpc.getTokenAccountBalance(ata, { commitment: "confirmed" }).send();
      setDusdc(Number(b.value.amount));
    } catch {
      setDusdc(0);
    }
  }, [me]);

  useEffect(() => {
    // Fetch the wallet's dUSDC balance whenever the connected account changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshBalance();
  }, [refreshBalance]);

  /** Runs one wallet transaction with busy/error state. Returns the signature or null. */
  const run = useCallback(async (label: string, build: () => Promise<Instruction[]>) => {
    setBusy(label);
    setError(null);
    try {
      const ixs = await build();
      const result = await client.sendTransaction(ixs);
      const sig = String(result.context.signature);
      setLastSig(sig);
      await refreshBalance();
      return sig;
    } catch (e) {
      console.error(e);
      setError(friendlyError(e));
      return null;
    } finally {
      setBusy(null);
    }
  }, [refreshBalance]);

  const faucet = useCallback(async () => {
    if (!me) return;
    setBusy("faucet");
    setError(null);
    try {
      const r = await fetch("/api/faucet", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: me }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setLastSig(j.signature);
      await refreshBalance();
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }, [me, refreshBalance]);

  return { connected, me, signer: connected?.signer ?? null, dusdc, busy, error, setError, lastSig, run, faucet, refreshBalance };
}
