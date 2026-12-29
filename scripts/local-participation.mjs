import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import mainWorker from "../.atlas-publisher/main-website-worker.js";
import mcpWorker from "../reality-mechanics-mcp/src/index.js";

export const repoRoot = resolve(import.meta.dirname, "..");
export function createLocalParticipation() {
  const database = new DatabaseSync(":memory:");
  database.exec(
    readFileSync(
      resolve(repoRoot, ".atlas-publisher/generated/atlas-d1-schema.sql"),
      "utf8",
    ),
  );
  database.exec(
    readFileSync(
      resolve(repoRoot, ".atlas-publisher/generated/atlas-d1-sync.sql"),
      "utf8",
    ),
  );
  const assetsRoot = resolve(repoRoot, ".atlas-publisher/generated/public");
  const env = {
    ATLAS_DB: {
      prepare(sql) {
        if (!/^\s*(SELECT|WITH)\b/i.test(sql))
          throw new Error("Local participation reads must not write D1");
        const statement = database.prepare(sql);
        return {
          params: [],
          bind(...params) {
            this.params = params;
            return this;
          },
          async all() {
            return { results: statement.all(...this.params) };
          },
          async first() {
            return statement.get(...this.params) || null;
          },
        };
      },
    },
    ASSETS: {
      async fetch(request) {
        let path;
        try {
          path = resolve(
            assetsRoot,
            "." + decodeURIComponent(new URL(request.url).pathname),
          );
        } catch {
          return new Response("Invalid asset path", { status: 400 });
        }
        if (!path.startsWith(assetsRoot + sep))
          return new Response("Invalid asset path", { status: 400 });
        try {
          return new Response(readFileSync(path), {
            headers: {
              "Content-Type": path.endsWith(".json")
                ? "application/json"
                : path.endsWith(".js")
                  ? "application/javascript"
                  : path.endsWith(".md")
                    ? "text/markdown"
                    : "application/octet-stream",
            },
          });
        } catch {
          return new Response("Asset not found", { status: 404 });
        }
      },
    },
  };
  let rpcId = 0;
  async function rpc(method, params = {}) {
    const response = await mcpWorker.fetch(
      new Request("https://mcp.example/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
      }),
      env,
      {},
    );
    return response.json();
  }
  async function call(name, args = {}) {
    const result = await rpc("tools/call", { name, arguments: args });
    if (result.error) throw new Error(JSON.stringify(result.error));
    return result.result.structuredContent;
  }
  return {
    env,
    database,
    rpc,
    call,
    mainWorker,
    mcpWorker,
    close: () => database.close(),
  };
}
