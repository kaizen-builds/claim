import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HeroTicket } from "@/components/HeroTicket";
import { LineField, Reveal, RotatingWord } from "@/components/motion";
import { DemoBanner, Footer, Header, btnGhost, btnPrimary } from "@/components/Header";
import { RecordFeed } from "@/components/RecordFeed";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";
import { chainNow, listClaims } from "@/lib/server/chain";
import { oddsFor } from "@/lib/server/market";
import { resolveXProfiles } from "@/lib/server/xProfile";
import { isDemoHandle } from "@/lib/solana";
import type { ClaimView } from "@/lib/view";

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

const STEPS = [
  { k: "01", title: "Tag the take", body: "Reply under a post with @claimonsol, or quote it here. Claim puts it on the record with a deadline and a source." },
  { k: "02", title: "24 hours to back it", body: "The author locks a stake behind their words, or the page and their profile say they wouldn't back it." },
  { k: "03", title: "Settle and share", body: "Others fade it. Price calls settle from Pyth; everything else settles from the named source, with proof on the receipt." },
];

async function Feed() {
  await connection();
  const { claims, now, profiles } = await live();
  if (!claims) return <p className="mt-8 text-muted">Couldn&apos;t reach the network right now. Try again in a moment.</p>;
  if (claims.length === 0)
    return (
      <p className="mt-8 text-muted">
        Nothing on the record yet. <Link className="font-bold text-primary underline underline-offset-4" href="/new">Quote the first take.</Link>
      </p>
    );
  return (
    <>
      {claims.some((c) => isDemoHandle(c.handle)) && <div className="mt-8"><DemoBanner /></div>}
      <RecordFeed claims={claims} now={now} profiles={profiles} odds={await oddsFor(claims, now).catch(() => ({}))} />
    </>
  );
}

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="relative overflow-hidden bg-cream px-5 pb-16 pt-28 sm:px-8 sm:pb-20 sm:pt-36">
          <LineField className="absolute inset-0 h-full w-full" lines={30} settle={0.74} />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
            <div className="text-center lg:text-left">
              <Reveal>
                <a href={BOT_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2.5 border-l-2 border-primary bg-white/60 py-1 pl-3 pr-3 font-mono text-[11px] uppercase tracking-[0.16em] text-foreground backdrop-blur-sm">
                  Tag <span className="text-primary">@{BOT_HANDLE}</span> under any take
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
                <p className="mx-auto mt-7 max-w-md text-[17px] leading-relaxed text-muted sm:text-lg lg:mx-0">
                  Put a take on the record. The author gets 24 hours to back it, or it stays on their profile that they wouldn&apos;t.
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
        </section>

        <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-20 sm:px-8 sm:py-24">
          <Reveal>
            <p className="eyebrow">How it works</p>
            <h2 className="display mt-3 text-[2.4rem] sm:text-[3.2rem]">Tag it. Back it. Settle it.</h2>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.k} delay={i * 80} className="rounded-2xl border border-border bg-white/85 p-6 sm:p-7">
                <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">{s.k}</span>
                <h3 className="mt-3 font-serif text-[1.7rem] leading-[1.1] tracking-[-0.01em]">{s.title}</h3>
                <p className="mt-3 text-[16px] leading-relaxed text-muted">{s.body.replace("@claimonsol", `@${BOT_HANDLE}`)}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="feed" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 pb-24 sm:px-8 sm:pb-32">
          <Reveal className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <h2 className="display text-[2.4rem] sm:text-[3.2rem]">On the record</h2>
            <p className="max-w-md text-[17px] leading-relaxed text-muted md:text-right">
              Live claims, and the ones nobody would back.
            </p>
          </Reveal>
          <Suspense fallback={<p className="mt-8 text-muted">Reading the chain…</p>}>
            <Feed />
          </Suspense>
        </section>
      </main>
      <Footer />
    </>
  );
}
