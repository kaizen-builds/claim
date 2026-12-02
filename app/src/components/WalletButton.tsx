"use client";

import { useConnect, useConnectedWallet, useDisconnect, useWalletStatus, useWallets, WalletReadyGate } from "@solana/kit-plugin-wallet/react";
import type { UiWallet } from "@wallet-standard/ui";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { client } from "@/app/providers";
import { CLUSTER } from "@/lib/solana";
import { closeWalletModal, listWalletRows, openWalletModal, readRecentWallet, useWalletModalOpen, writeRecentWallet } from "@/lib/walletModal";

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
  if (icon) return <img src={icon} alt="" width={40} height={40} className="h-10 w-10 rounded-xl bg-white object-cover" />;
  return (
    <span className="grid h-10 w-10 place-items-center rounded-xl font-semibold text-white" style={{ background: tint }} aria-hidden>
      {name[0]}
    </span>
  );
}

/** The wallet sheet: detected first, then Phantom, Solflare and Backpack; a few more sit under More wallets. */
function WalletModal() {
  const open = useWalletModalOpen();
  const wallets = useWallets(client);
  const status = useWalletStatus(client);
  const connected = useConnectedWallet(client);
  const { dispatchAsync: connect } = useConnect(client);
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [recentId, setRecentId] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobile(isMobileUA());
    setRecentId(readRecentWallet());
  }, []);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeWalletModal();
    window.addEventListener("keydown", onKey);
    first.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open]);
  useEffect(() => {
    if (open && connected) {
      closeWalletModal();
      /* eslint-disable react-hooks/set-state-in-effect */
      setPending(null);
      setErr(null);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open, connected]);
  useEffect(() => {
    if (!open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setMoreOpen(false);
      setErr(null);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open]);

  const detected = wallets.map((w) => ({ name: w.name, icon: w.icon }));
  const { primary, more } = listWalletRows({ detected, recentId });
  const here = typeof window !== "undefined" ? window.location.href : "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const noneInjected = wallets.length === 0;
  const shown = moreOpen ? [...primary, ...more] : primary;

  async function go(w: UiWallet, id: string) {
    setErr(null);
    setPending(id);
    try {
      await connect(w);
      writeRecentWallet(id);
      setRecentId(id);
    } catch (e) {
      const m = String((e as Error)?.message ?? e);
      setErr(/reject|denied|cancel/i.test(m) ? `${w.name} didn't approve the request. Try again when you're ready.` : `Couldn't connect to ${w.name}. Open it, make sure it's on ${CLUSTER}, and try again.`);
    } finally {
      setPending(null);
    }
  }

  const rowCls = "flex w-full items-center gap-3.5 rounded-2xl border border-border bg-white px-3.5 py-2.5 text-left transition hover:border-primary/40 hover:bg-[#F7F8FF] disabled:opacity-60";

  if (!open) return null;

  // Portal to <body>: the header has a backdrop filter, which would otherwise trap `fixed` inside the bar.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Connect a wallet">
      <button aria-label="Close" onClick={closeWalletModal} className="absolute inset-0 bg-[#0C0D14]/45 backdrop-blur-[2px]" />
      <div className="relative flex max-h-[min(40rem,92dvh)] w-full max-w-md flex-col animate-[sheet_.32s_cubic-bezier(.2,.8,.2,1)] rounded-t-[1.75rem] border border-border bg-cream px-5 pb-6 pt-5 shadow-[0_-30px_80px_-30px_rgba(12,13,20,0.5)] sm:rounded-[1.75rem] sm:px-7 sm:pt-6">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border sm:hidden" />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-serif text-[2rem] leading-none">Connect a <span className="italic text-primary">wallet</span></h2>
            <p className="mt-2 text-[15px] leading-snug text-muted">Your wallet signs and pays. Claim never holds your keys.</p>
          </div>
          <DevnetBadge className="mt-1 shrink-0" />
        </div>


        <ul className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-0.5">
          {shown.map((r, i) => {
            const badge = pending === r.id ? "Opening…" : r.recent ? "Recent" : r.detected ? "Detected" : null;
            const inner = (
              <>
                <Tile name={r.name} tint={r.tint} icon={r.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-semibold tracking-[-0.01em]">{r.name}</span>
                  {!r.detected && mobile && r.browse && <span className="block text-[13px] text-muted">Open Claim inside {r.name}</span>}
                </span>
                {badge ? (
                  <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-primary">{badge}</span>
                ) : (
                  <span aria-hidden className="shrink-0 text-muted">↗</span>
                )}
              </>
            );
            return (
              <li key={r.id}>
                {r.detected && r.detectedWallet ? (
                  <button
                    ref={i === 0 ? first : undefined}
                    className={rowCls}
                    disabled={pending !== null || status === "connecting"}
                    onClick={() => {
                      const w = wallets.find((x) => x.name === r.detectedWallet!.name);
                      if (w) void go(w, r.id);
                    }}
                  >
                    {inner}
                  </button>
                ) : (
                  <a
                    className={rowCls}
                    href={mobile && r.browse ? r.browse(here, origin) : r.install}
                    target={mobile && r.browse ? undefined : "_blank"}
                    rel="noreferrer"
                  >
                    {inner}
                  </a>
                )}
              </li>
            );
          })}
                  </ul>

        {more.length > 0 && (
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((o) => !o)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-[14px] font-semibold text-primary hover:bg-tag"
          >
            {moreOpen ? "Fewer wallets" : "More wallets"}
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted">{more.length}</span>
            <span aria-hidden className={`inline-block text-muted transition ${moreOpen ? "rotate-180" : ""}`}>▾</span>
          </button>
        )}

        {err && <p role="alert" className="mt-3 rounded-xl bg-no-bg px-3.5 py-2.5 text-sm text-no-fg">{err}</p>}
        {mobile && noneInjected && (
          <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
            On a phone, tap your wallet to reopen this page inside its built-in browser, then connect. Switch the wallet to {CLUSTER} first.
          </p>
        )}
        {!mobile && noneInjected && (
          <p className="mt-3 text-[13.5px] leading-relaxed text-muted">No wallet extension found yet. Install one, switch it to {CLUSTER}, then reload.</p>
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
