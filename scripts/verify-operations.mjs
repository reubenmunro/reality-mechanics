#!/usr/bin/env node
// Deployment metadata only. Capturing this record never changes a Worker or D1.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  verifyRemoteD1,
  resolveWrangler,
} from "../.atlas-publisher/d1-remote.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const workerConfigs = [
  ".atlas-publisher/wrangler.toml",
  "reality-mechanics-mcp/wrangler.toml",
  "member/wrangler.toml",
];

function execute(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "true" },
  });
  if (result.status !== 0)
    throw new Error(
      `${args.slice(0, 3).join(" ")} failed: ${result.stderr || result.stdout}`,
    );
  return result.stdout;
}

export function rollbackVersion(deployments, config) {
  assert.ok(
    Array.isArray(deployments) && deployments.length,
    `${config}: no deployments`,
  );
  const current = [...deployments]
    .sort((a, b) => a.created_on.localeCompare(b.created_on))
    .at(-1);
  assert.equal(
    current.versions?.length,
    1,
    `${config}: split traffic requires participant review`,
  );
  const version = current.versions[0];
  assert.equal(
    version.percentage,
    100,
    `${config}: expected one current 100% version`,
  );
  assert.match(
    version.version_id,
    /^[a-f0-9-]{36}$/i,
    `${config}: invalid version ID`,
  );
  return {
    config,
    deploymentId: current.id,
    versionId: version.version_id,
    createdOn: current.created_on,
  };
}

export async function captureOperations({
  wrangler,
  run = execute,
  fetcher = fetch,
}) {
  const manifest = JSON.parse(
    readFileSync(
      resolve(root, ".atlas-publisher/generated/manifest.json"),
      "utf8",
    ),
  );
  const workers = [];
  for (const config of workerConfigs) {
    const deployments = JSON.parse(
      run(wrangler.command, [
        ...wrangler.prefix,
        "deployments",
        "list",
        "--config",
        config,
        "--json",
      ]),
    );
    const record = rollbackVersion(deployments, config);
    const version = JSON.parse(
      run(wrangler.command, [
        ...wrangler.prefix,
        "versions",
        "view",
        record.versionId,
        "--config",
        config,
        "--json",
      ]),
    );
    assert.equal(
      version.id,
      record.versionId,
      `${config}: rollback version is not retrievable`,
    );
    workers.push({
      ...record,
      versionRetrieved: true,
      resources: version.resources ?? null,
    });
  }
  const response = await fetcher("https://realitymechanics.nz/manifest.json", {
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, "Public baseline manifest unavailable");
  const live = await response.json();
  assert.equal(
    live.canonicalSourceHash,
    manifest.canonicalSourceHash,
    "Public canonical source changed; pause publication",
  );
  assert.equal(
    live.canonicalGraphHash,
    manifest.canonicalGraphHash,
    "Public canonical graph changed; pause publication",
  );
  assert.deepEqual(
    live.expectedD1DatasetHashes,
    manifest.expectedD1DatasetHashes,
    "This operation must not require a D1 update",
  );
  const d1 = await verifyRemoteD1({
    database: "atlas-d1",
    generatedRoot: resolve(root, ".atlas-publisher/generated"),
    repoRoot: root,
    wrangler,
  });
  for (const [name, digest] of Object.entries(d1.hashes))
    assert.equal(
      "sha256:" + digest,
      manifest.expectedD1DatasetHashes[name],
      name + " D1 identity",
    );
  return {
    checkedAt: new Date().toISOString(),
    checkedCommit: execute("git", ["rev-parse", "HEAD"]).trim(),
    canonicalSourceHash: manifest.canonicalSourceHash,
    canonicalGraphHash: manifest.canonicalGraphHash,
    previousTranslationHash: live.translationHash,
    previousReleaseIdentifier: live.releaseIdentifier,
    d1,
    workers,
    rollbackScope:
      "Worker code and assets only. No D1 or canonical changes are authorised.",
  };
}

export function restoreOperations(record, wrangler, run = execute) {
  const current = JSON.parse(
    readFileSync(
      resolve(root, ".atlas-publisher/generated/manifest.json"),
      "utf8",
    ),
  );
  assert.equal(
    record.canonicalSourceHash,
    current.canonicalSourceHash,
    "Rollback source mismatch",
  );
  assert.deepEqual(
    record.workers.map((worker) => worker.config),
    workerConfigs,
    "Unexpected rollback targets",
  );
  const results = [];
  for (const worker of record.workers) {
    assert.match(worker.versionId, /^[a-f0-9-]{36}$/i);
    try {
      run(wrangler.command, [
        ...wrangler.prefix,
        "rollback",
        worker.versionId,
        "--config",
        worker.config,
        "--yes",
        "--message",
        "Restore verified pre-publication participation versions",
      ]);
      const after = rollbackVersion(
        JSON.parse(
          run(wrangler.command, [
            ...wrangler.prefix,
            "deployments",
            "list",
            "--config",
            worker.config,
            "--json",
          ]),
        ),
        worker.config,
      );
      assert.equal(
        after.versionId,
        worker.versionId,
        worker.config + " rollback not active",
      );
      results.push({
        config: worker.config,
        restored: true,
        versionId: worker.versionId,
      });
    } catch (error) {
      // Attempt every recorded Worker, even if one recovery fails.
      results.push({
        config: worker.config,
        restored: false,
        error: error.message,
      });
    }
  }
  return {
    checkedAt: new Date().toISOString(),
    results,
    restored: results.every((result) => result.restored),
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const reportAt = process.argv.indexOf("--report");
  assert.ok(
    reportAt >= 0 && process.argv[reportAt + 1],
    "Specify --report <output.json>",
  );
  const reportPath = resolve(process.argv[reportAt + 1]);
  mkdirSync(dirname(reportPath), { recursive: true });
  const wrangler = await resolveWrangler(root);
  try {
    const restoreAt = process.argv.indexOf("--restore");
    const report =
      restoreAt >= 0
        ? restoreOperations(
            JSON.parse(
              readFileSync(resolve(process.argv[restoreAt + 1]), "utf8"),
            ),
            wrangler,
          )
        : await captureOperations({ wrangler });
    writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
    console.log(JSON.stringify(report, null, 2));
    if (report.restored === false) process.exitCode = 1;
  } catch (error) {
    writeFileSync(
      reportPath,
      JSON.stringify(
        { failedAt: new Date().toISOString(), error: error.message },
        null,
        2,
      ) + "\n",
    );
    throw error;
  }
}
