import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { KNOWN_WALLETS, listWalletRows, matchKnown } from "../src/lib/walletModal";

const iconsDir = join(dirname(fileURLToPath(import.meta.url)), "../public/wallets");

test("catalog wallets have local marks and include the core three", () => {
  const ids = KNOWN_WALLETS.map((w) => w.id);
  for (const need of ["phantom", "solflare", "backpack"]) assert.ok(ids.includes(need));
  assert.ok(KNOWN_WALLETS.length >= 6 && KNOWN_WALLETS.length <= 12, `unexpected catalog size ${KNOWN_WALLETS.length}`);
  const featured = KNOWN_WALLETS.filter((w) => w.featured).map((w) => w.id);
  assert.deepEqual(featured, ["phantom", "solflare", "backpack"]);
  for (const w of KNOWN_WALLETS) {
    assert.ok(existsSync(join(iconsDir, w.icon.replace("/wallets/", ""))), `missing icon for ${w.id}`);
  }
});

test("matchKnown picks the right catalog entry", () => {
  assert.equal(matchKnown("Phantom")?.id, "phantom");
  assert.equal(matchKnown("OKX Wallet")?.id, "okx");
  assert.equal(matchKnown("Totally Unknown"), undefined);
});

test("detected wallets sit first, then Phantom Solflare Backpack; the rest go under More", () => {
  const { primary, more } = listWalletRows({
    detected: [{ name: "Solflare", icon: "data:solflare" }, { name: "Mystery Box", icon: "data:m" }],
    recentId: "solflare",
  });
  assert.equal(primary[0].id, "solflare");
  assert.equal(primary[0].recent, true);
  assert.equal(primary[0].icon, "data:solflare");
  assert.ok(primary.some((r) => r.id === "std:mystery box" && r.detected));
  assert.ok(primary.some((r) => r.id === "phantom" && !r.detected));
  assert.ok(primary.some((r) => r.id === "backpack" && !r.detected));
  assert.ok(more.some((r) => r.id === "ledger"));
  assert.ok(!more.some((r) => r.detected || r.featured));
});

test("with nothing detected, the three featured wallets are visible and others sit under More", () => {
  const { primary, more } = listWalletRows({ detected: [] });
  assert.deepEqual(primary.map((r) => r.id), ["backpack", "phantom", "solflare"]); // localeCompare after score? featured all score 2, then name sort
  assert.ok(more.length >= 3);
  assert.ok(more.every((r) => !r.featured && !r.detected));
});
