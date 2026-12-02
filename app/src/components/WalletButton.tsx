"use client";

import { useConnect, useConnectedWallet, useDisconnect, useWallets, WalletReadyGate } from "@solana/kit-plugin-wallet/react";
import { useEffect, useState } from "react";
import { client } from "@/app/providers";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function Inner() {
  const wallets = useWallets(client);
  const connected = useConnectedWallet(client);
  const { dispatch: connect } = useConnect(client);
  const { dispatch: disconnect } = useDisconnect(client);
  const [open, setOpen] = useState(false);

  if (connected) {
    return (
      <button
        onClick={() => disconnect()}
        title="Disconnect"
        className="rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground hover:border-black/20"
      >
        {short(connected.account.address)}
      </button>
    );
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground hover:bg-black">
        Connect wallet
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-border bg-card p-2 shadow-lg">
          {wallets.length === 0 && (
            <p className="p-3 text-sm text-muted">
              No Solana wallet found. Install Phantom or Solflare and switch it to devnet.
            </p>
          )}
          {wallets.map((w) => (
            <button
              key={w.name}
              onClick={() => {
                setOpen(false);
                connect(w);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-muted-bg"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={w.icon} alt="" className="h-6 w-6 rounded" />
              {w.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const placeholder = <span className="rounded-full bg-muted-bg px-5 py-2 text-sm text-muted">Wallet…</span>;

export function WalletButton() {
  // Wallet state only exists in the browser: render the placeholder until mounted so server and client HTML match.
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  if (!mounted) return placeholder;
  return (
    <WalletReadyGate client={client} fallback={placeholder}>
      <Inner />
    </WalletReadyGate>
  );
}
