import { Header } from "@/components/Header";
import { NewClaimForm } from "@/components/NewClaimForm";

export default function NewClaimPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <h1 className="text-4xl font-semibold tracking-tight">Quote a take</h1>
        <p className="mt-3 text-lg text-stone-600">
          Put their exact words on the record. They get 24 hours to back it, or it says &ldquo;wouldn&apos;t back it&rdquo; on their profile.
        </p>
        <div className="mt-10">
          <NewClaimForm />
        </div>
      </main>
    </>
  );
}
