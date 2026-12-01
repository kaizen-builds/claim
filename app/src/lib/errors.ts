import { getClaimErrorMessage, type ClaimError } from "@/claim-client";

/** Turns wallet/RPC/program errors into one readable sentence. */
export function friendlyError(e: unknown): string {
  const text = [String((e as Error)?.message ?? e), JSON.stringify((e as { context?: unknown })?.context ?? {}, (_k, v) => (typeof v === "bigint" ? v.toString() : v))].join(" ");
  if (/reject|denied|cancel/i.test(text)) return "You cancelled in your wallet.";
  const hex = text.match(/custom program error: (0x[0-9a-f]+)/i)?.[1];
  const dec = text.match(/"code":\s*(60\d\d)/)?.[1];
  const code = hex ? parseInt(hex, 16) : dec ? Number(dec) : null;
  if (code && code >= 6000 && code < 6100) {
    try {
      return getClaimErrorMessage(code as ClaimError);
    } catch {}
  }
  if (/insufficient (funds|lamports)|0x1\b/i.test(text)) return "Not enough funds. Grab test dUSDC from the faucet first.";
  return (e as Error)?.message?.split("\n")[0] ?? "Something went wrong.";
}
