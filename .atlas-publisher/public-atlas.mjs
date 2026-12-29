import { renderAtlasPage } from "./atlas-reader-page.mjs";
import {
  CANONICAL_ENTRY_COUNT,
  CANONICAL_ENTRY_INDEX,
  CANONICAL_SOURCE_HASH,
  RELATION_KEYS,
} from "./generated/canonical-participation.mjs";
import {
  RELEASE_IDENTIFIER,
  TRANSLATION_HASH,
} from "./generated/release-identity.mjs";

const GITHUB_COMMIT_URL = "https://github.com/reubenmunro/reality-mechanics";
const MCP_ENDPOINT = "https://mcp.realitymechanics.nz/mcp";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function navigation(current = "") {
  const links = [
    ["home", "/", "Home"],
    ["atlas", "/atlas", "Atlas"],
    ["field", "/field", "Observatory"],
    ["examples", "/examples", "Examples"],
    ["writing", "/writing", "Writing"],
    ["participate", "/participate", "Participate"],
    ["pulse", "https://calibration.realitymechanics.nz/", "Pulse"],
  ];
  return links.map(([id, href, label]) => (
    `<a href="${href}"${id === current ? ' aria-current="page"' : ""}>${label}</a>`
  )).join("");
}

export const BASE_CSS = `
  :root { --void:#06080d; --warm:#d4c5a9; --warm-dim:rgba(212,197,169,.72); --ember:#c8601a; --cool:#4d5e72; --lead:#4d8ea6; }
  * { box-sizing:border-box; }
  html { color-scheme:dark; }
  body { margin:0; min-height:100vh; background:radial-gradient(ellipse 110% 72% at 50% -8%, #111925 0, #06080d 54%, #040509 100%); color:var(--warm-dim); font:17px/1.68 "Iowan Old Style", Charter, Georgia, serif; }
  header { position:sticky; top:0; z-index:10; display:flex; justify-content:space-between; align-items:center; gap:22px; padding:20px 28px; background:rgba(6,8,13,.9); border-bottom:1px solid rgba(77,94,114,.18); backdrop-filter:blur(14px); }
  .brand { color:rgba(200,96,26,.68); font:500 11px/1 system-ui,sans-serif; letter-spacing:.16em; text-transform:uppercase; text-decoration:none; }
  nav { display:flex; gap:17px; align-items:center; overflow-x:auto; scrollbar-width:none; -webkit-overflow-scrolling:touch; }
  nav::-webkit-scrollbar { display:none; }
  nav a { color:#bcc9d8; text-decoration:none; border:0; white-space:nowrap; font:500 12px/1.3 system-ui,sans-serif; letter-spacing:.06em; text-transform:uppercase; display:inline-flex; align-items:center; min-height:36px; }
  nav a:hover, nav a[aria-current="page"] { color:rgba(200,96,26,.9); }
  a { color:var(--lead); text-decoration:none; border-bottom:1px solid rgba(77,142,166,.22); }
  a:hover { color:rgba(200,96,26,.9); border-bottom-color:rgba(200,96,26,.35); }
  a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible { outline:2px solid #f0b88d; outline-offset:3px; border-radius:2px; }
  .skip-link { position:absolute; left:-999px; top:0; z-index:20; padding:10px 16px; background:#0b1018; color:var(--warm); font:500 12px/1 system-ui,sans-serif; }
  .skip-link:focus { left:12px; top:12px; }
  code { color:rgba(192,205,220,.86); font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
  .identity { overflow-wrap:anywhere; color:rgba(128,147,168,.74); font:12px/1.7 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; }
  @media (max-width:760px) {
    header { align-items:flex-start; flex-direction:column; gap:12px; padding:16px 18px; }
    nav { width:100%; padding-bottom:3px; }
  }
`;

export function landingPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/>
  <title>Reality Mechanics</title>
  <meta name="description" content="Reality Mechanics — a dependency-ordered Atlas and instruments for reading its structure."/>
  <style>
    ${BASE_CSS}
    main { width:min(920px,calc(100vw - 48px)); margin:0 auto; padding:clamp(72px,12vh,132px) 0 96px; }
    .eyebrow { margin:0 0 18px; color:rgba(200,96,26,.68); font:500 11px/1 system-ui,sans-serif; letter-spacing:.18em; text-transform:uppercase; }
    h1 { margin:0; color:var(--warm); font:500 clamp(52px,9vw,92px)/.98 "Iowan Old Style",Charter,Georgia,serif; letter-spacing:-.025em; }
    .lede { max-width:680px; margin:28px 0 58px; color:var(--warm-dim); font-size:clamp(21px,3vw,28px); line-height:1.5; }
    .entrances { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:22px; }
    .entrance { min-height:210px; padding:30px; border:1px solid rgba(77,94,114,.32); background:rgba(11,16,24,.42); border-radius:5px; transition:border-color .2s,transform .2s; }
    .entrance:hover { transform:translateY(-2px); border-color:rgba(200,96,26,.48); }
    .entrance h2 { margin:0 0 12px; color:var(--warm); font:500 28px/1.2 "Iowan Old Style",Charter,Georgia,serif; }
    .entrance p { margin:0; color:rgba(212,197,169,.68); }
    .entrance .enter { display:inline-block; margin-top:30px; color:rgba(200,96,26,.9); font:500 11px/1 system-ui,sans-serif; letter-spacing:.12em; text-transform:uppercase; }
    footer { margin-top:70px; color:rgba(128,147,168,.62); font-size:13px; }
    .question-entry { margin:32px 0; padding:24px; border:1px solid #516174; color:#d9d2c1; }
    .question-entry label { display:block; margin-bottom:12px; font-size:20px; }
    .question-entry input,.question-entry button { padding:12px; min-height:44px; font:16px/1.4 system-ui,sans-serif; color:#e6dfcf; background:#101a27; border:1px solid #8291a3; border-radius:4px; }
    .question-entry input { width:min(100%,540px); } .question-entry button { cursor:pointer; margin-top:10px; }
    .more-entrances { margin-top:40px; color:#c7ced5; } .more-entrances li { margin:12px 0; }
    @media (max-width:700px) {
      main { width:calc(100vw - 36px); padding-top:62px; }
      .entrances { grid-template-columns:1fr; }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header><a class="brand" href="/">Reality Mechanics</a><nav>${navigation("home")}</nav></header>
  <main id="main">
    <p class="eyebrow">Reality Mechanics</p>
    <h1>Two ways into one structure.</h1>
    <p class="lede">A dependency-ordered Atlas and a set of instruments for reading its structure.</p>
    <form class="question-entry" action="/atlas" method="get"><label for="home-question">What would you like to explore?</label><input id="home-question" type="search" name="q" maxlength="200" placeholder="A question, discipline or practical difficulty"><button type="submit">Find starting points</button><p>Results suggest relevant entries. Open them to inspect the authored text and declared relations.</p></form>
    <section class="entrances" aria-label="Primary ways into Reality Mechanics">
      <a class="entrance" href="/atlas">
        <h2>Read the Atlas</h2>
        <p>Move through the terms and their declared relations. Each entry remains retraceable to the same canonical translation.</p>
        <span class="enter">Enter the Atlas</span>
      </a>
      <a class="entrance" href="/field">
        <h2>Enter the Observatory</h2>
        <p>Observe the declared structure as a field. The instrument reads the Atlas without determining it.</p>
        <span class="enter">Observe the field</span>
      </a>
    </section>
    <section class="more-entrances" aria-label="Other ways to participate"><h2>Other ways in</h2><ul><li><a href="/examples">Practical examples</a> — existing canonical applied reads.</li><li><a href="/writing">Public writing</a> — recent Substack publications, with original dates and links.</li><li><a href="/participate">Human and AI participation</a> — machine access, exports, source distinctions and feedback.</li><li><a href="/oracle">Atlas Oracle availability</a> — direct Atlas discovery remains available.</li></ul></section>
    <footer>
      Canonical release <code>${escapeHtml(RELEASE_IDENTIFIER)}</code> · <a href="/provenance">Provenance</a>
    </footer>
  </main>
</body>
</html>`;
}

export function provenancePage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/>
  <title>Provenance · Reality Mechanics</title>
  <meta name="description" content="Canonical release and publication provenance for Reality Mechanics."/>
  <style>
    ${BASE_CSS}
    main { width:min(720px,calc(100vw - 48px)); margin:0 auto; padding:92px 0 110px; }
    h1 { margin:0 0 20px; color:var(--warm); font:500 clamp(42px,7vw,64px)/1.05 "Iowan Old Style",Charter,Georgia,serif; }
    .lede { max-width:620px; margin:0 0 48px; font-size:20px; }
    h2 { margin:46px 0 14px; color:rgba(212,197,169,.9); font:500 22px/1.3 "Iowan Old Style",Charter,Georgia,serif; }
    dl { display:grid; grid-template-columns:150px 1fr; gap:12px 20px; padding:24px; border:1px solid rgba(77,94,114,.28); background:rgba(11,16,24,.38); }
    dt { color:rgba(128,147,168,.72); font:500 10px/1.5 system-ui,sans-serif; letter-spacing:.11em; text-transform:uppercase; }
    dd { margin:0; overflow-wrap:anywhere; color:rgba(212,197,169,.78); }
    .path { padding-left:20px; }
    .path li { margin:10px 0; }
    details { margin-top:48px; padding-top:24px; border-top:1px solid rgba(77,94,114,.24); }
    summary { cursor:pointer; color:rgba(128,147,168,.82); font:500 11px/1.5 system-ui,sans-serif; letter-spacing:.1em; text-transform:uppercase; }
    @media (max-width:600px) { main { width:calc(100vw - 36px); padding-top:64px; } dl { grid-template-columns:1fr; } dd { margin-bottom:10px; } }
  </style>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header><a class="brand" href="/">Reality Mechanics</a><nav>${navigation("")}</nav></header>
  <main id="main">
    <h1>Provenance</h1>
    <p class="lede">The public Atlas and Observatory are generated participation in one canonical, versioned Atlas. They do not maintain independent structural copies.</p>
    <dl>
      <dt>Entries</dt><dd>${CANONICAL_ENTRY_COUNT}</dd>
      <dt>Source identity</dt><dd><code>${escapeHtml(CANONICAL_SOURCE_HASH)}</code></dd>
      <dt>Translation identity</dt><dd><code>${escapeHtml(TRANSLATION_HASH)}</code></dd>
      <dt>Release</dt><dd><code>${escapeHtml(RELEASE_IDENTIFIER)}</code></dd>
      <dt>Graph identity</dt><dd id="graph-identity">Loading from the canonical manifest…</dd>
    </dl>
    <h2>Publication path</h2>
    <ol class="path">
      <li>The versioned Markdown Atlas is validated.</li>
      <li>One canonical graph and translation are generated.</li>
      <li>The public Atlas, Observatory, and MCP consume that translation.</li>
      <li>Every Atlas-bearing response carries the same release identity.</li>
    </ol>
    <p>The <a href="/atlas">public Atlas</a> is the ordinary reading surface. This page preserves the technical retrace without requiring repository navigation.</p>
    <details>
      <summary>Machine access</summary>
      <p>Read-only MCP: <a href="${MCP_ENDPOINT}"><code>${MCP_ENDPOINT}</code></a>. Begin with <code>begin_atlas_session</code>.</p><p><a href="/participate">Read the machine access guide</a> · <a href="/ai/current/index.json">Entry index</a> · <a href="/participation/search-index.json">Discovery index</a> · <a href="/manifest.json">Release manifest</a></p>
    </details>
    <details>
      <summary>Maintained record</summary>
      <p>The repository records file-level revision history and exact release custody. <a href="${GITHUB_COMMIT_URL}">Inspect the maintained record on GitHub</a>.</p>
    </details>
  </main>
  <script>
    fetch("/manifest.json").then(function(response) {
      if (!response.ok) throw new Error("manifest unavailable");
      return response.json();
    }).then(function(manifest) {
      document.getElementById("graph-identity").innerHTML = "<code>" + String(manifest.canonicalGraphHash || "").replace(/[&<>"]/g, function(c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }) + "</code>";
    }).catch(function() {
      document.getElementById("graph-identity").textContent = "Canonical manifest unavailable.";
    });
  </script>
</body>
</html>`;
}

export function atlasEntryPath(id) {
  return `/atlas/${encodeURIComponent(String(id || ""))}`;
}

export function atlasPage(initialId = "", initialEntry = null) {
  return renderAtlasPage(initialId, { baseCss: BASE_CSS, navigation, escapeHtml, initialEntry });
}
