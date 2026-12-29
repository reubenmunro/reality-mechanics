import { BASE_CSS, navigation, escapeHtml as esc } from "./public-atlas.mjs";
import {
  AI_ENTRY_PROTOCOL,
  CANONICAL_ENTRY_COUNT,
  CANONICAL_ENTRY_INDEX,
  CANONICAL_SOURCE_HASH,
  PUBLIC_APPLIED_READS,
} from "./generated/canonical-participation.mjs";
import {
  RELEASE_IDENTIFIER,
  TRANSLATION_HASH,
} from "./generated/release-identity.mjs";
import { createCanonicalRenderer } from "./canonical-markdown.mjs";
import { WRITING_SOURCE } from "./public-writing.mjs";

function page(title, content, current = "participate", script = "") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Reality Mechanics</title><style>${BASE_CSS}
  main{width:min(900px,calc(100vw - 40px));margin:55px auto 90px;color:#d9d2c1}h1{font-size:clamp(38px,6vw,64px);line-height:1.1}h2{color:#e3d7c2;margin-top:35px}a{color:#8ac9ed}article{padding:24px 0;border-top:1px solid #455368}article h2{margin:0 0 8px;font-size:26px}article small,.muted{color:#bac4cf;font:14px/1.6 system-ui,sans-serif}label{display:block;margin-top:18px}input,textarea,select,button{font:inherit;color:#e5dfd1;background:#111b29;padding:12px;border:1px solid #748295;border-radius:4px;min-height:44px}textarea,input[type=search]{width:100%}button{cursor:pointer;margin-top:16px}pre{padding:18px;white-space:pre-wrap;background:#0b111b;border:1px solid #455368}details{margin:20px 0;border-top:1px solid #455368}summary{cursor:pointer;padding:14px 0}.badge{display:inline-block;padding:3px 8px;border:1px solid #748295;border-radius:4px;font:12px/1.6 system-ui,sans-serif}.identity{margin-top:35px}li{margin:8px 0}code{overflow-wrap:anywhere}.notice{padding:18px;border-left:3px solid #e0a675;background:#101a27}footer{margin-top:45px}
  </style></head><body><a class="skip-link" href="#main">Skip to content</a><header><a class="brand" href="/">Reality Mechanics</a><nav aria-label="Main navigation">${navigation(current)}</nav></header><main id="main"><h1>${esc(title)}</h1>${content}<footer class="identity">Atlas: ${CANONICAL_ENTRY_COUNT} entries · <a href="/provenance">Source and release</a><br><code>${esc(RELEASE_IDENTIFIER)}</code></footer></main>${script ? "<script>" + script + "</script>" : ""}</body></html>`;
}

export function writingPage(record) {
  const notice =
    record.state === "current"
      ? "Recent publications from the original publisher feed."
      : record.state === "stale"
        ? "The publisher feed is unavailable. Showing the last successfully retrieved metadata; check the original publication for newer work."
        : "The publisher feed is temporarily unavailable. The original publication and its archive remain available.";
  const items = (record.items || [])
    .map(
      (item) =>
        `<article><span class="badge">Public writing · non-canonical</span><h2><a href="${esc(item.url)}" rel="noreferrer">${esc(item.title)}</a></h2><small><time datetime="${esc(item.published)}" title="${esc(item.publishedOriginal)}">${esc(item.published.slice(0, 10))}</time>${item.author ? " · " + esc(item.author) : ""} · Original publication date</small>${item.description ? "<p>" + esc(item.description) + "</p>" : ""}${item.authoredReferences.length ? "<p>Authored Atlas references in this publication:</p><ul>" + item.authoredReferences.map((ref) => '<li><a href="' + esc(ref.url) + '">' + esc(CANONICAL_ENTRY_INDEX[ref.id]?.title || ref.id) + "</a> <small>Authored reference, not a declared structural relation</small></li>").join("") + "</ul>" : ""}${item.unresolvedReferences.length ? '<p class="notice">' + item.unresolvedReferences.length + " original Atlas reference(s) do not resolve in this release. Inspect the original publication; no replacement has been inferred.</p>" : ""}<p><a href="/atlas?q=${encodeURIComponent(item.title.slice(0, 200))}">Explore Atlas candidates using this title</a> <small>Suggested relevance from a title search; no essay-to-entry relation is asserted.</small></p></article>`,
    )
    .join("");
  return page(
    "Public writing",
    `<p>Essays, reflections and inquiries remain at their original publication. They may test, challenge or develop a read without becoming canonical Atlas material. Publication dates preserve that context; the current Atlas remains separately available.</p><p><a href="${WRITING_SOURCE.publication}" rel="noreferrer">Reality Mechanics on Substack</a> · <a href="${WRITING_SOURCE.archive}" rel="noreferrer">Complete publication archive</a> · <a href="${WRITING_SOURCE.feed}" rel="noreferrer">Subscribe by RSS</a></p><p class="notice" role="status">${esc(notice)}${record.retrievedAt ? '<br>Feed last retrieved: <time datetime="' + esc(record.retrievedAt) + '">' + esc(record.retrievedAt) + "</time>" : ""}</p><p class="muted">This feed is a recent window, not a complete historical catalogue. New work appears automatically when the publisher feed updates. Writing is not automatically classified as a worked example or a participant determination.</p>${items}<p><a href="/examples">Explore existing canonical applied reads</a> · <a href="/api/writing">Publication metadata and reference provenance</a></p>`,
    "writing",
  );
}

export function examplesPage() {
  const renderer = createCanonicalRenderer(
    Object.entries(CANONICAL_ENTRY_INDEX).map(([id, entry]) => ({
      id,
      ...entry,
    })),
  );
  return page(
    "Practical examples",
    `<p>These are existing canonical applied reads. This browsing collection introduces no new structural relations. Open a case to inspect its complete authored text, declaration targets and determination.</p>${PUBLIC_APPLIED_READS.map((entry) => '<article><span class="badge">Canonical applied read</span><h2><a href="/atlas/' + encodeURIComponent(entry.id) + '">' + esc(entry.title) + "</a></h2><small>Authored opening</small>" + renderer.markdown(entry.opening) + "<small>Determination: " + esc(entry.determination) + "</small></article>").join("")}<p><a href="/atlas">Browse the complete Atlas</a> · <a href="/writing">Explore non-canonical public writing</a></p>`,
    "examples",
  );
}

export function participationPage() {
  return page(
    "Participate",
    `<p>Bring a question, inspect the available material, follow its declared relations, and return to what supports a read.</p><ul><li><a href="/atlas">Search or browse the Atlas</a> through familiar words and disciplines.</li><li><a href="/examples">Start with an existing applied read</a>.</li><li><a href="/writing">Read public writing</a> at its original publication.</li><li><a href="/oracle">Check Atlas Oracle availability</a>.</li><li><a href="/feedback">Report a discovery or navigation difficulty</a>.</li><li><a href="https://calibration.realitymechanics.nz/">Enter Pulse / Calibration</a> for participant investigation.</li></ul><details open><summary>Four distinctions</summary><dl><dt>Suggested relevance</dt><dd>A search or vocabulary hint suggests where to look. It does not determine an answer.</dd><dt>Authored reference</dt><dd>A reference occurs in an entry or publication. It is not automatically a declared structural relation.</dd><dt>Declared structural relation</dt><dd>An explicit Atlas target remains attached to its recorded relation type and declaration direction.</dd><dt>Participant determination</dt><dd>The Atlas records the responsible participant's determination. Discovery, writing, feedback and generated output do not amend that record.</dd></dl></details><h2>AI and machine access</h2><p>Read-only MCP endpoint: <a href="https://mcp.realitymechanics.nz/mcp"><code>https://mcp.realitymechanics.nz/mcp</code></a>. Begin with <code>begin_atlas_session</code>; then discover with <code>find_entries</code>, read with <code>get_entry</code>, and follow declared edges with <code>trace_relations</code>.</p><p>The generated entry protocol contains:</p><ol>${AI_ENTRY_PROTOCOL.map((id) => '<li><a href="/atlas/' + encodeURIComponent(id) + '">' + esc(CANONICAL_ENTRY_INDEX[id]?.title || id) + "</a></li>").join("")}</ol><ul><li><a href="/ai/current/index.json">Complete machine entry index</a></li><li><a href="/participation/search-index.json">Generated discovery index</a></li><li><a href="/participation/atlas-source-format.md">Generated schema and relation descriptions</a></li><li><a href="/manifest.json">Canonical translation manifest</a></li><li><a href="/api/writing">Non-canonical publication metadata</a></li></ul><p class="identity">Canonical source: <code>${esc(CANONICAL_SOURCE_HASH)}</code><br>Translation: <code>${esc(TRANSLATION_HASH)}</code></p>`,
  );
}

export function oraclePage() {
  return page(
    "Atlas Oracle availability",
    `<p class="notice">This website does not currently run an Oracle answer service. No AI answer is being generated here.</p><p>The <a href="/atlas/practice.atlas-oracle">canonical Atlas Oracle entry</a> records the bounded operation. Its <a href="/atlas/practice.oracle-carrying-conditions">carrying conditions</a> must be satisfied before an operating service can be represented as available.</p><p>You can search the Atlas directly and inspect every suggested entry's authored text and declared relations.</p><form action="/atlas" method="get"><label for="oracle-search">Question or starting words</label><input id="oracle-search" type="search" name="q" maxlength="200" placeholder="What would you like to explore?"><button type="submit">Find Atlas entries</button></form><p>Search results are suggested relevance, not an Oracle answer or a participant determination. <a href="/participate">AI participants can use the read-only MCP</a>.</p>`,
  );
}

export function feedbackPage(entryId = "") {
  const id = CANONICAL_ENTRY_INDEX[entryId] ? entryId : "";
  const metadata = JSON.stringify({
    entry: id || null,
    path: id ? "/atlas/" + id : "/feedback",
    canonicalSource: CANONICAL_SOURCE_HASH,
    release: RELEASE_IDENTIFIER,
  }).replaceAll("<", "\\u003c");
  const script = `const metadata=${metadata};document.getElementById('prepare-feedback').addEventListener('click',()=>{const category=document.getElementById('feedback-category').value;const detail=document.getElementById('feedback-detail').value.trim().slice(0,2000);const target=new URL('https://github.com/reubenmunro/reality-mechanics/issues/new');target.searchParams.set('title','Participation: '+category);target.searchParams.set('body','Access feedback; no canonical amendment requested.\\n\\nCategory: '+category+'\\nEntry: '+(metadata.entry||'not selected')+'\\nPath: '+metadata.path+'\\nCanonical source: '+metadata.canonicalSource+'\\nRelease: '+metadata.release+'\\n\\n'+detail);location.href=target.href;});`;
  return page(
    "Report an access difficulty",
    `<p>Describe a discovery, navigation, rendering or reference problem. Feedback is an encounter for review; it is not a participant determination and does not change the Atlas.</p><p>The report includes ${id ? "entry <code>" + esc(id) + "</code>, " : ""}the public path and release identity. Your search question and visit history are not included automatically.</p><label for="feedback-category">Kind of difficulty</label><select id="feedback-category"><option>Discovery</option><option>Navigation or return path</option><option>Rendering</option><option>Broken reference</option><option>Machine access or parity</option><option>Unavailable surface</option></select><label for="feedback-detail">What happened, and what would help someone reproduce it?</label><textarea id="feedback-detail" rows="7" maxlength="2000"></textarea><p>Nothing is sent by this page. The next step opens a draft on GitHub for you to review and submit. GitHub sign-in may be required. Avoid including private information.</p><button type="button" id="prepare-feedback">Review report on GitHub</button><noscript><p><a href="https://github.com/reubenmunro/reality-mechanics/issues/new">Open a report on GitHub</a> and include the release shown below.</p></noscript><p><a href="https://calibration.realitymechanics.nz/">Open Pulse / Calibration</a> for a broader participant investigation.</p>`,
    "participate",
    script,
  );
}
