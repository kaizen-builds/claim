// Turns a post into a claim draft. An LLM writes the wording (question,
// source, edge cases, stake); price claims are then pinned down by plain code:
// the asset must map to a known Pyth feed and the threshold must parse to an
// exact fixed-point number, so the on-chain terms never depend on model output
// that wasn't checked.
import { FEEDS, feedBySymbol, priceSource, toFixedPoint, type Feed } from "../feeds";

export type Draft = {
  question: string;
  kind: "price" | "other";
  deadline: string; // ISO, UTC
  source: string;
  edgeCases: string[];
  suggestedStake: number;
  price: null | { symbol: string; feedId: string; direction: "above" | "below"; threshold: string; devnetLive: boolean };
  notes: string[];
  drafter: "llm" | "rules";
  /** False when the post doesn't predict anything checkable (LLM judgment; price parses always count). */
  checkable: boolean;
};

const ALIAS = new Map(FEEDS.flatMap((f) => f.aliases.map((a) => [a, f] as const)));
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Deterministic price parse: "<asset> ... above|below|flips|hits $<n>[k|m]". */
export function parsePrice(text: string): { feed: Feed; direction: "above" | "below"; threshold: string } | null {
  const t = text.toLowerCase();
  const asset = t.match(/\$?[a-z]+/g)?.map((w) => ALIAS.get(w)).find(Boolean);
  if (!asset) return null;
  const m = t.match(/\b(above|over|past|beyond|flips?|hits?|to|reach(?:es)?|breaks?|tops?|crosses|>|below|under|beneath|sub|drops? (?:to|below|under)|falls? (?:to|below|under)|<)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m)?\b/);
  if (!m) return null;
  const down = /^(below|under|beneath|sub|drop|fall|<)/.test(m[1]);
  let n = m[2].replace(/,/g, "");
  if (m[3]) {
    const fp = toFixedPoint(n);
    if (!fp) return null;
    const mult = m[3] === "k" ? 3 : 6;
    const e = fp.expo + mult;
    n = e >= 0 ? (fp.threshold * 10n ** BigInt(e)).toString() : String(Number(n) * 10 ** mult);
  }
  return toFixedPoint(n) ? { feed: asset, direction: down ? "below" : "above", threshold: n } : null;
}

/** "by Mar 31", "before January", "end of year", "EOY" -> ISO date (UTC), else null. */
export function parseDeadline(text: string, from: Date): string | null {
  const t = text.toLowerCase();
  const y = from.getUTCFullYear();
  const endOf = (yy: number, mm: number, dd?: number) => new Date(Date.UTC(yy, mm, dd ?? new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate(), 23, 59, 0));
  if (/\b(eoy|end of (the )?year|by (the )?new year)\b/.test(t)) return endOf(y, 11, 31).toISOString();
  const m = t.match(/\b(?:by|before|until|end of|in)\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2})?(?:,?\s*(20\d\d))?/);
  if (!m) return null;
  const mm = MONTHS.indexOf(m[1]);
  let yy = m[3] ? Number(m[3]) : y;
  const before = /\bbefore\b/.test(m[0]) && !m[2];
  let d = before ? new Date(Date.UTC(yy, mm, 1) - 60_000) : endOf(yy, mm, m[2] ? Number(m[2]) : undefined);
  if (!m[3] && d.getTime() < from.getTime()) {
    yy += 1;
    d = before ? new Date(Date.UTC(yy, mm, 1) - 60_000) : endOf(yy, mm, m[2] ? Number(m[2]) : undefined);
  }
  return d.toISOString();
}

export const SYSTEM = `You turn a confident public post into a fair, checkable prediction claim.
Return only JSON with these keys:
- checkable: true only if the post predicts or asserts something about the future that can be checked by a date. False for opinions, questions, congratulations, or facts about the past.
- question: one crisp sentence under 200 characters stating exactly what must be true, with the date written like "Mar 31, 2027". Keep the author's voice, no hype, no hedging. Not phrased as a question.
- kind: "price" if it is about a crypto asset's USD price crossing a level, else "other".
- asset: ticker like "SOL" for price claims, else null.
- direction: "above" or "below" for price claims, else null.
- threshold: the USD level as a plain number string (e.g. "5000"), else null.
- deadline: ISO 8601 UTC datetime when it is judged. Use the post's own timeframe; if none, pick the end of the month that makes sense and say so in notes.
- source: the named public source that settles it (under 120 characters), e.g. an official announcement page, a league result, a public dataset.
- edgeCases: 2-3 short rules for ambiguous outcomes (delays, partial results, revised data).
- suggestedStake: a stake in USDC between 5 and 100 that matches how confident the post sounds.
- notes: short list of assumptions you made.
Relative timeframes ("end of Q1", "by summer") mean the next such period after the post date; the deadline is always after the post date.
Never invent facts that are not in the post.`;

const nullable = (type: string) => ({ type: [type, "null"] });
export const SCHEMA = {
  name: "claim_draft",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["checkable", "question", "kind", "asset", "direction", "threshold", "deadline", "source", "edgeCases", "suggestedStake", "notes"],
    properties: {
      checkable: { type: "boolean" },
      question: { type: "string" },
      kind: { type: "string", enum: ["price", "other"] },
      asset: nullable("string"),
      direction: { type: ["string", "null"], enum: ["above", "below", null] },
      threshold: nullable("string"),
      deadline: { type: "string" },
      source: { type: "string" },
      edgeCases: { type: "array", items: { type: "string" } },
      suggestedStake: { type: "number" },
      notes: { type: "array", items: { type: "string" } },
    },
  },
};

type LlmOut = Partial<{ checkable: boolean; question: string; kind: string; asset: string | null; direction: string | null; threshold: string | number | null; deadline: string; source: string; edgeCases: string[]; suggestedStake: number; notes: string[] }>;

function llmConfig() {
  const key = process.env.LLM_API_KEY || process.env.SERV_API_KEY;
  if (!key) return null;
  return {
    key,
    base: (process.env.LLM_BASE_URL || process.env.SERV_BASE_URL || "https://inference-api.openserv.ai/v1").replace(/\/$/, ""),
    model: process.env.LLM_MODEL || process.env.SERV_MODEL || "gpt-5.4-mini",
  };
}
export const llmAvailable = () => llmConfig() !== null;

async function askLlm(post: string, author: string | null, postedAt: Date): Promise<LlmOut | null> {
  const cfg = llmConfig();
  if (!cfg) return null;
  const user = `Post${author ? ` by @${author}` : ""}, posted ${postedAt.toISOString()}:\n"""${post.slice(0, 1200)}"""`;
  try {
    const r = await fetch(`${cfg.base}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: cfg.model, temperature: 0, response_format: { type: "json_schema", json_schema: SCHEMA }, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return JSON.parse(j.choices?.[0]?.message?.content ?? "null");
  } catch {
    return null;
  }
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export async function draftClaim(input: { text: string; author?: string | null; postedAt?: string | null; minDeadline: number }): Promise<Draft> {
  const postedAt = input.postedAt ? new Date(input.postedAt) : new Date();
  const llm = await askLlm(input.text, input.author ?? null, postedAt);
  const notes: string[] = [];

  // Price terms: rules first, then the model's answer only if it maps to a known feed and an exact number.
  const ruled = parsePrice(input.text);
  let price: Draft["price"] = null;
  if (ruled) {
    price = { symbol: ruled.feed.symbol, feedId: ruled.feed.feedId, direction: ruled.direction, threshold: ruled.threshold, devnetLive: ruled.feed.devnetLive };
  } else if (llm?.kind === "price" && llm.asset && llm.threshold != null && (llm.direction === "above" || llm.direction === "below")) {
    const f = feedBySymbol(String(llm.asset).replace(/^\$/, ""));
    if (f && toFixedPoint(llm.threshold)) price = { symbol: f.symbol, feedId: f.feedId, direction: llm.direction, threshold: String(llm.threshold).replace(/[,$\s]/g, ""), devnetLive: f.devnetLive };
    else notes.push(`Looks like a price call on ${llm.asset}, which has no Pyth feed here yet, so it settles by hand.`);
  }

  let deadline = parseDeadline(input.text, postedAt) ?? (llm?.deadline && !isNaN(Date.parse(llm.deadline)) ? new Date(llm.deadline).toISOString() : null);
  if (!deadline) {
    const d = new Date(postedAt); d.setUTCMonth(d.getUTCMonth() + 1, 0); d.setUTCHours(23, 59, 0, 0);
    deadline = d.toISOString();
    notes.push("No timeframe in the post, so it defaults to the end of this month.");
  }
  if (Date.parse(deadline) / 1000 <= input.minDeadline) {
    deadline = new Date((input.minDeadline + 3600) * 1000).toISOString();
    notes.push("Moved the deadline past the 24-hour backing window.");
  }

  const when = new Date(deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const question = price
    ? `${price.symbol} is ${price.direction} $${Number(price.threshold).toLocaleString("en-US")} on ${when} (UTC).`
    : clip((llm?.question || input.text).replace(/\s+/g, " ").trim(), 280);
  const feed = price ? feedBySymbol(price.symbol)! : null;
  const stake = Math.min(100, Math.max(5, Math.round(Number(llm?.suggestedStake) || 25)));
  const edgeCases = price
    ? [`Settles on the first Pyth ${feed!.name} price published at or after the deadline.`, `Judged at the deadline, not on any touch before it. Exactly $${Number(price.threshold).toLocaleString("en-US")} counts as wrong.`]
    : (llm?.edgeCases ?? []).filter((e) => typeof e === "string").slice(0, 3).map((e) => clip(e, 140));
  if (price && !price.devnetLive) notes.push(`On devnet, ${feed!.name} needs a posted Pyth update to settle; SOL/USD settles on its own.`);

  return {
    question,
    kind: price ? "price" : "other",
    deadline,
    source: price ? priceSource(feed!) : clip(llm?.source?.trim() || "", 200),
    edgeCases,
    suggestedStake: stake,
    price,
    notes: [...notes, ...(llm?.notes ?? []).filter((n) => typeof n === "string").slice(0, 2).map((n) => clip(n, 140))],
    drafter: llm ? "llm" : "rules",
    checkable: price !== null || llm?.checkable !== false,
  };
}
