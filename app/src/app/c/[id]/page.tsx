import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClaimActions } from "@/components/ClaimActions";
import { Avatar, DemoTag, StanceBar, StatusPill, VerifiedMark } from "@/components/ClaimCard";
import { BorderBeam } from "@/components/fx";
import { Header } from "@/components/Header";
import { chainNow, getClaim, getProfile } from "@/lib/server/chain";
import { resolveXProfile } from "@/lib/server/xProfile";
import { explorerAddress, fmtUsdc } from "@/lib/solana";
import { phaseOf } from "@/lib/view";

async function ClaimBody({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const claim = await getClaim(Number(id));
  if (!claim) notFound();
  const [profile, now, xProfile] = await Promise.all([getProfile(claim.handle), chainNow(), resolveXProfile(claim.handle)]);
  const phase = phaseOf(claim, now);

  return (
    <>
      <div className="mt-8 flex items-center justify-between gap-3">
        <Link href={`/u/${claim.handle}`} className="flex min-w-0 items-center gap-2 text-[#5C564E] hover:text-[#161412]">
          <Avatar handle={claim.handle} size={30} image={xProfile.image} />
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0">
            <span className="font-medium text-[#161412]">{xProfile.name || `@${claim.handle}`}</span>
            {xProfile.verified && <VerifiedMark />}
            {xProfile.name && <span>@{claim.handle}</span>}
            said
            <DemoTag handle={claim.handle} />
          </span>
        </Link>
        <StatusPill phase={phase} />
      </div>
      <blockquote className="mt-5 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] text-[#161412] sm:text-[2.6rem]">“{claim.text}”</blockquote>
      {claim.postUrl && (
        <a href={claim.postUrl} target="_blank" className="mt-3 inline-block text-sm text-[#5C564E] underline">
          Original post
        </a>
      )}

      <StanceBar claim={claim} phase={phase} now={now} large />

      <dl className="glass relative mt-8 grid grid-cols-2 gap-6 overflow-hidden rounded-3xl p-6 text-sm">
        {(phase === "backed" || phase === "waiting") && <BorderBeam size={160} duration={10} />}
        <div>
          <dt className="text-[#5C564E]">Settled by</dt>
          <dd className="mt-1 text-[#161412]">
            {claim.price ? (
              <>Pyth {claim.price.pair}, automatically. Must be {claim.price.above ? "above" : "below"} <span className="font-mono">${claim.price.threshold}</span> at the deadline.</>
            ) : claim.source}
          </dd>
        </div>
        <div>
          <dt className="text-[#5C564E]">Deadline</dt>
          <dd className="mt-1 text-[#161412]">{new Date(((phase === "waiting" || phase === "lapsed") ? claim.backBy : claim.resolvesAt) * 1000).toUTCString().replace("GMT", "UTC")}</dd>
        </div>
        <div>
          <dt className="text-[#5C564E]">Author&apos;s stake</dt>
          <dd className="mt-1 font-mono text-[#161412]">{fmtUsdc(claim.stake)} dUSDC</dd>
        </div>
        <div>
          <dt className="text-[#5C564E]">Faded</dt>
          <dd className="mt-1 font-mono text-[#161412]">
            {fmtUsdc(claim.fadeTotal)} dUSDC · {claim.faders} {claim.faders === 1 ? "person" : "people"}
          </dd>
        </div>
        {claim.price?.settledPrice && (
          <div className="col-span-2">
            <dt className="text-[#5C564E]">Pyth price at the deadline</dt>
            <dd className="mt-1 text-[#161412]">
              <span className="font-mono">${claim.price.settledPrice}</span>, published {new Date(claim.price.publishTime * 1000).toUTCString().replace("GMT", "UTC")}.{" "}
              <a className="underline" href={explorerAddress(claim.evidence.replace(/^pyth:/, ""))} target="_blank">Price account</a>
            </dd>
          </div>
        )}
        {claim.evidence && !claim.price && (
          <div className="col-span-2">
            <dt className="text-[#5C564E]">Evidence</dt>
            <dd className="mt-1 break-all text-[#161412]">
              <a className="underline" href={claim.evidence} target="_blank">{claim.evidence}</a>
            </dd>
          </div>
        )}
      </dl>

      {(phase === "unbacked" || phase === "lapsed") && (
        <p className="mt-8 rounded-3xl bg-rose-500/10 ring-1 ring-rose-500/20 p-6 text-rose-800">
          @{claim.handle} had 24 hours to lock {fmtUsdc(claim.stake)} dUSDC behind this and didn&apos;t.
          {phase === "unbacked" ? " That's now permanent on their record." : " Anyone can stamp it on their record now."}
        </p>
      )}

      <ClaimActions claim={claim} phase={phase} profileWallet={profile?.wallet ?? null} />

      <p className="mt-10 text-center text-xs text-[#5C564E]">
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
        <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-[#1B5E2F]/[0.08] blur-[100px]" />
        <Link href="/" className="text-sm text-[#5C564E] hover:text-[#161412]">← All claims</Link>
        <Suspense fallback={<p className="mt-10 text-[#5C564E]">Reading the chain…</p>}>
          <ClaimBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
