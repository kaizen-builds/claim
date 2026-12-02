"use client";

import { address } from "@solana/kit";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fetchConfig, findConfigPda, getCreateClaimInstructionAsync, getCreatePriceClaimInstructionAsync } from "@/claim-client";
import { client } from "@/app/providers";
import { Templates, type TemplateDraft } from "@/components/Templates";
import { AUTO_LABEL, checkUrl, fmtNum, type AutoSpec } from "@/lib/sources";
import { metricSource, type MetricKind } from "@/lib/xmetric";
import { ConnectWalletButton } from "@/components/WalletButton";
import { FEEDS, feedBySymbol, priceSource, toFixedPoint } from "@/lib/feeds";
import { DUSDC_MINT, RESOLVER, findClaimPda } from "@/lib/solana";
import { useWalletTools } from "@/lib/useWalletTools";
import type { Draft } from "@/lib/server/draft";

const HANDLE = /^[a-z0-9_]{1,15}$/;
const POST_URL = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/\d+/;

const pad = (n: number) => String(n).padStart(2, "0");
const toLocalInput = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const field = "field";
const label = "text-sm font-medium text-muted";

type Quote = { url: string; handle: string | null; text: string; name: string | null };

export function NewClaimForm() {
  const router = useRouter();
  const { signer, run, busy, error, setError } = useWalletTools();
  const [input, setInput] = useState("");
  const [pasted, setPasted] = useState("");
  const [needText, setNeedText] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [manual, setManual] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [evidence, setEvidence] = useState<string | null>(null);
  const [metricKind, setMetricKind] = useState<MetricKind>("posts");
  const [tplApplied, setTplApplied] = useState(false);
  const [auto, setAuto] = useState<{ source: string; spec: AutoSpec; now: number } | null>(null);

  const [handle, setHandle] = useState("");
  const [text, setText] = useState("");
  const [source, setSource] = useState("");
  const [deadline, setDeadline] = useState("");
  const [stake, setStake] = useState("25");
  const [kind, setKind] = useState<"price" | "other">("other");
  const [symbol, setSymbol] = useState("SOL");
  const [above, setAbove] = useState(true);
  const [threshold, setThreshold] = useState("");
  const [backWindow, setBackWindow] = useState<number | null>(null);
  const [openedAt, setOpenedAt] = useState(0);

  useEffect(() => {
    // Time-based defaults are set on the client only (keeps the page prerenderable).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeadline(toLocalInput(new Date(Date.now() + 7 * 86400_000)));
    setOpenedAt(Math.floor(Date.now() / 1000));
    findConfigPda()
      .then(([pda]) => fetchConfig(client.rpc, pda))
      .then((c) => setBackWindow(Number(c.data.backWindow)))
      .catch(() => setBackWindow(null));
  }, []);

  const isUrl = POST_URL.test(input.trim());

  // A post that arrived from the share sheet (/share), the /x/ mirror or a link: ?u=<post url> or ?t=<text>.
  // Read it once, fill the box and draft straight away so the only thing left is one tap.
  const [arrived, setArrived] = useState(false);
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current) return;
    prefilled.current = true;
    const q = new URLSearchParams(window.location.search);
    const v = (q.get("u") ?? q.get("t") ?? "").trim();
    if (!v) return;
    window.history.replaceState(null, "", "/new");
    /* eslint-disable react-hooks/set-state-in-effect */
    setInput(v);
    setArrived(true);
    /* eslint-enable react-hooks/set-state-in-effect */
    void makeDraft(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pasteFromClipboard() {
    try {
      const v = (await navigator.clipboard.readText()).trim();
      if (!v) return;
      setInput(v);
      if (POST_URL.test(v)) void makeDraft(v);
    } catch {
      setError("Your browser blocked the clipboard. Long-press the box and paste instead.");
    }
  }

  async function makeDraft(override?: string) {
    const val = (override ?? input).trim();
    const urlish = POST_URL.test(val);
    setError(null);
    setDrafting(true);
    try {
      const body = urlish ? { url: val, text: pasted.trim() || undefined } : { text: val };
      const r = await fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) {
        setNeedText(!!j.needText);
        setError(j.error ?? "Couldn't draft that one.");
        return;
      }
      const d = j.draft as Draft;
      setEvidence(null);
      setAuto(null);
      setTplApplied(false);
      setDraft(d);
      setNeedText(false);
      setQuote(j.post ? { url: j.post.url, handle: j.handle, text: j.post.text || pasted || "", name: j.post.name } : { url: "", handle: null, text: val, name: null });
      if (j.handle) setHandle(j.handle);
      setText(d.question);
      setDeadline(toLocalInput(new Date(d.deadline)));
      setStake(String(d.suggestedStake));
      setKind(d.kind);
      if (d.price) {
        setSymbol(d.price.symbol);
        setAbove(d.price.direction === "above");
        setThreshold(d.price.threshold);
        setSource(priceSource(feedBySymbol(d.price.symbol)!));
      } else {
        setSource(d.source);
      }
    } catch {
      setError("Couldn't reach the drafter. Fill it in by hand below.");
      setManual(true);
    } finally {
      setDrafting(false);
    }
  }

  const feed = feedBySymbol(symbol) ?? FEEDS[0];
  const fixed = toFixedPoint(threshold);
  const h = handle.toLowerCase().replace(/^@/, "");
  const resolvesAt = Math.floor(new Date(deadline).getTime() / 1000);
  const stakeNum = Number(stake);
  const textBytes = new TextEncoder().encode(text).length;
  const sourceText = kind === "price" ? priceSource(feed) : auto ? auto.source : evidence !== null ? (/^https?:\/\/\S+$/.test(evidence.trim()) ? metricSource(metricKind, evidence) : "") : source.trim();
  const problems = [
    !HANDLE.test(h) && "Add the author's X handle.",
    (text.trim().length === 0 || textBytes > 280) && "The claim needs 1–280 characters.",
    kind === "price" && !fixed && "Set the price level as a number.",
    kind === "other" && (sourceText.length === 0 || sourceText.length > 200) && "Name the source that will settle it.",
    !(stakeNum > 0) && "Set a stake above zero.",
    backWindow !== null && resolvesAt <= openedAt + backWindow + 60 && "The deadline has to be after the 24-hour backing window.",
  ].filter(Boolean) as string[];

  async function submit() {
    setError(null);
    if (!signer || !DUSDC_MINT || !RESOLVER) return;
    const mint = DUSDC_MINT;
    const resolver = RESOLVER;
    const [configPda] = await findConfigPda();
    const postUrl = quote?.url ?? (isUrl ? input.trim() : "");
    let newId: number | null = null;
    const sig = await run("create", async () => {
      const cfg = await fetchConfig(client.rpc, configPda);
      newId = Number(cfg.data.claimCount);
      const common = {
        creator: signer, claim: await findClaimPda(newId), mint, handle: h, text: text.trim(), source: sourceText,
        postUrl: postUrl.slice(0, 200), stake: BigInt(Math.round(stakeNum * 1e6)), resolvesAt: BigInt(resolvesAt),
      };
      if (kind === "price" && fixed) {
        return [await getCreatePriceClaimInstructionAsync({ ...common, feedId: Uint8Array.from(feed.feedId.match(/../g)!.map((b) => parseInt(b, 16))), threshold: fixed.threshold, expo: fixed.expo, above })];
      }
      return [await getCreateClaimInstructionAsync({ ...common, resolver: address(resolver) })];
    });
    if (sig && newId !== null) router.push(`/c/${newId}?created=1`);
  }

  const showFields = draft !== null || manual;

  function applyTemplate(m: TemplateDraft) {
    setTplApplied(true);
    setDraft(null);
    setManual(true);
    setNeedText(false);
    setError(null);
    setText(m.text);
    setDeadline(toLocalInput(m.deadline));
    setStake("25");
    setEvidence(m.manual?.evidenceUrl ?? null);
    setAuto(m.auto ?? null);
    if (m.manual) setMetricKind(m.manual.kind);
    setQuote(m.manual ? { url: m.manual.evidenceUrl, handle: null, text: "", name: null } : m.auto ? { url: checkUrl(m.auto.spec), handle: null, text: "", name: null } : null);
    if (m.price) {
      setKind("price");
      setSymbol(m.price.symbol);
      setAbove(m.price.above);
      setThreshold(m.price.threshold);
    } else {
      setKind("other");
    }
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        {arrived && (
          <p className="flex items-center gap-2.5 rounded-xl bg-tag px-4 py-2.5 text-[14px] text-gold-fg" role="status">
            <span className={`h-2 w-2 shrink-0 bg-primary ${drafting ? "animate-pulse" : ""}`} />
            {drafting ? "Got the post from X. Reading it and drafting the claim…" : draft ? "Got the post from X. Check the claim below, then put it on the record." : "Got the post from X."}
          </p>
        )}
        <label className="block">
          <div className="flex items-end justify-between gap-3">
            <span className={label}>Paste the post</span>
            <button type="button" onClick={pasteFromClipboard} className="mb-1 rounded-lg border border-border px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-primary hover:border-primary/40">
              Paste link
            </button>
          </div>
          <textarea
            className={`${field} min-h-[88px]`}
            rows={2}
            placeholder="https://x.com/someone/status/…  or the take itself"
            value={input}
            onChange={(e) => { setInput(e.target.value); setNeedText(false); }}
          />
        </label>
        {needText && (
          <label className="block">
            <span className={label}>Paste what the post says</span>
            <textarea className={field} rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button
            onClick={() => makeDraft()}
            disabled={drafting || input.trim().length < 8 || (needText && pasted.trim().length < 8)}
            className="rounded-xl btn-cobalt px-6 py-3.5 text-[15px] font-semibold tracking-[-0.01em] text-primary-foreground disabled:opacity-40"
          >
            {drafting ? "Reading the post…" : draft ? "Draft again" : "Draft the claim"}
          </button>
          {!showFields && (
            <button onClick={() => setManual(true)} className="text-sm text-muted underline underline-offset-4">
              Write it by hand
            </button>
          )}
        </div>
      </section>

      {!draft && !tplApplied && <Templates onApply={applyTemplate} />}
      {tplApplied && !draft && (
        <p className="text-sm text-muted">
          Started from a template.{" "}
          <button type="button" onClick={() => setTplApplied(false)} className="underline underline-offset-4 hover:text-foreground">Pick another</button>
        </p>
      )}

      {quote?.text && (
        <figure className="glass rounded-2xl px-5 py-4">
          <blockquote className="text-lg leading-snug text-foreground">&ldquo;{quote.text}&rdquo;</blockquote>
          {quote.handle && <figcaption className="mt-2 text-sm text-muted">@{quote.handle}</figcaption>}
        </figure>
      )}

      {showFields && (
        <section className="space-y-6">
          {draft && (
            <p className="text-sm text-muted">
              {draft.kind === "price" ? "A price call, so Pyth settles it. Nobody decides by hand." : "Drafted below. Check the wording, then edit anything."}
              {draft.drafter === "rules" ? " (Drafted without the AI model.)" : ""}
            </p>
          )}
          {draft && !draft.checkable && (
            <p className="rounded-2xl bg-amber-400/10 ring-1 ring-amber-400/20 px-4 py-3 text-sm text-amber-900">
              This post doesn&apos;t read like a prediction with a deadline. Rewrite the claim so it can be checked, or try another post.
            </p>
          )}
          <label className="block">
            <span className={label}>Who said it</span>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 mt-1 -translate-y-1/2 text-muted">@</span>
              <input className={`${field} pl-9`} placeholder="handle" value={handle} onChange={(e) => setHandle(e.target.value)} />
            </div>
          </label>
          <label className="block">
            <span className={label}>The claim</span>
            <textarea className={`${field} text-xl`} rows={2} value={text} onChange={(e) => setText(e.target.value)} />
            <span className="mt-1 block text-right text-xs text-muted">{textBytes}/280</span>
          </label>

          <div>
            <span className={label}>How it settles</span>
            <div className="mt-2 inline-flex rounded-full border border-border p-1 text-sm">
              {(["price", "other"] as const).map((k) => (
                <button key={k} onClick={() => setKind(k)} className={`rounded-full px-4 py-1.5 ${kind === k ? "btn-cobalt font-bold text-primary-foreground" : "text-muted"}`}>
                  {k === "price" ? "Pyth price" : "Named source"}
                </button>
              ))}
            </div>
          </div>

          {kind === "price" ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className={label}>Asset</span>
                <select className={field} value={symbol} onChange={(e) => setSymbol(e.target.value)}>
                  {FEEDS.map((f) => <option key={f.symbol} value={f.symbol}>{f.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className={label}>Must be</span>
                <select className={field} value={above ? "above" : "below"} onChange={(e) => setAbove(e.target.value === "above")}>
                  <option value="above">above</option>
                  <option value="below">below</option>
                </select>
              </label>
              <label className="block">
                <span className={label}>Price (USD)</span>
                <input className={`${field} font-mono`} inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
              </label>
              <p className="text-sm text-muted sm:col-span-3">
                {feed.name} from Pyth, read on-chain at the deadline. Anyone can trigger settlement; the program checks the price itself.
                {!feed.devnetLive && " On devnet this feed needs a posted price update to settle."}
              </p>
            </div>
          ) : (
            auto ? (
              <div className="space-y-1.5">
                <p className="text-[15px] leading-relaxed text-foreground">
                  {AUTO_LABEL[auto.spec.type]} is read right after the deadline.{" "}
                  <span className="text-muted">Now: <span className="font-mono">{fmtNum(auto.now, auto.spec.type === "mcap" || auto.spec.type === "tvl")}</span></span>
                </p>
                <p className="text-sm text-muted">
                  Unlike a Pyth price, the program can&apos;t check this itself. The resolver{RESOLVER ? ` (${RESOLVER.slice(0, 4)}…${RESOLVER.slice(-4)})` : ""} reads the public source, signs the result and records the link. <a className="underline" href={checkUrl(auto.spec)} target="_blank" rel="noreferrer">Check it yourself</a>.
                </p>
              </div>
            ) : evidence !== null ? (
              <label className="block">
                <span className={label}>Evidence link</span>
                <input className={`${field} font-mono text-sm`} placeholder="https://…" value={evidence} onChange={(e) => setEvidence(e.target.value)} />
                <span className="mt-1 block text-sm text-muted">
                  No free oracle covers this, so a person settles it by hand from this link: {metricKind === "news" ? "the announcement or source" : metricKind === "posts" ? "the profile" : "the post"}{metricKind === "news" ? "" : " or a screenshot of the count"}. It shows on the receipt.
                </span>
              </label>
            ) : (
            <label className="block">
              <span className={label}>What settles it</span>
              <input className={field} placeholder="Official announcement on the project blog" value={source} onChange={(e) => setSource(e.target.value)} />
              <span className="mt-1 block text-sm text-muted">
                Settled by the Claim demo resolver{RESOLVER ? ` (${RESOLVER.slice(0, 4)}…${RESOLVER.slice(-4)})` : ""} using this source.
              </span>
            </label>
            )
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            <label className="block">
              <span className={label}>Deadline (your time)</span>
              <input type="datetime-local" className={field} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
            <label className="block">
              <span className={label}>Stake they must lock (dUSDC)</span>
              <input type="number" min="1" className={`${field} font-mono`} value={stake} onChange={(e) => setStake(e.target.value)} />
            </label>
          </div>

          {draft && draft.edgeCases.length + draft.notes.length > 0 && (
            <ul className="space-y-1 text-sm text-muted">
              {[...draft.edgeCases, ...draft.notes].map((n) => <li key={n}>· {n}</li>)}
            </ul>
          )}

          {problems.length > 0 && <p className="text-sm text-amber-900">{problems[0]}</p>}
          {!signer && <ConnectWalletButton className="w-full py-4 text-base">Connect a wallet to put it on the record</ConnectWalletButton>}
          <button
            disabled={!signer || problems.length > 0 || busy !== null}
            onClick={submit}
            hidden={!signer}
            className="w-full rounded-xl btn-cobalt py-4 text-base font-semibold tracking-[-0.01em] text-primary-foreground disabled:opacity-40"
          >
            {busy ? "Confirm in your wallet…" : `Put @${h || "them"} on the clock`}
          </button>
        </section>
      )}
      {error && <p className="text-sm text-rose-800">{error}</p>}
    </div>
  );
}
