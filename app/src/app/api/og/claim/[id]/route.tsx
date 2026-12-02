// Claim card image: used as the Blink icon and as the shareable receipt.
import { ImageResponse } from "next/og";
import { chainNow, getClaim } from "@/lib/server/chain";
import { CLUSTER, fmtUsdc, isDemoHandle } from "@/lib/solana";
import { embedProfileImage, resolveXProfile } from "@/lib/server/xProfile";
import { avatarHue, avatarInitial } from "@/lib/xProfile";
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

const BODY = "M20.500,5.000 H45.500 A6.500,6.500 0 0 1 52.000,11.500 V52.500 A6.500,6.500 0 0 1 45.500,59.000 H20.500 A6.500,6.500 0 0 1 14.000,52.500 V11.500 A6.500,6.500 0 0 1 20.500,5.000 Z M14.000,13.900 A5.300,5.300 0 1 0 14.000,24.500 A5.300,5.300 0 1 0 14.000,13.900 Z M14.000,39.500 A5.300,5.300 0 1 0 14.000,50.100 A5.300,5.300 0 1 0 14.000,39.500 Z";
const CPATH = "M47.365,22.488 A12.800,12.800 0 1 0 47.365,41.512 L42.949,36.607 A6.200,6.200 0 1 1 42.949,27.393 Z";

const MARK = (size: number) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <path fillRule="evenodd" d={BODY} fill="#1B5E2F" />
    <rect x="22.9" y="13.2" width="2.8" height="37.6" rx="1.4" fill="#C8FF3D" />
    <path d={CPATH} fill="#F4EEDD" />
  </svg>
);

export async function GET(req: Request, ctx: RouteContext<"/api/og/claim/[id]">) {
  const { id } = await ctx.params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return new Response("not found", { status: 404 });
  const [now, xProfile] = await Promise.all([chainNow(), resolveXProfile(claim.handle)]);
  const phase = phaseOf(claim, now);
  const s = stamp[phase]!;
  const wide = new URL(req.url).searchParams.get("format") === "wide";
  const [w, h] = wide ? [1200, 630] : [1080, 1080];
  const textSize = claim.text.length > 140 ? (wide ? 40 : 52) : wide ? 54 : 68;
  const photo = xProfile.image && !isDemoHandle(claim.handle) ? await embedProfileImage(xProfile.image) : null;
  const hue = avatarHue(claim.handle);
  const who = xProfile.name && !isDemoHandle(claim.handle) ? xProfile.name : `@${claim.handle}`;

  const dim = phase === "unbacked" || phase === "lapsed";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#F4EEDD", backgroundImage: "radial-gradient(circle at 18% 0%, rgba(196,163,90,0.28), transparent 45%), radial-gradient(circle at 100% 100%, rgba(27,94,47,0.14), transparent 50%)", padding: wide ? 64 : 80, fontFamily: "sans-serif", color: "#161412" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30, color: "#5C564E" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            {photo ? (
              <img src={photo} alt="" width={56} height={56} style={{ width: 56, height: 56, borderRadius: 28 }} />
            ) : (
              <div style={{ width: 56, height: 56, borderRadius: 28, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 22, fontWeight: 700, background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 60) % 360} 70% 25%))` }}>{avatarInitial(claim.handle)}</div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ color: "#161412", fontWeight: 700 }}>{who} said</span>
              {xProfile.name && !isDemoHandle(claim.handle) && <span style={{ fontSize: 22, color: "#5C564E" }}>@{claim.handle}</span>}
            </div>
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
