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
        className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 font-mono text-sm text-stone-100 hover:border-white/30"
      >
        {short(connected.account.address)}
      </button>
    );
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="rounded-full bg-[#c8ff3d] !text-[#07080a] font-semibold shadow-[0_8px_30px_-8px_rgba(200,255,61,0.55)] px-5 py-2 text-sm font-medium text-white">
        Connect wallet
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-white/10 bg-[#0d0f12] p-2 shadow-2xl">
          {wallets.length === 0 && (
            <p className="p-3 text-sm text-stone-400">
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
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-white/5"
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

const placeholder = <span className="rounded-full bg-white/10 px-5 py-2 text-sm text-stone-500">Wallet…</span>;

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
