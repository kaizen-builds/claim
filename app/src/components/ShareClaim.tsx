"use client";

import { useState } from "react";

/** Royal blue share banner, used on settled claims only. */
export function ShareClaim({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Claim", text, url });
        return;
      }
    } catch {
      // user cancelled, or share failed — fall through to copy
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }
  return (
    <button
      type="button"
      onClick={share}
      className="mt-8 flex w-full items-center justify-between gap-4 rounded-2xl bg-share px-5 py-4 text-left text-white transition hover:brightness-110"
    >
      <span>
        <span className="block text-base font-bold">{copied ? "Link copied" : "Share the receipt"}</span>
        <span className="mt-0.5 block text-sm text-white/80">Show everyone how it landed</span>
      </span>
      <span aria-hidden className="text-xl">→</span>
    </button>
  );
}
