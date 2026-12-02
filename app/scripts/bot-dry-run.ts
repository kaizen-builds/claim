// Dry run of the X tag bot from a post link: reads the post, drafts the claim,
// and prints the reply it would send. Never posts to X.
//   npx tsx scripts/bot-dry-run.ts <post url> [--tagger name] [--create]
// --create also creates the claim on the configured cluster (devnet) with the ops key.
import { readFileSync } from "node:fs";

for (const l of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const i = l.indexOf("=");
  if (i > 0 && !process.env[l.slice(0, i)]) process.env[l.slice(0, i)] = l.slice(i + 1);
}

async function main() {
  const args = process.argv.slice(2);
  const url = args.find((a) => a.startsWith("http"));
  if (!url) throw new Error("usage: bot-dry-run.ts <post url> [--tagger name] [--create] [--text 'post text']");
  const ti = args.indexOf("--tagger");
  const tagger = ti >= 0 ? args[ti + 1] : "someone";
  const xi = args.indexOf("--text");
  const { fetchPost, parsePostUrl } = await import("../src/lib/server/post");
  const { draftForPost, createFromDraft, replyText, xLength } = await import("../src/lib/server/bot");
  const { llmAvailable } = await import("../src/lib/server/draft");
  const p = parsePostUrl(url);
  if (!p) throw new Error("Not an X post link");
  const post = xi >= 0 ? { id: p.id, url: p.url, text: args[xi + 1], handle: p.handle, name: p.handle, createdAt: null } : await fetchPost(url);
  if (!post) throw new Error("Couldn't read the post without API keys; pass --text");
  console.log(`post   @${post.handle}: ${post.text}\n`);
  const draft = await draftForPost(post);
  console.log(`draft  (${draft.drafter}${llmAvailable() ? "" : ", no LLM key"})`, JSON.stringify(draft, null, 2), "\n");
  if (!draft.checkable) { console.log("The bot would skip this one: the post doesn't make a checkable prediction. Nothing would be created or posted."); return; }
  let id = 0;
  if (args.includes("--create")) {
    const c = await createFromDraft(post, draft);
    id = c.id;
    console.log(c.created ? `created claim #${c.id} (${c.signature})` : `claim #${c.id} already exists for this post`, "\n");
  }
  const reply = replyText({ author: post.handle, tagger, draft, id });
  console.log(`reply it WOULD post in reply to the mention (${xLength(reply)}/280 as X counts it, not posted):\n---\n${id ? reply : reply.replace("/c/0", "/c/<new id>")}\n---`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
