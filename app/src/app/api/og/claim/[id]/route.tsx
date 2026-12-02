// Claim card image: used as the Blink icon and as the shareable receipt.
/* eslint-disable @next/next/no-img-element -- ImageResponse renders plain img tags */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { dotFieldDataUri } from "@/components/DotField";
import { MARK_PATH } from "@/components/Logo";
import { chainNow, getClaim } from "@/lib/server/chain";
import { CLUSTER, fmtUsdc, isDemoHandle } from "@/lib/solana";
import { embedProfileImage, resolveXProfile } from "@/lib/server/xProfile";
import { avatarHue, avatarInitial } from "@/lib/xProfile";
import { phaseOf, stanceOf, type Phase } from "@/lib/view";

const stamp: Record<Phase, { text: string; fg: string; bg: string }> = {
  waiting: { text: "24h to back it", fg: "#8A5A06", bg: "#FDF3DF" },
  lapsed: { text: "Wouldn't back it", fg: "#96361F", bg: "#FBE6DD" },
  unbacked: { text: "Wouldn't back it", fg: "#96361F", bg: "#FBE6DD" },
  backed: { text: "Backed", fg: "#3E4F0E", bg: "#E8F2D1" },
  settling: { text: "Awaiting result", fg: "#353636", bg: "#F3ECE1" },
  right: { text: "Backed and right", fg: "#3E4F0E", bg: "#E8F2D1" },
  wrong: { text: "Backed and wrong", fg: "#5F6265", bg: "#F3ECE1" },
};

const fontDir = () => path.join(process.cwd(), "node_modules", "@fontsource");
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 600; style: "normal" | "italic" }[]> | null = null;
function loadFonts() {
  fonts ??= Promise.all([
    readFile(/*turbopackIgnore: true*/ path.join(fontDir(), "inter-tight/files/inter-tight-latin-400-normal.woff")).then((data) => ({ name: "Inter Tight", data, weight: 400 as const, style: "normal" as const })),
    readFile(/*turbopackIgnore: true*/ path.join(fontDir(), "inter-tight/files/inter-tight-latin-500-normal.woff")).then((data) => ({ name: "Inter Tight", data, weight: 500 as const, style: "normal" as const })),
    readFile(/*turbopackIgnore: true*/ path.join(fontDir(), "inter-tight/files/inter-tight-latin-600-normal.woff")).then((data) => ({ name: "Inter Tight", data, weight: 600 as const, style: "normal" as const })),
    readFile(/*turbopackIgnore: true*/ path.join(fontDir(), "instrument-serif/files/instrument-serif-latin-400-italic.woff")).then((data) => ({ name: "Instrument Serif", data, weight: 400 as const, style: "italic" as const })),
    readFile(/*turbopackIgnore: true*/ path.join(fontDir(), "instrument-serif/files/instrument-serif-latin-400-normal.woff")).then((data) => ({ name: "Instrument Serif", data, weight: 400 as const, style: "normal" as const })),
  ]);
  return fonts;
}

const MARK = (size: number) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    <defs>
      <linearGradient id="og" x1="8" y1="58" x2="56" y2="6" gradientUnits="userSpaceOnUse">
        <stop stopColor="#3E4F0E" />
        <stop offset="1" stopColor="#7C9A22" />
      </linearGradient>
    </defs>
    <path d={MARK_PATH} fill="url(#og)" />
    <rect x="34" y="17" width="13" height="13" rx="4.5" fill="#EBA21A" />
  </svg>
);

export async function GET(req: Request, ctx: RouteContext<"/api/og/claim/[id]">) {
  const { id } = await ctx.params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return new Response("not found", { status: 404 });
  const [now, xProfile, fontData] = await Promise.all([chainNow(), resolveXProfile(claim.handle), loadFonts().catch(() => [])]);
  const phase = phaseOf(claim, now);
  const s = stamp[phase];
  const wide = new URL(req.url).searchParams.get("format") === "wide";
  const [w, h] = wide ? [1200, 630] : [1080, 1080];
  const textSize = claim.text.length > 140 ? (wide ? 44 : 54) : wide ? 60 : 74;
  const demo = isDemoHandle(claim.handle);
  const photo = xProfile.image && !demo ? await embedProfileImage(xProfile.image) : null;
  const hue = avatarHue(claim.handle);
  const who = xProfile.name && !demo ? xProfile.name : `@${claim.handle}`;
  const dim = phase === "unbacked" || phase === "lapsed";
  const showBar = !dim && phase !== "waiting";
  const { backPct, fadePct } = stanceOf(claim);
  const dotsA = dotFieldDataUri(360, 300, 23, 2);
  const dotsB = dotFieldDataUri(320, 260, 61, 2);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#FEF8F0", fontFamily: "Inter Tight", color: "#0B0A07" }}>
        <img src={dotsA} width={360} height={300} alt="" style={{ position: "absolute", right: -60, top: -70, opacity: 0.85 }} />
        <img src={dotsB} width={320} height={260} alt="" style={{ position: "absolute", left: -90, bottom: -90, opacity: 0.7 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: wide ? 64 : 84 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              {photo ? (
                <img src={photo} alt="" width={60} height={60} style={{ width: 60, height: 60, borderRadius: 30 }} />
              ) : (
                <div style={{ width: 60, height: 60, borderRadius: 30, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 26, fontWeight: 500, background: `linear-gradient(135deg, hsl(${hue} 55% 45%), hsl(${(hue + 60) % 360} 55% 28%))` }}>{avatarInitial(claim.handle)}</div>
              )}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 30, fontWeight: 500, letterSpacing: -0.8 }}>{who}</span>
                <span style={{ fontSize: 22, color: "#5F6265" }}>{xProfile.name && !demo ? `@${claim.handle} said` : "said"}</span>
              </div>
              {demo && <span style={{ fontSize: 18, color: "#8A5A06", border: "2px solid rgba(218,160,56,0.6)", background: "#FDF3DF", padding: "4px 12px", borderRadius: 8, letterSpacing: 3 }}>DEMO</span>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 38, fontWeight: 600, letterSpacing: -1.8 }}>{MARK(46)}claim</div>
          </div>
          <div style={{ display: "flex", fontFamily: "Instrument Serif", fontSize: Math.round(textSize * 1.18), fontWeight: 400, letterSpacing: -1, lineHeight: 1.02, color: dim ? "#8C8A84" : "#0B0A07", textDecoration: dim ? "line-through" : "none" }}>
            <span style={{ fontFamily: "Instrument Serif", fontStyle: "italic", color: "#DAA038", marginRight: 4 }}>“</span>
            {claim.text}
            <span style={{ fontFamily: "Instrument Serif", fontStyle: "italic", color: "#DAA038", marginLeft: 4 }}>”</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {showBar && (
              <div style={{ display: "flex", width: "100%", height: 12, borderRadius: 6, overflow: "hidden", background: "#F3ECE1" }}>
                <div style={{ width: `${backPct}%`, background: "#5A7015" }} />
                <div style={{ width: `${fadePct}%`, background: "#C2543A" }} />
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 48, fontWeight: 400, letterSpacing: -1.6 }}>{fmtUsdc(claim.stake)} dUSDC</span>
                <span style={{ fontSize: 22, color: "#5F6265" }}>{claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded by ${claim.faders}` : "author's stake"} · {claim.price ? `Pyth ${claim.price.pair} · ` : ""}{CLUSTER}</span>
              </div>
              <div style={{ display: "flex", background: s.bg, color: s.fg, fontSize: 28, fontWeight: 500, padding: "12px 26px", borderRadius: 999 }}>{s.text}</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { width: w, height: h, fonts: fontData.length ? fontData : undefined, headers: { "cache-control": "public, max-age=30" } },
  );
}
