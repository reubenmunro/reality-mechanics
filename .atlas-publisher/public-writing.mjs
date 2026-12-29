// Substack supplies publication metadata. Nothing here enters the Canonical Graph or D1.
export const WRITING_SOURCE = Object.freeze({
  publication: "https://2eu3en.substack.com",
  archive: "https://2eu3en.substack.com/archive",
  feed: "https://2eu3en.substack.com/feed",
});
const MAX_BYTES = 600_000,
  FRESH_MS = 15 * 60 * 1000,
  RETRY_MS = 5 * 60 * 1000,
  STALE_MS = 7 * 24 * 60 * 60 * 1000;

function decode(value) {
  return String(value || "").replace(
    /&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/gi,
    (all, key) => {
      const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
      if (named[key.toLowerCase()]) return named[key.toLowerCase()];
      const number =
        key[1]?.toLowerCase() === "x"
          ? parseInt(key.slice(2), 16)
          : Number(key.slice(1));
      return number > 0 &&
        number <= 0x10ffff &&
        !(number >= 0xd800 && number <= 0xdfff)
        ? String.fromCodePoint(number)
        : "�";
    },
  );
}
const plain = (value, max = 300) =>
  decode(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
function postUrl(value) {
  try {
    const url = new URL(value);
    return url.origin === WRITING_SOURCE.publication &&
      url.pathname.startsWith("/p/")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** Bounded RSS subset parser: no DTDs/entities, no HTML rendering, no article copying. */
export function parseWritingFeed(xml, canonicalIndex = {}) {
  if (
    new TextEncoder().encode(xml).length > MAX_BYTES ||
    /<!DOCTYPE|<!ENTITY/i.test(xml)
  )
    throw new Error("unsupported_feed");
  const stack = [],
    items = [];
  let item = null,
    itemDepth = 0,
    field = null,
    fieldDepth = 0,
    content = "",
    lastEnd = 0;
  const tokens =
    /<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<\/?[A-Za-z_][\w:.-]*(?:\s[^<>]*?)?\s*\/?>|[^<]+/g;
  for (const match of xml.matchAll(tokens)) {
    if (match.index !== lastEnd) throw new Error("malformed_feed");
    const token = match[0];
    lastEnd = match.index + token.length;
    if (token.startsWith("<!--") || token.startsWith("<?")) continue;
    if (token.startsWith("<![CDATA[")) {
      if (field) content += token.slice(9, -3);
      continue;
    }
    if (token.startsWith("</")) {
      const tag = token.slice(2, -1).trim();
      if (stack.at(-1) !== tag) throw new Error("malformed_feed");
      if (field && stack.length === fieldDepth) {
        item[field] = (item[field] || "") + content;
        field = null;
        content = "";
      }
      if (tag === "item" && stack.length === itemDepth) {
        items.push(item);
        item = null;
        if (items.length > 100) throw new Error("too_many_items");
      }
      stack.pop();
      continue;
    }
    if (token.startsWith("<")) {
      const tag = token.match(/^<([\w:.-]+)/)[1];
      if (token.endsWith("/>")) continue;
      stack.push(tag);
      if (tag === "item" && stack.at(-2) === "channel") {
        item = {};
        itemDepth = stack.length;
      } else if (item && stack.length === itemDepth + 1) {
        field = tag;
        fieldDepth = stack.length;
        content = "";
      }
      continue;
    }
    if (field) content += decode(token);
  }
  if (stack.length || lastEnd !== xml.length || !/<rss[\s>]/.test(xml))
    throw new Error("malformed_feed");
  const byUrl = new Map();
  for (const raw of items) {
    const url = postUrl(decode(raw.link || "").trim()),
      timestamp = Date.parse(raw.pubDate || "");
    if (!url || !raw.title || !Number.isFinite(timestamp)) continue;
    const references = [],
      unresolved = [];
    for (const match of String(raw["content:encoded"] || "").matchAll(
      /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi,
    )) {
      try {
        const href = new URL(decode(match[1]));
        if (
          href.origin !== "https://realitymechanics.nz" ||
          !href.pathname.startsWith("/atlas/")
        )
          continue;
        const id = decodeURIComponent(href.pathname.slice("/atlas/".length));
        const record = {
          id,
          url: href.href,
          kind: "authored-reference",
          sourceUrl: url,
        };
        (canonicalIndex[id] ? references : unresolved).push(record);
      } catch {}
    }
    byUrl.set(url, {
      title: plain(raw.title, 250),
      url,
      published: new Date(timestamp).toISOString(),
      publishedOriginal: raw.pubDate,
      description: plain(raw.description, 300),
      author: plain(raw["dc:creator"], 120),
      kind: "public-writing",
      classification:
        "Unclassified public writing; not canonical Atlas material",
      authoredReferences: [
        ...new Map(references.map((ref) => [ref.id, ref])).values(),
      ],
      unresolvedReferences: unresolved,
    });
  }
  if (items.length && !byUrl.size)
    throw new Error("invalid_publication_metadata");
  return [...byUrl.values()]
    .sort((a, b) => b.published.localeCompare(a.published))
    .slice(0, 100);
}

async function readBounded(response) {
  if (Number(response.headers.get("content-length")) > MAX_BYTES)
    throw new Error("feed_too_large");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("empty_feed");
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error("feed_too_large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/** Cache is a best-effort last-good copy, not a permanent publication archive. */
export async function loadPublicWriting({
  cache,
  fetcher = fetch,
  now = Date.now(),
  canonicalIndex = {},
  sourceHash = "unspecified",
  context,
} = {}) {
  const key = new Request(
    "https://realitymechanics.nz/__participation_cache/writing-v1/" +
      encodeURIComponent(sourceHash),
  );
  let saved = null;
  try {
    const response = await cache?.match(key);
    if (response) saved = await response.json();
  } catch {}
  if (saved?.nextCheckAt > now) return { ...saved, source: WRITING_SOURCE };
  let record;
  try {
    const response = await fetcher(WRITING_SOURCE.feed, {
      headers: { Accept: "application/rss+xml, application/xml" },
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) throw new Error("feed_unavailable");
    const items = parseWritingFeed(await readBounded(response), canonicalIndex);
    record = {
      state: "current",
      retrievedAt: new Date(now).toISOString(),
      nextCheckAt: now + FRESH_MS,
      items,
      source: WRITING_SOURCE,
      checkedAgainst: sourceHash,
    };
  } catch {
    const usable =
      saved?.retrievedAt && now - Date.parse(saved.retrievedAt) <= STALE_MS;
    record = {
      state: usable ? "stale" : "unavailable",
      retrievedAt: usable ? saved.retrievedAt : null,
      nextCheckAt: now + RETRY_MS,
      items: usable ? saved.items : [],
      source: WRITING_SOURCE,
      checkedAgainst: sourceHash,
    };
  }
  if (cache) {
    const task = Promise.resolve()
      .then(() =>
        cache.put(
          key,
          new Response(JSON.stringify(record), {
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "public, max-age=604800",
            },
          }),
        ),
      )
      .catch(() => {});
    if (context?.waitUntil) context.waitUntil(task);
    else await task;
  }
  return record;
}
