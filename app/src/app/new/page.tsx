import { DotField } from "@/components/DotField";
import { Footer, Header } from "@/components/Header";
import { NewClaimForm } from "@/components/NewClaimForm";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";

export default function NewClaimPage() {
  return (
    <>
      <Header />
      <main className="relative flex-1 overflow-hidden bg-cream">
        <DotField className="absolute -right-40 top-0 opacity-80 max-md:hidden" width={420} height={360} seed={17} blobs={3} />
        <div className="relative mx-auto w-full max-w-2xl px-5 pb-24 pt-28 sm:pt-36">
          <p className="eyebrow">New claim</p>
          <h1 className="display mt-3 text-[2.9rem] sm:text-[4rem]">
            Quote a <span className="font-serif italic text-primary">take</span>
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#4C4C4C]">
            Paste a confident post. Claim turns it into a checkable claim with a deadline and a source. The author gets 24 hours to back it, or their profile says &ldquo;wouldn&apos;t back it.&rdquo;
          </p>
          <p className="mt-3 text-[15px] text-muted">
            On X? Reply to any post and tag <a className="font-bold text-primary underline underline-offset-4" href={BOT_URL}>@{BOT_HANDLE}</a> and it does this for you.
          </p>
          <div className="glass relative mt-10 rounded-[2rem] p-5 sm:p-8">
            <NewClaimForm />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
