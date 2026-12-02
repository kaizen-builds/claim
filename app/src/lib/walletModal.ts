// Tiny external store so any component (header, claim page, create form) can open the one wallet sheet.
import { useSyncExternalStore } from "react";

let open = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function openWalletModal() {
  open = true;
  emit();
}
export function closeWalletModal() {
  open = false;
  emit();
}
export function useWalletModalOpen() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => open,
    () => false,
  );
}

type Known = {
  id: string;
  name: string;
  match: RegExp;
  install: string;
  /** Opens this site inside the wallet's in-app browser (mobile). */
  browse: (url: string, ref: string) => string;
  tint: string;
};
const enc = encodeURIComponent;

export const KNOWN_WALLETS: Known[] = [
  { id: "phantom", name: "Phantom", match: /phantom/i, install: "https://phantom.app/download", browse: (u, r) => `https://phantom.app/ul/browse/${enc(u)}?ref=${enc(r)}`, tint: "#AB9FF2" },
  { id: "solflare", name: "Solflare", match: /solflare/i, install: "https://solflare.com/download", browse: (u, r) => `https://solflare.com/ul/v1/browse/${enc(u)}?ref=${enc(r)}`, tint: "#FC9B28" },
  { id: "backpack", name: "Backpack", match: /backpack/i, install: "https://backpack.app/download", browse: (u, r) => `https://backpack.app/ul/v1/browse/${enc(u)}?ref=${enc(r)}`, tint: "#E33E3F" },
];
