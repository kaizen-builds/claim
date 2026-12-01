import { ClaimCard } from "@/components/ClaimCard";
import { DemoBanner, Header } from "@/components/Header";
import { demoClaims } from "@/lib/demo";

const steps = [
  { n: "01", title: "Quote the take", body: "Paste a post or type the claim. Name where the answer will come from and when." },
  { n: "02", title: "24 hours to back it", body: "The author locks the stake, or their record says “wouldn't back it”. For good." },
  { n: "03", title: "Anyone can fade", body: "Take the other side straight from the X feed. The named source settles it, and everyone gets a receipt." },
];

export default function Home() {
  return (
    <>
      <Header />
      <DemoBanner />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6">
        <section className="pb-16 pt-20">
          <p className="font-mono text-sm uppercase tracking-widest text-stone-500">put up or shut up</p>
          <h1 className="mt-4 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Talk is cheap.{" "}
            <span className="font-serif font-normal italic text-emerald-700">Make it cost something.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone-600">
            Someone says they&apos;re sure. Quote it on Claim and give them a day to put money behind it. Back it and
            anyone can take the other side. Don&apos;t, and it stays on their record.
          </p>
          <div className="mt-10 flex gap-3">
            <a href="#feed" className="rounded-full bg-stone-900 px-6 py-3 text-sm font-medium text-white">
              See live claims
            </a>
            <span className="rounded-full border border-stone-300 px-6 py-3 text-sm font-medium text-stone-500">
              Quote a take (soon)
            </span>
          </div>
        </section>

        <section className="grid gap-10 border-t border-stone-300/70 py-14 sm:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n}>
              <div className="font-mono text-sm text-stone-400">{s.n}</div>
              <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-stone-600">{s.body}</p>
            </div>
          ))}
        </section>

        <section id="feed" className="border-t border-stone-300/70 py-14">
          <div className="flex items-baseline justify-between">
            <h2 className="text-2xl font-semibold tracking-tight">On the record</h2>
            <span className="font-mono text-xs uppercase tracking-widest text-amber-700">demo</span>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {demoClaims.map((c) => (
              <ClaimCard key={c.id} claim={c} />
            ))}
          </div>
        </section>
      </main>
      <footer className="mx-auto w-full max-w-5xl px-6 py-10 text-sm text-stone-500">
        Built on Solana. Stakes are escrowed by the Claim program, not by us. Devnet only.
      </footer>
    </>
  );
}
