import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ActivityTape } from "@/components/ActivityTape";
import { BackersBoard } from "@/components/BackersBoard";
import { ClaimCard } from "@/components/ClaimCard";
import { DemoBanner, Header, btnGhost, btnPrimary } from "@/components/Header";
import { ShinyText } from "@/components/fx";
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

const steps = [
  { k: "01", title: "Paste the take.", body: "Drop a link or the words. We turn it into something you can check: what was said, by when, and how it settles." },
  { k: "02", title: "They have 24 hours.", body: "The author locks a stake behind it, or their profile says they wouldn’t. That part is permanent." },
  { k: "03", title: "Anyone can fade it.", body: "Every claim is a Blink. Take the other side without leaving X, even money, up to the author’s stake." },
  { k: "04", title: "Price calls settle themselves.", body: "Pyth prices are read on-chain at the deadline. Nobody picks the winner, including us." },
];

async function live() {
  const [raw, now] = await Promise.all([listClaims().catch(() => [] as ClaimView[]), chainNow()]);
  const claims = dedupeDemo(raw);
  const profiles = await resolveXProfiles(claims.map((c) => c.handle));
  return { claims, now, profiles };
}

async function Stats() {
  await connection();
  const { claims, now } = await live();
  const staked = claims.filter((c) => c.status !== "open" && c.status !== "unbacked").reduce((a, c) => a + c.stake + c.fadeTotal, 0) / 1e6;
  const unbacked = claims.filter((c) => ["lapsed", "unbacked"].includes(phaseOf(c, now))).length;
  const items = [
    { v: claims.length, l: "claims on record" },
    { v: staked, l: "dUSDC in play" },
    { v: unbacked, l: "wouldn't back it" },
  ];
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center justify-between gap-4 rounded-full bg-muted-bg px-6 py-3 sm:flex-row sm:px-8">
      {items.map((s, i) => (
        <div key={s.l} className={`flex flex-1 items-baseline justify-center gap-2 ${i > 0 ? "sm:border-l sm:border-border" : ""}`}>
          <NumberTicker value={s.v} className="text-lg font-extrabold tracking-tight text-foreground sm:text-xl" />
          <div className="text-sm text-muted">{s.l}</div>
        </div>
      ))}
    </div>
  );
}

async function HeroCard() {
  await connection();
  const { claims, now, profiles } = await live();
  const pick =
    claims.find((c) => phaseOf(c, now) === "backed") ??
    claims.find((c) => phaseOf(c, now) === "waiting") ??
    claims[0];
  if (!pick) return null;
  return (
    <div className="relative">
      <ClaimCard claim={pick} now={now} profile={profiles[pick.handle]} />
    </div>
  );
}

async function Feed() {
  await connection();
  const raw = await listClaims().catch(() => null);
  if (!raw) return <p className="mt-8 text-muted">Couldn&apos;t reach the network right now. Try again in a moment.</p>;
  const { claims, now, profiles } = { ...(await live()), claims: dedupeDemo(raw) };
  if (claims.length === 0)
    return (
      <p className="mt-8 text-muted">
        Nothing on the record yet. <Link className="font-semibold text-foreground underline underline-offset-4" href="/new">Quote the first take.</Link>
      </p>
    );
  return (
    <>
      <ActivityTape claims={claims} now={now} profiles={profiles} />
      <section id="feed" className="mx-auto w-full max-w-6xl px-5 pt-16">
        <p className="eyebrow">On the record</p>
        <div className="mt-2 flex items-end justify-between gap-4">
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-5xl">What people are putting on the line.</h2>
          <Link href="/new" className="hidden shrink-0 text-sm font-semibold text-foreground hover:underline sm:block">Add one →</Link>
        </div>
        <p className="mt-4 max-w-xl text-base text-muted">Open and settled claims, written as takes, with money behind them or a mark that they wouldn’t.</p>
        {claims.some((c) => isDemoHandle(c.handle)) && <div className="mt-6"><DemoBanner /></div>}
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
        <section className="relative overflow-hidden px-5 pb-8 pt-12 sm:pt-20">
          <div className="bg-grid absolute inset-0" />
          <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <a href={BOT_URL} target="_blank" className="inline-flex items-center gap-2 rounded-full bg-muted-bg px-3.5 py-1.5 text-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-yes" />
                <ShinyText>Tag @{BOT_HANDLE} under any take</ShinyText>
              </a>
              <h1 className="mt-5 text-[2.85rem] font-extrabold leading-[0.98] tracking-[-0.045em] text-foreground sm:text-7xl">
                Talk is cheap.
                <br />
                Make it cost something.
              </h1>
              <p className="mt-6 max-w-md text-base leading-relaxed text-muted sm:text-lg">
                Someone&apos;s sure on the timeline. Put their take on the record. They get 24 hours to stake money on it, or it
                stays on their profile that they wouldn&apos;t.
              </p>
              <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                <Link href="/new" className={btnPrimary}>
                  Quote a take →
                </Link>
                <a href="#feed" className={btnGhost}>See the record</a>
              </div>
              <p className="mt-5 text-sm text-muted">No house edge. Test money on {CLUSTER}. A link is enough to join.</p>
            </div>
            <Suspense fallback={<div className="h-72 rounded-[1.75rem] border border-border bg-card" />}>
              <HeroCard />
            </Suspense>
          </div>
          <div className="relative mx-auto mt-14 max-w-6xl">
            <Suspense fallback={<div className="mx-auto h-14 max-w-3xl rounded-full bg-muted-bg" />}>
              <Stats />
            </Suspense>
          </div>
        </section>

        <Suspense fallback={<p className="mx-auto mt-10 max-w-6xl px-5 text-muted">Reading the chain…</p>}>
          <Feed />
        </Suspense>

        <section id="how" className="border-t border-border">
          <div className="mx-auto w-full max-w-6xl px-5 py-20">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-2 max-w-2xl text-3xl font-extrabold tracking-[-0.03em] sm:text-5xl">From a take on the timeline to money in escrow.</h2>
            <div className="mt-14 grid gap-x-16 gap-y-12 sm:grid-cols-2">
              {steps.map((s) => (
                <div key={s.k}>
                  <div className="eyebrow">{s.k}</div>
                  <h3 className="mt-3 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">{s.title}</h3>
                  <p className="mt-3 max-w-md text-base leading-relaxed text-muted">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-muted sm:flex-row sm:justify-between">
          <span>Stakes are escrowed by the Claim program on Solana, not by us.</span>
          <span>Test money only · {CLUSTER}</span>
        </div>
      </footer>
    </>
  );
}
