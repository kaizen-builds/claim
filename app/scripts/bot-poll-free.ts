// Free, semi-automatic mode for the @claimonsol tag bot (no paid X API).
// Input: links to posts that tag @claimonsol (the replies), found with any free
// public search, or links straight to the posts to put on the record.
// For each link it reads the tweet, finds the post being replied to or quoted,
// drafts the claim, creates it on the configured cluster (devnet), and prints
// the exact reply text, the claim link, the Blink link and a one-tap X reply link.
// It never posts. A human taps the link to post from the @claimonsol account.
//
//   npx tsx scripts/bot-poll-free.ts <url> [<url> ...] [--file urls.txt] [--no-create] [--json out.json]
// Reads URLs from stdin too (one per line). Already-handled links are skipped
// via .bot-state.json (gitignored); use --force to redo.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

for (const l of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const i = l.indexOf("=");
  if (i > 0 && !process.env[l.slice(0, i)]) process.env[l.slice(0, i)] = l.slice(i + 1);
}
const STATE = new URL("../.bot-state.json", import.meta.url);

type Out = { mention: string; target: string; author: string; skipped?: string; claimId?: number; created?: boolean; reply?: string; claimUrl?: string; blinkUrl?: string; replyIntent?: string; question?: string; kind?: string; warnings?: string[] };

async function main() {
  const args = process.argv.slice(2);
  const flag = (n: string) => args.includes(n);
  const val = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const urls = new Set(args.filter((a) => /^https?:\/\//.test(a)));
  const file = val("--file");
  if (file) readFileSync(file, "utf8").split(/\s+/).filter((u) => u.startsWith("http")).forEach((u) => urls.add(u));
  if (!process.stdin.isTTY && urls.size === 0) readFileSync(0, "utf8").split(/\s+/).filter((u) => u.startsWith("http")).forEach((u) => urls.add(u));
  if (urls.size === 0) throw new Error("Pass post links as arguments, --file, or on stdin.");

  const { fetchTweetRaw, parsePostUrl } = await import("../src/lib/server/post");
  const { createFromDraft, draftForPost, replyText, blinkUrl, APP_URL, BOT_HANDLE } = await import("../src/lib/server/bot");
  const done: Record<string, number> = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
  const out: Out[] = [];

  for (const url of urls) {
    const p = parsePostUrl(url);
    if (!p) { out.push({ mention: url, target: "", author: "", skipped: "not an X post link" }); continue; }
    if (done[p.id] !== undefined && !flag("--force")) { out.push({ mention: url, target: "", author: "", skipped: `already handled (claim #${done[p.id]})`, claimId: done[p.id] }); continue; }
    const tweet = await fetchTweetRaw(url);
    if (!tweet) { out.push({ mention: url, target: "", author: "", skipped: "couldn't read the post without API keys" }); continue; }

    // A reply or quote that tags the bot points at the post to put on the record; any other post is the target itself.
    const tags = tweet.mentions.includes(BOT_HANDLE) || tweet.post.text.toLowerCase().includes(`@${BOT_HANDLE}`);
    let target = tweet.post;
    const refId = tweet.replyToId ?? tweet.quotedId;
    if (tags && refId) {
      const ref = await fetchTweetRaw(`https://x.com/i/status/${refId}`);
      if (!ref) { out.push({ mention: url, target: "", author: "", skipped: "couldn't read the post it replies to" }); continue; }
      target = ref.post;
    }
    if (target.handle.toLowerCase() === BOT_HANDLE) { out.push({ mention: url, target: target.url, author: target.handle, skipped: "that's the bot's own post" }); continue; }

    const draft = await draftForPost(target);
    const warnings = [...draft.notes];
    if (draft.price && !/\b(above|over|below|under|flips?|breaks?|past)\b/i.test(target.text)) warnings.push("Direction wasn't stated outright in the post (e.g. 'touch', 'to'). Check above/below before posting.");
    if (draft.price && /\b(touch|hit|hits|reach|ath|high|low)\b/i.test(target.text)) warnings.push("The post may mean 'at any time'; Claim judges the price at the deadline only.");
    if (!draft.checkable) { out.push({ mention: url, target: target.url, author: target.handle, skipped: "not a checkable prediction", question: draft.question }); continue; }
    let id = 0, created = false;
    if (!flag("--no-create")) {
      const c = await createFromDraft(target, draft);
      id = c.id; created = c.created;
      done[p.id] = id;
    }
    const tagger = tags && tweet.post.handle.toLowerCase() !== target.handle.toLowerCase() ? tweet.post.handle : null;
    const reply = replyText({ author: target.handle, tagger, draft, id });
    const claimUrl = id || !flag("--no-create") ? `${APP_URL}/c/${id}` : `${APP_URL}/c/<new id>`;
    out.push({
      mention: url, target: target.url, author: target.handle, claimId: id || undefined, created, question: draft.question, kind: draft.kind, warnings,
      reply: id ? reply : reply.replace("/c/0", "/c/<new id>"), claimUrl, blinkUrl: id ? blinkUrl(id) : undefined,
      replyIntent: id ? `https://x.com/intent/post?in_reply_to=${p.id}&text=${encodeURIComponent(reply)}` : undefined,
    });
  }

  if (!flag("--no-create")) writeFileSync(STATE, JSON.stringify(done, null, 1));
  const j = val("--json");
  if (j) writeFileSync(j, JSON.stringify(out, null, 2));
  for (const o of out) {
    console.log(`\n── ${o.mention}`);
    if (o.skipped) { console.log(`   skipped: ${o.skipped}`); continue; }
    console.log(`   puts @${o.author}'s post on the record: ${o.target}`);
    console.log(`   claim ${o.claimId ? `#${o.claimId} ${o.created ? "created" : "already existed"}` : "(not created)"} · ${o.kind} · ${o.question}`);
    for (const w of o.warnings ?? []) console.log(`   ⚠ ${w}`);
    console.log(`   claim:  ${o.claimUrl}\n   blink:  ${o.blinkUrl ?? "-"}\n   tap-to-reply: ${o.replyIntent ?? "-"}\n   reply text (post as @${BOT_HANDLE}):\n---\n${o.reply}\n---`);
  }
  process.exit(0);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
