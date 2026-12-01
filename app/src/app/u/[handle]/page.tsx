import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ClaimCard, DemoTag } from "@/components/ClaimCard";
import { Header } from "@/components/Header";
import { chainNow, getProfile, listClaims } from "@/lib/server/chain";

async function ProfileBody({ params }: { params: Promise<{ handle: string }> }) {
  await connection();
  const handle = (await params).handle.toLowerCase();
  const [profile, all, now] = await Promise.all([getProfile(handle), listClaims(), chainNow()]);
  const claims = all.filter((c) => c.handle === handle);
  const stats = [
    { label: "backed", value: profile?.backed ?? 0 },
    { label: "wouldn't back it", value: profile?.unbacked ?? 0, warn: true },
    { label: "right", value: profile?.right ?? 0 },
    { label: "wrong", value: profile?.wrong ?? 0 },
  ];
  return (
    <>
      <h1 className="mt-8 flex items-center gap-3 text-4xl font-semibold tracking-tight">
        @{handle} <DemoTag handle={handle} />
      </h1>
      <p className="mt-2 text-stone-500">{profile?.wallet ? "Wallet linked" : "No wallet linked yet"}</p>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-3xl border border-stone-200 bg-white p-5">
            <div className={`font-mono text-3xl ${s.warn && s.value > 0 ? "text-rose-600" : "text-stone-900"}`}>{s.value}</div>
            <div className="mt-1 text-sm text-stone-500">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {claims.map((c) => (
          <ClaimCard key={c.id} claim={c} now={now} />
        ))}
      </div>
      {claims.length === 0 && <p className="mt-10 text-stone-500">No claims about @{handle} yet.</p>}
    </>
  );
}

export default function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Link href="/" className="text-sm text-stone-500 hover:text-stone-900">← All claims</Link>
        <Suspense fallback={<p className="mt-10 text-stone-400">Reading the chain…</p>}>
          <ProfileBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
