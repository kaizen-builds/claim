// X tag bot. Someone replies to a post and tags @claimonsol; the bot
// drafts a claim from the post it replied to, creates it on-chain with the
// post's author as the author, and replies with the claim link (which unfurls
// as a Blink). Dry-run by default: it never posts unless X_BOT_LIVE=1 and the
// user-context credentials are set.
import { BOT_HANDLE } from "@/lib/botHandle";
import { isOptedOut } from "@/lib/server/optout";
import { createHmac, randomBytes } from "node:crypto";
import { fetchConfig, findConfigPda, getCreateClaimInstructionAsync, getCreatePriceClaimInstructionAsync } from "@/claim-client";
import { feedBySymbol, toFixedPoint } from "@/lib/feeds";
import { chainNow, listClaims, rpc } from "@/lib/server/chain";
import { draftClaim, type Draft } from "@/lib/server/draft";
import { getOps, sendAsOps } from "@/lib/server/ops";
import { DUSDC_MINT, RESOLVER, findClaimPda } from "@/lib/solana";
import type { Post } from "@/lib/server/post";

const X = "https://api.x.com/2";
export const APP_URL = (process.env.APP_URL ?? "http://localhost:3311").replace(/\/$/, "");

export { BOT_HANDLE };

export const blinkUrl = (id: number) =>
  `https://dial.to/?action=${encodeURIComponent(`solana-action:${APP_URL}/api/actions/claim/${id}`)}&cluster=devnet`;

/** X counts every link as 23 characters. */
export const xLength = (t: string) => Array.from(t.replace(/https?:\/\/\S+/g, "x".repeat(23))).length;

export function replyText(opts: { author: string; tagger?: string | null; draft: Draft; id: number }) {
  const who = opts.tagger && opts.tagger.toLowerCase() !== opts.author.toLowerCase() ? `@${opts.tagger} wants this on the record. ` : "";
  const build = (q: string) => `@${opts.author} ${who}"${q}"\n\nBack it with ${opts.draft.suggestedStake} dUSDC within 24h, or your profile says "wouldn't back it."\n\n${APP_URL}/c/${opts.id}`;
  let q = opts.draft.question;
  while (xLength(build(q)) > 280 && q.length > 20) q = q.slice(0, -10).trimEnd() + "…";
  return build(q.replace(/…+$/, "…"));
}

export const handleOk = (h: string) => /^[a-z0-9_]{1,15}$/.test(h);

/** Create the drafted claim on-chain, paid and signed by the ops key. Reuses an existing claim for the same post. */
export async function createFromDraft(post: Post, draft: Draft): Promise<{ id: number; created: boolean; signature?: string }> {
  if (!draft.checkable) throw new Error("Post doesn't make a checkable prediction");
  const existing = (await listClaims()).find((c) => c.postUrl === post.url);
  if (existing) return { id: existing.id, created: false };
  if (!DUSDC_MINT || !RESOLVER) throw new Error("App isn't configured (mint/resolver).");
  const ops = await getOps();
  const [configPda] = await findConfigPda();
  const cfg = await fetchConfig(rpc, configPda);
  const id = Number(cfg.data.claimCount);
  const handle = post.handle.toLowerCase();
  if (!handleOk(handle)) throw new Error(`Can't use handle @${post.handle}`);
  if (isOptedOut(handle)) throw new Error(`@${handle} has opted out of Claim`);
  const common = {
    creator: ops, claim: await findClaimPda(id), mint: DUSDC_MINT, handle, text: draft.question, source: draft.source.slice(0, 200) || "Named in the post",
    postUrl: post.url, stake: BigInt(draft.suggestedStake) * 1_000_000n, resolvesAt: BigInt(Math.floor(Date.parse(draft.deadline) / 1000)),
  };
  const feed = draft.price ? feedBySymbol(draft.price.symbol) : null;
  const fixed = draft.price ? toFixedPoint(draft.price.threshold) : null;
  const ix = feed && fixed && draft.price
    ? await getCreatePriceClaimInstructionAsync({ ...common, feedId: Uint8Array.from(Buffer.from(feed.feedId, "hex")), threshold: fixed.threshold, expo: fixed.expo, above: draft.price.direction === "above" })
    : await getCreateClaimInstructionAsync({ ...common, resolver: RESOLVER });
  const signature = await sendAsOps([ix]);
  return { id, created: true, signature };
}

export async function draftForPost(post: Post) {
  const [[configPda], now] = await Promise.all([findConfigPda(), chainNow()]);
  const backWindow = await fetchConfig(rpc, configPda).then((c) => Number(c.data.backWindow)).catch(() => 86400);
  return draftClaim({ text: post.text, author: post.handle, postedAt: post.createdAt, minDeadline: now + backWindow });
}

// ---------- X API v2 ----------

type XTweet = { id: string; text: string; author_id: string; created_at?: string; referenced_tweets?: { type: string; id: string }[] };
type XUser = { id: string; username: string; name: string };

async function xGet<T>(path: string): Promise<T> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) throw new Error("X_BEARER_TOKEN is not set");
  const r = await fetch(`${X}${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`X API ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

/** Mentions of the bot account newer than sinceId, with the posts they reply to or quote. */
export async function fetchMentions(sinceId?: string) {
  const botId = process.env.X_BOT_USER_ID;
  if (!botId) throw new Error("X_BOT_USER_ID is not set");
  const q = new URLSearchParams({
    max_results: "20",
    "tweet.fields": "created_at,author_id,referenced_tweets",
    expansions: "author_id,referenced_tweets.id,referenced_tweets.id.author_id",
    "user.fields": "username,name",
  });
  if (sinceId) q.set("since_id", sinceId);
  const res = await xGet<{ data?: XTweet[]; includes?: { tweets?: XTweet[]; users?: XUser[] }; meta?: { newest_id?: string } }>(`/users/${botId}/mentions?${q}`);
  const users = new Map((res.includes?.users ?? []).map((u) => [u.id, u]));
  const tweets = new Map((res.includes?.tweets ?? []).map((t) => [t.id, t]));
  const items = (res.data ?? []).flatMap((m) => {
    const ref = m.referenced_tweets?.find((r) => r.type === "replied_to") ?? m.referenced_tweets?.find((r) => r.type === "quoted");
    const target = ref && tweets.get(ref.id);
    const author = target && users.get(target.author_id);
    if (!target || !author) return [];
    if (author.id === botId) return [];
    const post: Post = { id: target.id, url: `https://x.com/${author.username}/status/${target.id}`, text: target.text.replace(/^(@\w{1,15}\s+)+/, "").trim(), handle: author.username, name: author.name, createdAt: target.created_at ?? null };
    return [{ mentionId: m.id, tagger: users.get(m.author_id)?.username ?? null, post }];
  });
  return { items, newestId: res.meta?.newest_id ?? sinceId ?? null };
}

// OAuth 1.0a user-context signing for POST /2/tweets (the bot account's own keys).
const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
function oauthHeader(method: string, url: string) {
  const { X_API_KEY: ck, X_API_SECRET: cs, X_ACCESS_TOKEN: at, X_ACCESS_SECRET: as } = process.env;
  if (!ck || !cs || !at || !as) throw new Error("X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN and X_ACCESS_SECRET must be set to post");
  const p: Record<string, string> = {
    oauth_consumer_key: ck, oauth_nonce: randomBytes(16).toString("hex"), oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: at, oauth_version: "1.0",
  };
  const base = [method, enc(url), enc(Object.keys(p).sort().map((k) => `${enc(k)}=${enc(p[k])}`).join("&"))].join("&");
  p.oauth_signature = createHmac("sha1", `${enc(cs)}&${enc(as)}`).update(base).digest("base64");
  return "OAuth " + Object.keys(p).sort().map((k) => `${enc(k)}="${enc(p[k])}"`).join(", ");
}

export const botLive = () => process.env.X_BOT_LIVE === "1";

export async function postReply(text: string, inReplyTo: string) {
  if (!botLive()) throw new Error("Refusing to post: X_BOT_LIVE is not 1");
  const url = `${X}/tweets`;
  const r = await fetch(url, {
    method: "POST",
    headers: { authorization: oauthHeader("POST", url), "content-type": "application/json" },
    body: JSON.stringify({ text, reply: { in_reply_to_tweet_id: inReplyTo } }),
  });
  if (!r.ok) throw new Error(`X API ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).data?.id as string;
}
