"use client";

import { useEffect, useState } from "react";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Android: one-tap install so Claim shows up in the share sheet. iPhone: honest note, no share sheet for web apps. */
export function InstallHint() {
  const [bip, setBip] = useState<BIP | null>(null);
  const [mode, setMode] = useState<"unknown" | "installed" | "ios" | "other">("unknown");

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(standalone ? "installed" : ios ? "ios" : "other");
    const onPrompt = (e: Event) => { e.preventDefault(); setBip(e as BIP); };
    const onInstalled = () => { setMode("installed"); setBip(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (mode === "installed") return <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-primary">Installed. Share from X to Claim.</p>;
  if (bip) {
    return (
      <button onClick={() => { void bip.prompt(); }} className="btn-cobalt rounded-xl px-4 py-2.5 text-sm font-semibold text-primary-foreground">
        Install Claim
      </button>
    );
  }
  if (mode === "ios") return <p className="text-[13px] leading-relaxed text-muted">iPhone has no share sheet for web apps. Tap Share, Add to Home Screen, then copy a post link and tap Paste link.</p>;
  return <p className="text-[13px] leading-relaxed text-muted">On Android, open this page in Chrome and install it. Claim then appears in your share sheet.</p>;
}
