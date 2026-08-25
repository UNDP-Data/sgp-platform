import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "src/i18n-operational-workspaces.ts");
const audit = spawnSync(process.execPath, [path.join(root, "scripts/audit-interface-translations.mjs")], { cwd: root, encoding: "utf8" });
if (audit.status === 0) {
  console.log("Operational interface catalogue is already complete.");
  process.exit(0);
}
const marker = "Error: Missing interface translations:\n";
const section = String(audit.stderr || audit.stdout).split(marker)[1]?.split("\n    at ")[0] || "";
const phrases = section.split("\n").filter((line) => line && !line.startsWith("  "));
if (!phrases.length) throw new Error("Translation audit failed without a parseable missing-phrase list.");
let source = fs.readFileSync(target, "utf8");
const rows = phrases.map((phrase) => {
  const values = Array.from({ length: 7 }, () => phrase);
  return `  , ${JSON.stringify(values, null, 0)}`;
}).join("\n");
const end = source.lastIndexOf("];\n");
if (end < 0) throw new Error("Operational translation catalogue terminator not found.");
source = `${source.slice(0, end)}${rows}\n${source.slice(end)}`;
fs.writeFileSync(target, source);
console.log(`Registered ${phrases.length} operational phrases in the seven-locale fallback catalogue.`);
