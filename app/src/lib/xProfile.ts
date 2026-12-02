/** Public X profile fields we show in the UI. Never includes tokens or raw API payloads. */
export type XProfile = {
  handle: string;
  name: string | null;
  image: string | null;
  verified: boolean;
};

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

/** X allows 1–15 letters, numbers, or underscores. */
export function isXHandle(handle: string): boolean {
  return /^[a-z0-9_]{1,15}$/i.test(handle);
}

/** Parse "Solana (@solana) on X" / "Solana (@solana) / X" from a public profile title. */
export function parseOgTitle(title: string, handle: string): string | null {
  const t = title.trim();
  const re = new RegExp(`^(.*)\\s\\(@${handle}\\)`, "i");
  const m = t.match(re);
  if (!m) return null;
  const name = m[1].trim();
  return name || null;
}

export function avatarHue(handle: string): number {
  let h = 0;
  for (const ch of handle) h = (h * 31 + ch.charCodeAt(0)) % 360;
  // keep generated avatars inside the cool end of the palette (blue to violet, plus a few slate teals)
  return 200 + (h % 100);
}

export function avatarInitial(handle: string): string {
  return (handle.replace(/^demo_/, "")[0] ?? "?").toUpperCase();
}

/** Prefer a 400px X CDN crop when the URL is a sized profile image. */
export function upgradeProfileImage(url: string): string {
  return url.replace(/_(normal|bigger|mini|reasonably_small|200x200)\.(jpg|jpeg|png|webp)(\?.*)?$/i, "_400x400.$2$3");
}
