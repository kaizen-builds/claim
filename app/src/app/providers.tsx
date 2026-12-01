"use client";

import { createClient } from "@solana/kit";
import { solanaRpc } from "@solana/kit-plugin-rpc";
import { walletSigner } from "@solana/kit-plugin-wallet";
import { ClientProvider } from "@solana/react";
import type { ReactNode } from "react";
import { CHAIN, RPC_URL, wsUrl } from "@/lib/solana";

// One Kit client for the app. Wallet Standard discovery finds Phantom, Solflare,
// Backpack and friends; the connected wallet is the fee payer and signer.
// version 0: our transactions fit in 1232 bytes and every major wallet signs v0.
export const client = createClient()
  .use(walletSigner({ chain: CHAIN }))
  .use(solanaRpc({ rpcUrl: RPC_URL, rpcSubscriptionsUrl: wsUrl(RPC_URL), transactionConfig: { version: 0 } }));

export type AppClient = typeof client;

export function Providers({ children }: { children: ReactNode }) {
  return <ClientProvider client={client}>{children}</ClientProvider>;
}
