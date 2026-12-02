// Anyone can ask the server to settle a due claim. Price claims are checked by the program itself;
// @auto claims are read from the public source by the resolver key. Either way the caller can't pick an outcome.
import { NextResponse } from "next/server";
import { settlePriceClaim } from "@/lib/server/settle";
import { settleSourceClaim } from "@/lib/server/settleSource";
import { getClaim } from "@/lib/server/chain";
import { parseSpec } from "@/lib/sources";

export async function POST(_req: Request, ctx: RouteContext<"/api/settle/[id]">) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Bad claim id." }, { status: 400 });
  try {
    const claim = await getClaim(Number(id));
    const r = claim && !claim.price && parseSpec(claim.source) ? await settleSourceClaim(Number(id)) : await settlePriceClaim(Number(id));
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message.slice(0, 200) : "Settlement failed." }, { status: 500 });
  }
}
