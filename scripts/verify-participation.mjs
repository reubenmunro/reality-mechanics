#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createHash } from "node:crypto";
import { createLocalParticipation, repoRoot } from "./local-participation.mjs";
import {
  createDiscoveryRuntime,
  DISCOVERY_HINTS,
} from "../participation-discovery.mjs";
import { createCanonicalRenderer } from "../.atlas-publisher/canonical-markdown.mjs";

export const inquiries = [
  {
    discipline: "Architecture",
    query:
      "How can a building adapt to a new use while keeping what makes it the same place?",
    candidates: [
      "third.architecture",
      "second.adaptation",
      "third.architectural-carrying",
    ],
  },
  {
    discipline: "Education",
    query:
      "Why can students repeat a procedure but struggle to use it in a new situation?",
    candidates: ["third.learning", "third.teaching", "third.pace-mismatch"],
  },
  {
    discipline: "Biology",
    query:
      "How does a living system stay itself while its parts are continually replaced?",
    candidates: ["third.alive", "third.life", "third.metabolism"],
  },
  {
    discipline: "AI",
    query:
      "How can an AI answer be checked back to its sources, and where should uncertainty remain?",
    candidates: [
      "third.ai",
      "third.ai-atlas-grounding",
      "third.ai-reply-drift",
    ],
  },
];
const json = (path) =>
  JSON.parse(readFileSync(resolve(repoRoot, path), "utf8"));
const graph = json(".atlas-publisher/generated/canonical-graph.json");
const manifest = json(".atlas-publisher/generated/manifest.json");
const index = json(
  ".atlas-publisher/generated/participation/search-index.json",
);
const runtime = createLocalParticipation();
const report = {
  checkedAt: new Date().toISOString(),
  baselineCommit: manifest.translationImplementationCommit,
  canonicalSourceHash: graph.sourceHash,
  canonicalGraphHash: manifest.canonicalGraphHash,
  translationHash: manifest.translationHash,
  entryCount: Object.keys(graph.entries).length,
  local: {},
  canonicalReviewObservations: [],
};
let stage = "local canonical parity";
function saveReport() {
  const at = process.argv.indexOf("--report");
  if (at >= 0) {
    const target = resolve(process.argv[at + 1]);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, JSON.stringify(report, null, 2) + "\n");
  }
}
try {
  await runtime.call("begin_atlas_session");
  const mcpManifest = await runtime.call("get_manifest");
  assert.equal(mcpManifest.parity, true);
  assert.equal(mcpManifest.sourceHash, graph.sourceHash);
  assert.equal(mcpManifest.translationHash, manifest.translationHash);
  assert.equal(index.entries.length, report.entryCount);
  const indexById = new Map(index.entries.map((entry) => [entry.id, entry]));
  const renderer = createCanonicalRenderer(index.entries);
  const unresolved = [];
  let declaredTargets = 0;
  for (const [id, source] of Object.entries(graph.entries)) {
    const response = await runtime.mainWorker.fetch(
      new Request(
        "https://realitymechanics.nz/ai/current/entries/" + id + ".json",
      ),
      runtime.env,
    );
    assert.equal(response.status, 200, id);
    assert.equal(
      response.headers.get("x-rm-canonical-source-hash"),
      graph.sourceHash,
      id,
    );
    assert.deepEqual(
      await response.json(),
      { ...source, id },
      id + " public export",
    );
    const read = await runtime.call("get_entry", { id });
    assert.deepEqual(
      read.conditions,
      source.conditions,
      id + " MCP conditions",
    );
    for (const key of ["title", "kind", "status", "determination"])
      assert.equal(read[key], source[key], id + " " + key);
    assert.equal(read.order, source.order ?? null);
    assert.equal(read.register, source.register ?? null);
    assert.deepEqual(
      indexById.get(id).conditions,
      source.conditions,
      id + " discovery declaration",
    );
    const edges = await runtime.call("trace_relations", {
      id,
      depth: 1,
      max_nodes: 200,
    });
    const expected = [];
    for (const [relation, value] of Object.entries(source.conditions)) {
      if (!Array.isArray(value?.targets)) continue;
      assert.deepEqual(
        (read.structure?.[relation] || []).map((target) => target.id),
        value.targets,
        id + " " + relation,
      );
      declaredTargets += value.targets.length;
      for (const to of value.targets) expected.push([id, relation, to]);
    }
    assert.deepEqual(
      edges.edges.map((edge) => [edge.from, edge.relation, edge.to]),
      expected,
      id + " declared traversal",
    );
    const body = [
      source.content.lead,
      ...source.content.sections.map((section) => section.markdown),
    ].join("\n\n");
    renderer.markdown(body);
    for (const match of body.matchAll(
      /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g,
    ))
      if (!renderer.resolveReference(match[1]))
        unresolved.push({ entry: id, authoredReference: match[1] });
  }
  const declared = manifest.counts.relationTargets;
  assert.equal(declaredTargets, declared);
  report.local = {
    entriesChecked: report.entryCount,
    declaredTargetsChecked: declaredTargets,
    exportAndMcpConditionsEqual: true,
    unresolvedAuthoredReferences: unresolved,
  };
  const discovery = createDiscoveryRuntime(DISCOVERY_HINTS),
    prepared = discovery.prepare(index.entries);
  report.local.inquiries = [];
  for (const task of inquiries) {
    const browser = discovery
      .search(prepared, task.query)
      .slice(0, 6)
      .map((result) => result.entry.id);
    const mcp = (
      await runtime.call("find_entries", { query: task.query, limit: 6 })
    ).entries.map((entry) => entry.id);
    assert.ok(
      task.candidates.some((id) => browser.includes(id)),
      task.discipline + " browser candidates",
    );
    assert.ok(
      task.candidates.some((id) => mcp.includes(id)),
      task.discipline + " MCP candidates",
    );
    report.local.inquiries.push({
      ...task,
      browser,
      mcp,
      note: "Candidate retrieval check, not a determination of relevance or disciplinary validity.",
    });
  }
  const listed = (await runtime.rpc("tools/list")).result.tools;
  const contract = await runtime.call("get_structure_contract");
  const determinationEnum = listed.find((tool) => tool.name === "find_entries")
    .inputSchema.properties.determination.anyOf[0].enum;
  for (const id of Object.keys(contract.determinationRecords))
    assert.ok(determinationEnum.includes(id), id + " advertised filter");
  // This is a release-specific observation, never a rule for future formation.
  // All declared traversal was already checked against the current source above.
  const life = graph.entries["third.life"];
  const lifePairsBody = life?.content.sections.find(
    (section) => section.heading === "Pairs",
  )?.markdown;
  if (
    life?.conditions.pairs?.targets.length === 0 &&
    lifePairsBody?.includes("Life pairs with [[Sustenance]].")
  ) {
    report.canonicalReviewObservations.push({
      entry: "third.life",
      field: "conditions.pairs",
      declaredTargets: life.conditions.pairs.targets,
      authoredConditionRead: life.conditions.pairs.read,
      authoredBody: lifePairsBody,
      disposition:
        "Preserved separately; no reconciliation or determination made.",
    });
  }
  if (process.argv.includes("--live")) {
    stage = "public release identity";
    const origin =
      process.env.RM_PUBLIC_ORIGIN || "https://realitymechanics.nz";
    const get = async (path) => {
      const response = await fetch(origin + path, {
        signal: AbortSignal.timeout(15000),
      });
      if (response.status !== 200) {
        const error = new Error(path + " returned HTTP " + response.status);
        error.publicResponse = {
          path,
          status: response.status,
          finalUrl: response.url,
          headers: Object.fromEntries(
            [...response.headers].filter(([key]) =>
              key.startsWith("x-rm-") ||
              ["cf-ray", "cf-cache-status", "age", "content-type", "location"].includes(key),
            ),
          ),
          bodyExcerpt: (await response.text()).slice(0, 400),
        };
        throw error;
      }
      return response.json();
    };
    const liveManifest = await get("/manifest.json"),
      liveIndex = await get("/ai/current/index.json");
    assert.equal(liveManifest.canonicalSourceHash, graph.sourceHash);
    assert.equal(liveIndex.entryIds.length, report.entryCount);
    let rpcId = 0;
    const liveCall = async (name, args = {}) => {
      const response = await fetch(
        process.env.RM_MCP_URL || "https://mcp.realitymechanics.nz/mcp",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
          },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: ++rpcId,
            method: "tools/call",
            params: { name, arguments: args },
          }),
          signal: AbortSignal.timeout(15000),
        },
      );
      assert.equal(response.status, 200);
      const value = await response.json();
      assert.ok(!value.error, JSON.stringify(value.error));
      return value.result.structuredContent;
    };
    await liveCall("begin_atlas_session");
    const liveMcp = await liveCall("get_manifest");
    assert.equal(liveMcp.parity, true);
    assert.equal(liveMcp.sourceHash, liveManifest.canonicalSourceHash);
    assert.equal(liveMcp.translationHash, liveManifest.translationHash);
    if (process.argv.includes("--require-current-delivery")) {
      assert.equal(liveManifest.translationHash, manifest.translationHash);
      assert.equal(liveManifest.releaseIdentifier, manifest.releaseIdentifier);
    }
    for (const id of [
      "third.architecture",
      "third.learning",
      "third.life",
      "third.ai-atlas-grounding",
    ]) {
      const entry = await liveCall("get_entry", { id });
      assert.deepEqual(
        entry.conditions,
        graph.entries[id].conditions,
        id + " public MCP conditions",
      );
    }
    stage = "public canonical entry availability";
    const ids = process.argv.includes("--full")
      ? liveIndex.entryIds
      : [
          "third.architecture",
          "third.learning",
          "third.life",
          "third.ai-atlas-grounding",
        ];
    let completed = 0;
    const pending = [...ids];
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        while (pending.length) {
          const id = pending.shift();
          const entry = await get(
            "/ai/current/entries/" + encodeURIComponent(id) + ".json",
          );
          assert.deepEqual(
            entry,
            { ...graph.entries[id], id },
            id + " live canonical export",
          );
          completed++;
        }
      }),
    );
    const writing = await fetch("https://2eu3en.substack.com/feed", {
      signal: AbortSignal.timeout(15000),
    }).catch((error) => ({ status: 0, error: error.message }));
    report.production = {
      origin,
      mcpEndpoint:
        process.env.RM_MCP_URL || "https://mcp.realitymechanics.nz/mcp",
      canonicalSourceHash: liveManifest.canonicalSourceHash,
      translationHash: liveManifest.translationHash,
      releaseIdentifier: liveManifest.releaseIdentifier,
      entriesChecked: completed,
      mcpParity: true,
      mcpEntriesCompared: 4,
      deliveryMatchesLocal:
        liveManifest.translationHash === manifest.translationHash,
      substackFeedStatus: writing.status,
      substackFeedError: writing.error || null,
    };
    await writing.body?.cancel();
    if (
      process.argv.includes("--check-surfaces") ||
      process.argv.includes("--require-current-delivery")
    ) {
      stage = "public participation surfaces";
      const pages = [];
      for (const path of [
        "/",
        "/atlas",
        "/atlas/third.learning",
        "/field",
        "/examples",
        "/writing",
        "/oracle",
        "/participate",
        "/mcp",
        "/provenance",
        "/theory",
      ]) {
        const response = await fetch(origin + path, {
          headers: { accept: "text/html" },
          signal: AbortSignal.timeout(15000),
        });
        assert.equal(response.status, 200, path + " page status");
        assert.match(response.headers.get("content-type"), /text\/html/, path);
        assert.equal(
          response.headers.get("x-rm-canonical-source-hash"),
          graph.sourceHash,
          path + " source",
        );
        const html = await response.text();
        assert.match(
          html,
          path === "/field" ? /<canvas\b/i : /<main\b/i,
          path + " rendered surface",
        );
        if (path === "/atlas/third.learning")
          assert.ok(
            html.includes("Participation changing through compatible uptake"),
            "Deep-entry authored text is server-rendered",
          );
        if (path === "/oracle")
          assert.ok(
            html.includes("does not currently run an Oracle answer service"),
            "Oracle availability must remain explicit",
          );
        pages.push({ path, status: response.status });
      }
      const health = await get("/api/participation/health");
      assert.equal(health.parity, true);
      assert.equal(health.canonicalSourceHash, graph.sourceHash);
      assert.equal(health.translationHash, liveManifest.translationHash);
      assert.equal(health.oracle.available, false);
      const field = await get("/api/field/states");
      assert.equal(field.sourceHash, graph.sourceHash);
      assert.equal(field.states.length, report.entryCount);
      const client = await fetch(origin + "/participation/atlas-reader.js", {
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(client.status, 200);
      assert.match(client.headers.get("content-type"), /javascript/);
      const program = await client.text();
      assert.equal(
        "sha256:" + createHash("sha256").update(program).digest("hex"),
        liveManifest.outputs["/participation/atlas-reader.js"],
        "Published client bytes match the manifest",
      );
      assert.ok(
        !/\b__name\b/.test(program),
        "No Worker-only serialization helpers in browser program",
      );
      const publications = await get("/api/writing");
      assert.ok(
        ["current", "stale", "unavailable"].includes(publications.state),
      );
      assert.equal(
        publications.source.feed,
        "https://2eu3en.substack.com/feed",
      );
      assert.equal(publications.checkedAgainst, graph.sourceHash);
      for (const item of publications.items) {
        assert.equal(new URL(item.url).origin, "https://2eu3en.substack.com");
        assert.ok(Number.isFinite(Date.parse(item.published)));
        assert.equal(item.kind, "public-writing");
        assert.equal("body" in item, false);
      }
      const discoveries = [];
      for (const task of inquiries) {
        const entries = (
          await liveCall("find_entries", { query: task.query, limit: 6 })
        ).entries;
        assert.ok(
          task.candidates.some((id) =>
            entries.some((entry) => entry.id === id),
          ),
          task.discipline + " public discovery candidates",
        );
        discoveries.push({
          discipline: task.discipline,
          ids: entries.map((entry) => entry.id),
        });
      }
      const calibration = await fetch(
        "https://calibration.realitymechanics.nz/",
        { signal: AbortSignal.timeout(15000) },
      );
      assert.equal(
        calibration.status,
        200,
        "Existing Calibration availability",
      );
      await calibration.body?.cancel();
      report.production.surfaces = {
        pages,
        observatoryEntries: field.states.length,
        clientMatchesManifest: true,
        discoveries,
        calibrationStatus: calibration.status,
      };
      report.production.writing = {
        state: publications.state,
        items: publications.items.length,
        retrievedAt: publications.retrievedAt,
        originalSource: publications.source,
      };
      // An upstream outage is recorded as degraded writing, never as canonical unavailability.
      if (publications.state === "unavailable")
        report.production.writing.warning =
          "Publisher metadata unavailable; original archive fallback remains available. Inspect the publisher and Worker fetch before changing the Atlas.";
      if (process.argv.includes("--require-writing")) {
        stage = "public writing availability (canonical checks passed)";
        assert.notEqual(
          publications.state,
          "unavailable",
          "Public writing discovery is degraded; canonical access passed. Inspect the retained report and original publisher.",
        );
      }
    }
  }
  const baselineAt = process.argv.indexOf("--baseline");
  if (baselineAt >= 0) {
    const baseline = JSON.parse(
      readFileSync(resolve(process.argv[baselineAt + 1]), "utf8"),
    );
    for (const [path, digest] of Object.entries(baseline.canonicalFiles))
      assert.equal(
        createHash("sha256")
          .update(readFileSync(resolve(repoRoot, path)))
          .digest("hex"),
        digest,
        path + " canonical bytes",
      );
    report.local.canonicalFilesUnchanged = Object.keys(
      baseline.canonicalFiles,
    ).length;
  }
  report.result = "passed";
  saveReport();
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  report.result = "failed";
  report.failure = { stage, message: error.message };
  if (error.publicResponse) report.failure.response = error.publicResponse;
  saveReport();
  console.error(error);
  process.exitCode = 1;
} finally {
  runtime.close();
}
