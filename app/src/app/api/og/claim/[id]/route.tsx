// Claim card image: used as the Blink icon and as the shareable receipt.
import { ImageResponse } from "next/og";
import { chainNow, getClaim } from "@/lib/server/chain";
import { CLUSTER, fmtUsdc, isDemoHandle } from "@/lib/solana";
import { phaseOf, type Phase } from "@/lib/view";

const stamp: Record<Phase, { text: string; color: string } | null> = {
  waiting: { text: "24H TO BACK IT", color: "#92400E" },
  lapsed: { text: "WOULDN'T BACK IT", color: "#9F1239" },
  unbacked: { text: "WOULDN'T BACK IT", color: "#9F1239" },
  backed: { text: "BACKED", color: "#1B5E2F" },
  settling: { text: "AWAITING RESULT", color: "#075985" },
  right: { text: "BACKED AND RIGHT", color: "#065F46" },
  wrong: { text: "BACKED AND WRONG", color: "#4A453E" },
};

const SEAL = "M32.000,5.500 A8.150,8.150 0 0 1 45.250,9.050 A8.150,8.150 0 0 1 54.950,18.750 A8.150,8.150 0 0 1 58.500,32.000 A8.150,8.150 0 0 1 54.950,45.250 A8.150,8.150 0 0 1 45.250,54.950 A8.150,8.150 0 0 1 32.000,58.500 A8.150,8.150 0 0 1 18.750,54.950 A8.150,8.150 0 0 1 9.050,45.250 A8.150,8.150 0 0 1 5.500,32.000 A8.150,8.150 0 0 1 9.050,18.750 A8.150,8.150 0 0 1 18.750,9.050 A8.150,8.150 0 0 1 32.000,5.500 Z";
const CPATH = "M40.485,21.888 A13.200,13.200 0 1 1 40.485,42.112 L36.242,37.056 A6.600,6.600 0 1 0 36.242,26.944 Z";

const MARK = (size: number) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <path d={SEAL} fill="#1B5E2F" />
    <circle cx="32" cy="32" r="18.2" stroke="#F4EEDD" strokeWidth="1.7" />
    <path d={CPATH} fill="#F4EEDD" />
  </svg>
);

export async function GET(req: Request, ctx: RouteContext<"/api/og/claim/[id]">) {
  const { id } = await ctx.params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return new Response("not found", { status: 404 });
  const phase = phaseOf(claim, await chainNow());
  const s = stamp[phase]!;
  const wide = new URL(req.url).searchParams.get("format") === "wide";
  const [w, h] = wide ? [1200, 630] : [1080, 1080];
  const textSize = claim.text.length > 140 ? (wide ? 40 : 52) : wide ? 54 : 68;

  const dim = phase === "unbacked" || phase === "lapsed";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#F4EEDD", backgroundImage: "radial-gradient(circle at 18% 0%, rgba(196,163,90,0.28), transparent 45%), radial-gradient(circle at 100% 100%, rgba(27,94,47,0.14), transparent 50%)", padding: wide ? 64 : 80, fontFamily: "sans-serif", color: "#161412" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30, color: "#5C564E" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <span>@{claim.handle} said</span>
            {isDemoHandle(claim.handle) && <span style={{ fontSize: 20, color: "#78350F", border: "2px solid rgba(120,53,15,0.35)", background: "#FEF3C7", padding: "4px 12px", borderRadius: 8, letterSpacing: 3 }}>DEMO</span>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#161412", fontWeight: 700, fontSize: 36 }}>{MARK(44)}claim</div>
        </div>
        <div style={{ display: "flex", fontSize: textSize, fontWeight: 700, letterSpacing: -2, lineHeight: 1.12, color: dim ? "#5C564E" : "#161412", textDecoration: dim ? "line-through" : "none" }}>“{claim.text}”</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 26, color: "#5C564E", gap: 6 }}>
            <span style={{ color: "#161412", fontSize: 44, fontWeight: 700 }}>{fmtUsdc(claim.stake)} dUSDC</span>
            <span>{claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded by ${claim.faders}` : "stake"} · {claim.price ? `Pyth ${claim.price.pair} · ` : ""}{CLUSTER}</span>
          </div>
          <div style={{ display: "flex", border: `4px solid ${s.color}`, color: s.color, fontSize: 30, fontWeight: 700, letterSpacing: 4, padding: "10px 22px", borderRadius: 14 }}>{s.text}</div>
        </div>
      </div>
    ),
    { width: w, height: h, headers: { "cache-control": "public, max-age=30" } },
  );
}
