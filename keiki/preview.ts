/**
 * Local Keiki × Monid preview — sample-only by default.
 *
 *   node --import tsx keiki/preview.ts                       # sample data, no calls
 *   node --env-file=.env.local --import tsx keiki/preview.ts --live   # free Monid only
 *
 * Loopback-only node:http server on 127.0.0.1:PORT (default 4173). The
 * browser never sees a secret: the server signs each tool request with an
 * ephemeral KEIKI_IDENTITY_SECRET and runs it through the real signed
 * handleTool path with an injected fetch (sample) or the real one (--live).
 */

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHmac, randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const live = process.argv.includes("--live");
const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");

Object.assign(process.env, {
  NUNCIO_STORAGE: "file",
  NUNCIO_DATA_DIR: resolve(root, ".data/keiki-preview"),
  NUNCIO_RATE_LIMIT_STORE: "memory",
  NEATLOGS_API_KEY: "",
  NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN: "",
  KEIKI_IDENTITY_SECRET: randomBytes(32).toString("hex"),
});

if (!live) {
  process.env.MONID_API_KEY = "sample";
} else if (!process.env.MONID_API_KEY) {
  console.error("--live requires MONID_API_KEY (e.g. via --env-file). Free tools only.");
  process.exit(1);
}

const PORT = Number(process.env.PORT || 4173);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error("PORT must be a valid port number");
  process.exit(1);
}

const SECRET = process.env.KEIKI_IDENTITY_SECRET as string;
const MAX_BODY_BYTES = 8 * 1024;

const STATIC_FILES: Record<string, { path: string; type: string }> = {
  "/": { path: "keiki/preview.html", type: "text/html; charset=utf-8" },
  "/preview.css": { path: "keiki/preview.css", type: "text/css; charset=utf-8" },
  "/preview.js": { path: "keiki/preview.js", type: "text/javascript; charset=utf-8" },
  "/favicon.svg": { path: "public/favicon.svg", type: "image/svg+xml" },
  "/fonts/Geist-Variable.woff2": { path: "backblaze-demo/assets/fonts/Geist-Variable.woff2", type: "font/woff2" },
  "/fonts/GeistMono-Variable.woff2": { path: "backblaze-demo/assets/fonts/GeistMono-Variable.woff2", type: "font/woff2" },
  "/fonts/InstrumentSerif-Regular.woff2": { path: "backblaze-demo/assets/fonts/InstrumentSerif-Regular.woff2", type: "font/woff2" },
  "/fonts/InstrumentSerif-Italic.woff2": { path: "backblaze-demo/assets/fonts/InstrumentSerif-Italic.woff2", type: "font/woff2" },
};

function sign(rawBody: Buffer, timestamp: string) {
  return createHmac("sha256", SECRET).update(`${timestamp}.`).update(rawBody).digest("hex");
}

async function readBody(req: import("node:http").IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).byteLength;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

async function main() {
  const [{ handleTool }, { NextRequest }, { sampleFetch, previewDraft }] = await Promise.all([
    import("../src/lib/keiki-tools"),
    import("next/server"),
    import("./sample"),
  ]);

  const send = live ? fetch : sampleFetch;
  const hosts = new Set([`127.0.0.1:${PORT}`, `localhost:${PORT}`]);

  const server = createServer(async (req, res) => {
    const host = req.headers.host ?? "";
    if (!hosts.has(host)) {
      res.writeHead(404).end();
      return;
    }
    const method = req.method ?? "GET";
    const path = (req.url ?? "/").split("?")[0];

    if (method === "GET") {
      if (path === "/mode") {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ live }));
        return;
      }
      const file = STATIC_FILES[path];
      if (!file) {
        res.writeHead(404).end();
        return;
      }
      try {
        const content = await readFile(resolve(root, file.path));
        res.writeHead(200, { "content-type": file.type, "cache-control": "no-store" }).end(content);
      } catch {
        res.writeHead(404).end();
      }
      return;
    }

    if (method === "POST" && (path === "/search" || path === "/draft")) {
      const origin = req.headers.origin;
      if (origin !== `http://${host}` || req.headers["content-type"] !== "application/json") {
        res.writeHead(403).end();
        return;
      }
      const raw = await readBody(req).catch(() => null);
      if (raw === null) {
        res.writeHead(413, { "content-type": "application/json" }).end(JSON.stringify({ error: "Too large" }));
        return;
      }
      let input: unknown;
      try {
        input = JSON.parse(raw.toString("utf8"));
      } catch {
        res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: "Invalid JSON" }));
        return;
      }

      const envelope = Buffer.from(JSON.stringify({ input, context: {} }));
      const timestamp = String(Date.now());
      const toolReq = new NextRequest(`http://${host}/api/keiki/${path === "/search" ? "search" : "research-and-draft"}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "127.0.0.1",
          "x-keiki-timestamp": timestamp,
          "x-keiki-signature": `sha256=${sign(envelope, timestamp)}`,
        },
        body: envelope,
      });

      try {
        const result = await handleTool(toolReq, path === "/search" ? "search" : "draft", {
          send,
          draft: previewDraft,
        });
        const text = await result.text();
        res.writeHead(result.status, { "content-type": "application/json" }).end(text);
      } catch {
        res.writeHead(503, { "content-type": "application/json" }).end(JSON.stringify({ ok: false, error: "Preview unavailable" }));
      }
      return;
    }

    res.writeHead(404).end();
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Keiki × Monid preview (${live ? "LIVE Monid" : "sample data"}) → http://127.0.0.1:${PORT}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
