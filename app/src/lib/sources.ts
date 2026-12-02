// Free, keyless data sources a claim can settle from besides Pyth. The spec is written into the claim's
// `source` string (the program stores it as text), so any server can read it back and settle the claim.
//   @auto/<type>/<param>/<above|below>/<threshold>[/main] · <human description>
// Shared by the form (browser) and the keeper (server): no server-only imports here.
export type AutoType = "mcap" | "tvl" | "stars" | "supply" | "sol" | "tokbal";
export type Op = "above" | "below";
export type Net = "devnet" | "mainnet";
export type AutoSpec = { type: AutoType; param: string; op: Op; threshold: number; net: Net };

export const AUTO_LABEL: Record<AutoType, string> = {
  mcap: "CoinGecko market cap",
  tvl: "DefiLlama TVL",
  stars: "GitHub stars",
  supply: "Token supply",
  sol: "SOL balance",
  tokbal: "Token balance",
};

const re = /^@auto\/(mcap|tvl|stars|supply|sol|tokbal)\/([^/\s]+)\/(above|below)\/(\d+(?:\.\d+)?)(?:\/(main))?(?: · (.*))?$/;

export function encodeSpec(s: AutoSpec): string {
  const human = describeSpec(s);
  const base = `@auto/${s.type}/${encodeURIComponent(s.param)}/${s.op}/${s.threshold}${s.net === "mainnet" ? "/main" : ""}`;
  return `${base} · ${human}`.slice(0, 200);
}

export function parseSpec(source: string): AutoSpec | null {
  const m = source.match(re);
  if (!m) return null;
  let param: string;
  try { param = decodeURIComponent(m[2]); } catch { return null; }
  const threshold = Number(m[4]);
  if (!Number.isFinite(threshold)) return null;
  return { type: m[1] as AutoType, param, op: m[3] as Op, threshold, net: m[5] ? "mainnet" : "devnet" };
}

const short = (a: string) => (a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

export function fmtNum(n: number, usd = false) {
  const p = usd ? "$" : "";
  const abs = Math.abs(n);
  if (abs >= 1e12) return `${p}${+(n / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${p}${+(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${p}${+(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e4) return `${p}${+(n / 1e3).toFixed(1)}K`;
  return `${p}${+n.toFixed(2)}`;
}

const isUsd = (t: AutoType) => t === "mcap" || t === "tvl";

export function subjectOf(s: AutoSpec) {
  switch (s.type) {
    case "mcap": return `${s.param} market cap`;
    case "tvl": return `${s.param} TVL`;
    case "stars": return `${s.param} GitHub stars`;
    case "supply": return `supply of token ${short(s.param)}`;
    case "sol": return `SOL balance of ${short(s.param)}`;
    case "tokbal": { const [o, m] = s.param.split(","); return `balance of ${short(o ?? "")} in token ${short(m ?? "")}`; }
  }
}

export function describeSpec(s: AutoSpec) {
  const net = s.type === "supply" || s.type === "sol" || s.type === "tokbal" ? ` on ${s.net}` : "";
  return `${subjectOf(s)}${net} is ${s.op} ${fmtNum(s.threshold, isUsd(s.type))}`;
}

export function specTrue(s: AutoSpec, value: number) {
  return s.op === "above" ? value > s.threshold : value < s.threshold;
}

/** Where a person can look the number up themselves. */
export function checkUrl(s: AutoSpec): string {
  const cluster = s.net === "mainnet" ? "" : "?cluster=devnet";
  switch (s.type) {
    case "mcap": return `https://www.coingecko.com/en/coins/${encodeURIComponent(s.param)}`;
    case "tvl": return s.param.startsWith("chain:") ? `https://defillama.com/chain/${encodeURIComponent(s.param.slice(6))}` : `https://defillama.com/protocol/${encodeURIComponent(s.param)}`;
    case "stars": return `https://github.com/${s.param}`;
    case "supply": return `https://explorer.solana.com/address/${s.param}${cluster}`;
    case "sol": return `https://explorer.solana.com/address/${s.param}${cluster}`;
    case "tokbal": return `https://explorer.solana.com/address/${s.param.split(",")[0]}/tokens${cluster}`;
  }
}

// Input checks shared by the form and the server.
export const RE_ADDR = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const RE_REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
export const RE_SLUG = /^[a-z0-9][a-z0-9._-]{0,60}$/;

export function validParam(type: AutoType, param: string) {
  switch (type) {
    case "mcap": return RE_SLUG.test(param);
    case "tvl": return RE_SLUG.test(param) || /^chain:[A-Za-z0-9 ._-]{1,40}$/.test(param);
    case "stars": return RE_REPO.test(param);
    case "supply": case "sol": return RE_ADDR.test(param);
    case "tokbal": { const [o, m, extra] = param.split(","); return extra === undefined && RE_ADDR.test(o ?? "") && RE_ADDR.test(m ?? ""); }
  }
}
