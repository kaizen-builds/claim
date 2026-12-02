import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import { CLUSTER } from "@/lib/solana";

export function Header() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 pt-3 sm:px-8 sm:pt-4 [&>*]:pointer-events-auto">
        <Link href="/" aria-label="Claim home" className="shrink-0 rounded-full bg-white/75 py-1.5 pl-2 pr-4 backdrop-blur-md"><Wordmark /></Link>
        <nav className="hidden items-center gap-1 rounded-full border border-border/70 bg-white/90 px-2 py-1.5 text-[15px] font-bold tracking-[-0.03em] shadow-[0_8px_30px_-18px_rgba(72,60,20,0.35)] backdrop-blur-md md:flex">
          <Link href="/#feed" className="rounded-full px-4 py-1.5 transition hover:bg-muted-bg">On the record</Link>
          <Link href="/#board" className="rounded-full px-4 py-1.5 transition hover:bg-muted-bg">The board</Link>
          <Link href="/#how" className="rounded-full px-4 py-1.5 transition hover:bg-muted-bg">How it works</Link>
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-border bg-white/90 px-3 py-2 font-mono text-[11px] text-muted lg:flex">
            <span className="h-1.5 w-1.5 animate-twinkle rounded-full bg-yes" />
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
    <div className="rounded-2xl border border-dashed border-gold/50 bg-[#FDF3DF] px-4 py-3 text-center text-sm text-gold-fg">
      Cards tagged <strong className="font-semibold">DEMO</strong> are seeded examples with made-up handles. Everything runs on {CLUSTER} with test money.
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 pb-16 pt-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-muted">
            Stakes are escrowed by the Claim program on Solana, not by us. Test money only, on {CLUSTER}.
          </p>
        </div>
        <div className="text-sm">
          <div className="font-bold tracking-[-0.02em]">Product</div>
          <ul className="mt-4 space-y-2.5 text-muted">
            <li><Link className="hover:text-foreground" href="/new">Quote a take</Link></li>
            <li><Link className="hover:text-foreground" href="/#feed">On the record</Link></li>
            <li><Link className="hover:text-foreground" href="/#board">The board</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <div className="font-bold tracking-[-0.02em]">Under the hood</div>
          <ul className="mt-4 space-y-2.5 text-muted">
            <li><Link className="hover:text-foreground" href="/#how">How settlement works</Link></li>
            <li><a className="hover:text-foreground" href="https://github.com/kaizen-builds/claim" target="_blank">Source on GitHub ↗</a></li>
            <li><a className="hover:text-foreground" href="https://x.com/claimonsol" target="_blank">@claimonsol on X ↗</a></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

export const btnPrimary =
  "btn-olive inline-flex items-center justify-center gap-1.5 rounded-full px-6 py-3.5 text-[15px] font-bold tracking-[-0.02em] text-primary-foreground transition disabled:opacity-40";
export const btnGhost =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-border bg-white px-6 py-3.5 text-[15px] font-bold tracking-[-0.02em] text-foreground transition hover:border-foreground/25";
