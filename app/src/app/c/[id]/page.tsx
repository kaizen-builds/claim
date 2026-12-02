import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClaimActions } from "@/components/ClaimActions";
import { Avatar, DemoTag, DemoTimingTag, RepBadge, StanceBar, StatusPill, VerifiedMark } from "@/components/ClaimCard";
import { MarketPanel } from "@/components/MarketPanel";
import { AutoReceipt, MetricReceipt } from "@/components/MetricReceipt";
import { ShareClaim } from "@/components/ShareClaim";
import { BorderBeam } from "@/components/fx";
import { Footer, Header } from "@/components/Header";
import { chainNow, getClaim, getProfile, listClaims } from "@/lib/server/chain";
import { getMarket } from "@/lib/server/market";
import { stateOf } from "@/lib/market";
import { resolveXProfile } from "@/lib/server/xProfile";
import { explorerAddress, fmtUsdc } from "@/lib/solana";
import { phaseOf, repOf } from "@/lib/view";
import { parseSpec } from "@/lib/sources";
import { parseMetricSource } from "@/lib/xmetric";

async function ClaimBody({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const claim = await getClaim(Number(id));
  if (!claim) notFound();
  const [profile, now, xProfile, all, market] = await Promise.all([
    getProfile(claim.handle), chainNow(), resolveXProfile(claim.handle), listClaims().catch(() => []), getMarket(claim.id).catch(() => null),
  ]);
  const phase = phaseOf(claim, now);
  const rep = repOf(all, claim.handle, now);
  const metric = parseMetricSource(claim.source);
  const autoSpec = parseSpec(claim.source);
  const xAuto = !!process.env.X_BEARER_TOKEN?.trim();

  return (
    <>
      <div className="mt-8 flex items-center justify-between gap-3">
        <Link href={`/u/${claim.handle}`} className="flex min-w-0 items-center gap-2 text-muted hover:text-foreground">
          <Avatar handle={claim.handle} size={30} image={xProfile.image} />
          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0">
            <span className="font-medium text-foreground">{xProfile.name || `@${claim.handle}`}</span>
            {xProfile.verified && <VerifiedMark />}
            {xProfile.name && <span>@{claim.handle}</span>}
            said
            <DemoTag handle={claim.handle} />
            <RepBadge rep={rep} />
          </span>
        </Link>
        <StatusPill phase={phase} />
      </div>
      <blockquote className="display mt-6 text-[2.2rem] text-foreground sm:text-[3.2rem]"><span className="font-serif italic text-gold">“</span>{claim.text}<span className="font-serif italic text-gold">”</span></blockquote>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 font-mono text-[11px] text-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-yes" />
          {fmtUsdc(claim.stake)} dUSDC
        </span>
        {claim.faders > 0 && (
          <span className="inline-flex items-center rounded-full border border-border bg-white px-3 py-1.5 font-mono text-[11px] text-foreground">
            {claim.faders} faded
          </span>
        )}
        {claim.price && (
          <span className="inline-flex items-center rounded-full border border-border bg-white px-3 py-1.5 font-mono text-[11px] text-foreground">Pyth {claim.price.pair}</span>
        )}
        <DemoTimingTag claim={claim} />
      </div>
      {claim.postUrl && (
        <a href={claim.postUrl} target="_blank" className="mt-3 inline-block text-sm text-muted underline">
          Original post
        </a>
      )}

      <StanceBar claim={claim} phase={phase} now={now} large odds={market ? stateOf(market, now).price : null} />

      <dl className="panel relative mt-10 grid grid-cols-2 gap-x-6 gap-y-7 overflow-hidden rounded-[1.75rem] p-6 text-[15px] sm:p-8">
        {(phase === "backed" || phase === "waiting") && <BorderBeam size={160} duration={10} />}
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Settled by</dt>
          <dd className="mt-1 text-foreground">
            {claim.price ? (
              <>Pyth {claim.price.pair}, automatically. Must be {claim.price.above ? "above" : "below"} <span className="font-mono">${claim.price.threshold}</span> at the deadline.</>
            ) : autoSpec ? (
              <AutoReceipt spec={autoSpec} />
            ) : metric ? (
              <MetricReceipt metric={metric} auto={xAuto} />
            ) : (
              <>
                {claim.source}
                <span className="mt-1 block text-[12px] leading-snug text-muted">
                  Devnet-stage trust: the named resolver key posts the result with proof. A bonded 24h dispute window with a fallback adjudicator is on the roadmap.
                </span>
              </>
            )}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Deadline</dt>
          <dd className="mt-1 text-foreground">{new Date(((phase === "waiting" || phase === "lapsed") ? claim.backBy : claim.resolvesAt) * 1000).toUTCString().replace("GMT", "UTC")}</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Author&apos;s stake</dt>
          <dd className="mt-1 font-mono text-foreground">{fmtUsdc(claim.stake)} dUSDC</dd>
        </div>
        <div>
          <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Author&apos;s record</dt>
          <dd className="mt-1 font-mono text-foreground">
            {rep.backed} backed · {rep.ducked} ducked
            <span className="block text-[12px] text-muted">{rep.hitRate === null ? `hit rate after ${5 - Math.min(rep.settled, 5)} more settled` : `${Math.round(rep.hitRate * 100)}% hit · ${rep.settled} settled`}</span>
          </dd>
        </div>
        {claim.price?.settledPrice && (
          <div className="col-span-2">
            <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Pyth price at the deadline</dt>
            <dd className="mt-1 text-foreground">
              <span className="font-mono">${claim.price.settledPrice}</span>, published {new Date(claim.price.publishTime * 1000).toUTCString().replace("GMT", "UTC")}.{" "}
              <a className="underline" href={explorerAddress(claim.evidence.replace(/^pyth:/, ""))} target="_blank">Price account</a>
            </dd>
          </div>
        )}
        {claim.evidence && !claim.price && (
          <div className="col-span-2">
            <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Evidence</dt>
            <dd className="mt-1 break-all text-foreground">
              <a className="underline" href={claim.evidence} target="_blank">{claim.evidence}</a>
            </dd>
          </div>
        )}
      </dl>

      {(phase === "unbacked" || phase === "lapsed") && (
        <p className="mt-8 rounded-[1.5rem] bg-no-bg p-6 text-no-fg">
          @{claim.handle} had {claim.backBy - claim.createdAt >= 86_400 ? "24 hours" : "the demo window"} to lock {fmtUsdc(claim.stake)} dUSDC behind this and didn&apos;t.
          {phase === "unbacked" ? " That's now permanent on their record." : " Anyone can stamp it on their record now."}
        </p>
      )}

      {(phase === "right" || phase === "wrong" || phase === "unbacked") && (
        <ShareClaim text={`@${claim.handle}: “${claim.text}”`} />
      )}

      {(phase === "backed" || phase === "settling" || phase === "right" || phase === "wrong") && (
        <MarketPanel claim={claim} phase={phase} initial={market} />
      )}

      <ClaimActions claim={claim} phase={phase} profileWallet={profile?.wallet ?? null} hasMarket={!!market} />

      <p className="mt-10 text-center text-xs text-muted">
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
      <main className="relative mx-auto w-full max-w-2xl flex-1 px-5 pb-24 pt-28 sm:pt-32">
        <Link href="/" className="text-sm text-muted hover:text-foreground">← All claims</Link>
        <Suspense fallback={<p className="mt-10 text-muted">Reading the chain…</p>}>
          <ClaimBody params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
