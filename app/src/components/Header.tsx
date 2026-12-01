import Link from "next/link";
import { WalletButton } from "@/components/WalletButton";
import { CLUSTER } from "@/lib/solana";

export function Header() {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-6 py-6">
      <Link href="/" className="text-xl font-semibold tracking-tight">
        Claim<span className="text-emerald-600">.</span>
      </Link>
      <div className="flex items-center gap-3">
        <Link href="/new" className="hidden text-sm font-medium text-stone-700 hover:text-stone-950 sm:block">
          Quote a take
        </Link>
        <span className="rounded-full border border-stone-300 px-3 py-1 font-mono text-xs text-stone-600">{CLUSTER}</span>
        <WalletButton />
      </div>
    </header>
  );
}

export function DemoBanner() {
  return (
    <div className="mx-auto mt-2 w-full max-w-5xl px-6">
      <div className="rounded-2xl border border-dashed border-amber-400 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
        Claims tagged <strong>DEMO</strong> are seeded examples with made-up handles. Everything runs on {CLUSTER} with test money.
      </div>
    </div>
  );
}
