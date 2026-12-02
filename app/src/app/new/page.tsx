import { Header } from "@/components/Header";
import { BOT_HANDLE, BOT_URL } from "@/lib/botHandle";
import { NewClaimForm } from "@/components/NewClaimForm";

export default function NewClaimPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <h1 className="text-4xl font-semibold tracking-tight">Quote a take</h1>
        <p className="mt-3 text-lg text-stone-600">
          Paste a confident post. Claim turns it into a checkable claim with a deadline and a source. The author gets 24 hours to back it, or their profile says &ldquo;wouldn&apos;t back it.&rdquo;
        </p>
        <p className="mt-3 text-stone-500">
          On X? Reply to any post and tag <a className="underline" href={BOT_URL}>@{BOT_HANDLE}</a> and it does this for you.
        </p>
        <div className="mt-10">
          <NewClaimForm />
        </div>
      </main>
    </>
  );
}
