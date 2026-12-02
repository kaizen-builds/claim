import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActivityTape } from "@/components/ActivityTape";
import { BackersBoard } from "@/components/BackersBoard";
import { ClaimCard } from "@/components/ClaimCard";
import { HeroTicket } from "@/components/HeroTicket";
import { ClaimStack } from "@/components/ClaimStack";
import { DotField } from "@/components/DotField";
import { HaloDots, Reveal, RotatingWord } from "@/components/motion";
import { DemoBanner, Footer, Header, btnGhost, btnPrimary } from "@/components/Header";
import { RecordFeed } from "@/components/RecordFeed";
import { NumberTicker } from "@/components/NumberTicker";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";
import { chainNow, listClaims } from "@/lib/server/chain";
import { resolveXProfiles } from "@/lib/server/xProfile";
import { CLUSTER, isDemoHandle } from "@/lib/solana";
import { phaseOf, type ClaimView } from "@/lib/view";

/** Seeded demo claims repeat a few takes; show each demo take once. */
function dedupeDemo(claims: ClaimView[]) {
  const seen = new Set<string>();
  return claims.filter((c) => {
    if (!isDemoHandle(c.handle)) return true;
    const k = c.text.trim().toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

async function live() {
  const [raw, now] = await Promise.all([listClaims().catch(() => null), chainNow()]);
  const claims = raw ? dedupeDemo(raw) : null;
  const profiles = claims ? await resolveXProfiles(claims.map((c) => c.handle)) : {};
  return { claims, now, profiles };
}

const after = [
  "Pyth price read on-chain at the deadline",
  "Settlement window: 300 seconds",
  "Even money, up to the author's stake",
  "Funds held by the program, not by us",
  "Resolver and source fixed before money moves",
];

async function Stats() {
  await connection();
  const { claims, now } = await live();
  const list = claims ?? [];
  const staked = list.filter((c) => c.status !== "open" && c.status !== "unbacked").reduce((a, c) => a + c.stake + c.fadeTotal, 0) / 1e6;
  const unbacked = list.filter((c) => ["lapsed", "unbacked"].includes(phaseOf(c, now))).length;
  const items = [
    { v: list.length, l: "claims on the record" },
    { v: staked, l: "dUSDC locked or faded" },
    { v: unbacked, l: "wouldn't back it" },
  ];
  return (
    <div className="grid grid-cols-3 divide-x divide-border">
      {items.map((s) => (
        <div key={s.l} className="px-2 text-center sm:px-6">
          <NumberTicker value={s.v} className="font-mono text-2xl tracking-tight text-foreground sm:text-4xl" />
          <div className="mt-1.5 text-xs text-muted sm:text-sm">{s.l}</div>
        </div>
      ))}
    </div>
  );
}

async function Featured() {
  await connection();
  const { claims, now, profiles } = await live();
  const list = claims ?? [];
  const pick = list.find((c) => phaseOf(c, now) === "backed") ?? list.find((c) => phaseOf(c, now) === "waiting") ?? list[0];
  if (!pick) return null;
  return <ClaimCard claim={pick} now={now} profile={profiles[pick.handle]} />;
}

async function Feed() {
  await connection();
  const { claims, now, profiles } = await live();
  if (!claims) return <p className="mx-auto mt-8 max-w-7xl px-5 text-muted sm:px-8">Couldn&apos;t reach the network right now. Try again in a moment.</p>;
  if (claims.length === 0)
    return (
      <p className="mx-auto mt-8 max-w-7xl px-5 text-muted sm:px-8">
        Nothing on the record yet. <Link className="font-bold text-primary underline underline-offset-4" href="/new">Quote the first take.</Link>
      </p>
    );
  return (
    <>
      <ActivityTape claims={claims} now={now} profiles={profiles} />
      <section id="feed" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 pt-24 sm:px-8 sm:pt-32">
        <Reveal className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <h2 className="display text-[2.6rem] sm:text-[3.4rem]">On the record</h2>
          <p className="max-w-md text-[17px] leading-relaxed text-muted md:text-right">
            Takes with money behind them, and the ones nobody would back. Filter by where they stand.
          </p>
        </Reveal>
        {claims.some((c) => isDemoHandle(c.handle)) && <div className="mt-8"><DemoBanner /></div>}
        <RecordFeed claims={claims} now={now} profiles={profiles} />
      </section>
      <BackersBoard claims={claims} now={now} profiles={profiles} />
    </>
  );
}

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-cream px-5 pb-20 pt-28 sm:px-8 sm:pb-28 sm:pt-40">
          <HaloDots className="absolute inset-0 h-full w-full" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
            <div className="text-center lg:text-left">
              <Reveal>
                <a href={BOT_URL} target="_blank" className="inline-flex items-center gap-2 rounded-full border border-yes/15 bg-yes-bg px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-yes-fg">
                  <span className="h-1.5 w-1.5 animate-twinkle rounded-full bg-[#0E9F5A]" />
                  Tag @{BOT_HANDLE} under any take
                </a>
              </Reveal>
              <Reveal delay={80}>
                <h1 className="display mt-7 text-[3.6rem] sm:text-[5.6rem] lg:text-[6.4rem]">
                  Talk is cheap.
                  <br />
                  Put money on
                  <br className="hidden sm:block" /> the{" "}
                  <RotatingWord words={["take", "call", "prediction", "hot take"]} className="italic text-primary" />
                </h1>
              </Reveal>
              <Reveal delay={160}>
                <p className="mx-auto mt-7 max-w-md text-[17px] leading-relaxed text-[#4C4C4C] sm:text-lg lg:mx-0">
                  Someone&apos;s sure on the timeline. Put their take on the record. They get 24 hours to stake money on it, or it stays
                  on their profile that they wouldn&apos;t.
                </p>
              </Reveal>
              <Reveal delay={240} className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
                <Link href="/new" className={`${btnPrimary} w-full max-w-[16rem] sm:w-auto`}>Quote a take <span aria-hidden>↗</span></Link>
                <a href="#feed" className={`${btnGhost} w-full max-w-[16rem] sm:w-auto`}>See the record</a>
              </Reveal>
            </div>
            <Reveal delay={200} className="relative">
              <HeroTicket />
            </Reveal>
          </div>
          <Reveal delay={320} className="relative mx-auto mt-16 max-w-3xl rounded-[2rem] border border-border bg-white/90 px-2 py-6 backdrop-blur sm:mt-24 sm:py-8">
            <Suspense fallback={<div className="h-16" />}>
              <Stats />
            </Suspense>
          </Reveal>
        </section>

        <div className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px bg-border/60 md:block" />
        <section className="px-5 pt-24 sm:px-8 sm:pt-32">
          <Reveal className="panel relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] px-5 py-12 sm:px-10 sm:py-16">
            <div className="relative mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-[1fr_1.1fr]">
              <div>
                <p className="eyebrow">Live claim</p>
                <h2 className="display mt-3 text-[2.2rem] sm:text-5xl">A take, a deadline, and money on it.</h2>
                <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-muted">
                  Every claim shows who said it, how much they locked, and how much the timeline faded. The bar moves as people pick a side.
                </p>
              </div>
              <Suspense fallback={<div className="h-64 rounded-[1.75rem] bg-white/70" />}>
                <Featured />
              </Suspense>
            </div>
          </Reveal>
        </section>

        <Suspense fallback={<p className="mx-auto mt-16 max-w-7xl px-5 text-muted sm:px-8">Reading the chain…</p>}>
          <Feed />
        </Suspense>

        <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 pt-24 sm:px-8 sm:pt-32">
          <Reveal className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <h2 className="display text-[2.6rem] sm:text-[3.4rem]">How Claim works</h2>
            <p className="max-w-md text-[17px] leading-relaxed text-muted md:text-right">
              Three layers. A take on the record, a day to back it, and a program that settles it.
            </p>
          </Reveal>
        </section>
        <ClaimStack />

        <section className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8 sm:pb-32">
          <div className="grid items-center gap-10 md:grid-cols-[1.1fr_0.9fr] md:gap-20">
            <ul className="order-2 space-y-5 rounded-[2rem] border border-border bg-white p-7 sm:p-10 md:order-1">
              {after.map((t, i) => (
                <Reveal as="li" key={t} delay={i * 80} className="flex items-center gap-5 font-mono text-[15px] text-[#353636] sm:text-base">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-cream text-[13px] text-gold-fg">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {t}
                </Reveal>
              ))}
            </ul>
            <Reveal className="order-1 md:order-2">
              <p className="eyebrow">Under the hood</p>
              <h3 className="display mt-3 text-[2rem] sm:text-[2.6rem]">Rules fixed before money moves</h3>
              <p className="mt-5 max-w-sm text-[17px] leading-relaxed text-muted">
                Price calls settle from Pyth inside the program. Other claims name their resolver and source up front, before a single dUSDC moves.
              </p>
            </Reveal>
          </div>
        </section>
        </div>

        <section className="px-5 pb-24 sm:px-8">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-inverse px-6 py-16 text-center text-inverse-fg sm:py-20">
            <DotField className="absolute -left-10 -top-16 opacity-70" width={360} height={300} seed={5} blobs={2} />
            <DotField className="absolute -bottom-20 -right-10 opacity-70" width={360} height={300} seed={41} blobs={2} />
            <h2 className="display relative text-[2.3rem] sm:text-6xl">
              Seen a take you <span className="font-serif italic text-amber">doubt</span>?
            </h2>
            <p className="relative mx-auto mt-5 max-w-md text-[17px] text-inverse-fg/70">Put it on the record. It takes a link and thirty seconds. Test money on {CLUSTER}.</p>
            <Link href="/new" className={`${btnPrimary} relative mt-9`}>Quote a take <span aria-hidden>↗</span></Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
