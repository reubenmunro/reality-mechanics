import {
  ATLAS_SCHEMA,
  CANONICAL_ENTRY_INDEX,
  CANONICAL_SOURCE_HASH,
  RELATION_KEYS,
} from "./generated/canonical-participation.mjs";
import {
  RELEASE_IDENTIFIER,
  TRANSLATION_HASH,
} from "./generated/release-identity.mjs";
import { DISCOVERY_HINTS } from "../participation-discovery.mjs";
import { createCanonicalRenderer } from "./canonical-markdown.mjs";
import { renderCanonicalEntry } from "./entry-view.mjs";

export function renderAtlasPage(
  initialId,
  { baseCss, navigation, escapeHtml, initialEntry },
) {
  const id = CANONICAL_ENTRY_INDEX[initialId] ? initialId : "";
  const json = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
  const config = {
    sourceHash: CANONICAL_SOURCE_HASH,
    discoveryHints: DISCOVERY_HINTS,
    initialEntryId: initialEntry?.id || "",
    relations: RELATION_KEYS,
    meanings: ATLAS_SCHEMA.relations,
    colours: {
      needs: "#9eadaf",
      holds: "#dc905e",
      pairs: "#c194dd",
      traces: "#71b2d6",
      nests: "#8dc08c",
      reads: "#c8b67e",
      carries: "#e18d8a",
    },
  };
  const names = Object.entries(CANONICAL_ENTRY_INDEX).map(([id, entry]) => ({
    id,
    ...entry,
  }));
  const initialBody = initialEntry
    ? renderCanonicalEntry(
        initialEntry,
        createCanonicalRenderer(names),
        CANONICAL_SOURCE_HASH,
      )
    : '<h1>Atlas</h1><p>Choose an entry to read its canonical text and traverse its declared relations.</p><p><a href="/theory">Read the working postulate</a></p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Atlas · Reality Mechanics</title><meta name="description" content="Read and traverse the canonical Reality Mechanics Atlas through questions, disciplines and declared relations."><style>
  ${baseCss}
  body{color:#d9d2c1;overflow-x:hidden}button,input,select{font:inherit;color:inherit}button,select,input{background:#111b29;border:1px solid #667789;border-radius:4px;padding:10px;min-height:44px}button{cursor:pointer}button:disabled{opacity:.5;cursor:default}a{color:#8ac9ed}small,.muted{color:#bac4cf;font:13px/1.5 system-ui,sans-serif}small{display:block}summary{cursor:pointer;padding:12px 0;color:#e0d7c4}details{border-top:1px solid #40505f;margin-top:18px}article{min-width:0;padding:35px clamp(20px,3vw,44px) 70px}h1{font-size:clamp(34px,4vw,58px);line-height:1.1;margin:18px 0}h2{margin-top:32px}h3{color:#edb18a}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#0b111b;padding:16px;border:1px solid #45505f}p,li{overflow-wrap:anywhere}article a:hover{text-decoration:underline}.atlas-layout{display:grid;grid-template-columns:290px minmax(0,1fr) 340px;max-width:1700px;margin:auto}.index,.graph-panel{padding:22px 18px;min-width:0;background:rgba(9,14,22,.8)}.index{border-right:1px solid #354352}.graph-panel{border-left:1px solid #354352}.index label{display:block;margin:12px 0 6px}.index input,.index select{width:100%}.index-count{margin:18px 0 6px;font:14px/1.5 system-ui,sans-serif}.entry-list{list-style:none;padding:0}.entry-list li{margin:0 0 8px}.entry-list a{display:block;padding:12px;border:1px solid #3d4d60;border-radius:4px;text-decoration:none}.entry-list a[aria-current]{border-color:#e5a16d;background:#182330}.entry-list strong{font:600 16px/1.4 system-ui,sans-serif}.result-excerpt{display:block;margin-top:7px;color:#c2cbd3;font:13px/1.5 system-ui,sans-serif}.pagination{display:flex;gap:8px;align-items:center;justify-content:space-between}.pagination span{font-size:13px}.entry-meta{font:13px/1.6 system-ui,sans-serif;color:#b9c7d6}.lead{font-size:21px;line-height:1.6}.toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:14px 20px;border-bottom:1px solid #3d4d60}.toolbar p{margin:0}#arrival{font:14px/1.5 system-ui,sans-serif}.filters{display:flex;flex-wrap:wrap;gap:5px 12px}.filters label{display:flex;align-items:center;gap:6px;min-height:44px}.filters input{min-height:24px;width:20px;height:20px}.graph-panel select{max-width:100%;margin:6px 0 12px}.graph-wrap{position:relative;aspect-ratio:420/380;border:1px solid #3c4d60}.graph-wrap svg,#graph-nodes{position:absolute;inset:0;width:100%;height:100%}.graph-wrap line{stroke-width:1.5;opacity:.7}.graph-node{position:absolute;transform:translate(-50%,-50%);width:85px;min-height:35px;text-align:center;font:11px/1.3 system-ui,sans-serif;background:#111b29;border-radius:4px;padding:4px;z-index:1}.relation-group ul{list-style:none;padding:0}.relation-group li{margin:12px 0}.authored-read{font-size:15px}.authored-read p{margin:8px 0}.source-text{font-size:13px}.history-wrap{padding:0 20px 18px}.history-wrap ol{padding-left:24px}.history-wrap li{margin:8px 0}.identity{word-break:break-word}footer{padding:20px}#browse-page{white-space:nowrap}
  #entry{scroll-margin-top:95px}
  @media(min-width:721px){.index{position:sticky;top:78px;align-self:start;max-height:calc(100dvh - 78px);overflow:auto}}
  @media(max-width:1200px){.atlas-layout{grid-template-columns:280px minmax(0,1fr)}.graph-panel{grid-column:2;border-left:0;border-top:1px solid #3c4d60}.graph-wrap{max-width:480px}}
  @media(max-width:720px){.atlas-layout{display:block}.index{border-right:0;border-bottom:1px solid #3c4d60}.index .entry-list{max-height:42vh;overflow:auto}.graph-panel{padding:22px 20px}.toolbar{align-items:flex-start}.graph-wrap{max-width:100%}}
  @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;animation:none!important;transition:none!important}}
  </style></head><body data-initial-entry="${escapeHtml(id)}"><a class="skip-link" href="#entry">Skip to entry</a><header><a class="brand" href="/">Reality Mechanics</a><nav aria-label="Main navigation">${navigation("atlas")}</nav></header>
  <div class="toolbar"><button type="button" id="back-results">Back to results</button><p id="arrival" aria-live="polite"></p><a href="/examples">Practical examples</a><a href="/writing">Public writing</a></div>
  <main class="atlas-layout"><aside class="index" aria-label="Atlas index"><label for="atlas-search">Find an entry</label><input id="atlas-search" type="search" maxlength="200" autocomplete="off" placeholder="Ask a question or use familiar words"><label for="atlas-scope">Browse a discipline</label><select id="atlas-scope"><option value="">All disciplines and registers</option></select><p class="muted">Scope is a browsing aid, not a declared relation. Clear it to find wider material.</p><button type="button" id="clear-search">Clear search and scope</button><div id="index-count" class="index-count" role="status" aria-live="polite">Loading canonical index…</div><p id="search-bound" class="muted"></p><ul id="entry-list" class="entry-list"></ul><div class="pagination"><button id="previous-page" type="button" disabled>Previous</button><span id="browse-page"></span><button id="next-page" type="button" disabled>Next</button></div></aside>
  <article id="entry" tabindex="-1">${initialBody}<noscript><p>The text and declared target record remain readable without JavaScript. Use this complete list to browse, or use your browser's Find command.</p><ul>${names.map((entry) => '<li><a href="/atlas/' + encodeURIComponent(entry.id) + '">' + escapeHtml(entry.title) + "</a></li>").join("")}</ul><p><a href="/participation/atlas-source-format.md">Read the source format</a> · <a href="/ai/current/index.json">Open the machine index</a> · <a href="/provenance">Inspect the maintained source</a></p></noscript></article>
  <aside class="graph-panel" aria-label="Bounded relation graph"><h2>Local graph</h2><p class="muted">One declared relation-hop from the selected entry by default. Incoming traversal preserves the original declaration's arrow.</p><label for="relation-direction">Declaration direction</label><br><select id="relation-direction"><option value="outgoing">Outgoing declarations</option><option value="incoming">Incoming declarations</option><option value="both">Both directions</option></select><br><label for="relation-depth">Traversal depth</label><br><select id="relation-depth"><option value="1">1 hop</option><option value="2">2 hops</option><option value="3">3 hops</option></select><div id="relation-filters" class="filters"></div><details><summary>What the relation types record</summary><dl>${RELATION_KEYS.map((key) => "<dt>" + escapeHtml(key) + "</dt><dd>" + escapeHtml(ATLAS_SCHEMA.relations[key].meaning) + "</dd>").join("")}</dl><p>These descriptions come from the canonical schema. Links in entry prose remain authored references; use the declarations below to inspect structural targets.</p></details><p id="graph-status" role="status"></p><div class="graph-wrap"><svg id="local-graph" viewBox="0 0 420 380" role="img" aria-label="No entry selected"></svg><div id="graph-nodes" aria-label="Local graph entries"></div></div><div id="relation-groups"></div></aside></main>
  <div class="history-wrap"><details><summary>Visit history — navigation, not canonical Traces</summary><p>This page keeps up to 40 visits in memory. Nothing from this visit history is submitted.</p><ol id="visit-history"></ol><button id="clear-visits" type="button">Clear visit history</button></details></div><footer class="identity">Canonical release <code>${escapeHtml(RELEASE_IDENTIFIER)}</code> · <a href="/provenance">Sources and machine access</a> · <a href="/oracle">Oracle availability</a> · <a href="/feedback">Report an access difficulty</a></footer>
  <script type="application/json" id="atlas-config">${json(config)}</script><script src="/participation/atlas-reader.js?v=${escapeHtml(TRANSLATION_HASH.slice(7))}" defer></script></body></html>`;
}
