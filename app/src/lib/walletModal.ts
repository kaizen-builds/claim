// Tiny store plus the catalog and ranking for the one wallet sheet
// (header, claim page, create form). Icons live in /wallets; when a wallet is
// detected, the official mark from Wallet Standard is preferred.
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

const RECENT_KEY = "claim:last-wallet";

export function readRecentWallet(): string | null {
  try { return localStorage.getItem(RECENT_KEY); } catch { return null; }
}
export function writeRecentWallet(id: string) {
  try { localStorage.setItem(RECENT_KEY, id); } catch { /* private mode */ }
}

const enc = encodeURIComponent;

export type WalletMeta = {
  id: string;
  name: string;
  match: RegExp;
  install: string;
  icon: string;
  tint: string;
  featured?: boolean;
  /** Opens this site inside the wallet's in-app browser (mobile). */
  browse?: (url: string, ref: string) => string;
};

export const KNOWN_WALLETS: WalletMeta[] = [
  { id: "phantom", name: "Phantom", match: /phantom/i, install: "https://phantom.app/download", icon: "/wallets/phantom.svg", tint: "#AB9FF2", featured: true, browse: (u, r) => `https://phantom.app/ul/browse/${enc(u)}?ref=${enc(r)}` },
  { id: "solflare", name: "Solflare", match: /solflare/i, install: "https://solflare.com/download", icon: "/wallets/solflare.svg", tint: "#FC9B28", featured: true, browse: (u, r) => `https://solflare.com/ul/v1/browse/${enc(u)}?ref=${enc(r)}` },
  { id: "backpack", name: "Backpack", match: /backpack/i, install: "https://backpack.app/download", icon: "/wallets/backpack.svg", tint: "#E33E3F", featured: true, browse: (u, r) => `https://backpack.app/ul/v1/browse/${enc(u)}?ref=${enc(r)}` },
  { id: "glow", name: "Glow", match: /glow/i, install: "https://glow.app", icon: "/wallets/glow.png", tint: "#34D399" },
  { id: "coinbase", name: "Coinbase Wallet", match: /coinbase/i, install: "https://www.coinbase.com/wallet/downloads", icon: "/wallets/coinbase.svg", tint: "#0052FF", browse: (u) => `https://go.cb-w.com/dapp?cb_url=${enc(u)}` },
  { id: "trust", name: "Trust", match: /trust/i, install: "https://trustwallet.com/download", icon: "/wallets/trust.svg", tint: "#3375BB", browse: (u) => `https://link.trustwallet.com/open_url?coin_id=501&url=${enc(u)}` },
  { id: "okx", name: "OKX", match: /\bokx\b/i, install: "https://web3.okx.com/download", icon: "/wallets/okx.png", tint: "#000000", browse: (u) => `https://www.okx.com/download?deeplink=${enc("okx://wallet/dapp/url?dappUrl=" + enc(u))}` },
  { id: "exodus", name: "Exodus", match: /exodus/i, install: "https://www.exodus.com/download", icon: "/wallets/exodus.svg", tint: "#8B6DFF" },
  { id: "nightly", name: "Nightly", match: /nightly/i, install: "https://nightly.app/download", icon: "/wallets/nightly.svg", tint: "#6C5CE7" },
  { id: "ledger", name: "Ledger", match: /ledger/i, install: "https://www.ledger.com/ledger-live", icon: "/wallets/ledger.svg", tint: "#1A1A1A" }
];

export function matchKnown(name: string): WalletMeta | undefined {
  return KNOWN_WALLETS.find((k) => k.match.test(name));
}

export type DetectedWallet = { name: string; icon?: string };

export type WalletRow = {
  id: string;
  name: string;
  icon: string;
  tint: string;
  detected: boolean;
  recent: boolean;
  featured: boolean;
  detectedWallet?: DetectedWallet;
  install: string;
  browse?: (url: string, ref: string) => string;
};

export function listWalletRows(opts: {
  detected?: DetectedWallet[];
  recentId?: string | null;
  query?: string;
}): { primary: WalletRow[]; more: WalletRow[] } {
  const detected = opts.detected ?? [];
  const q = (opts.query ?? "").trim().toLowerCase();
  const used = new Set<string>();
  const rows: WalletRow[] = [];

  const push = (meta: WalletMeta, dw?: DetectedWallet, extraName?: string) => {
    if (used.has(meta.id)) return;
    used.add(meta.id);
    rows.push({
      id: meta.id,
      name: extraName ?? meta.name,
      icon: dw?.icon || meta.icon,
      tint: meta.tint,
      detected: !!dw,
      recent: opts.recentId === meta.id,
      featured: !!meta.featured,
      detectedWallet: dw,
      install: meta.install,
      browse: meta.browse,
    });
  };

  for (const dw of detected) {
    const meta = matchKnown(dw.name);
    if (meta) push(meta, dw);
    else {
      const id = `std:${dw.name.toLowerCase()}`;
      if (used.has(id)) continue;
      used.add(id);
      rows.push({
        id,
        name: dw.name,
        icon: dw.icon || "",
        tint: "#9AA1B5",
        detected: true,
        recent: opts.recentId === id,
        featured: false,
        detectedWallet: dw,
        install: "",
      });
    }
  }
  for (const meta of KNOWN_WALLETS) push(meta);

  const filtered = q ? rows.filter((r) => r.name.toLowerCase().includes(q) || r.id.replace(/^std:/, "").includes(q)) : rows;
  const score = (r: WalletRow) => (r.recent ? 0 : r.detected ? 1 : r.featured ? 2 : 3);
  filtered.sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name));

  if (q) return { primary: filtered, more: [] };

  const detectedRows = filtered.filter((r) => r.detected);
  const featuredRest = filtered.filter((r) => !r.detected && r.featured);
  const primary = [...detectedRows, ...featuredRest];
  return { primary, more: filtered.filter((r) => !primary.includes(r)) };
}
