import Link from "next/link";

export function Header() {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
      <Link href="/" className="text-xl font-semibold tracking-tight">
        Claim<span className="text-emerald-600">.</span>
      </Link>
      <div className="flex items-center gap-3">
        <span className="rounded-full border border-stone-300 px-3 py-1 font-mono text-xs text-stone-600">devnet</span>
        <button className="rounded-full bg-stone-900 px-5 py-2 text-sm font-medium text-white" disabled title="Wallet connect lands next">
          Connect wallet
        </button>
      </div>
    </header>
  );
}

export function DemoBanner() {
  return (
    <div className="mx-auto mt-2 w-full max-w-5xl px-6">
      <div className="rounded-2xl border border-dashed border-amber-400 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
        Preview with <strong>demo claims</strong>. The handles, takes and amounts below are made up. Devnet test money only.
      </div>
    </div>
  );
}
