// Anyone can ask the server to settle a due price claim. The program does
// all the checking, so this route can't be used to pick an outcome.
import { NextResponse } from "next/server";
import { settlePriceClaim } from "@/lib/server/settle";

export async function POST(_req: Request, ctx: RouteContext<"/api/settle/[id]">) {
  const { id } = await ctx.params;
  if (!/^\d+$/.test(id)) return NextResponse.json({ error: "Bad claim id." }, { status: 400 });
  try {
    const r = await settlePriceClaim(Number(id));
    return r.ok ? NextResponse.json(r) : NextResponse.json({ error: r.error }, { status: r.status });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message.slice(0, 200) : "Settlement failed." }, { status: 500 });
  }
}
