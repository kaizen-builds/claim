// Polls the bot account's mentions (run on a schedule with
// Authorization: Bearer $CRON_SECRET; pass ?since_id= from the last run).
// Without X_BOT_LIVE=1 it only reports what it would do: no claims, no posts.
import { NextResponse } from "next/server";
import { botLive, createFromDraft, draftForPost, fetchMentions, postReply, replyText } from "@/lib/server/bot";

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sinceId = new URL(req.url).searchParams.get("since_id") ?? undefined;
  const live = botLive();
  try {
    const { items, newestId } = await fetchMentions(sinceId);
    const out = [];
    for (const m of items.slice(0, 5)) {
      const draft = await draftForPost(m.post);
      if (!draft.checkable) { out.push({ mention: m.mentionId, post: m.post.url, skipped: "not a checkable prediction" }); continue; }
      if (!live) {
        out.push({ mention: m.mentionId, post: m.post.url, draft, reply: replyText({ author: m.post.handle, tagger: m.tagger, draft, id: 0 }).replace("/c/0", "/c/<new id>") });
        continue;
      }
      const c = await createFromDraft(m.post, draft);
      const reply = replyText({ author: m.post.handle, tagger: m.tagger, draft, id: c.id });
      const replyId = await postReply(reply, m.mentionId);
      out.push({ mention: m.mentionId, claim: c.id, created: c.created, replyId });
    }
    return NextResponse.json({ live, newestId, handled: out });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "failed" }, { status: 500 });
  }
}
