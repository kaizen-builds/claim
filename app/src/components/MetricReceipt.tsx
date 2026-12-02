import { AUTO_LABEL, checkUrl, describeSpec, type AutoSpec } from "@/lib/sources";
import type { MetricKind } from "@/lib/xmetric";

const badge = "mt-2 inline-block rounded-md bg-tag px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-gold-fg";
const link = "mt-1.5 block break-all font-mono text-[13px] text-primary underline underline-offset-4";

/** The "Settled by" text for a claim settled from evidence by hand (X numbers, news): the evidence link and how it settles. */
export function MetricReceipt({ metric, auto }: { metric: { kind: MetricKind; evidenceUrl: string }; auto: boolean }) {
  const what = metric.kind === "posts" ? "Count of posts on X" : metric.kind === "views" ? "Count of views on X" : metric.kind === "news" ? "A news or AI claim" : "A custom claim";
  return (
    <>
      <span className="block">{what}, checked against the evidence.</span>
      <a href={metric.evidenceUrl} target="_blank" rel="noreferrer" className={link}>
        Evidence: {metric.evidenceUrl.replace(/^https?:\/\//, "")} ↗
      </a>
      <span className={badge}>{auto ? "Auto-settle" : "Resolver settles"}</span>
      <span className="mt-1.5 block text-[13px] text-muted">
        {metric.kind === "news" || metric.kind === "custom"
          ? "A person settles this from the evidence."
          : auto
            ? "Read with the project's X key."
            : "A person settles this from the evidence. It auto-settles once an X key is connected."}
      </span>
    </>
  );
}

/** The "Settled by" text for a claim read from a free public source by the resolver. */
export function AutoReceipt({ spec }: { spec: AutoSpec }) {
  const url = checkUrl(spec);
  return (
    <>
      <span className="block">{describeSpec(spec)}. Read from {AUTO_LABEL[spec.type]} right after the deadline.</span>
      <a href={url} target="_blank" rel="noreferrer" className={link}>
        Check it: {url.replace(/^https?:\/\//, "")} ↗
      </a>
      <span className={badge}>Auto-settle</span>
      <span className="mt-1.5 block text-[13px] text-muted">The resolver reads the public source and signs the result. The program can&apos;t check it the way it checks Pyth.</span>
    </>
  );
}
