import test from "node:test";
import assert from "node:assert/strict";
import {
  parseWritingFeed,
  loadPublicWriting,
  WRITING_SOURCE,
} from "../public-writing.mjs";
import { writingPage } from "../participation-pages.mjs";
const item = (
  title = "A public reflection",
  date = "Mon, 28 Dec 2026 00:13:51 GMT",
) =>
  `<item><title><![CDATA[${title}]]></title><link>https://2eu3en.substack.com/p/test-reflection</link><pubDate>${date}</pubDate><description><![CDATA[A publisher subtitle.]]></description><content:encoded><![CDATA[An authored link <a href="https://realitymechanics.nz/atlas/third.learning">Learning</a> and a literal </item> inside CDATA.]]></content:encoded></item>`;
const feed = (body) =>
  `<?xml version="1.0"?><rss xmlns:content="test"><channel>${body}</channel></rss>`;
const ok = (xml) =>
  new Response(xml, { headers: { "content-type": "application/rss+xml" } });
function cache() {
  const data = new Map();
  return {
    async match(key) {
      return data.get(key.url)?.clone();
    },
    async put(key, value) {
      data.set(key.url, value.clone());
    },
  };
}

test("RSS metadata preserves original dates, links and authored-reference provenance without copying articles", () => {
  const posts = parseWritingFeed(feed(item()), { "third.learning": {} });
  assert.equal(posts.length, 1);
  const post = posts[0];
  assert.equal(post.url, "https://2eu3en.substack.com/p/test-reflection");
  assert.equal(post.published, "2026-12-28T00:13:51.000Z");
  assert.equal(post.authoredReferences[0].kind, "authored-reference");
  assert.equal(post.authoredReferences[0].sourceUrl, post.url);
  assert.equal("content" in post, false);
  assert.equal("body" in post, false);
  assert.match(
    writingPage({
      state: "current",
      retrievedAt: post.published,
      items: posts,
    }),
    /Suggested relevance from a title search/,
  );
});

test("unresolved authored targets remain unresolved instead of gaining guessed replacements", () => {
  const post = parseWritingFeed(feed(item()), {})[0];
  assert.deepEqual(post.authoredReferences, []);
  assert.equal(post.unresolvedReferences[0].id, "third.learning");
});

test("RSS rejects DTDs, malformed nesting, unbounded bodies and external publication URLs", () => {
  assert.throws(
    () =>
      parseWritingFeed(
        '<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///private">]>' + feed(item()),
      ),
    /unsupported/,
  );
  assert.throws(() => parseWritingFeed("<rss><channel></rss>"), /malformed/);
  assert.throws(() => parseWritingFeed("x".repeat(600001)), /unsupported/);
  assert.throws(
    () =>
      parseWritingFeed(
        feed(
          item().replace(
            "https://2eu3en.substack.com/p/test-reflection",
            "https://example.invalid/p/test",
          ),
        ),
      ),
    /invalid_publication_metadata/,
  );
});

test("feed cache refreshes new writing, bounds retry frequency, and labels last-good fallback", async () => {
  const saved = cache(),
    now = Date.parse("2026-12-28T12:00:00Z");
  let requests = 0;
  const fetcher = async (url) => {
    requests++;
    assert.equal(url, WRITING_SOURCE.feed);
    return ok(
      feed(item(requests === 1 ? "First publication" : "New publication")),
    );
  };
  const first = await loadPublicWriting({ cache: saved, fetcher, now });
  assert.equal(first.state, "current");
  await loadPublicWriting({ cache: saved, fetcher, now: now + 1000 });
  assert.equal(requests, 1);
  const refreshed = await loadPublicWriting({
    cache: saved,
    fetcher,
    now: now + 16 * 60000,
  });
  assert.equal(refreshed.items[0].title, "New publication");
  let failures = 0;
  const offline = async () => {
    failures++;
    throw new Error("offline");
  };
  const stale = await loadPublicWriting({
    cache: saved,
    fetcher: offline,
    now: now + 32 * 60000,
  });
  assert.equal(stale.state, "stale");
  assert.equal(stale.items[0].title, "New publication");
  await loadPublicWriting({
    cache: saved,
    fetcher: offline,
    now: now + 33 * 60000,
  });
  assert.equal(failures, 1);
  const expired = await loadPublicWriting({
    cache: saved,
    fetcher: offline,
    now: now + 8 * 86400000,
  });
  assert.equal(expired.state, "unavailable");
  assert.deepEqual(expired.items, []);
});

test("cold outage, bad response, oversized response and cache failure retain the original archive path", async () => {
  for (const fetcher of [
    async () => {
      throw new Error("offline");
    },
    async () => new Response("down", { status: 503 }),
    async () =>
      new Response("too large", { headers: { "content-length": "9999999" } }),
    async () => ok("<rss><bad>"),
  ]) {
    const record = await loadPublicWriting({ fetcher });
    assert.equal(record.state, "unavailable");
    assert.match(writingPage(record), /https:\/\/2eu3en.substack.com\/archive/);
  }
  const brokenCache = {
    async match() {
      throw new Error("evicted");
    },
    async put() {
      throw new Error("unavailable");
    },
  };
  const result = await loadPublicWriting({
    cache: brokenCache,
    fetcher: async () => ok(feed(item())),
  });
  assert.equal(result.state, "current");
});
