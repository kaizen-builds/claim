// Keeper: settles every backed price or @auto claim whose deadline has passed, and keeps each
// claim's pm-AMM fade market in step (opened when backed, resolved when the claim settles). Run it
// every minute (Vercel Cron or any scheduler) with Authorization: Bearer $CRON_SECRET.
import { NextResponse } from "next/server";
import { chainNow, listClaims } from "@/lib/server/chain";
import { ensureMarket, getMarket, mirrorResolution } from "@/lib/server/market";
import { settlePriceClaim } from "@/lib/server/settle";
import { settleSourceClaim } from "@/lib/server/settleSource";
import { parseSpec } from "@/lib/sources";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const now = await chainNow();
  const due = (await listClaims()).filter((c) => (c.price || parseSpec(c.source)) && c.status === "backed" && now >= c.resolvesAt);
  const results = [];
  for (const c of due) results.push({ id: c.id, ...(await (c.price ? settlePriceClaim(c.id) : settleSourceClaim(c.id)).catch((e) => ({ ok: false, error: String(e).slice(0, 120) }))) });
  // Fade markets: open one for every backed claim still trading, mirror every settled outcome.
  const markets = [];
  for (const c of await listClaims()) {
    const live = c.status === "backed" && c.resolvesAt - now > 300;
    if (!live && c.status !== "resolved") continue;
    const m = await getMarket(c.id).catch(() => null);
    if (live && !m) markets.push({ id: c.id, open: await ensureMarket(c, now).then((r) => r.address).catch((e) => String(e).slice(0, 120)) });
    if (c.status === "resolved" && m && !m.resolved) markets.push({ id: c.id, mirror: await mirrorResolution(c, now).catch((e) => ({ ok: false, error: String(e).slice(0, 120) })) });
  }
  return NextResponse.json({ checked: due.length, results, markets });
}
