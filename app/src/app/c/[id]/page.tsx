import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClaimActions } from "@/components/ClaimActions";
import { Avatar, DemoTag, StatusPill, clockLine } from "@/components/ClaimCard";
import { BorderBeam } from "@/components/fx";
import { Header } from "@/components/Header";
import { chainNow, getClaim, getProfile } from "@/lib/server/chain";
import { explorerAddress, fmtUsdc } from "@/lib/solana";
import { phaseOf } from "@/lib/view";

async function ClaimBody({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const claim = await getClaim(Number(id));
  if (!claim) notFound();
  const [profile, now] = await Promise.all([getProfile(claim.handle), chainNow()]);
  const phase = phaseOf(claim, now);
  const pct = Math.round((claim.fadeTotal / claim.stake) * 100);

  return (
    <>
      <div className="mt-8 flex items-center justify-between gap-3">
        <Link href={`/u/${claim.handle}`} className="flex items-center gap-2 text-stone-500 hover:text-white">
          <Avatar handle={claim.handle} size={30} /> @{claim.handle} said <DemoTag handle={claim.handle} />
        </Link>
        <StatusPill phase={phase} />
      </div>
      <blockquote className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-white sm:text-[2.6rem]">“{claim.text}”</blockquote>
      {claim.postUrl && (
        <a href={claim.postUrl} target="_blank" className="mt-3 inline-block text-sm text-stone-500 underline">
          Original post
        </a>
      )}

      <dl className="glass relative mt-10 grid grid-cols-2 gap-6 overflow-hidden rounded-3xl p-6 text-sm">
        {(phase === "backed" || phase === "waiting") && <BorderBeam size={160} duration={10} />}
        <div>
          <dt className="text-stone-500">Settled by</dt>
          <dd className="mt-1 text-white">
            {claim.price ? (
              <>Pyth {claim.price.pair}, automatically. Must be {claim.price.above ? "above" : "below"} <span className="font-mono">${claim.price.threshold}</span> at the deadline.</>
            ) : claim.source}
          </dd>
        </div>
        <div>
          <dt className="text-stone-500">Clock</dt>
          <dd className="mt-1 text-white">{clockLine(claim, phase, now)}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Author&apos;s stake</dt>
          <dd className="mt-1 font-mono text-white">{fmtUsdc(claim.stake)} dUSDC</dd>
        </div>
        <div>
          <dt className="text-stone-500">Faded</dt>
          <dd className="mt-1 font-mono text-white">
            {fmtUsdc(claim.fadeTotal)} dUSDC · {claim.faders} {claim.faders === 1 ? "person" : "people"}
          </dd>
        </div>
        {claim.price?.settledPrice && (
          <div className="col-span-2">
            <dt className="text-stone-500">Pyth price at the deadline</dt>
            <dd className="mt-1 text-white">
              <span className="font-mono">${claim.price.settledPrice}</span>, published {new Date(claim.price.publishTime * 1000).toUTCString().replace("GMT", "UTC")}.{" "}
              <a className="underline" href={explorerAddress(claim.evidence.replace(/^pyth:/, ""))} target="_blank">Price account</a>
            </dd>
          </div>
        )}
        {claim.evidence && !claim.price && (
          <div className="col-span-2">
            <dt className="text-stone-500">Evidence</dt>
            <dd className="mt-1 break-all text-white">
              <a className="underline" href={claim.evidence} target="_blank">{claim.evidence}</a>
            </dd>
          </div>
        )}
      </dl>

      {(phase === "backed" || phase === "settling") && (
        <div className="mt-8">
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-[#c8ff3d] to-[#5eead4]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-stone-500">{pct}% of the stake has been faded.</p>
        </div>
      )}
      {(phase === "unbacked" || phase === "lapsed") && (
        <p className="mt-8 rounded-3xl bg-rose-500/10 ring-1 ring-rose-500/20 p-6 text-rose-200">
          @{claim.handle} had 24 hours to lock {fmtUsdc(claim.stake)} dUSDC behind this and didn&apos;t.
          {phase === "unbacked" ? " That's now permanent on their record." : " Anyone can stamp it on their record now."}
        </p>
      )}

      <ClaimActions claim={claim} phase={phase} profileWallet={profile?.wallet ?? null} />

      <p className="mt-10 text-center text-xs text-stone-400">
        <a className="underline" href={explorerAddress(claim.address)} target="_blank">Claim #{claim.id} on Solana Explorer</a>
      </p>
    </>
  );
}

export async function generateMetadata({ params }: PageProps<"/c/[id]">): Promise<Metadata> {
  const { id } = await params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)).catch(() => null) : null;
  if (!claim) return { title: "Claim" };
  const title = `@${claim.handle}: “${claim.text}”`;
  const image = `/api/og/claim/${id}?format=wide`;
  return {
    title,
    description: `Put up or shut up. ${fmtUsdc(claim.stake)} dUSDC on the line. Settled by ${claim.source}.`,
    openGraph: { title, images: [image] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

export default function ClaimPage({ params }: PageProps<"/c/[id]">) {
  return (
    <>
      <Header />
      <main className="relative mx-auto w-full max-w-2xl flex-1 px-5 py-10">
        <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-[#c8ff3d]/[0.07] blur-[100px]" />
        <Link href="/" className="text-sm text-stone-500 hover:text-white">← All claims</Link>
        <Suspense fallback={<p className="mt-10 text-stone-400">Reading the chain…</p>}>
          <ClaimBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
