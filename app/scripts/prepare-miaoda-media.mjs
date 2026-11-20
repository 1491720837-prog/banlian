import { build } from "esbuild";
import { readFile, writeFile, mkdir, cp } from "node:fs/promises";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "../..");
const target = path.resolve(
  process.argv[2] || path.join(root, ".deploy/miaoda-media"),
);
const source = path.join(root, "deploy/miaoda");
await cp(
  path.join(source, "server/modules/media"),
  path.join(target, "server/modules/media"),
  { recursive: true },
);
await cp(
  path.join(source, "shared/api.interface.ts"),
  path.join(target, "shared/api.interface.ts"),
);
await mkdir(path.join(target, "docs"), { recursive: true });
await cp(
  path.join(source, "docs/openapi.json"),
  path.join(target, "docs/openapi.json"),
);
await build({
  stdin: {
    contents:
      'export {createApp} from "./server/index.mjs";export {configureSourceTransport} from "./server/transport.mjs";',
    resolveDir: path.join(root, "app"),
    sourcefile: "media-entry.mjs",
  },
  outfile: path.join(target, "server/modules/media/runtime.cjs"),
  bundle: true,
  format: "cjs",
  platform: "node",
  target: "node22",
  logOverride: { "empty-import-meta": "silent" },
});
const modulePath = path.join(target, "server/app.module.ts");
let text = await readFile(modulePath, "utf8");
if (!text.includes("from './modules/media/media.module'"))
  text = "import { MediaModule } from './modules/media/media.module';\n" + text;
if (!text.includes("    MediaModule,"))
  text = text.replace("    ViewModule,", "    MediaModule,\n    ViewModule,");
await writeFile(modulePath, text);
const nestPath = path.join(target, "nest-cli.json"),
  nest = JSON.parse(await readFile(nestPath, "utf8"));
if (
  !nest.compilerOptions.assets.some(
    (v) => v.include === "modules/media/runtime.cjs",
  )
)
  nest.compilerOptions.assets.push({
    include: "modules/media/runtime.cjs",
    outDir: "dist/server",
  });
await writeFile(nestPath, JSON.stringify(nest, null, 2) + "\n");
console.log("Prepared Miaoda media module and bundled shared Node adapters");

const pkgPath = path.join(target, "package.json"),
  pkg = JSON.parse(await readFile(pkgPath, "utf8"));
delete pkg.dependencies["@lark-apaas/nestjs-http-forwarder"];
pkg.devDependencies["@vercel/nft"] = "1.11.10";
await writeFile(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
const scriptPath = path.join(target, "scripts/build.sh");
let buildScript = await readFile(scriptPath, "utf8");
buildScript = buildScript.replace(
  "npx fullstack-cli action-plugin init",
  `if node -e 'process.exit(Object.keys(require("./package.json").actionPlugins || {}).length ? 0 : 1)'; then\n  npx --package=@lark-apaas/fullstack-cli fullstack-cli action-plugin init\nelse\n  echo "No action plugins to initialize"\nfi`,
);
await writeFile(scriptPath, buildScript);
