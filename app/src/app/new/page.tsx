import { Header } from "@/components/Header";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";
import { NewClaimForm } from "@/components/NewClaimForm";

export default function NewClaimPage() {
  return (
    <>
      <Header />
      <main className="relative mx-auto w-full max-w-2xl flex-1 px-5 py-10">
        <p className="eyebrow">New claim</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">Quote a take.</h1>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          Paste a confident post. Claim turns it into a checkable claim with a deadline and a source. The author gets 24 hours to back it, or their profile says &ldquo;wouldn&apos;t back it.&rdquo;
        </p>
        <p className="mt-3 text-muted">
          On X? Reply to any post and tag <a className="font-semibold text-foreground underline underline-offset-4" href={BOT_URL}>@{BOT_HANDLE}</a> and it does this for you.
        </p>
        <div className="glass relative mt-8 overflow-hidden rounded-[1.75rem] p-5 sm:p-7">
          <NewClaimForm />
        </div>
      </main>
    </>
  );
}
