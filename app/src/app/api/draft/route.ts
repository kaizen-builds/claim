// Drafts a claim from a post link or pasted text. Reads the post without X API
// keys when it can; otherwise asks for the text.
import { NextResponse } from "next/server";
import { fetchConfig, findConfigPda } from "@/claim-client";
import { chainNow, rpc } from "@/lib/server/chain";
import { draftClaim } from "@/lib/server/draft";
import { fetchPost, parsePostUrl } from "@/lib/server/post";

const hits = new Map<string, number[]>();

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 8) return NextResponse.json({ error: "Too many drafts in a minute. Try again shortly." }, { status: 429 });
  hits.set(ip, [...recent, now]);

  const body = (await req.json().catch(() => ({}))) as { url?: string; text?: string };
  const url = body.url?.trim() ?? "";
  let text = body.text?.trim() ?? "";
  if (!url && !text) return NextResponse.json({ error: "Paste a post link or the text of the take." }, { status: 400 });
  if (url && !parsePostUrl(url)) return NextResponse.json({ error: "That doesn't look like an X post link." }, { status: 400 });
  if (text.length > 1200) text = text.slice(0, 1200);

  const post = url && !text ? await fetchPost(url) : null;
  if (url && !text && !post) {
    return NextResponse.json({ error: "Couldn't read that post. Paste its text below and try again.", needText: true }, { status: 422 });
  }
  const handle = post?.handle ?? (url ? parsePostUrl(url)!.handle : null);

  const [[configPda], nowSec] = await Promise.all([findConfigPda(), chainNow()]);
  const backWindow = await fetchConfig(rpc, configPda).then((c) => Number(c.data.backWindow)).catch(() => 86400);
  const draft = await draftClaim({ text: post?.text ?? text, author: handle, postedAt: post?.createdAt, minDeadline: nowSec + backWindow });

  return NextResponse.json({
    post: post ?? (url ? { url: parsePostUrl(url)!.url, handle, text, name: handle, createdAt: null } : null),
    handle: handle?.toLowerCase() ?? null,
    draft,
  });
}
