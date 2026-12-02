"use client";

import { useEffect, useState } from "react";
import { FEEDS } from "@/lib/feeds";
import { type AutoSpec, type AutoType, type Net, encodeSpec, describeSpec, fmtNum, validParam } from "@/lib/sources";
import { fmtCount, fmtShortDate, parseCount, utcDayEnd, type MetricKind } from "@/lib/xmetric";

export type TemplateDraft = {
  text: string;
  deadline: Date;
  /** Pyth price call: the form switches to its price mode. */
  price?: { symbol: string; above: boolean; threshold: string };
  /** Free keyless source the resolver reads right after the deadline. */
  auto?: { source: string; spec: AutoSpec; now: number };
  /** No free source: settles by hand from an evidence link. */
  manual?: { kind: MetricKind; evidenceUrl: string };
};

type Field = { k: string; label: string; ph?: string; type?: "text" | "date" | "select" | "area"; options?: [string, string][]; wide?: boolean; mono?: boolean };
type Tpl = { id: string; group: string; name: string; fields: Field[]; note: string };

const OP: Field = { k: "op", label: "Must be", type: "select", options: [["above", "above"], ["below", "below"]] };
const DATE: Field = { k: "date", label: "On (UTC day)", type: "date" };
const NET: Field = { k: "net", label: "Network", type: "select", options: [["devnet", "devnet"], ["mainnet", "mainnet"]] };
const AUTO_NOTE = "The resolver reads this public source right after the deadline and signs the result. The receipt links to it.";

const TEMPLATES: Tpl[] = [
  { id: "price", group: "crypto", name: "Price", note: "Pyth settles this on-chain. Nobody decides by hand.",
    fields: [{ k: "asset", label: "Asset", type: "select", options: FEEDS.map((f) => [f.symbol, f.name]) }, OP, { k: "value", label: "Price (USD)", ph: "400", mono: true }, DATE] },
  { id: "custom", group: "crypto", name: "Custom", note: "The resolver checks the source or proof link by hand after the deadline. The receipt shows it.",
    fields: [{ k: "claim", label: "What will be true", ph: "The announcement is published by the deadline", type: "area", wide: true }, { k: "proof", label: "Source or proof link", ph: "https://…", wide: true, mono: true }, DATE] },
  { id: "mcap", group: "crypto", name: "Market cap", note: AUTO_NOTE + " Source: CoinGecko.",
    fields: [{ k: "id", label: "CoinGecko id", ph: "solana", mono: true }, OP, { k: "value", label: "Market cap (USD)", ph: "50B", mono: true }, DATE] },
  { id: "tvl", group: "crypto", name: "TVL", note: AUTO_NOTE + " Source: DefiLlama.",
    fields: [{ k: "slug", label: "Protocol or chain", ph: "jito or chain:Solana", mono: true }, OP, { k: "value", label: "TVL (USD)", ph: "1.5B", mono: true }, DATE] },
  { id: "supply", group: "chain", name: "Token supply", note: AUTO_NOTE + " Source: a Solana RPC.",
    fields: [{ k: "mint", label: "Token mint", ph: "mint address", mono: true, wide: true }, NET, OP, { k: "value", label: "Supply", ph: "1B", mono: true }, DATE] },
  { id: "sol", group: "chain", name: "SOL balance", note: AUTO_NOTE + " Source: a Solana RPC.",
    fields: [{ k: "wallet", label: "Wallet", ph: "wallet address", mono: true, wide: true }, NET, OP, { k: "value", label: "SOL", ph: "100", mono: true }, DATE] },
  { id: "tokbal", group: "chain", name: "Token balance", note: AUTO_NOTE + " Source: a Solana RPC.",
    fields: [{ k: "wallet", label: "Wallet", ph: "wallet address", mono: true, wide: true }, { k: "mint", label: "Token mint", ph: "mint address", mono: true, wide: true }, NET, OP, { k: "value", label: "Amount", ph: "1M", mono: true }, DATE] },
  { id: "stars", group: "dev", name: "GitHub stars", note: AUTO_NOTE + " Source: GitHub.",
    fields: [{ k: "repo", label: "Repository", ph: "owner/name", mono: true }, OP, { k: "value", label: "Stars", ph: "50K", mono: true }, { k: "date", label: "On (UTC day)", type: "date" }] },
  { id: "posts", group: "social", name: "Posts in a day", note: "X has no free oracle, so a person settles this from the evidence link. The receipt shows it.",
    fields: [{ k: "who", label: "Account", ph: "@elonmusk" }, { k: "n", label: "Posts at least", ph: "2", mono: true }, DATE] },
  { id: "views", group: "social", name: "Post views", note: "X has no free oracle, so a person settles this from the evidence link (or a screenshot of the count). The receipt shows it.",
    fields: [{ k: "post", label: "The post", ph: "https://x.com/someone/status/…", wide: true }, { k: "value", label: "Views at least", ph: "100K", mono: true }, DATE] },
  { id: "news", group: "social", name: "News or AI", note: "The resolver checks the proof link by hand after the deadline. The receipt shows it.",
    fields: [{ k: "claim", label: "What will be true", ph: "OpenAI releases a new model by the deadline", type: "area", wide: true }, { k: "proof", label: "Proof link", ph: "https://… the announcement or source", wide: true, mono: true }, DATE] },
];

const GROUPS: [string, string][] = [["crypto", "Crypto"], ["chain", "On-chain"], ["dev", "Dev / AI"], ["social", "Social & news"]];
const POST_URL = /^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d+)/;
const inDays = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
// Extra sources (mcap, TVL, on-chain, GitHub, X metrics) stay in this file and show when NEXT_PUBLIC_ALL_TEMPLATES=1.
export const ALL_TEMPLATES = process.env.NEXT_PUBLIC_ALL_TEMPLATES === "1";
const lab = "text-sm font-medium text-muted";

export function Templates({ onApply }: { onApply: (d: TemplateDraft) => void }) {
  const [group, setGroup] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const visible = ALL_TEMPLATES ? TEMPLATES : TEMPLATES.filter((t) => t.id === "price" || t.id === "custom");
  const tpl = visible.find((t) => t.id === id) ?? null;

  useEffect(() => {
    // Dates default on the client only, so the page stays prerenderable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setV((o) => ({ date: inDays(7), op: "above", net: "devnet", asset: "SOL", n: "2", ...o }));
  }, []);

  const pick = (g: string) => { setGroup(g); setId(null); setErr(null); };
  const choose = (t: Tpl) => { setId(t.id); setErr(null); };
  const set = (k: string, val: string) => setV((o) => ({ ...o, [k]: val }));

  async function apply() {
    if (!tpl) return;
    setErr(null);
    const end = utcDayEnd(v.date ?? "");
    if (!end) return setErr("Pick a day.");
    const on = ` on ${fmtShortDate(v.date)} (UTC)`;
    const op = v.op === "below" ? "below" : "above";
    const val = parseCount(v.value ?? "");

    if (tpl.id === "price") {
      if (!val) return setErr("Use a price like 400.");
      return onApply({ text: `${v.asset} is ${op} $${fmtNum(val)}${on}`, deadline: end, price: { symbol: v.asset, above: op === "above", threshold: String(val) } });
    }
    if (tpl.id === "posts") {
      const h = (v.who ?? "").trim().replace(/^@/, "");
      const n = Number(v.n);
      if (!/^[A-Za-z0-9_]{1,15}$/.test(h)) return setErr("Add the account's handle.");
      if (!Number.isInteger(n) || n < 1) return setErr("Use a whole number of posts, 1 or more.");
      return onApply({ text: `@${h} posts ${n}+ times${on}`, deadline: end, manual: { kind: "posts", evidenceUrl: `https://x.com/${h}` } });
    }
    if (tpl.id === "views") {
      const m = (v.post ?? "").trim().match(POST_URL);
      if (!m) return setErr("Paste the post's link.");
      if (!val) return setErr("Use a number like 100K.");
      return onApply({ text: `This post gets ${fmtCount(val)}+ views by ${fmtShortDate(v.date)} (UTC)`, deadline: end, manual: { kind: "views", evidenceUrl: `https://x.com/${m[1]}/status/${m[2]}` } });
    }
    if (tpl.id === "news" || tpl.id === "custom") {
      const claim = (v.claim ?? "").trim();
      const proof = (v.proof ?? "").trim();
      if (claim.length < 8) return setErr("Say what will be true.");
      if (!/^https?:\/\/\S+$/.test(proof)) return setErr("Add a proof link that starts with https://");
      return onApply({ text: `${claim.slice(0, 220)}${on}`, deadline: end, manual: { kind: tpl.id === "custom" ? "custom" : "news", evidenceUrl: proof } });
    }

    // Auto-settle sources: check the input against the live source first, so typos fail here and not at settlement.
    if (!val) return setErr("Use a number like 50B or 1000.");
    const type = ({ mcap: "mcap", tvl: "tvl", stars: "stars", supply: "supply", sol: "sol", tokbal: "tokbal" } as Record<string, AutoType>)[tpl.id];
    const param =
      tpl.id === "mcap" ? (v.id ?? "").trim().toLowerCase()
      : tpl.id === "tvl" ? (v.slug ?? "").trim().replace(/^chain:(.)/i, (_, c) => `chain:${c}`)
      : tpl.id === "stars" ? (v.repo ?? "").trim().replace(/^https?:\/\/github\.com\//, "")
      : tpl.id === "supply" ? (v.mint ?? "").trim()
      : tpl.id === "sol" ? (v.wallet ?? "").trim()
      : `${(v.wallet ?? "").trim()},${(v.mint ?? "").trim()}`;
    const net: Net = v.net === "mainnet" ? "mainnet" : "devnet";
    const slug = tpl.id === "tvl" && !param.startsWith("chain:") ? param.toLowerCase() : param;
    if (!validParam(type, slug)) return setErr("That doesn't look right. Check the spelling.");
    setBusy(true);
    try {
      const r = await fetch(`/api/source?${new URLSearchParams({ type, param: slug, net })}`);
      const j = await r.json();
      if (!r.ok) return setErr(j.error ?? "Couldn't read that source.");
      const spec: AutoSpec = { type, param: slug, op, threshold: val, net };
      onApply({ text: `${describeSpec(spec)}${on}`, deadline: end, auto: { source: encodeSpec(spec), spec, now: j.value } });
    } catch {
      setErr("Couldn't reach the data source. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const chip = (on: boolean, text: string, click: () => void) => (
    <button
      type="button"
      onClick={click}
      aria-pressed={on}
      className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${on ? "border-primary bg-tag text-primary" : "border-border bg-white text-foreground hover:border-foreground/30"}`}
    >
      {text}
    </button>
  );
  const input = "field";

  return (
    <div className="space-y-4 border-t border-border pt-5">
      <div>
        <p className={lab}>Or start from a template</p>
        {ALL_TEMPLATES ? (
          <>
            <div className="mt-2 flex flex-wrap gap-2">{GROUPS.map(([g, name]) => chip(group === g, name, () => pick(g)))}</div>
            {group && <div className="mt-2 flex flex-wrap gap-2">{visible.filter((t) => t.group === group).map((t) => chip(id === t.id, t.name, () => choose(t)))}</div>}
          </>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">{visible.map((t) => chip(id === t.id, t.name, () => choose(t)))}</div>
        )}
      </div>
      {tpl && (
        <div className="space-y-4 rounded-2xl bg-tag/60 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {tpl.fields.map((f) => (
              <label key={f.k} className={`block ${f.wide || f.type === "area" ? "col-span-2 sm:col-span-3" : ""}`}>
                <span className={lab}>{f.label}</span>
                {f.type === "select" ? (
                  <select className={input} value={v[f.k] ?? ""} onChange={(e) => set(f.k, e.target.value)}>
                    {f.options!.map(([val, name]) => <option key={val} value={val}>{name}</option>)}
                  </select>
                ) : f.type === "area" ? (
                  <textarea className={input} rows={2} placeholder={f.ph} value={v[f.k] ?? ""} onChange={(e) => set(f.k, e.target.value)} />
                ) : (
                  <input
                    type={f.type === "date" ? "date" : "text"}
                    className={`${input} ${f.mono ? "font-mono text-sm" : ""}`}
                    placeholder={f.ph}
                    value={v[f.k] ?? ""}
                    onChange={(e) => set(f.k, e.target.value)}
                  />
                )}
              </label>
            ))}
          </div>
          <p className="text-[13.5px] leading-relaxed text-muted">{tpl.note}</p>
          {err && <p role="alert" className="text-sm text-no-fg">{err}</p>}
          <button type="button" onClick={apply} disabled={busy} className="rounded-xl btn-cobalt px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {busy ? "Checking the source…" : "Use this template"}
          </button>
        </div>
      )}
    </div>
  );
}
