"use client";

// The claim's fade market on the pm-AMM: live odds, a quote with price impact, and one-tap trades.
import { address, AccountRole, type Instruction } from "@solana/kit";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ConnectWalletButton } from "@/components/WalletButton";
import { ODDS_NOTE, pct, quoteBuy, stateOf, type MarketSnap, type Side } from "@/lib/market";
import { explorerAddress, explorerTx } from "@/lib/solana";
import { useWalletTools } from "@/lib/useWalletTools";
import type { ClaimView, Phase } from "@/lib/view";

type Bal = { musdc: number; yes: number; no: number };
type WireIx = { programAddress: string; accounts: { address: string; role: number }[]; data: string };
const COMPUTE_BUDGET = "ComputeBudget111111111111111111111111111111";
const f2 = (raw: number) => (raw / 1e6).toLocaleString("en-US", { maximumFractionDigits: 2 });

async function post(id: number, body: object) {
  const r = await fetch(`/api/market/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? "Request failed");
  return j;
}

export function MarketPanel({ claim, phase, initial }: { claim: ClaimView; phase: Phase; initial: MarketSnap | null }) {
  const router = useRouter();
  const { me, signer, busy, error, setError, run, lastSig } = useWalletTools();
  const [snap, setSnap] = useState<MarketSnap | null>(initial);
  const [bal, setBal] = useState<Bal | null>(null);
  const [side, setSide] = useState<Side>("no");
  const [amount, setAmount] = useState("10");
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/market/${claim.id}${me ? `?account=${me}` : ""}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
    if (!r) return;
    setSnap(r.market);
    setBal(r.balances);
    setNow(r.now ?? Math.floor(Date.now() / 1000));
  }, [claim.id, me]);

  useEffect(() => {
    // Poll market state (rate-limit friendly), pausing while the tab is hidden.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 20_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    // A backed claim without a market yet: ask the server to open it (idempotent).
    if (snap || phase !== "backed") return;
    post(claim.id, { op: "ensure" }).then(load).catch(() => {});
  }, [snap, phase, claim.id, load]);

  const state = snap ? stateOf(snap, now) : null;
  const raw = Math.round(Number(amount) * 1e6);
  const quote = useMemo(() => {
    if (!snap || !state?.open || !(raw >= 100_000)) return null;
    try {
      return quoteBuy(snap, side, raw, now);
    } catch {
      return null;
    }
  }, [snap, state?.open, side, raw, now]);

  const toKit = (ixs: WireIx[]): Instruction[] =>
    ixs
      .filter((ix) => ix.programAddress !== COMPUTE_BUDGET) // the client sizes compute itself
      .map((ix) => ({
        programAddress: address(ix.programAddress),
        accounts: ix.accounts.map((a) =>
          (a.role === AccountRole.READONLY_SIGNER || a.role === AccountRole.WRITABLE_SIGNER) && a.address === me && signer
            ? { address: address(a.address), role: a.role, signer }
            : { address: address(a.address), role: a.role },
        ),
        data: Uint8Array.from(atob(ix.data), (c) => c.charCodeAt(0)),
      }));

  const trade = async () => {
    const sig = await run("trade", async () => toKit((await post(claim.id, { op: "buy", account: me, side, amount: Number(amount) })).instructions));
    if (sig) await load();
  };
  const collect = async () => {
    const sig = await run("collect", async () => toKit((await post(claim.id, { op: "claim", account: me })).instructions));
    if (sig) await load();
  };
  const faucet = async () => {
    setError(null);
    setNote("Requesting test mUSDC…");
    try {
      await post(claim.id, { op: "faucet", account: me });
      setNote("1,000 test mUSDC on the way.");
      setTimeout(load, 3000);
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  if (!snap || !state) {
    return (
      <section className="panel mt-8 rounded-[1.75rem] p-6 text-[15px] text-muted">
        {phase === "backed" ? "Opening the fade market on the pm-AMM…" : "This claim had no market."}
      </section>
    );
  }

  const yes = state.price;
  const won = snap.winningSide === 1 ? bal?.yes ?? 0 : snap.winningSide === 2 ? bal?.no ?? 0 : 0;
  const settledWaiting = !snap.resolved && (phase === "right" || phase === "wrong");

  return (
    <section className="panel mt-8 rounded-[1.75rem] p-6 sm:p-7">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-gold-fg">Fade market · pm-AMM</h2>
        <a href={explorerAddress(snap.address)} target="_blank" className="font-mono text-[11px] text-muted underline">market</a>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="text-2xl font-semibold tabular-nums text-yes-fg">{pct(yes)}</div>
          <div className="text-xs text-muted">author right · Back</div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-semibold tabular-nums text-no-fg">{pct(1 - yes)}</div>
          <div className="text-xs text-muted">author wrong · Fade</div>
        </div>
      </div>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-muted-bg">
        <div className="h-full bg-yes transition-all" style={{ width: `${yes * 100}%` }} />
        <div className="h-full bg-no transition-all" style={{ width: `${(1 - yes) * 100}%` }} />
      </div>

      {state.open && phase === "backed" && !me && (
        <div className="mt-5 text-center">
          <p className="text-sm text-muted">Connect a wallet to back or fade at these odds.</p>
          <ConnectWalletButton className="mt-3 w-full sm:w-auto" />
        </div>
      )}

      {state.open && phase === "backed" && me && (
        <div className="mt-5 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(["yes", "no"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSide(s)}
                aria-pressed={side === s}
                className={`rounded-xl py-3 text-sm font-semibold transition ${side === s ? (s === "yes" ? "bg-yes text-white" : "bg-no text-white") : "bg-muted-bg text-foreground"}`}
              >
                {s === "yes" ? "Back" : "Fade"} @{claim.handle}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3">
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full bg-transparent font-mono text-lg outline-none" aria-label="Amount in mUSDC" />
            <span className="font-mono text-xs text-muted">mUSDC</span>
          </label>
          {quote && (
            <p className="text-[13.5px] leading-relaxed text-muted">
              ≈ <span className="font-mono text-foreground">{f2(quote.shares)}</span> shares, paying <span className="font-mono text-foreground">{f2(quote.shares)} mUSDC</span> if{" "}
              {side === "yes" ? "they're right" : "they're wrong"}. Avg {quote.avgPrice.toFixed(2)} · impact {quote.impactPct.toFixed(1)}% · odds {pct(quote.before)} → {pct(quote.after)}
            </p>
          )}
          <button
            disabled={busy !== null || !quote || (bal !== null && bal.musdc < raw)}
            onClick={trade}
            className={`w-full rounded-full py-4 text-base font-bold disabled:opacity-40 ${side === "yes" ? "bg-yes-bg text-yes-fg" : "bg-no-bg text-no-fg"}`}
          >
            {busy === "trade" ? "Confirm in your wallet…" : `${side === "yes" ? "Back" : "Fade"} for ${amount || 0} mUSDC`}
          </button>
          <p className="text-xs text-muted">
            Balance {f2(bal?.musdc ?? 0)} mUSDC{bal && (bal.yes || bal.no) ? ` · holding ${f2(bal.yes)} back / ${f2(bal.no)} fade shares` : ""}.{" "}
            {bal !== null && bal.musdc < raw && (
              <button type="button" onClick={faucet} className="font-semibold text-primary underline">Get 1,000 test mUSDC</button>
            )}
          </p>
          {note && <p className="text-xs text-muted">{note}</p>}
        </div>
      )}

      {!state.open && !snap.resolved && phase !== "right" && phase !== "wrong" && (
        <p className="mt-4 text-sm text-muted">Trading closed at the deadline. The market settles with the claim.</p>
      )}
      {settledWaiting && <p className="mt-4 text-sm text-muted">The claim is settled; the market mirrors the result within a minute.</p>}
      {snap.resolved && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-muted">Settled: {snap.winningSide === 1 ? "Back" : "Fade"} shares pay 1 mUSDC each.</p>
          {me && won > 0 && (
            <button disabled={busy !== null} onClick={collect} className="w-full rounded-full btn-cobalt py-4 text-base font-bold text-primary-foreground disabled:opacity-40">
              {busy === "collect" ? "Confirm in your wallet…" : `Collect ${f2(won)} mUSDC`}
            </button>
          )}
        </div>
      )}

      <p className="mt-4 text-[12px] leading-relaxed text-muted">{ODDS_NOTE} 2% fee on each buy. Devnet test money.</p>
      {error && <p className="mt-2 text-sm text-rose-800">{error}</p>}
      {lastSig && (
        <a href={explorerTx(lastSig)} target="_blank" onClick={() => router.refresh()} className="mt-2 block text-center text-xs text-muted underline">
          View the last transaction
        </a>
      )}
    </section>
  );
}
