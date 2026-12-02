import { InstallHint } from "@/components/InstallHint";
import { Reveal } from "@/components/motion";
import { BOT_HANDLE } from "@/lib/botHandle";

const card = "flex h-full flex-col rounded-2xl border border-border bg-white/85 p-6 backdrop-blur-sm sm:p-7";
const num = "font-mono text-[11px] uppercase tracking-[0.18em] text-primary";
const h3 = "mt-3 font-serif text-[1.9rem] leading-[1.05] tracking-[-0.01em]";
const p = "mt-3 text-[16px] leading-relaxed text-muted";

/** How a take gets from X to Claim without copying a link. */
export function HowToTag() {
  return (
    <section id="tag" className="mx-auto w-full max-w-6xl scroll-mt-24 px-5 pt-24 sm:px-8 sm:pt-32">
      <Reveal className="max-w-2xl">
        <p className="eyebrow">How to tag</p>
        <h2 className="display mt-3 text-[2.6rem] sm:text-[3.4rem]">
          You saw the take. <span className="font-serif italic text-primary">Don&apos;t copy anything.</span>
        </h2>
      </Reveal>
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        <Reveal className="h-full">
          <div className={card}>
            <span className={num}>01 Reply</span>
            <h3 className={h3}>Tag it</h3>
            <p className={p}>Reply under the post with @{BOT_HANDLE}. Tagged takes are turned into claims in batches, and the link comes back in your thread.</p>
            <a
              href={`https://x.com/intent/post?text=${encodeURIComponent(`@${BOT_HANDLE} `)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-auto pt-6 font-mono text-[12px] uppercase tracking-[0.14em] text-primary underline underline-offset-4"
            >
              Write the reply ↗
            </a>
          </div>
        </Reveal>
        <Reveal delay={80} className="h-full">
          <div className={card}>
            <span className={num}>02 Share</span>
            <h3 className={h3}>Send it here</h3>
            <p className={p}>In the X app tap Share and pick Claim. The post arrives read, drafted and ready for one tap.</p>
            <div className="mt-auto pt-6">
              <InstallHint />
            </div>
          </div>
        </Reveal>
        <Reveal delay={160} className="h-full">
          <div className={card}>
            <span className={num}>03 Swap</span>
            <h3 className={h3}>Change the domain</h3>
            <p className={p}>In any post link, replace the domain. You land on the claim, already filled in.</p>
            <div className="mt-auto pt-6 font-mono text-[12.5px] leading-[1.7]">
              <div className="text-muted"><span className="line-through decoration-no/70">x.com</span>/frank/status/1858…</div>
              <div className="mt-1.5"><span className="bg-tag px-1.5 py-0.5 text-primary">claimonsol.vercel.app</span></div>
              <div className="text-foreground">/frank/status/1858…</div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
