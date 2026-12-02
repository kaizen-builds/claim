// Fine hairlines that drift like a live price chart and, once per cycle, snap onto one straight "settled" line.
// Shared by the hero canvas and the static decorations in share cards and the profile banner.

export const CYCLE = 12; // seconds

/** 0 = fully flowing, 1 = every line settled on one level. */
export function spreadAt(t: number): number {
  const c = t % CYCLE;
  if (c < 6.2) return 1;
  if (c < 7.4) { const k = (c - 6.2) / 1.2; return Math.pow(1 - k, 3); }
  if (c < 10) return 0;
  const k = (c - 10) / 2;
  return Math.pow(Math.min(1, k), 2.2);
}

/** y of line `i` of `n` at horizontal position x (0..w). */
export function lineY(i: number, n: number, x: number, w: number, h: number, t: number, spread: number, settleY: number): number {
  const base = (i + 0.5) / n;
  const u = x / w;
  const shared = 0.62 * Math.sin(u * 5.2 + t * 0.55) + 0.38 * Math.sin(u * 13 - t * 0.9 + 1.7) + 0.18 * Math.sin(u * 31 + t * 1.6);
  const own = Math.sin(u * 7.5 + i * 0.83 + t * 0.35) * 0.5 + Math.sin(u * 19 - i * 1.9 - t * 0.7) * 0.22;
  const drift = (base - 0.5) * h * 0.95 + h * 0.5;
  const amp = h * 0.075 * (0.55 + 0.9 * Math.abs(base - 0.5) * 2);
  const free = drift + amp * (shared * 1.15 + own);
  return settleY + (free - settleY) * spread;
}

/** Static SVG (data URI) of the field, for places that can't run the canvas. */
export function lineFieldDataUri(w: number, h: number, n = 22, t = 3.2, spread = 1, color = "#0C0D14", accent = "#2340C8", alpha = 0.2): string {
  const settleY = h * 0.82;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">`;
  for (let i = 0; i < n; i++) {
    let d = "";
    for (let x = 0; x <= w; x += 8) d += `${x ? "L" : "M"}${x} ${lineY(i, n, x, w, h, t, spread, settleY).toFixed(1)} `;
    const hot = i % 7 === 3;
    s += `<path d="${d}" stroke="${hot ? accent : color}" stroke-opacity="${hot ? 0.5 : alpha}" stroke-width="${hot ? 1.2 : 1}"/>`;
  }
  s += "</svg>";
  return `data:image/svg+xml;base64,${Buffer.from(s).toString("base64")}`;
}
