import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDemoHandle } from "@/lib/solana";
import {
  isXHandle,
  normalizeHandle,
  parseOgTitle,
  upgradeProfileImage,
  type XProfile,
} from "@/lib/xProfile";

export type { XProfile };

const TTL_MS = 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 6 * 60 * 60 * 1000;
const mem = new Map<string, { at: number; ttl: number; data: XProfile }>();
let fileLoaded = false;
let writeQueue: Promise<void> = Promise.resolve();

function empty(handle: string): XProfile {
  return { handle, name: null, image: null, verified: false };
}

function cachePath(): string {
  return process.env.X_PROFILE_CACHE_PATH || path.join(process.cwd(), ".x-profile-cache.json");
}

async function loadFile() {
  if (fileLoaded) return;
  fileLoaded = true;
  try {
    const raw = JSON.parse(await readFile(/*turbopackIgnore: true*/ cachePath(), "utf8")) as Record<string, { at: number; ttl?: number; data: XProfile }>;
    const now = Date.now();
    for (const [k, v] of Object.entries(raw)) {
      const ttl = v.ttl ?? TTL_MS;
      if (v?.data && now - v.at < ttl) mem.set(k, { at: v.at, ttl, data: v.data });
    }
  } catch {
    // missing or unreadable cache is fine
  }
}

function persist() {
  const snapshot: Record<string, { at: number; ttl: number; data: XProfile }> = {};
  for (const [k, v] of mem) snapshot[k] = v;
  writeQueue = writeQueue.then(async () => {
    try {
      const p = cachePath();
      await mkdir(/*turbopackIgnore: true*/ path.dirname(p), { recursive: true });
      await writeFile(/*turbopackIgnore: true*/ p, JSON.stringify(snapshot), "utf8");
    } catch {
      // /tmp or a read-only cwd shouldn't break lookups
    }
  });
}

function takeCached(handle: string): XProfile | null {
  const hit = mem.get(handle);
  if (!hit) return null;
  if (Date.now() - hit.at > hit.ttl) {
    mem.delete(handle);
    return null;
  }
  return hit.data;
}

function store(handle: string, data: XProfile, found: boolean) {
  mem.set(handle, { at: Date.now(), ttl: found ? TTL_MS : MISS_TTL_MS, data });
  persist();
}

function bearer(): string | null {
  const t = process.env.X_BEARER_TOKEN?.trim();
  return t ? t : null;
}

async function fetchOk(url: string, init: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = 8000, ...rest } = init;
  return fetch(url, { ...rest, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
}

async function fromXApi(handle: string): Promise<XProfile | null> {
  const token = bearer();
  if (!token) return null;
  try {
    const url = `https://api.x.com/2/users/by/username/${encodeURIComponent(handle)}?user.fields=name,profile_image_url,verified,verified_type`;
    const res = await fetchOk(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { name?: string; username?: string; profile_image_url?: string; verified?: boolean; verified_type?: string };
    };
    const d = json.data;
    if (!d) return null;
    return {
      handle,
      name: d.name?.trim() || null,
      image: d.profile_image_url ? upgradeProfileImage(d.profile_image_url) : null,
      verified: Boolean(d.verified || (d.verified_type && d.verified_type !== "none")),
    };
  } catch {
    return null;
  }
}

async function fromOg(handle: string): Promise<Partial<XProfile> | null> {
  try {
    const res = await fetchOk(`https://x.com/${encodeURIComponent(handle)}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const title = html.match(/property="og:title"\s+content="([^"]+)"/i)?.[1]
      ?? html.match(/content="([^"]+)"\s+property="og:title"/i)?.[1]
      ?? "";
    const image = html.match(/property="og:image(?::secure_url)?"\s+content="(https:\/\/pbs\.twimg\.com\/profile_images\/[^"]+)"/i)?.[1]
      ?? html.match(/content="(https:\/\/pbs\.twimg\.com\/profile_images\/[^"]+)"\s+property="og:image/i)?.[1]
      ?? null;
    const name = title ? parseOgTitle(title, handle) : null;
    if (!name && !image) return null;
    return { name, image: image ? upgradeProfileImage(image) : null };
  } catch {
    return null;
  }
}

async function fromUnavatar(handle: string): Promise<string | null> {
  const url = `https://unavatar.io/x/${encodeURIComponent(handle)}?fallback=false`;
  try {
    const res = await fetchOk(url, { method: "HEAD", timeoutMs: 6000 });
    if (res.ok) return `https://unavatar.io/x/${encodeURIComponent(handle)}`;
    // some hosts don't honour HEAD
    if (res.status === 405 || res.status === 501) {
      const get = await fetchOk(url, { timeoutMs: 6000 });
      if (get.ok) return `https://unavatar.io/x/${encodeURIComponent(handle)}`;
    }
    return null;
  } catch {
    try {
      const get = await fetchOk(url, { timeoutMs: 6000 });
      return get.ok ? `https://unavatar.io/x/${encodeURIComponent(handle)}` : null;
    } catch {
      return null;
    }
  }
}

async function lookup(handle: string): Promise<XProfile> {
  const api = await fromXApi(handle);
  if (api?.name || api?.image) return api;

  const og = await fromOg(handle);
  const image = og?.image || (await fromUnavatar(handle));
  const name = og?.name ?? api?.name ?? null;
  return { handle, name, image, verified: api?.verified ?? false };
}

/** Resolve one handle. Demo handles never hit the network and never map to a real person. */
export async function resolveXProfile(raw: string): Promise<XProfile> {
  const handle = normalizeHandle(raw);
  if (!handle || isDemoHandle(handle) || !isXHandle(handle)) return empty(handle || raw);
  await loadFile();
  const cached = takeCached(handle);
  if (cached) return cached;
  const data = await lookup(handle);
  store(handle, data, Boolean(data.name || data.image));
  return data;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) || 1 }, worker));
  return out;
}

/** Batch resolve, returning a serializable map keyed by lowercase handle. */
export async function resolveXProfiles(raws: string[]): Promise<Record<string, XProfile>> {
  const unique = [...new Set(raws.map(normalizeHandle).filter(Boolean))];
  const rows = await mapLimit(unique, 4, resolveXProfile);
  const out: Record<string, XProfile> = {};
  unique.forEach((h, i) => {
    out[h] = rows[i];
  });
  return out;
}

/** Fetch a profile image as a data URI for OG/Blink cards. Returns null if it can't be loaded. */
export async function embedProfileImage(url: string): Promise<string | null> {
  try {
    const res = await fetchOk(url, { timeoutMs: 8000 });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 32 || buf.byteLength > 1_500_000) return null;
    const ct = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
    if (!ct.startsWith("image/")) return null;
    return `data:${ct};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}
