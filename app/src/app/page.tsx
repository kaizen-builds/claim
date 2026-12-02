import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BorderBeam, GradientText, Marquee, ShinyText, Spotlight } from "@/components/fx";
import { Avatar, ClaimCard } from "@/components/ClaimCard";
import { DemoBanner, Header, btnGhost, btnPrimary } from "@/components/Header";
import { NumberTicker } from "@/components/NumberTicker";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";
import { chainNow, listClaims } from "@/lib/server/chain";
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

const bento = [
  { k: "01", title: "Paste the post", body: "Drop a link or the words. Claim drafts a checkable claim: what, by when, settled how.", span: "sm:col-span-2" },
  { k: "02", title: "24 hours to back it", body: "The author locks a stake, or their profile says “wouldn't back it.” Permanently.", span: "" },
  { k: "03", title: "Fade from the feed", body: "Every claim is a Blink. Take the other side without leaving X.", span: "" },
  { k: "04", title: "Price calls settle themselves", body: "Pyth prices are read on-chain at the deadline. Nobody picks the winner, including us.", span: "sm:col-span-2" },
];

async function Stats() {
  await connection();
  const [claims, now] = await Promise.all([listClaims().catch(() => []), chainNow()]);
  const staked = claims.filter((c) => c.status !== "open" && c.status !== "unbacked").reduce((a, c) => a + c.stake + c.fadeTotal, 0) / 1e6;
  const unbacked = claims.filter((c) => ["lapsed", "unbacked"].includes(phaseOf(c, now))).length;
  const items = [
    { v: claims.length, l: "claims on record" },
    { v: staked, l: "dUSDC in play" },
    { v: unbacked, l: "wouldn't back it" },
  ];
  return (
    <div className="mx-auto mt-14 grid max-w-xl grid-cols-3 divide-x divide-[#161412]/10 rounded-2xl border border-[#161412]/10 bg-white/40">
      {items.map((s) => (
        <div key={s.l} className="px-3 py-4 text-center">
          <NumberTicker value={s.v} className="text-2xl font-semibold text-[#161412] sm:text-3xl" />
          <div className="mt-1 text-[11px] text-[#161412]0 sm:text-xs">{s.l}</div>
        </div>
      ))}
    </div>
  );
}

async function Feed() {
  await connection();
  const [raw, now] = await Promise.all([listClaims().catch(() => null), chainNow()]);
  if (!raw) return <p className="mt-8 text-[#161412]0">Couldn&apos;t reach the network right now. Try again in a moment.</p>;
  const claims = dedupeDemo(raw);
  if (claims.length === 0)
    return (
      <p className="mt-8 text-[#161412]0">
        Nothing on the record yet. <Link className="text-[#1B5E2F] underline" href="/new">Quote the first take.</Link>
      </p>
    );
  return (
    <>
      <div className="mt-10">
        <Marquee duration={50}>
          {claims.slice(0, 8).map((c) => (
            <div key={c.id} className="glass flex w-72 shrink-0 items-center gap-3 rounded-2xl px-4 py-3">
              <Avatar handle={c.handle} size={28} />
              <p className="line-clamp-2 text-sm text-[#5C564E]">“{c.text}”</p>
            </div>
          ))}
        </Marquee>
      </div>
      <section id="feed" className="mx-auto w-full max-w-5xl px-5 pt-20">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">On the record</h2>
          <Link href="/new" className="text-sm text-[#1B5E2F] hover:underline">Add one →</Link>
        </div>
        {claims.some((c) => isDemoHandle(c.handle)) && <div className="mt-5"><DemoBanner /></div>}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {claims.map((c, i) => (
            <div key={c.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
              <ClaimCard claim={c} now={now} />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="relative overflow-hidden px-5 pb-6 pt-16 sm:pt-24">
          <div className="bg-grid absolute inset-0" />
          <Spotlight />
          <div className="pointer-events-none absolute left-1/2 top-24 h-64 w-64 -translate-x-1/2 rounded-full bg-[#1B5E2F]/10 blur-[100px]" />
          <div className="relative mx-auto max-w-3xl text-center">
            <a href={BOT_URL} target="_blank" className="inline-flex items-center gap-2 rounded-full border border-[#161412]/10 bg-white/50 px-3.5 py-1.5 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C8FF3D] ring-1 ring-[#161412]/25" />
              <ShinyText>Tag @{BOT_HANDLE} under any take</ShinyText>
            </a>
            <h1 className="mt-6 text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.04em] sm:text-7xl">
              Talk is cheap.
              <br />
              <GradientText>Make it cost something.</GradientText>
            </h1>
            <p className="mx-auto mt-6 max-w-lg text-base leading-relaxed text-[#5C564E] sm:text-lg">
              Someone&apos;s sure on the timeline. Put their take on the record. They get 24 hours to stake money on it, or it
              stays on their profile that they wouldn&apos;t.
            </p>
            <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/new" className={btnPrimary}>Quote a take</Link>
              <a href="#feed" className={btnGhost}>See the record</a>
            </div>
          </div>
          <Suspense fallback={<div className="mx-auto mt-14 h-[86px] max-w-xl rounded-2xl border border-[#161412]/10" />}>
            <Stats />
          </Suspense>
        </section>

        <Suspense fallback={<p className="mx-auto mt-10 max-w-5xl px-5 text-[#161412]0">Reading the chain…</p>}>
          <Feed />
        </Suspense>

        <section className="mx-auto w-full max-w-5xl px-5 py-24">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">How it works</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {bento.map((b, i) => (
              <div key={b.k} className={`glass relative overflow-hidden rounded-3xl p-6 ${b.span}`}>
                {i === 3 && <BorderBeam size={140} duration={9} />}
                <div className="font-mono text-xs text-[#1B5E2F]">{b.k}</div>
                <h3 className="mt-6 text-lg font-semibold tracking-tight">{b.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5C564E]">{b.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-[#161412]/10">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-5 py-8 text-xs text-[#161412]0 sm:flex-row sm:justify-between">
          <span>Stakes are escrowed by the Claim program on Solana, not by us.</span>
          <span>Test money only · {CLUSTER}</span>
        </div>
      </footer>
    </>
  );
}
