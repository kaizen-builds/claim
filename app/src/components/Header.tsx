import Link from "next/link";
import { Wordmark } from "@/components/Logo";
import { WalletButton } from "@/components/WalletButton";
import { CLUSTER } from "@/lib/solana";

export function Header() {
  const link = "group relative px-1 py-2 text-[14px] font-medium tracking-[-0.01em] text-foreground/75 transition hover:text-foreground";
  const rule = "absolute inset-x-1 -bottom-px h-px origin-left scale-x-0 bg-primary transition-transform duration-300 group-hover:scale-x-100";
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-border/80 bg-cream/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="Claim home" className="shrink-0"><Wordmark /></Link>
        <nav className="hidden items-center gap-8 md:flex">
          <Link href="/#feed" className={link}>On the record<span className={rule} /></Link>
          <Link href="/#board" className={link}>The board<span className={rule} /></Link>
          <Link href="/#how" className={link}>How it works<span className={rule} /></Link>
        </nav>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted lg:flex">
            <span className="h-1.5 w-1.5 bg-primary" />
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
    <div className="rounded-2xl border border-dashed border-gold/50 bg-tag px-4 py-3 text-center text-sm text-gold-fg">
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
          <div className="font-semibold tracking-[-0.01em]">Product</div>
          <ul className="mt-4 space-y-2.5 text-muted">
            <li><Link className="hover:text-foreground" href="/new">Quote a take</Link></li>
            <li><Link className="hover:text-foreground" href="/#feed">On the record</Link></li>
            <li><Link className="hover:text-foreground" href="/#board">The board</Link></li>
          </ul>
        </div>
        <div className="text-sm">
          <div className="font-semibold tracking-[-0.01em]">Under the hood</div>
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
  "btn-cobalt inline-flex items-center justify-center gap-1.5 rounded-xl px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] text-primary-foreground transition disabled:opacity-40";
export const btnGhost =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-white px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] text-foreground transition hover:border-foreground/30";
export const btnLight =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F6F2EA] px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] text-[#0C0D14] transition hover:bg-white";
