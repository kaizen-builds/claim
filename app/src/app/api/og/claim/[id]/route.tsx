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
  backed: { text: "BACKED", color: "#065F46" },
  settling: { text: "AWAITING RESULT", color: "#075985" },
  right: { text: "BACKED AND RIGHT", color: "#065F46" },
  wrong: { text: "BACKED AND WRONG", color: "#4A453E" },
};

const MARK = (size: number) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <path d="M40.713,17.445 A19.000,19.000 0 1 0 40.713,46.555" stroke="#171717" strokeWidth="14" strokeLinecap="round" />
    <circle cx="50.7" cy="32" r="6.4" fill="#10B981" />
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
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FFFFFF", padding: wide ? 64 : 80, fontFamily: "Nunito, ui-sans-serif, sans-serif", color: "#09090B" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30, color: "#71717A" }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            {photo ? (
              <img src={photo} alt="" width={56} height={56} style={{ width: 56, height: 56, borderRadius: 28 }} />
            ) : (
              <div style={{ width: 56, height: 56, borderRadius: 28, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 22, fontWeight: 700, background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 60) % 360} 70% 25%))` }}>{avatarInitial(claim.handle)}</div>
            )}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ color: "#09090B", fontWeight: 700 }}>{who} said</span>
              {xProfile.name && !isDemoHandle(claim.handle) && <span style={{ fontSize: 22, color: "#71717A" }}>@{claim.handle}</span>}
            </div>
            {isDemoHandle(claim.handle) && <span style={{ fontSize: 20, color: "#78350F", border: "2px solid rgba(120,53,15,0.35)", background: "#FEF3C7", padding: "4px 12px", borderRadius: 8, letterSpacing: 3 }}>DEMO</span>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, color: "#09090B", fontWeight: 700, fontSize: 36 }}>{MARK(44)}claim</div>
        </div>
        <div style={{ display: "flex", fontSize: textSize, fontWeight: 700, letterSpacing: -2, lineHeight: 1.12, color: dim ? "#71717A" : "#09090B", textDecoration: dim ? "line-through" : "none" }}>“{claim.text}”</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 26, color: "#71717A", gap: 6 }}>
            <span style={{ color: "#09090B", fontSize: 44, fontWeight: 700 }}>{fmtUsdc(claim.stake)} dUSDC</span>
            <span>{claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded by ${claim.faders}` : "stake"} · {claim.price ? `Pyth ${claim.price.pair} · ` : ""}{CLUSTER}</span>
          </div>
          <div style={{ display: "flex", border: `4px solid ${s.color}`, color: s.color, fontSize: 30, fontWeight: 700, letterSpacing: 4, padding: "10px 22px", borderRadius: 14 }}>{s.text}</div>
        </div>
      </div>
    ),
    { width: w, height: h, headers: { "cache-control": "public, max-age=30" } },
  );
}
