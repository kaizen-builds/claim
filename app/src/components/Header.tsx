import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import { CLUSTER } from "@/lib/solana";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#07080a]/70 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-5 py-3.5">
        <Link href="/" aria-label="Claim home"><Wordmark /></Link>
        <div className="flex items-center gap-2.5">
          <Link href="/new" className="hidden rounded-full px-3 py-1.5 text-sm text-stone-300 transition hover:text-white sm:block">
            Quote a take
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 font-mono text-[11px] text-stone-400 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#c8ff3d] shadow-[0_0_8px_#c8ff3d]" />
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
    <div className="rounded-2xl border border-dashed border-amber-400/30 bg-amber-400/[0.04] px-4 py-2.5 text-center text-xs text-amber-200/80 sm:text-sm">
      Cards tagged <strong className="text-amber-200">DEMO</strong> are seeded examples with made-up handles. Everything runs on {CLUSTER} with test money.
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#c8ff3d] px-6 py-3 text-sm font-semibold text-[#07080a] shadow-[0_0_0_1px_rgba(200,255,61,0.4),0_8px_30px_-6px_rgba(200,255,61,0.5)] transition hover:bg-[#d9ff7a] disabled:opacity-40 disabled:shadow-none";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.03] px-6 py-3 text-sm font-medium text-stone-200 transition hover:border-white/25 hover:bg-white/[0.06]";
