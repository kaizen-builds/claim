// Swap "x.com" for "claimonsol.vercel.app" in a post link and it still lands on a prefilled claim.
import { type NextRequest, NextResponse } from "next/server";
import { mirrorToPost, newClaimPath } from "@/lib/xlink";

export async function GET(req: NextRequest, ctx: { params: Promise<{ handle: string; id: string }> }) {
  const { handle, id } = await ctx.params;
  const m = mirrorToPost([handle, "status", id]);
  return NextResponse.redirect(new URL(m?.kind === "post" ? newClaimPath({ url: m.url }) : "/new", req.url), 307);
}
