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
        className="rounded-full border border-[#161412]/10 bg-white/50 px-4 py-2 font-mono text-sm text-[#161412] hover:border-[#161412]/30"
      >
        {short(connected.account.address)}
      </button>
    );
  }
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="rounded-full bg-[#C8FF3D] !text-[#161412] font-semibold shadow-[0_1px_0_rgba(22,20,18,0.06),0_8px_20px_-10px_rgba(27,94,47,0.45)] px-5 py-2 text-sm font-medium text-[#161412]">
        Connect wallet
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-[#161412]/10 bg-[#FBF7EE] p-2 shadow-2xl">
          {wallets.length === 0 && (
            <p className="p-3 text-sm text-[#5C564E]">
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
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#161412]/5"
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

const placeholder = <span className="rounded-full bg-[#161412]/8 px-5 py-2 text-sm text-[#161412]0">Wallet…</span>;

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
