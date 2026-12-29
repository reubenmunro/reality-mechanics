import test from "node:test";
import assert from "node:assert/strict";
import {
  rollbackVersion,
  restoreOperations,
  workerConfigs,
} from "../../scripts/verify-operations.mjs";
import { readFileSync } from "node:fs";
const versionId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const deployment = (date, percentage = 100) => ({
  id: date,
  created_on: date,
  versions: [{ version_id: versionId, percentage }],
});

test("rollback selects the current deployment regardless of CLI output order and rejects ambiguous traffic", () => {
  const older = deployment("2026-08-01"),
    newer = deployment("2026-12-01");
  assert.equal(
    rollbackVersion([newer, older], "worker").deploymentId,
    newer.id,
  );
  assert.throws(() => rollbackVersion([], "worker"), /no deployments/);
  assert.throws(
    () => rollbackVersion([deployment("2026-12-01", 50)], "worker"),
    /100%/,
  );
  assert.throws(
    () =>
      rollbackVersion(
        [{ ...newer, versions: [...newer.versions, ...older.versions] }],
        "worker",
      ),
    /split traffic/,
  );
});

test("recovery uses only recorded Worker versions and continues after a failure without touching D1", () => {
  const manifest = JSON.parse(
    readFileSync(
      new URL("../generated/manifest.json", import.meta.url),
      "utf8",
    ),
  );
  const calls = [];
  const record = {
    canonicalSourceHash: manifest.canonicalSourceHash,
    workers: workerConfigs.map((config) => ({ config, versionId })),
  };
  const result = restoreOperations(
    record,
    { command: "wrangler", prefix: [] },
    (_command, args) => {
      calls.push(args);
      if (args[0] === "rollback" && args.includes(workerConfigs[0]))
        throw new Error("simulated unavailable service");
      return JSON.stringify([deployment("2026-12-01")]);
    },
  );
  assert.equal(result.restored, false);
  assert.equal(calls.filter((args) => args[0] === "rollback").length, 3);
  assert.ok(
    calls.every((args) => ["rollback", "deployments"].includes(args[0])),
  );
  assert.deepEqual(
    result.results.map((worker) => worker.restored),
    [false, true, true],
  );
  assert.throws(
    () =>
      restoreOperations(
        { ...record, canonicalSourceHash: "changed" },
        { command: "wrangler", prefix: [] },
      ),
    /source mismatch/,
  );
});
