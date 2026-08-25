import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, "src/generated/i18n");
const checkOnly = process.argv.includes("--check");
const localeColumns = [
  ["pt", 1], ["fr", 2], ["es", 3], ["ru", 4], ["zh", 5], ["ar", 6]
];
const translationFiles = [
  "src/i18n-glossary.ts",
  "src/i18n-interface-completion.ts",
  "src/i18n-operational-workspaces.ts",
  "src/i18n-functional-workflows.ts",
  "src/i18n-gms.ts",
  "src/i18n-grant-workbench.ts",
  "src/i18n-learning.ts",
  "src/i18n-ui-completion.ts"
];

function visit(node, callback) {
  callback(node);
  ts.forEachChild(node, (child) => visit(child, callback));
}

async function readRows(file) {
  const text = await readFile(path.join(root, file), "utf8");
  const parsed = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const rows = [];
  visit(parsed, (node) => {
    if (
      ts.isArrayLiteralExpression(node)
      && node.elements.length === 7
      && node.elements.every((element) => ts.isStringLiteralLike(element))
    ) rows.push(node.elements.map((element) => element.text));
  });
  return rows;
}

const rows = (await Promise.all(translationFiles.map(readRows))).flat();
if (!rows.length) throw new Error("No runtime translation rows were found.");

const expectedFiles = new Map(localeColumns.map(([locale, column]) => {
  const messages = new Map();
  for (const row of rows) messages.set(row[0], row[column]);
  const payload = {
    schemaVersion: "sgp-klp-runtime-i18n-v1",
    locale,
    messages: [...messages.entries()]
  };
  return [`${locale}.json`, `${JSON.stringify(payload)}\n`];
}));

if (checkOnly) {
  const stale = [];
  for (const [file, expected] of expectedFiles) {
    const actual = await readFile(path.join(outputDirectory, file), "utf8").catch(() => "");
    if (actual !== expected) stale.push(file);
  }
  if (stale.length) throw new Error(`Runtime translation projections are stale: ${stale.join(", ")}. Run npm run sync:i18n-runtime.`);
  console.log(`Runtime translation projections are current (${rows.length} source rows, ${expectedFiles.size} locale chunks).`);
} else {
  await mkdir(outputDirectory, { recursive: true });
  await Promise.all([...expectedFiles].map(([file, contents]) => writeFile(path.join(outputDirectory, file), contents)));
  console.log(`Generated ${expectedFiles.size} runtime locale chunks from ${rows.length} translation rows.`);
}
