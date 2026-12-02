import { test } from "node:test";
import assert from "node:assert/strict";
import { findPostUrl, findShortLink, mirrorToPost, newClaimPath } from "../src/lib/xlink";

test("finds a post link in a share payload", () => {
  assert.equal(findPostUrl("", "BTC to 200k by June https://x.com/frank/status/1858000000000000001?s=20"), "https://x.com/frank/status/1858000000000000001");
  assert.equal(findPostUrl("https://twitter.com/a_b/statuses/123456"), "https://x.com/a_b/status/123456");
  assert.equal(findPostUrl("https://fxtwitter.com/sam/status/9988776655"), "https://x.com/sam/status/9988776655");
  assert.equal(findPostUrl("no link here", null, undefined), null);
  assert.equal(findPostUrl("https://x.com/frank"), null);
});

test("prefers the earlier input and spots t.co links", () => {
  assert.equal(findPostUrl("https://x.com/a/status/11111", "https://x.com/b/status/22222"), "https://x.com/a/status/11111");
  assert.equal(findShortLink("look https://t.co/AbC123xyz now"), "https://t.co/AbC123xyz");
  assert.equal(findShortLink("nothing"), null);
});

test("mirrors x.com paths", () => {
  assert.deepEqual(mirrorToPost(["frank", "status", "1858000000000000001"]), { kind: "post", url: "https://x.com/frank/status/1858000000000000001" });
  assert.deepEqual(mirrorToPost(["frank", "status", "1858000000000000001", "photo", "1"]), { kind: "post", url: "https://x.com/frank/status/1858000000000000001" });
  assert.deepEqual(mirrorToPost(["i", "web", "status", "1858000000000000001"]), { kind: "post", url: "https://x.com/i/status/1858000000000000001" });
  assert.deepEqual(mirrorToPost(["https:", "x.com", "frank", "status", "123456"]), { kind: "post", url: "https://x.com/frank/status/123456" });
  assert.deepEqual(mirrorToPost(["frank"]), { kind: "profile", handle: "frank" });
  assert.deepEqual(mirrorToPost(["@frank"]), { kind: "profile", handle: "frank" });
  assert.equal(mirrorToPost(["explore"]), null);
  assert.equal(mirrorToPost([]), null);
});

test("builds the prefill path", () => {
  assert.equal(newClaimPath({ url: "https://x.com/a/status/12345" }), "/new?u=https%3A%2F%2Fx.com%2Fa%2Fstatus%2F12345");
  assert.equal(newClaimPath({ text: "BTC 200k" }), "/new?t=BTC+200k");
  assert.equal(newClaimPath({}), "/new");
});
