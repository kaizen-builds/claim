// claimonsol.vercel.app/x/<path> mirrors x.com/<path>: a post lands on a prefilled claim, a profile on their record.
import { type NextRequest, NextResponse } from "next/server";
import { mirrorToPost, newClaimPath } from "@/lib/xlink";

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const m = mirrorToPost(path, req.nextUrl.search);
  const to = m?.kind === "post" ? newClaimPath({ url: m.url }) : m?.kind === "profile" ? `/u/${m.handle}` : "/new";
  return NextResponse.redirect(new URL(to, req.url), 307);
}
