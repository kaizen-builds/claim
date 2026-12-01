"use client";

import { address } from "@solana/kit";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { fetchConfig, findConfigPda, getCreateClaimInstructionAsync } from "@/claim-client";
import { client } from "@/app/providers";
import { DUSDC_MINT, RESOLVER, findClaimPda } from "@/lib/solana";
import { useWalletTools } from "@/lib/useWalletTools";

const HANDLE = /^[a-z0-9_]{1,15}$/;

function handleFromUrl(url: string) {
  const m = url.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/\d+/);
  return m ? m[1].toLowerCase() : null;
}

function defaultDeadline() {
  const d = new Date(Date.now() + 7 * 86400_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

const field = "mt-2 w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-stone-900";

export function NewClaimForm() {
  const router = useRouter();
  const { signer, run, busy, error, setError } = useWalletTools();
  const [postUrl, setPostUrl] = useState("");
  const [handle, setHandle] = useState("");
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [deadline, setDeadline] = useState("");
  const [stake, setStake] = useState("25");
  const [backWindow, setBackWindow] = useState<number | null>(null);
  const [openedAt, setOpenedAt] = useState(0);

  useEffect(() => {
    // Time-based defaults are set on the client only (keeps the page prerenderable).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeadline(defaultDeadline());
    setOpenedAt(Math.floor(Date.now() / 1000));
    findConfigPda()
      .then(([pda]) => fetchConfig(client.rpc, pda))
      .then((c) => setBackWindow(Number(c.data.backWindow)))
      .catch(() => setBackWindow(null));
  }, []);

  const fromUrl = useMemo(() => handleFromUrl(postUrl), [postUrl]);
  const h = (fromUrl ?? handle).toLowerCase().replace(/^@/, "");
  const resolvesAt = Math.floor(new Date(deadline).getTime() / 1000);
  const stakeNum = Number(stake);
  const textBytes = new TextEncoder().encode(text).length;
  const problems = [
    !HANDLE.test(h) && "Add the author's X handle.",
    (text.trim().length === 0 || textBytes > 280) && "The take needs 1–280 characters.",
    (source.trim().length === 0 || source.length > 200) && "Name the source that will settle it.",
    !(stakeNum > 0) && "Set a stake above zero.",
    backWindow !== null && resolvesAt <= openedAt + backWindow + 60 && "The deadline has to be after the 24-hour backing window.",
  ].filter(Boolean) as string[];

  async function submit() {
    setError(null);
    if (!signer || !DUSDC_MINT || !RESOLVER) return;
    const mint = DUSDC_MINT;
    const resolver = RESOLVER;
    const [configPda] = await findConfigPda();
    let newId: number | null = null;
    const sig = await run("create", async () => {
      const cfg = await fetchConfig(client.rpc, configPda);
      newId = Number(cfg.data.claimCount);
      return [
        await getCreateClaimInstructionAsync({
          creator: signer,
          claim: await findClaimPda(newId),
          mint,
          handle: h,
          text: text.trim(),
          source: source.trim(),
          postUrl: postUrl.trim(),
          resolver: address(resolver),
          stake: BigInt(Math.round(stakeNum * 1e6)),
          resolvesAt: BigInt(resolvesAt),
        }),
      ];
    });
    if (sig && newId !== null) router.push(`/c/${newId}?created=1`);
  }

  return (
    <div className="space-y-6">
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Post link (optional)</span>
        <input className={field} placeholder="https://x.com/someone/status/…" value={postUrl} onChange={(e) => setPostUrl(e.target.value)} />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-stone-700">Who said it</span>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-stone-400">@</span>
          <input className={`${field} pl-9`} placeholder="handle" value={fromUrl ?? handle} disabled={!!fromUrl} onChange={(e) => setHandle(e.target.value)} />
        </div>
      </label>
      <label className="block">
        <span className="text-sm font-medium text-stone-700">The take, in their words</span>
        <textarea className={`${field} font-serif text-xl`} rows={3} placeholder="ETH flips $5k before January. Easy." value={text} onChange={(e) => setText(e.target.value)} />
        <span className="mt-1 block text-right text-xs text-stone-400">{textBytes}/280</span>
      </label>
      <label className="block">
        <span className="text-sm font-medium text-stone-700">What settles it</span>
        <input className={field} placeholder="CoinGecko ETH/USD daily close, Dec 31" value={source} onChange={(e) => setSource(e.target.value)} />
      </label>
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-stone-700">Deadline</span>
          <input type="datetime-local" className={field} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-stone-700">Stake they must lock (dUSDC)</span>
          <input type="number" min="1" className={`${field} font-mono`} value={stake} onChange={(e) => setStake(e.target.value)} />
        </label>
      </div>
      <p className="text-sm text-stone-500">
        Settled by the Claim demo resolver{RESOLVER ? ` (${RESOLVER.slice(0, 4)}…${RESOLVER.slice(-4)})` : ""}, using the source above. Both are written on-chain before any money moves.
      </p>
      {problems.length > 0 && (text || source) && <p className="text-sm text-amber-800">{problems[0]}</p>}
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <button
        disabled={!signer || problems.length > 0 || busy !== null}
        onClick={submit}
        className="w-full rounded-full bg-stone-900 py-4 text-base font-medium text-white disabled:opacity-40"
      >
        {!signer ? "Connect a wallet to put it on the record" : busy ? "Confirm in your wallet…" : `Put @${h || "them"} on the clock`}
      </button>
    </div>
  );
}
