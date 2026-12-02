// Pure helpers for getting from "a post somewhere" to a prefilled claim without copy-paste:
// the Web Share Target (/share), and the /x/<x.com path> mirror. No server-only imports, so tests and client code can use it.

const HOSTS = "(?:www\\.|mobile\\.)?(?:x|twitter|fxtwitter|vxtwitter|fixupx|fixvx)\\.com";
const POST = new RegExp(`https?:/+${HOSTS}/([A-Za-z0-9_]{1,15})(?:/web)?/status(?:es)?/(\\d{5,25})`, "i");
const SHORT = /https?:\/\/t\.co\/[A-Za-z0-9]+/i;
const RESERVED = new Set(["i", "home", "explore", "search", "notifications", "messages", "settings", "intent", "share", "hashtag", "compose", "login", "signup", "tos", "privacy", "about"]);

/** First X post link inside any of the given strings (a shared `url`, a `text` that ends with a link, a title). */
export function findPostUrl(...inputs: (string | null | undefined)[]): string | null {
  for (const s of inputs) {
    const m = s?.match(POST);
    if (m) return `https://x.com/${m[1]}/status/${m[2]}`;
  }
  return null;
}

/** First t.co short link, which the X app sometimes shares instead of the full post URL. */
export function findShortLink(...inputs: (string | null | undefined)[]): string | null {
  for (const s of inputs) {
    const m = s?.match(SHORT);
    if (m) return m[0];
  }
  return null;
}

export type Mirror = { kind: "post"; url: string } | { kind: "profile"; handle: string } | null;

/** Map a path under /x/ (the same path x.com uses) to a post or a profile. Extra segments, queries and a pasted full URL are fine. */
export function mirrorToPost(segments: string[], search = ""): Mirror {
  const joined = segments.map((s) => { try { return decodeURIComponent(s); } catch { return s; } }).join("/");
  const post = findPostUrl(joined, `https://x.com/${joined.replace(/^\/+/, "")}`, search);
  if (post) return { kind: "post", url: post };
  const first = joined.replace(/^https?:\/+[^/]+\/?/i, "").split("/")[0] ?? "";
  const h = first.replace(/^@/, "");
  if (/^[A-Za-z0-9_]{1,15}$/.test(h) && !RESERVED.has(h.toLowerCase())) return { kind: "profile", handle: h };
  return null;
}

/** Where the form should go for a prefilled claim. */
export function newClaimPath(opts: { url?: string | null; text?: string | null }) {
  const q = new URLSearchParams();
  if (opts.url) q.set("u", opts.url);
  else if (opts.text) q.set("t", opts.text.slice(0, 600));
  const s = q.toString();
  return s ? `/new?${s}` : "/new";
}
