// Builds the service for the browser and adds it to the built site, for the static preview on GitHub Pages.
// The same request handler the Node server runs is bundled into one worker script, with small stand-ins for the
// Node modules it uses and the browser store in place of SQLite. See rebuild/browser/ and docs/rebuild/DEMO.md.
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.resolve(root, process.env.SGP_DIST || "dist");
const browser = path.join(root, "rebuild/browser");
const standIns = { crypto: "crypto.ts", fs: "fs.ts", path: "path.ts", http: "http.ts", url: "url.ts", module: "empty.ts", os: "empty.ts", sqlite: "empty.ts", net: "empty.ts" };
const serverStore = path.join(root, "rebuild/server/store");
const assetDirectory = path.join(root, "rebuild/testing/assets");

const standInPlugin = {
  name: "sgp-browser-stand-ins",
  setup(context) {
    context.onResolve({ filter: /^node:/ }, args => {
      const file = standIns[args.path.slice(5)];
      return file ? { path: path.join(browser, "shims", file) } : { errors: [{ text: `No browser stand-in for ${args.path} (imported by ${args.importer}).` }] };
    });
    context.onResolve({ filter: /(^|\/)store$/ }, args => path.resolve(args.resolveDir, args.path) === serverStore ? { path: path.join(browser, "store.ts") } : undefined);
    context.onResolve({ filter: /^sgp:assets$/ }, () => ({ path: "assets", namespace: "sgp" }));
    context.onLoad({ filter: /.*/, namespace: "sgp" }, async () => {
      const assets = {};
      for (const name of (await readdir(assetDirectory)).sort()) assets[name] = (await readFile(path.join(assetDirectory, name))).toString("base64");
      return { contents: `export default ${JSON.stringify(assets)};`, loader: "js" };
    });
  }
};

const result = await build({
  entryPoints: [path.join(browser, "worker.ts")], bundle: true, format: "iife", platform: "browser", target: "es2022", minify: true, write: false,
  legalComments: "none", logLevel: "warning", tsconfig: path.join(root, "rebuild/tsconfig.json"), plugins: [standInPlugin],
  define: { __SGP_BUILD__: '"__SGP_BUILD_ID__"', "import.meta.url": '"file:///sgp/rebuild/testing/assets.ts"', "process.env.NODE_ENV": '"production"' }
});
const bundle = result.outputFiles[0].text;
// The record kept in a visitor's browser is replaced when this script changes, so the id comes from its content.
const id = createHash("sha256").update(bundle).digest("hex").slice(0, 12);
const name = `sgp-backend.${id}.js`;
for (const entry of await readdir(dist)) if (/^sgp-backend\.[0-9a-f]+\.js$/.test(entry)) await rm(path.join(dist, entry));
await writeFile(path.join(dist, name), bundle.replaceAll("__SGP_BUILD_ID__", id));
const indexFile = path.join(dist, "index.html");
const index = (await readFile(indexFile, "utf8")).replace(/<script>window\.__SGP_BACKEND__=[^<]*<\/script>/, "");
if (!index.includes("</head>")) throw new Error("dist/index.html has no </head> to add the preview service to.");
await writeFile(indexFile, index.replace("</head>", `<script>window.__SGP_BACKEND__=${JSON.stringify(name)};</script></head>`));
console.log(`Added the browser service ${name} (${(bundle.length / 1048576).toFixed(1)} MB) to ${path.relative(root, dist) || "."}`);
