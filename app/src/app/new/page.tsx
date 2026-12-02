import { Header } from "@/components/Header";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";
import { GradientText } from "@/components/fx";
import { NewClaimForm } from "@/components/NewClaimForm";

export default function NewClaimPage() {
  return (
    <>
      <Header />
      <main className="relative mx-auto w-full max-w-2xl flex-1 px-5 py-10">
        <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-[#1B5E2F]/[0.08] blur-[100px]" />
        <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">Quote a <GradientText>take</GradientText></h1>
        <p className="mt-4 text-base leading-relaxed text-[#5C564E] sm:text-lg">
          Paste a confident post. Claim turns it into a checkable claim with a deadline and a source. The author gets 24 hours to back it, or their profile says &ldquo;wouldn&apos;t back it.&rdquo;
        </p>
        <p className="mt-3 text-[#161412]0">
          On X? Reply to any post and tag <a className="text-[#1B5E2F] hover:underline" href={BOT_URL}>@{BOT_HANDLE}</a> and it does this for you.
        </p>
        <div className="glass relative mt-8 overflow-hidden rounded-3xl p-5 sm:p-7">
          <NewClaimForm />
        </div>
      </main>
    </>
  );
}
