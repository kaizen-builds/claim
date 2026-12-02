"use client";

import { useConnect, useConnectedWallet, useDisconnect, useWalletStatus, useWallets, WalletReadyGate } from "@solana/kit-plugin-wallet/react";
import type { UiWallet } from "@wallet-standard/ui";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { client } from "@/app/providers";
import { CLUSTER } from "@/lib/solana";
import { closeWalletModal, KNOWN_WALLETS, openWalletModal, useWalletModalOpen } from "@/lib/walletModal";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const isMobileUA = () => typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function DevnetBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md bg-tag px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-gold-fg ${className}`}>
      <span className="h-1.5 w-1.5 bg-primary" />
      {CLUSTER}
    </span>
  );
}

function Tile({ name, tint, icon }: { name: string; tint: string; icon?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (icon) return <img src={icon} alt="" className="h-10 w-10 rounded-xl" />;
  return (
    <span className="grid h-10 w-10 place-items-center rounded-xl font-semibold text-white" style={{ background: tint }} aria-hidden>
      {name[0]}
    </span>
  );
}

/** The wallet sheet: Phantom, Solflare and Backpack first, then any other Wallet Standard wallet found. */
function WalletModal() {
  const open = useWalletModalOpen();
  const wallets = useWallets(client);
  const status = useWalletStatus(client);
  const connected = useConnectedWallet(client);
  const { dispatchAsync: connect } = useConnect(client);
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobile(isMobileUA());
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeWalletModal();
    window.addEventListener("keydown", onKey);
    first.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => {
    // Close once a wallet is connected.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open && connected) { closeWalletModal(); setPending(null); setErr(null); }
  }, [open, connected]);

  if (!open) return null;

  const detected = KNOWN_WALLETS.map((k) => ({ k, w: wallets.find((w) => k.match.test(w.name)) }));
  const others = wallets.filter((w) => !KNOWN_WALLETS.some((k) => k.match.test(w.name)));
  const here = typeof window !== "undefined" ? window.location.href : "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const noneInjected = wallets.length === 0;

  async function go(w: UiWallet) {
    setErr(null);
    setPending(w.name);
    try {
      await connect(w);
    } catch (e) {
      const m = String((e as Error)?.message ?? e);
      setErr(/reject|denied|cancel/i.test(m) ? `${w.name} didn't approve the request. Try again when you're ready.` : `Couldn't connect to ${w.name}. Open it, make sure it's on ${CLUSTER}, and try again.`);
    } finally {
      setPending(null);
    }
  }

  const row = "flex w-full items-center gap-3.5 rounded-2xl border border-border bg-white px-4 py-3 text-left transition hover:border-primary/40 hover:bg-[#F7F8FF] disabled:opacity-60";

  // Portal to <body>: the header has a backdrop filter, which would otherwise trap `fixed` inside the bar.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Connect a wallet">
      <button aria-label="Close" onClick={closeWalletModal} className="absolute inset-0 bg-[#0C0D14]/45 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-md animate-[sheet_.32s_cubic-bezier(.2,.8,.2,1)] rounded-t-[1.75rem] border border-border bg-cream px-5 pb-7 pt-5 shadow-[0_-30px_80px_-30px_rgba(12,13,20,0.5)] sm:rounded-[1.75rem] sm:px-7 sm:pt-6">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-[2rem] leading-none">Connect a <span className="italic text-primary">wallet</span></h2>
            <p className="mt-2 text-[15px] leading-snug text-muted">Your wallet signs and pays. Claim never holds your keys.</p>
          </div>
          <DevnetBadge className="mt-1 shrink-0" />
        </div>

        <ul className="mt-5 space-y-2.5">
          {detected.map(({ k, w }, i) => (
            <li key={k.id}>
              {w ? (
                <button ref={i === 0 ? first : undefined} className={row} disabled={pending !== null || status === "connecting"} onClick={() => go(w)}>
                  <Tile name={k.name} tint={k.tint} icon={w.icon} />
                  <span className="flex-1 text-[16px] font-semibold tracking-[-0.01em]">{k.name}</span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-primary">{pending === k.name ? "Opening…" : "Detected"}</span>
                </button>
              ) : mobile && noneInjected ? (
                <a className={row} href={k.browse(here, origin)}>
                  <Tile name={k.name} tint={k.tint} />
                  <span className="flex-1">
                    <span className="block text-[16px] font-semibold tracking-[-0.01em]">{k.name}</span>
                    <span className="block text-[13px] text-muted">Open Claim inside {k.name}</span>
                  </span>
                  <span aria-hidden className="text-muted">↗</span>
                </a>
              ) : (
                <a className={row} href={k.install} target="_blank" rel="noreferrer">
                  <Tile name={k.name} tint={k.tint} />
                  <span className="flex-1">
                    <span className="block text-[16px] font-semibold tracking-[-0.01em]">{k.name}</span>
                    <span className="block text-[13px] text-muted">Not detected. Get it</span>
                  </span>
                  <span aria-hidden className="text-muted">↗</span>
                </a>
              )}
            </li>
          ))}
          {others.map((w) => (
            <li key={w.name}>
              <button className={row} disabled={pending !== null} onClick={() => go(w)}>
                <Tile name={w.name} tint="#9AA1B5" icon={w.icon} />
                <span className="flex-1 text-[16px] font-semibold tracking-[-0.01em]">{w.name}</span>
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-primary">{pending === w.name ? "Opening…" : "Detected"}</span>
              </button>
            </li>
          ))}
        </ul>

        {err && <p role="alert" className="mt-4 rounded-xl bg-no-bg px-3.5 py-2.5 text-sm text-no-fg">{err}</p>}
        {mobile && noneInjected && (
          <p className="mt-4 text-[13.5px] leading-relaxed text-muted">
            On a phone, tap your wallet to reopen this page inside its built-in browser, then connect. Switch the wallet to {CLUSTER} first.
          </p>
        )}
        {!mobile && noneInjected && (
          <p className="mt-4 text-[13.5px] leading-relaxed text-muted">No wallet extension found yet. Install one, switch it to {CLUSTER}, then reload.</p>
        )}
      </div>
    </div>,
    document.body,
  );
}

function ConnectedMenu() {
  const connected = useConnectedWallet(client);
  const { dispatch: disconnect } = useDisconnect(client);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); window.removeEventListener("keydown", esc); };
  }, [open]);

  if (!connected) return null;
  const addr = connected.account.address;
  const w = connected.wallet;
  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-xl border border-border bg-white py-1.5 pl-2 pr-3 text-foreground transition hover:border-foreground/30"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {w.icon ? <img src={w.icon} alt="" className="h-6 w-6 rounded-md" /> : <span className="h-6 w-6 rounded-md bg-tan" />}
        <span className="font-mono text-[13px]">{short(addr)}</span>
        <span className="hidden font-mono text-[10px] uppercase tracking-[0.12em] text-primary sm:inline">{CLUSTER}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-72 rounded-2xl border border-border bg-white p-4 shadow-[0_24px_50px_-24px_rgba(12,13,20,0.4)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {w.icon && <img src={w.icon} alt="" className="h-7 w-7 rounded-lg" />}
              <span className="text-[15px] font-semibold tracking-[-0.01em]">{w.name}</span>
            </div>
            <DevnetBadge />
          </div>
          <p className="mt-3 break-all font-mono text-[12px] leading-relaxed text-muted">{addr}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              role="menuitem"
              onClick={() => { navigator.clipboard?.writeText(addr).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400); }); }}
              className="rounded-xl border border-border px-3 py-2 text-[13px] font-semibold hover:border-foreground/30"
            >
              {copied ? "Copied" : "Copy address"}
            </button>
            <button
              role="menuitem"
              onClick={() => { setOpen(false); disconnect(); }}
              className="rounded-xl border border-no/30 px-3 py-2 text-[13px] font-semibold text-no-fg hover:bg-no-bg"
            >
              Disconnect
            </button>
          </div>
          <button role="menuitem" onClick={() => { setOpen(false); disconnect(); openWalletModal(); }} className="mt-2 w-full text-center text-[13px] text-muted underline underline-offset-4 hover:text-foreground">
            Use a different wallet
          </button>
        </div>
      )}
    </div>
  );
}

const placeholder = <span className="rounded-xl border border-border bg-white px-5 py-2.5 text-sm text-muted">Wallet…</span>;

function Inner() {
  const connected = useConnectedWallet(client);
  const status = useWalletStatus(client);
  if (connected) return <ConnectedMenu />;
  if (status === "reconnecting" || status === "pending") return placeholder;
  return (
    <button onClick={openWalletModal} className="btn-cobalt rounded-xl px-5 py-2.5 text-sm font-semibold tracking-[-0.01em] text-primary-foreground">
      Connect wallet
    </button>
  );
}

/** The wallet control for the header. Also mounts the shared wallet sheet. */
export function WalletButton() {
  // Wallet state only exists in the browser: render the placeholder until mounted so server and client HTML match.
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  if (!mounted) return placeholder;
  return (
    <WalletReadyGate client={client} fallback={placeholder}>
      <Inner />
      <WalletModal />
    </WalletReadyGate>
  );
}

/** Inline prompt for places that need a signature: opens the same sheet. */
export function ConnectWalletButton({ children = "Connect wallet", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <button onClick={openWalletModal} className={`btn-cobalt rounded-xl px-5 py-3 text-[15px] font-semibold tracking-[-0.01em] text-primary-foreground ${className}`}>
      {children}
    </button>
  );
}
