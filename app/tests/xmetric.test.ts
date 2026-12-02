import { test } from "node:test";
import assert from "node:assert/strict";
import { fmtCount, metricSource, parseCount, parseMetricSource, utcDayEnd } from "../src/lib/xmetric";

test("metric source round-trips and fits on chain", () => {
  const s = metricSource("views", "https://x.com/frank/status/1858000000000000001");
  assert.ok(s.length <= 200);
  assert.deepEqual(parseMetricSource(s), { kind: "views", evidenceUrl: "https://x.com/frank/status/1858000000000000001" });
  assert.equal(parseMetricSource("Official announcement on the project blog"), null);
});

test("counts and dates", () => {
  assert.equal(parseCount("100K"), 100000);
  assert.equal(parseCount("1.5m"), 1500000);
  assert.equal(parseCount("2,000"), 2000);
  assert.equal(parseCount("50B"), 50_000_000_000);
  assert.equal(parseCount("$1.1b"), 1_100_000_000);
  assert.equal(parseCount("0.5"), 0.5);
  assert.equal(parseCount("lots"), null);
  assert.equal(fmtCount(100000), "100K");
  assert.equal(utcDayEnd("2026-12-08")?.toISOString(), "2026-12-08T23:59:00.000Z");
  assert.equal(utcDayEnd("nope"), null);
});
