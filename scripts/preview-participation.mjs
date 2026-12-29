#!/usr/bin/env node
// Local-only preview. No remote database, credentials, deployment or paid bindings.
import { createServer } from "node:http";
import { createLocalParticipation } from "./local-participation.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
const runtime = createLocalParticipation();
const mainWorker = process.env.RM_PREVIEW_MAIN_BUNDLE
  ? (
      await import(
        pathToFileURL(resolve(process.env.RM_PREVIEW_MAIN_BUNDLE)).href
      )
    ).default
  : runtime.mainWorker;
const mcpWorker = process.env.RM_PREVIEW_MCP_BUNDLE
  ? (
      await import(
        pathToFileURL(resolve(process.env.RM_PREVIEW_MCP_BUNDLE)).href
      )
    ).default
  : runtime.mcpWorker;
const cached = new Map();
globalThis.caches = {
  default: {
    async match(key) {
      return cached.get(key.url)?.clone();
    },
    async put(key, response) {
      cached.set(key.url, response.clone());
    },
  },
};
const port = Number(process.argv[2] || 8787);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("Choose a local port from 1024 to 65535.");
const server = createServer(async (req, res) => {
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1_000_000) throw new Error("Request too large");
      chunks.push(chunk);
    }
    const isMcp = req.url.startsWith("/__preview/mcp");
    const url = isMcp
      ? "https://mcp.example/mcp"
      : "http://127.0.0.1:" + port + req.url;
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      ...(!["GET", "HEAD"].includes(req.method)
        ? { body: Buffer.concat(chunks) }
        : {}),
    });
    const context = {
      waitUntil(promise) {
        promise.catch((error) =>
          console.error("Preview background task:", error.message),
        );
      },
    };
    const response = await (isMcp ? mcpWorker : mainWorker).fetch(
      request,
      runtime.env,
      context,
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500, { "content-type": "text/plain" });
    res.end("Local preview error: " + error.message);
  }
});
server.listen(port, "127.0.0.1", () =>
  console.log("Local participation preview: http://127.0.0.1:" + port),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(() => {
      runtime.close();
      process.exit(0);
    }),
  );
