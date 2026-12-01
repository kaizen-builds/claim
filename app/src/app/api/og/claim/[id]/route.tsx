// Claim card image: used as the Blink icon and as the shareable receipt.
import { ImageResponse } from "next/og";
import { chainNow, getClaim } from "@/lib/server/chain";
import { CLUSTER, fmtUsdc, isDemoHandle } from "@/lib/solana";
import { phaseOf, type Phase } from "@/lib/view";

const stamp: Record<Phase, { text: string; color: string } | null> = {
  waiting: { text: "24H TO BACK IT", color: "#b45309" },
  lapsed: { text: "WOULDN'T BACK IT", color: "#e11d48" },
  unbacked: { text: "WOULDN'T BACK IT", color: "#e11d48" },
  backed: { text: "BACKED", color: "#047857" },
  settling: { text: "AWAITING RESULT", color: "#0369a1" },
  right: { text: "BACKED AND RIGHT", color: "#047857" },
  wrong: { text: "BACKED AND WRONG", color: "#44403c" },
};

export async function GET(req: Request, ctx: RouteContext<"/api/og/claim/[id]">) {
  const { id } = await ctx.params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return new Response("not found", { status: 404 });
  const phase = phaseOf(claim, await chainNow());
  const s = stamp[phase]!;
  const wide = new URL(req.url).searchParams.get("format") === "wide";
  const [w, h] = wide ? [1200, 630] : [1080, 1080];
  const textSize = claim.text.length > 140 ? (wide ? 40 : 52) : wide ? 54 : 68;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f6f3ec", padding: wide ? 64 : 80, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30, color: "#78716c" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <span>@{claim.handle} said</span>
            {isDemoHandle(claim.handle) && <span style={{ fontSize: 22, color: "#92400e", background: "#fef3c7", padding: "4px 12px", borderRadius: 8 }}>DEMO</span>}
          </div>
          <span style={{ color: "#141414", fontWeight: 700 }}>Claim<span style={{ color: "#059669" }}>.</span></span>
        </div>
        <div style={{ display: "flex", fontSize: textSize, lineHeight: 1.2, color: phase === "unbacked" || phase === "lapsed" ? "#a8a29e" : "#141414" }}>“{claim.text}”</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 28, color: "#57534e", gap: 6 }}>
            <span style={{ color: "#141414", fontSize: 40 }}>{fmtUsdc(claim.stake)} dUSDC</span>
            <span>{claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded by ${claim.faders}` : "stake"} · {CLUSTER}</span>
          </div>
          <div style={{ display: "flex", border: `5px solid ${s.color}`, color: s.color, fontSize: 34, letterSpacing: 4, padding: "10px 22px", borderRadius: 12, transform: "rotate(-6deg)" }}>{s.text}</div>
        </div>
      </div>
    ),
    { width: w, height: h, headers: { "cache-control": "public, max-age=30" } },
  );
}
