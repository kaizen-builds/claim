// Web Share Target: sharing a post from the X app to the installed Claim app lands here.
// X puts the link in `text` (sometimes `url`, sometimes a t.co short link), so look everywhere,
// then hand the post to the new-claim form, which reads it and drafts the claim.
import { type NextRequest, NextResponse } from "next/server";
import { findPostUrl, findShortLink, newClaimPath } from "@/lib/xlink";

async function expand(short: string): Promise<string | null> {
  try {
    const r = await fetch(short, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(3000) });
    return r.headers.get("location");
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const parts = [p.get("url"), p.get("text"), p.get("title")];
  let post = findPostUrl(...parts);
  if (!post) {
    const short = findShortLink(...parts);
    if (short) post = findPostUrl(await expand(short));
  }
  const text = post ? null : [p.get("text"), p.get("title")].filter(Boolean).join(" ").trim();
  return NextResponse.redirect(new URL(newClaimPath({ url: post, text }), req.url), 303);
}
