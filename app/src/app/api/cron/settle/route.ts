// Keeper: settles every backed price claim whose deadline has passed. Run it
// every minute (Vercel Cron or any scheduler) with Authorization: Bearer $CRON_SECRET.
import { NextResponse } from "next/server";
import { chainNow, listClaims } from "@/lib/server/chain";
import { settlePriceClaim } from "@/lib/server/settle";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const now = await chainNow();
  const due = (await listClaims()).filter((c) => c.price && c.status === "backed" && now >= c.resolvesAt);
  const results = [];
  for (const c of due) results.push({ id: c.id, ...(await settlePriceClaim(c.id).catch((e) => ({ ok: false, error: String(e).slice(0, 120) }))) });
  return NextResponse.json({ checked: due.length, results });
}
