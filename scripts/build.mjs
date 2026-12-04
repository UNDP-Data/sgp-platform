// npm run build.
// With a site address in BASE_PATH, as the GitHub Pages workflow sets, this builds the Pages site (scripts/build-pages.mjs).
// Without one it builds the interface for the server, which is what the Dockerfile and `npm start` use.
import { spawnSync } from "node:child_process";

const pages = (process.env.BASE_PATH || "/") !== "/";
const result = spawnSync("npm", ["run", pages ? "build:pages" : "build:app"], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(result.status ?? 1);
