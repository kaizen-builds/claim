import { notFound } from "next/navigation";
import Link from "next/link";
import { StatusPill } from "@/components/ClaimCard";
import { DemoBanner, Header } from "@/components/Header";
import { demoClaims } from "@/lib/demo";

export function generateStaticParams() {
  return demoClaims.map((c) => ({ id: String(c.id) }));
}

export default async function ClaimPage({ params }: PageProps<"/c/[id]">) {
  const { id } = await params;
  const claim = demoClaims.find((c) => String(c.id) === id);
  if (!claim) notFound();
  const pct = Math.round((claim.faded / claim.stake) * 100);
  const open = claim.stake - claim.faded;

  return (
    <>
      <Header />
      <DemoBanner />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-14">
        <Link href="/" className="text-sm text-stone-500 hover:text-stone-900">← All claims</Link>
        <div className="mt-8 flex items-center justify-between">
          <span className="text-stone-500">@{claim.handle} said</span>
          <StatusPill status={claim.status} />
        </div>
        <blockquote className="font-serif mt-4 text-4xl leading-tight text-stone-900">“{claim.text}”</blockquote>

        <dl className="mt-10 grid grid-cols-2 gap-6 rounded-3xl border border-stone-200 bg-white p-6 text-sm">
          <div>
            <dt className="text-stone-500">Settled by</dt>
            <dd className="mt-1 text-stone-900">{claim.source}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Clock</dt>
            <dd className="mt-1 text-stone-900">{claim.timeLabel}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Author&apos;s stake</dt>
            <dd className="mt-1 font-mono text-stone-900">{claim.stake} dUSDC</dd>
          </div>
          <div>
            <dt className="text-stone-500">Faded</dt>
            <dd className="mt-1 font-mono text-stone-900">
              {claim.faded} dUSDC · {claim.faders} {claim.faders === 1 ? "person" : "people"}
            </dd>
          </div>
        </dl>

        {claim.status === "backed" && (
          <section className="mt-8">
            <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
              <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-stone-500">
              {open} dUSDC of the author&apos;s stake is still open to fade, at even money.
            </p>
            <button disabled className="mt-6 w-full rounded-full bg-stone-900 py-4 text-base font-medium text-white opacity-90">
              Fade @{claim.handle}
            </button>
          </section>
        )}
        {claim.status === "waiting" && (
          <button disabled className="mt-8 w-full rounded-full bg-emerald-700 py-4 text-base font-medium text-white opacity-90">
            I&apos;m @{claim.handle}. Back it with {claim.stake} dUSDC
          </button>
        )}
        {claim.status === "unbacked" && (
          <p className="mt-8 rounded-3xl bg-rose-50 p-6 text-rose-900">
            @{claim.handle} had 24 hours to lock {claim.stake} dUSDC behind this and didn&apos;t. That&apos;s now
            permanent on their record.
          </p>
        )}
        <p className="mt-6 text-center text-xs text-stone-400">Buttons go live once wallet connect is wired to devnet.</p>
      </main>
    </>
  );
}
