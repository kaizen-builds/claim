// Claims with no free data source (X post counts and views, news) settle by hand from an evidence link,
// and the program stores that as plain text in the claim's `source`. These helpers write and read that text.
export type MetricKind = "posts" | "views" | "news" | "custom";

const PREFIX = "Resolver";
const evidenceRe = /^Resolver \((posts|views|news|custom)\) · manual · evidence: (https?:\/\/\S+)$/;

export function metricSource(kind: MetricKind, evidenceUrl: string) {
  return `${PREFIX} (${kind}) · manual · evidence: ${evidenceUrl.trim().slice(0, 140)}`;
}

export function parseMetricSource(source: string): { kind: MetricKind; evidenceUrl: string } | null {
  const m = source.match(evidenceRe);
  return m ? { kind: m[1] as MetricKind, evidenceUrl: m[2] } : null;
}

export function utcDayEnd(dateStr: string) {
  const d = new Date(`${dateStr}T23:59:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtShortDate(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? dateStr : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** "100K", "1.5m", "50B", "$2,000,000" -> a number. */
export function parseCount(s: string) {
  const m = s.trim().toLowerCase().replace(/[,$]/g, "").match(/^(\d+(?:\.\d+)?)\s*([kmbt]?)$/);
  if (!m) return null;
  const n = Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 } as Record<string, number>)[m[2]] || Number(m[1]);
  return Number.isFinite(n) && n > 0 ? Number(n.toPrecision(12)) : null;
}

export function fmtCount(n: number) {
  return n >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n);
}
