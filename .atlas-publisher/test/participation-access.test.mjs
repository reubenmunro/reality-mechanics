import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  createLocalParticipation,
  repoRoot,
} from "../../scripts/local-participation.mjs";
import {
  createDiscoveryRuntime,
  DISCOVERY_HINTS,
} from "../../participation-discovery.mjs";
import { createDeclaredTraversal } from "../../participation-structure.mjs";
import { createCanonicalRenderer } from "../canonical-markdown.mjs";
import { atlasPage } from "../public-atlas.mjs";
import { fieldPage } from "../main-website-worker.js";
import {
  oraclePage,
  feedbackPage,
  examplesPage,
} from "../participation-pages.mjs";
import {
  RELATION_KEYS,
  PUBLIC_APPLIED_READS,
} from "../generated/canonical-participation.mjs";
import { structureCarriesEntry } from "../../field-maturity.mjs";

const index = JSON.parse(
  readFileSync(
    repoRoot + "/.atlas-publisher/generated/participation/search-index.json",
    "utf8",
  ),
);
const graph = JSON.parse(
  readFileSync(
    repoRoot + "/.atlas-publisher/generated/canonical-graph.json",
    "utf8",
  ),
);
const discovery = createDiscoveryRuntime(DISCOVERY_HINTS),
  prepared = discovery.prepare(index.entries);

test("discovery recovers familiar disciplines and existing aliases without mutating entries", () => {
  const before = JSON.stringify(index);
  for (const [query, id] of [
    ["education", "third.learning"],
    ["biology", "third.life"],
    ["Ask the Atlas", "practice.atlas-oracle"],
  ]) {
    const found = discovery.search(prepared, query);
    assert.ok(
      found.slice(0, 3).some((result) => result.entry.id === id),
      query,
    );
    assert.ok(found.every((result) => result.kind === "suggested-relevance"));
  }
  assert.deepEqual(discovery.search(prepared, "zxqv999blorp"), []);
  assert.equal(JSON.stringify(index), before);
  assert.equal(
    discovery.search(prepared, "adaptation", { scope: "Architecture" }).length,
    0,
  );
  assert.equal(
    discovery.search(prepared, "adaptation")[0].entry.id,
    "second.adaptation",
  );
});

test("reader traversal keeps declaration arrows, empty targets, bounds and original reads", () => {
  const before = JSON.stringify(index);
  const trace = createDeclaredTraversal(RELATION_KEYS);
  const incoming = trace.trace(index.entries, "third.learning", {
    relations: ["carries"],
    direction: "incoming",
  });
  assert.deepEqual(
    incoming.edges.map((edge) => [edge.from, edge.relation, edge.to]),
    [["third.memory", "carries", "third.learning"]],
  );
  assert.equal(incoming.edges[0].traversed, "incoming");
  assert.deepEqual(
    trace.trace(index.entries, "third.life", { relations: ["pairs"] }).edges,
    [],
  );
  assert.equal(
    trace.trace(index.entries, "third.learning", {
      direction: "both",
      depth: 3,
      maxNodes: 12,
    }).truncated,
    true,
  );
  assert.equal(JSON.stringify(index), before);
});

test("renderer preserves one-line fenced text and marks prose links as authored references", () => {
  const renderer = createCanonicalRenderer(index.entries);
  const oracle = graph.entries["practice.atlas-oracle"];
  assert.match(
    renderer.markdown(oracle.content.lead),
    /<pre><code>Ask the Atlas\. Receive an answer\. Inspect the trace\. If it does not hold, trace why\.<\/code><\/pre>/,
  );
  const reference = renderer.inline("[[Theory]] and [[First Order Crossing]]");
  assert.match(
    reference,
    /data-reference-resolution="maintained source filename"/,
  );
  assert.match(reference, /data-entry-id="practice.reality-mechanics-theory"/);
  assert.match(reference, /data-navigation-kind="authored-reference"/);
  assert.equal(renderer.resolveReference("an unrecorded interpretation"), null);
  assert.doesNotMatch(
    renderer.markdown("<img src=x onerror=alert(1)> [bad](javascript:alert)"),
    /<img|href="javascript/i,
  );
});

test("generated examples carry exact existing openings and determinations", () => {
  assert.ok(PUBLIC_APPLIED_READS.length > 0);
  for (const item of PUBLIC_APPLIED_READS) {
    const entry = graph.entries[item.id];
    assert.ok(entry.sourcePath.includes("/Applied Reads/"));
    assert.equal(item.opening, entry.content.lead.split("\n\n")[0]);
    assert.equal(item.determination, entry.determination);
  }
  assert.match(examplesPage(), /Canonical applied read/);
});

test("emitted browser programs parse, including the full Observatory and feedback controller", () => {
  const client = readFileSync(
    repoRoot + "/.atlas-publisher/generated/participation/atlas-reader.js",
    "utf8",
  );
  assert.doesNotMatch(
    client,
    /\b__name\b/,
    "the generated browser asset must not depend on Worker bundler helpers",
  );
  new vm.Script(client);
  for (const html of [
    atlasPage("third.learning"),
    fieldPage(),
    oraclePage(),
    feedbackPage("third.learning"),
  ])
    for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
      new vm.Script(match[1]);
});

test("clean reconstructed D1 serves the whole Observatory without legacy tables", async () => {
  const local = createLocalParticipation();
  try {
    const response = await local.mainWorker.fetch(
      new Request("https://realitymechanics.nz/api/field/states"),
      local.env,
    );
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.states.length, index.entries.length);
    assert.equal(payload.historyMetadata.revisionsAvailable, false);
    assert.equal(payload.historyMetadata.proposalsAvailable, false);
    for (const state of payload.states) {
      const source = graph.entries[state.id];
      for (const key of RELATION_KEYS)
        assert.deepEqual(state.relations[key], source.conditions[key].targets);
      const expected = Object.entries(graph.entries).filter(
        ([id, entry]) =>
          id !== state.id &&
          structureCarriesEntry(
            Object.fromEntries(
              RELATION_KEYS.map((key) => [key, entry.conditions[key].targets]),
            ),
            state.id,
          ),
      ).length;
      assert.equal(
        state.mass.carriers,
        expected,
        state.id + " visual carrier count",
      );
    }
  } finally {
    local.close();
  }
});

test("unavailable D1 retains independent guidance and fails closed for canonical reading", async () => {
  const local = createLocalParticipation();
  try {
    const failed = await local.mainWorker.fetch(
      new Request("https://realitymechanics.nz/atlas", {
        headers: { accept: "text/html" },
      }),
      {},
    );
    assert.equal(failed.status, 503);
    assert.match(await failed.text(), /href="\/writing"/);
    for (const path of ["/participate", "/oracle", "/feedback"])
      assert.equal(
        (
          await local.mainWorker.fetch(
            new Request("https://realitymechanics.nz" + path),
            {},
          )
        ).status,
        200,
        path,
      );
    assert.equal(
      (
        await local.mainWorker.fetch(
          new Request("https://realitymechanics.nz/oracle", { method: "POST" }),
          {},
        )
      ).status,
      405,
    );
  } finally {
    local.close();
  }
});

test("deep entry HTML includes the full authored body and declared target record before JavaScript", async () => {
  const local = createLocalParticipation();
  try {
    const response = await local.mainWorker.fetch(
      new Request("https://realitymechanics.nz/atlas/third.life"),
      local.env,
    );
    assert.equal(response.status, 200);
    const html = await response.text();
    const entry = html.match(
      /<article id="entry"[^>]*>([\s\S]*?)<\/article>/,
    )[1];
    assert.match(entry, /Life pairs with/);
    assert.match(entry, /No lateral pair is required/);
    assert.match(entry, /All declared relation targets and authored reads/);
    assert.match(entry, /<noscript>[\s\S]*first\.carry/);
    assert.doesNotMatch(
      entry,
      /data-relation="pairs"[^>]*data-to="third.sustenance"/,
    );
  } finally {
    local.close();
  }
});
