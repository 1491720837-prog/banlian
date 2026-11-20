#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
for (const file of [
  "dist/client/index.html",
  "worker/index.js",
  ".openai/hosting.json",
])
  if (!existsSync(path.join(root, file)))
    throw new Error("Missing Sites build input: " + file);
mkdirSync(path.join(dist, "server"), { recursive: true });
mkdirSync(path.join(dist, ".openai"), { recursive: true });
await build({
  entryPoints: [path.join(root, "worker/index.js")],
  outfile: path.join(dist, "server/index.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  plugins: [
    {
      name: "worker-transport",
      setup(b) {
        b.onResolve({ filter: /sources\.mjs$/ }, () => ({
          path: path.join(root, "worker/sources.js"),
        }));
      },
    },
  ],
});
copyFileSync(
  path.join(root, ".openai/hosting.json"),
  path.join(dist, ".openai/hosting.json"),
);
console.log(
  "Prepared complete Sites Worker: media adapters, proxy, durable sync and assets",
);
