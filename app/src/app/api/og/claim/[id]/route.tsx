// Claim card image: used as the Blink icon and as the shareable receipt.
/* eslint-disable @next/next/no-img-element -- ImageResponse renders plain img tags */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { lineFieldDataUri } from "@/components/lineField";
import { MARK_PATH } from "@/components/Logo";
import { chainNow, getClaim, listClaims } from "@/lib/server/chain";
import { getMarket } from "@/lib/server/market";
import { pct, stateOf } from "@/lib/market";
import { CLUSTER, fmtUsdc, isDemoHandle } from "@/lib/solana";
import { embedProfileImage, resolveXProfile } from "@/lib/server/xProfile";
import { avatarHue, avatarInitial } from "@/lib/xProfile";
import { phaseOf, repLine, repOf, stanceOf, type Phase } from "@/lib/view";

const stamp: Record<Phase, { text: string; fg: string; bg: string }> = {
  waiting: { text: "Unclaimed", fg: "#4A5068", bg: "#ECEEF7" },
  lapsed: { text: "Wouldn't back it", fg: "#A32A13", bg: "#FDE5DE" },
  unbacked: { text: "Wouldn't back it", fg: "#A32A13", bg: "#FDE5DE" },
  backed: { text: "Backed", fg: "#1B33A6", bg: "#E3E9FB" },
  settling: { text: "Awaiting result", fg: "#2B2E3B", bg: "#EFEBE2" },
  right: { text: "Backed and right", fg: "#1B33A6", bg: "#E3E9FB" },
  wrong: { text: "Backed and wrong", fg: "#5B6070", bg: "#EFEBE2" },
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
      <linearGradient id="og" x1="10" y1="56" x2="54" y2="8" gradientUnits="userSpaceOnUse">
        <stop stopColor="#1B1E2B" />
        <stop offset="1" stopColor="#3A4052" />
      </linearGradient>
    </defs>
    <path d={MARK_PATH} fill="url(#og)" />
  </svg>
);

export async function GET(req: Request, ctx: RouteContext<"/api/og/claim/[id]">) {
  const { id } = await ctx.params;
  const claim = /^\d+$/.test(id) ? await getClaim(Number(id)) : null;
  if (!claim) return new Response("not found", { status: 404 });
  const [now, xProfile, fontData, all, market] = await Promise.all([
    chainNow(), resolveXProfile(claim.handle), loadFonts().catch(() => []), listClaims().catch(() => []), getMarket(claim.id).catch(() => null),
  ]);
  const rep = repLine(repOf(all, claim.handle, now));
  const odds = market ? stateOf(market, now).price : null;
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
  const stance = stanceOf(claim);
  const backPct = odds === null ? stance.backPct : Math.round(odds * 100);
  const fadePct = 100 - backPct;
  const lines = lineFieldDataUri(w, h, wide ? 14 : 16, 3.2, 1, "#0C0D14", "#2340C8", 0.1);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#F6F2EA", fontFamily: "Inter Tight", color: "#0C0D14" }}>
        <img src={lines} width={w} height={h} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: wide ? 64 : 84 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              {photo ? (
                <img src={photo} alt="" width={60} height={60} style={{ width: 60, height: 60, borderRadius: 30 }} />
              ) : (
                <div style={{ width: 60, height: 60, borderRadius: 30, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 26, fontWeight: 500, background: `linear-gradient(135deg, hsl(${hue} 55% 46%), hsl(${(hue + 30) % 360} 55% 28%))` }}>{avatarInitial(claim.handle)}</div>
              )}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: 30, fontWeight: 500, letterSpacing: -0.8 }}>{who}</span>
                <span style={{ fontSize: 22, color: "#5B6070" }}>{xProfile.name && !demo ? `@${claim.handle} · ` : ""}{rep}</span>
              </div>
              {demo && <span style={{ fontSize: 18, color: "#4A5068", border: "2px solid rgba(154,161,181,0.7)", background: "#ECEEF7", padding: "4px 12px", borderRadius: 8, letterSpacing: 3 }}>DEMO</span>}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 38, fontWeight: 600, letterSpacing: -1.8 }}>{MARK(46)}claim</div>
          </div>
          <div style={{ display: "flex", fontFamily: "Instrument Serif", fontSize: Math.round(textSize * 1.18), fontWeight: 400, letterSpacing: -1, lineHeight: 1.02, color: dim ? "#8C8A84" : "#0C0D14", textDecoration: dim ? "line-through" : "none" }}>
            <span style={{ fontFamily: "Instrument Serif", fontStyle: "italic", color: "#2340C8", marginRight: 4 }}>“</span>
            {claim.text}
            <span style={{ fontFamily: "Instrument Serif", fontStyle: "italic", color: "#2340C8", marginLeft: 4 }}>”</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {showBar && (
              <div style={{ display: "flex", width: "100%", height: 12, borderRadius: 6, overflow: "hidden", background: "#EFEBE2" }}>
                <div style={{ width: `${backPct}%`, background: "#2340C8" }} />
                <div style={{ width: `${fadePct}%`, background: "#D9381E" }} />
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <span style={{ fontSize: 48, fontWeight: 400, letterSpacing: -1.6 }}>{fmtUsdc(claim.stake)} dUSDC</span>
                <span style={{ fontSize: 22, color: "#5B6070" }}>{odds !== null ? `market ${pct(odds)} right / ${pct(1 - odds)} wrong` : claim.fadeTotal > 0 ? `${fmtUsdc(claim.fadeTotal)} faded by ${claim.faders}` : "author's stake"} · {claim.price ? `Pyth ${claim.price.pair} · ` : ""}{CLUSTER}</span>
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
