import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import { CLUSTER } from "@/lib/solana";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-8">
          <Link href="/" aria-label="Claim home"><Wordmark /></Link>
          <nav className="hidden items-center gap-6 text-sm text-muted sm:flex">
            <Link href="/#how" className="transition hover:text-foreground">How it works</Link>
            <Link href="/#feed" className="transition hover:text-foreground">On the record</Link>
          </nav>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/new" className="hidden text-sm text-muted transition hover:text-foreground sm:block">
            Quote a take
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full bg-muted-bg px-2.5 py-1 text-[11px] text-muted sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-yes" />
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
    <div className="rounded-2xl border border-dashed border-amber-800/20 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 sm:text-sm">
      Cards tagged <strong className="font-semibold">DEMO</strong> are seeded examples with made-up handles. Everything runs on {CLUSTER} with test money.
    </div>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition hover:bg-black disabled:opacity-40";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-muted-bg";
