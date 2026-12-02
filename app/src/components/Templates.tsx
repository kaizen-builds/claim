"use client";

import { useEffect, useState } from "react";
import { FEEDS } from "@/lib/feeds";
import { fmtNum } from "@/lib/sources";
import { fmtShortDate, parseCount, utcDayEnd, type MetricKind } from "@/lib/xmetric";

export type TemplateDraft = {
  text: string;
  deadline: Date;
  price?: { symbol: string; above: boolean; threshold: string };
  manual?: { kind: MetricKind; evidenceUrl: string };
};

type Field = { k: string; label: string; ph?: string; type?: "text" | "date" | "select" | "area"; options?: [string, string][]; wide?: boolean; mono?: boolean };
type Tpl = { id: string; name: string; fields: Field[]; note: string };

const OP: Field = { k: "op", label: "Must be", type: "select", options: [["above", "above"], ["below", "below"]] };
const DATE: Field = { k: "date", label: "On (UTC day)", type: "date" };

const TEMPLATES: Tpl[] = [
  { id: "price", name: "Price", note: "Pyth settles this on-chain. Nobody decides by hand.",
    fields: [{ k: "asset", label: "Asset", type: "select", options: FEEDS.map((f) => [f.symbol, f.name]) }, OP, { k: "value", label: "Price (USD)", ph: "400", mono: true }, DATE] },
  { id: "custom", name: "Custom", note: "The resolver checks the source or proof link by hand after the deadline. The receipt shows it.",
    fields: [{ k: "claim", label: "What will be true", ph: "The announcement is published by the deadline", type: "area", wide: true }, { k: "proof", label: "Source or proof link", ph: "https://…", wide: true, mono: true }, DATE] },
];

const inDays = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
const lab = "text-sm font-medium text-muted";

export function Templates({ onApply }: { onApply: (d: TemplateDraft) => void }) {
  const [id, setId] = useState<string | null>(null);
  const [v, setV] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const tpl = TEMPLATES.find((t) => t.id === id) ?? null;

  useEffect(() => {
    // Dates default on the client only, so the page stays prerenderable.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setV((o) => ({ date: inDays(7), op: "above", asset: "SOL", ...o }));
  }, []);

  function apply() {
    if (!tpl) return;
    setErr(null);
    const end = utcDayEnd(v.date ?? "");
    if (!end) return setErr("Pick a day.");
    const on = ` on ${fmtShortDate(v.date)} (UTC)`;
    const op = v.op === "below" ? "below" : "above";
    if (tpl.id === "price") {
      const val = parseCount(v.value ?? "");
      if (!val) return setErr("Use a price like 400.");
      return onApply({ text: `${v.asset} is ${op} $${fmtNum(val)}${on}`, deadline: end, price: { symbol: v.asset, above: op === "above", threshold: String(val) } });
    }
    const claim = (v.claim ?? "").trim();
    const proof = (v.proof ?? "").trim();
    if (claim.length < 8) return setErr("Say what will be true.");
    if (!/^https?:\/\/\S+$/.test(proof)) return setErr("Add a proof link that starts with https://");
    onApply({ text: `${claim.slice(0, 220)}${on}`, deadline: end, manual: { kind: "custom", evidenceUrl: proof } });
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

  return (
    <div className="space-y-4 border-t border-border pt-5">
      <div>
        <p className={lab}>Or start from a template</p>
        <div className="mt-2 flex flex-wrap gap-2">{TEMPLATES.map((t) => chip(id === t.id, t.name, () => { setId(t.id); setErr(null); }))}</div>
      </div>
      {tpl && (
        <div className="space-y-4 rounded-2xl bg-tag/60 p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {tpl.fields.map((f) => (
              <label key={f.k} className={`block ${f.wide || f.type === "area" ? "col-span-2 sm:col-span-3" : ""}`}>
                <span className={lab}>{f.label}</span>
                {f.type === "select" ? (
                  <select className="field" value={v[f.k] ?? ""} onChange={(e) => setV((o) => ({ ...o, [f.k]: e.target.value }))}>
                    {f.options!.map(([val, name]) => <option key={val} value={val}>{name}</option>)}
                  </select>
                ) : f.type === "area" ? (
                  <textarea className="field" rows={2} placeholder={f.ph} value={v[f.k] ?? ""} onChange={(e) => setV((o) => ({ ...o, [f.k]: e.target.value }))} />
                ) : (
                  <input
                    type={f.type === "date" ? "date" : "text"}
                    className={`field ${f.mono ? "font-mono text-sm" : ""}`}
                    placeholder={f.ph}
                    value={v[f.k] ?? ""}
                    onChange={(e) => setV((o) => ({ ...o, [f.k]: e.target.value }))}
                  />
                )}
              </label>
            ))}
          </div>
          <p className="text-[13.5px] leading-relaxed text-muted">{tpl.note}</p>
          {err && <p role="alert" className="text-sm text-no-fg">{err}</p>}
          <button type="button" onClick={apply} className="rounded-xl btn-cobalt px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Use this template
          </button>
        </div>
      )}
    </div>
  );
}
