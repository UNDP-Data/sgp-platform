// Builds the site that GitHub Pages serves for this repository.
//
// Pages replaces the whole site on every deployment, so two things are built here and put together:
//   <site>/      the site that was already live, rebuilt unchanged from the commit it was published from
//   <site>/v2/   the preview of the current build, with the service running in the visitor's browser
//
// Pages has one not-found page for the whole site. A reload or a pasted link on a page inside v2 arrives there,
// so that page is given a few lines that hand such addresses to the preview. Nothing else of the live site changes.
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const LIVE_COMMIT = "0f8c064f4a6cf5aff5d7eaa4a970daf8d11b7b7a";
const PREVIEW_FOLDER = "v2";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const site = (process.env.BASE_PATH || "/sgp-platform/").replace(/\/?$/, "/");
const preview = `${site}${PREVIEW_FOLDER}/`;
const work = await mkdtemp(path.join(os.tmpdir(), "sgp-pages-"));

function run(command, args, options = {}) {
  console.log(`\n> ${command} ${args.join(" ")}${options.cwd ? `   (in ${path.basename(options.cwd)})` : ""}`);
  const result = spawnSync(command, args, { stdio: "inherit", cwd: options.cwd || root, env: { ...process.env, ...options.env }, shell: process.platform === "win32" });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed.`);
}
const has = ref => spawnSync("git", ["cat-file", "-e", `${ref}^{commit}`], { cwd: root }).status === 0;

try {
  // 1. The preview, built for its own address.
  run("npm", ["run", "build:preview"], { env: { BASE_PATH: preview } });
  await rename(dist, path.join(work, "preview")).catch(async () => { await cp(dist, path.join(work, "preview"), { recursive: true }); await rm(dist, { recursive: true, force: true }); });

  // 2. The live site, from its own commit with its own dependencies.
  if (!has(LIVE_COMMIT)) run("git", ["fetch", "--depth", "1", "origin", LIVE_COMMIT]);
  const live = path.join(work, "live"), archive = path.join(work, "live.tar");
  run("git", ["archive", "--format=tar", "-o", archive, LIVE_COMMIT]);
  await mkdir(live, { recursive: true });
  run("tar", ["-xf", archive, "-C", live]);
  run("npm", ["ci"], { cwd: live });
  run("npm", ["run", "build"], { cwd: live, env: { BASE_PATH: site } });

  // 3. Put the two together.
  await rm(dist, { recursive: true, force: true });
  await cp(path.join(live, "dist"), dist, { recursive: true });
  await cp(path.join(work, "preview"), path.join(dist, PREVIEW_FOLDER), { recursive: true });

  // 4. Addresses inside the preview that reach the site's not-found page are passed on to the preview, which opens them.
  const notFound = path.join(dist, "404.html");
  const handOver = `<script>(function(){var p=${JSON.stringify(preview)};if(location.pathname.indexOf(p)===0){try{sessionStorage.setItem("sgp-deep-link",location.pathname+location.search+location.hash);}catch(e){}location.replace(p);}})();</script>`;
  const page = await readFile(notFound, "utf8");
  await writeFile(notFound, /<head[^>]*>/i.test(page) ? page.replace(/<head[^>]*>/i, match => match + handOver) : handOver + page);
  console.log(`\nBuilt the site for ${site} with the preview at ${preview}`);
} finally {
  await rm(work, { recursive: true, force: true });
}
