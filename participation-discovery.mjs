/** Non-canonical vocabulary hints. These suggest searches, never Atlas identities or edges. */
export const DISCOVERY_HINTS = Object.freeze([
  {
    words: ["architecture", "architect", "building", "buildings", "renovation"],
    terms: ["architecture"],
    scopes: ["Architecture"],
  },
  {
    words: [
      "education",
      "student",
      "students",
      "teacher",
      "classroom",
      "learners",
    ],
    terms: ["learning", "teaching"],
    scopes: ["Teaching"],
  },
  {
    words: ["biology", "biological", "organism", "living", "cells"],
    terms: ["life", "alive"],
    scopes: ["Life", "Body"],
  },
  {
    words: ["ai", "chatbot", "hallucination", "artificial intelligence"],
    terms: ["ai"],
    scopes: ["AI"],
  },
]);

/** Kept self-contained so the browser and MCP execute the same retrieval code. */
export function createDiscoveryRuntime(hints = []) {
  const stop = new Set(
    "a an and are as at be been being but by can could did do does for from has have how i if in into is it its me my of on or our should so than that the their them then there these they this those through to us use was we were what when where which while who why will with without would you your".split(
      " ",
    ),
  );
  const normal = (value) =>
    String(value ?? "")
      .normalize("NFKC")
      .toLocaleLowerCase("en")
      .trim();
  const words = (value) => normal(value).match(/[\p{L}\p{N}]+/gu) || [];
  function stem(value) {
    if (value.endsWith("ied") && value.length > 4)
      return value.slice(0, -3) + "y";
    if (value.endsWith("ies") && value.length > 4)
      return value.slice(0, -3) + "y";
    if (value.endsWith("ing") && value.length > 5) value = value.slice(0, -3);
    else if (value.endsWith("ed") && value.length > 4)
      value = value.slice(0, -2);
    if (value.endsWith("s") && !value.endsWith("ss") && value.length > 4)
      value = value.slice(0, -1);
    return value;
  }
  const tokens = (value) => [
    ...new Set(
      words(value).filter((word) => word.length > 1 && !stop.has(word)),
    ),
  ];
  function matches(left, right) {
    left = stem(left);
    right = stem(right);
    return (
      left === right ||
      (Math.min(left.length, right.length) >= 4 &&
        (left.startsWith(right) || right.startsWith(left)))
    );
  }
  function scopeFor(entry) {
    return (
      entry.scope ||
      String(entry.sourcePath || entry.source_path || "").match(
        /\/(?:Fields|Domains)\/([^/]+)\//,
      )?.[1] ||
      null
    );
  }
  function prepare(entries) {
    return entries.map((entry) => {
      let aliases = entry.aliases || [];
      if (typeof aliases === "string") {
        try {
          aliases = JSON.parse(aliases);
        } catch {
          aliases = [];
        }
      }
      const text = String(
        entry.text || entry.plain_text || entry.excerpt || "",
      );
      return {
        entry,
        aliases,
        text,
        title: normal(entry.title),
        titleWords: words(entry.title),
        bodyWords: new Set(words(text)),
        scope: scopeFor(entry),
      };
    });
  }
  function queryPlan(query) {
    const queryWords = tokens(query);
    const matchedHints = hints.filter((hint) =>
      hint.words.some((word) => words(query).includes(normal(word))),
    );
    return {
      tokens: queryWords,
      expanded: [...new Set(matchedHints.flatMap((hint) => hint.terms))],
      hints: matchedHints,
    };
  }
  function search(prepared, query, options = {}) {
    query = String(query || "")
      .trim()
      .slice(0, 200);
    const queryWords = tokens(query);
    const matchedHints = hints.filter((hint) =>
      hint.words.some(
        (word) =>
          normal(query).includes(normal(word)) &&
          (word.includes(" ") || words(query).includes(normal(word))),
      ),
    );
    const expanded = [
      ...new Set(matchedHints.flatMap((hint) => hint.terms)),
    ].filter((word) => !queryWords.includes(word));
    const scoped = options.scope
      ? prepared.filter((doc) => normal(doc.scope) === normal(options.scope))
      : prepared;
    if (!query)
      return scoped.map((doc) => ({
        entry: doc.entry,
        score: 0,
        matchedTerms: [],
        hints: [],
        excerpt: doc.text.slice(0, 180),
        kind: "browse",
      }));
    if (!queryWords.length) return [];
    const frequency = new Map(
      queryWords.map((word) => [
        word,
        prepared.filter((doc) =>
          [...doc.bodyWords].some((candidate) => matches(word, candidate)),
        ).length,
      ]),
    );
    return scoped
      .map((doc) => {
        let score = 0;
        const matchedTerms = [];
        if (
          doc.title === normal(query) ||
          normal(doc.entry.id) === normal(query)
        )
          score += 1000;
        if (doc.aliases.some((alias) => normal(alias) === normal(query)))
          score += 1000;
        for (const word of queryWords) {
          const titleHit = doc.titleWords.some((candidate) =>
            matches(word, candidate),
          );
          const aliasHit = doc.aliases.some((alias) =>
            words(alias).some((candidate) => matches(word, candidate)),
          );
          const bodyHit = [...doc.bodyWords].some((candidate) =>
            matches(word, candidate),
          );
          if (titleHit || aliasHit || bodyHit) {
            matchedTerms.push(word);
            const rarity =
              1 + Math.log(1 + prepared.length / (1 + frequency.get(word)));
            score += rarity * (titleHit ? 12 : aliasHit ? 10 : 1);
            if (doc.title === stem(word)) score += 25;
          }
        }
        const usedHints = matchedHints.filter(
          (hint) =>
            hint.scopes.includes(doc.scope) ||
            hint.terms.some((term) =>
              doc.titleWords.some((word) => matches(term, word)),
            ),
        );
        for (const hint of usedHints) {
          score += hint.scopes.includes(doc.scope) ? 50 : 0;
          score +=
            hint.terms.filter((term) =>
              doc.titleWords.some((word) => matches(term, word)),
            ).length * 12;
        }
        if (!matchedTerms.length && !usedHints.length)
          score = options.fullTextRanks?.has(doc.entry.id) ? 1 : 0;
        if (matchedTerms.length)
          score += (6 * matchedTerms.length) / queryWords.length;
        let excerpt = doc.text;
        const first =
          matchedTerms
            .map((word) => normal(excerpt).indexOf(stem(word)))
            .filter((index) => index >= 0)
            .sort((a, b) => a - b)[0] || 0;
        const start = Math.max(0, first - 60);
        excerpt =
          (start ? "…" : "") +
          excerpt.slice(start, start + 220) +
          (excerpt.length > start + 220 ? "…" : "");
        return {
          entry: doc.entry,
          score,
          matchedTerms,
          hints: usedHints.map((hint) => ({
            words: hint.words.filter((word) =>
              words(query).includes(normal(word)),
            ),
            terms: hint.terms,
            scopes: hint.scopes,
          })),
          excerpt,
          kind: "suggested-relevance",
        };
      })
      .filter((result) => result.score > 0)
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.entry.title.localeCompare(b.entry.title) ||
          a.entry.id.localeCompare(b.entry.id),
      );
  }
  return { prepare, search, tokens, scopeFor, queryPlan };
}
