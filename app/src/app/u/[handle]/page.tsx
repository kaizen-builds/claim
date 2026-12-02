import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Avatar, ClaimCard, DemoTag, VerifiedMark } from "@/components/ClaimCard";
import { NumberTicker } from "@/components/NumberTicker";
import { Footer, Header } from "@/components/Header";
import { chainNow, getProfile, listClaims } from "@/lib/server/chain";
import { resolveXProfile, resolveXProfiles } from "@/lib/server/xProfile";

async function ProfileBody({ params }: { params: Promise<{ handle: string }> }) {
  await connection();
  const handle = (await params).handle.toLowerCase();
  const [profile, all, now, xProfile] = await Promise.all([getProfile(handle), listClaims(), chainNow(), resolveXProfile(handle)]);
  const claims = all.filter((c) => c.handle === handle);
  const claimProfiles = await resolveXProfiles(claims.map((c) => c.handle));
  const stats = [
    { label: "backed", value: profile?.backed ?? 0 },
    { label: "wouldn't back it", value: profile?.unbacked ?? 0, warn: true },
    { label: "right", value: profile?.right ?? 0 },
    { label: "wrong", value: profile?.wrong ?? 0 },
  ];
  return (
    <>
      <div className="mt-8 flex items-center gap-4">
        <Avatar handle={handle} size={80} image={xProfile.image} />
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 truncate display text-[2.4rem] sm:text-[3.4rem]">
            {xProfile.name || `@${handle}`}
            {xProfile.verified && <VerifiedMark size={22} />}
            <DemoTag handle={handle} />
          </h1>
          {xProfile.name && <p className="mt-0.5 text-sm text-muted">@{handle}</p>}
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${profile?.wallet ? "bg-yes" : "bg-stone-600"}`} />
            {profile?.wallet ? "Wallet linked" : "No wallet linked yet"}
          </p>
        </div>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="glass rounded-[1.5rem] p-5 sm:p-6">
            <NumberTicker value={s.value} className={`font-mono text-3xl ${s.warn && s.value > 0 ? "text-rose-800" : "text-foreground"}`} />
            <div className="mt-1 text-sm text-muted">{s.label}</div>
          </div>
        ))}
      </div>
      <h2 className="display mt-16 text-[1.8rem] sm:text-[2.2rem]">Claims about @{handle}</h2>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {claims.map((c) => (
          <ClaimCard key={c.id} claim={c} now={now} profile={claimProfiles[c.handle]} />
        ))}
      </div>
      {claims.length === 0 && <p className="mt-10 text-muted">No claims about @{handle} yet.</p>}
    </>
  );
}

export default function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24 pt-28 sm:px-8 sm:pt-32">
        <Link href="/" className="text-sm text-muted hover:text-foreground">← All claims</Link>
        <Suspense fallback={<p className="mt-10 text-muted">Reading the chain…</p>}>
          <ProfileBody params={params} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
