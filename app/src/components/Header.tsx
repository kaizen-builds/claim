import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import { CLUSTER } from "@/lib/solana";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-[#161412]/10 bg-[#F4EEDD]/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-5 py-3.5">
        <Link href="/" aria-label="Claim home"><Wordmark /></Link>
        <div className="flex items-center gap-2.5">
          <Link href="/new" className="hidden rounded-full px-3 py-1.5 text-sm text-[#5C564E] transition hover:text-[#161412] sm:block">
            Quote a take
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full border border-[#161412]/10 px-2.5 py-1 font-mono text-[11px] text-[#5C564E] sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF3D] ring-1 ring-[#161412]/25" />
            {CLUSTER}
          </span>
          <WalletButton />
        </div>
      </div>
    </header>
  );
}

export function DemoBanner() {
  return (
    <div className="rounded-2xl border border-dashed border-amber-800/25 bg-amber-100/50 px-4 py-2.5 text-center text-xs text-amber-900 sm:text-sm">
      Cards tagged <strong className="font-semibold">DEMO</strong> are seeded examples with made-up handles. Everything runs on {CLUSTER} with test money.
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#C8FF3D] px-6 py-3 text-sm font-semibold text-[#161412] shadow-[0_1px_0_rgba(22,20,18,0.06),0_8px_20px_-10px_rgba(27,94,47,0.45)] transition hover:bg-[#d9ff7a] disabled:opacity-40 disabled:shadow-none";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border border-[#161412]/12 bg-white/40 px-6 py-3 text-sm font-medium text-[#161412] transition hover:border-[#161412]/25 hover:bg-white/70";
