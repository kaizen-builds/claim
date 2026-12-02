import { test } from "node:test";
import assert from "node:assert/strict";
import { checkUrl, describeSpec, encodeSpec, parseSpec, specTrue, validParam, type AutoSpec } from "../src/lib/sources";

const tvl: AutoSpec = { type: "tvl", param: "jito", op: "above", threshold: 1_500_000_000, net: "devnet" };

test("spec round-trips through the on-chain source string", () => {
  const s = encodeSpec(tvl);
  assert.ok(s.length <= 200);
  assert.deepEqual(parseSpec(s), tvl);
  assert.match(s, /DefiLlama|jito TVL is above \$1\.5B/);
  const tok: AutoSpec = { type: "tokbal", param: "7r2pXMiY5zXSTbTDe9xB6Ue9YyEt74kK7dvSar5mffA5,EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", op: "below", threshold: 1250.5, net: "mainnet" };
  const t = encodeSpec(tok);
  assert.ok(t.length <= 200);
  assert.deepEqual(parseSpec(t), tok);
});

test("rejects plain sources and tampered specs", () => {
  assert.equal(parseSpec("Official announcement on the project blog"), null);
  assert.equal(parseSpec("@auto/nope/x/above/1"), null);
  assert.equal(parseSpec("@auto/tvl/jito/sideways/1"), null);
});

test("outcome is strict at the threshold", () => {
  assert.equal(specTrue(tvl, 1_500_000_001), true);
  assert.equal(specTrue(tvl, 1_500_000_000), false);
  assert.equal(specTrue({ ...tvl, op: "below" }, 1_499_999_999), true);
});

test("describe, links and validation", () => {
  assert.equal(describeSpec({ type: "stars", param: "solana-labs/solana", op: "above", threshold: 15000, net: "devnet" }), "solana-labs/solana GitHub stars is above 15K");
  assert.equal(checkUrl({ type: "stars", param: "a/b", op: "above", threshold: 1, net: "devnet" }), "https://github.com/a/b");
  assert.ok(validParam("stars", "solana-labs/solana"));
  assert.ok(!validParam("stars", "not a repo"));
  assert.ok(validParam("mcap", "solana"));
  assert.ok(!validParam("mcap", "Solana Coin!"));
  assert.ok(validParam("tvl", "chain:Solana"));
  assert.ok(!validParam("supply", "short"));
});
