// Reads a public X post without API keys: the embed syndication endpoint
// first, then oEmbed. Either can stop working at any time, so callers fall back
// to text the user pasted.
export type Post = { id: string; url: string; text: string; handle: string; name: string; createdAt: string | null };

export function parsePostUrl(input: string) {
  const m = input.trim().match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{5,25})/);
  return m ? { handle: m[1], id: m[2], url: `https://x.com/${m[1]}/status/${m[2]}` } : null;
}

const token = (id: string) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");

function decodeEntities(s: string) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

/** Drop the leading @replies X prepends to reply text. */
function stripReplyPrefix(text: string, range?: [number, number]) {
  if (range) return Array.from(text).slice(range[0], range[1]).join("");
  return text.replace(/^(@\w{1,15}\s+)+/, "");
}

export async function fetchPost(url: string): Promise<Post | null> {
  const p = parsePostUrl(url);
  if (!p) return null;
  try {
    const r = await fetch(`https://cdn.syndication.twimg.com/tweet-result?id=${p.id}&token=${token(p.id)}&lang=en`, { signal: AbortSignal.timeout(6000) });
    if (r.ok) {
      const j = await r.json();
      if (j?.text) {
        const text = decodeEntities(stripReplyPrefix(j.text, j.display_text_range)).replace(/\s*https:\/\/t\.co\/\w+$/, "").trim();
        const handle = j.user?.screen_name ?? p.handle;
        return { id: p.id, url: `https://x.com/${handle}/status/${p.id}`, text, handle, name: j.user?.name ?? handle, createdAt: j.created_at ?? null };
      }
    }
  } catch {}
  try {
    const r = await fetch(`https://publish.twitter.com/oembed?omit_script=1&url=${encodeURIComponent(p.url)}`, { signal: AbortSignal.timeout(6000) });
    if (r.ok) {
      const j = await r.json();
      const para = String(j.html ?? "").match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
      const text = decodeEntities(para.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")).replace(/\s*pic\.twitter\.com\/\w+$/, "").trim();
      const handle = String(j.author_url ?? "").split("/").pop() || p.handle;
      if (text) return { id: p.id, url: p.url, text: stripReplyPrefix(text), handle, name: j.author_name ?? handle, createdAt: null };
    }
  } catch {}
  return null;
}

/** A tweet as the free embed endpoint returns it, with the reply/quote links the bot needs. */
export type RawTweet = { post: Post; replyToId: string | null; quotedId: string | null; mentions: string[] };

export async function fetchTweetRaw(url: string): Promise<RawTweet | null> {
  const p = parsePostUrl(url);
  if (!p) return null;
  try {
    const r = await fetch(`https://cdn.syndication.twimg.com/tweet-result?id=${p.id}&token=${token(p.id)}&lang=en`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const j = await r.json();
    if (!j?.text) return null;
    const handle = j.user?.screen_name ?? p.handle;
    const text = decodeEntities(stripReplyPrefix(j.text, j.display_text_range)).replace(/\s*https:\/\/t\.co\/\w+$/, "").trim();
    return {
      post: { id: p.id, url: `https://x.com/${handle}/status/${p.id}`, text, handle, name: j.user?.name ?? handle, createdAt: j.created_at ?? null },
      replyToId: j.in_reply_to_status_id_str ?? j.parent?.id_str ?? null,
      quotedId: j.quoted_tweet?.id_str ?? null,
      mentions: (j.entities?.user_mentions ?? []).map((m: { screen_name: string }) => String(m.screen_name).toLowerCase()),
    };
  } catch {
    return null;
  }
}
