// Shared (client + server) Solana settings and helpers.
import { type Address, address, getProgramDerivedAddress, getU64Encoder, getUtf8Encoder } from "@solana/kit";
import { CLAIM_PROGRAM_ADDRESS } from "@/claim-client";

export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
export const CHAIN = (process.env.NEXT_PUBLIC_SOLANA_CHAIN ?? "solana:devnet") as `solana:${string}`;
export const CLUSTER = CHAIN.replace("solana:", ""); // devnet | localnet
export const DUSDC_MINT: Address | null = process.env.NEXT_PUBLIC_DUSDC_MINT
  ? address(process.env.NEXT_PUBLIC_DUSDC_MINT)
  : null;
export const RESOLVER: Address | null = process.env.NEXT_PUBLIC_RESOLVER ? address(process.env.NEXT_PUBLIC_RESOLVER) : null;
export const PROGRAM_ID = CLAIM_PROGRAM_ADDRESS;
export const DECIMALS = 6;
export const UNIT = 1_000_000n;

export function wsUrl(rpc: string) {
  const u = new URL(rpc);
  u.protocol = u.protocol === "https:" ? "wss:" : "ws:";
  if (u.port) u.port = String(Number(u.port) + 1);
  return u.toString();
}

export async function findClaimPda(id: bigint | number) {
  const [pda] = await getProgramDerivedAddress({
    programAddress: PROGRAM_ID,
    seeds: [getUtf8Encoder().encode("claim"), getU64Encoder().encode(BigInt(id))],
  });
  return pda;
}

function clusterQuery() {
  if (CLUSTER === "localnet") return `?cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`;
  return `?cluster=${CLUSTER}`;
}
export const explorerTx = (sig: string) => `https://explorer.solana.com/tx/${sig}${clusterQuery()}`;
export const explorerAddress = (a: string) => `https://explorer.solana.com/address/${a}${clusterQuery()}`;

export const fmtUsdc = (base: number) =>
  (base / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });

export const isDemoHandle = (h: string) => h.startsWith("demo_");
