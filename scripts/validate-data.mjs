import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const generated = path.join(root, "public/generated");
const required = [
  "provenance.json",
  "portfolio/data/projects.runtime.json",
  "portfolio/data/cofinancing.runtime.json",
  "portfolio/data/content-profiles.json",
  "portfolio/data/country-aliases.json",
  "portfolio/data/data-dictionary.json",
  "portfolio/geo/world-countries.geojson",
  "portfolio/geo/authoritative-provenance.json",
  "knowledge/archive-index.json",
  "knowledge/editorial-index.json",
  "audits/indicator-completeness.json"
];
for (const relative of required) JSON.parse(await readFile(path.join(generated, relative), "utf8"));
const provenance = JSON.parse(await readFile(path.join(generated, "provenance.json"), "utf8"));
if (provenance.schemaVersion !== "sgp-klp-mvp-provenance-v1" || !Array.isArray(provenance.sources)) throw new Error("Generated data provenance is malformed");
if (provenance.sources.some((source) => source.validation !== "passed")) throw new Error("Generated data contains a failed validation");
const artifactNames = new Set();
for (const source of provenance.sources) {
  if (typeof source.artifact !== "string" || !source.artifact) throw new Error("Generated data provenance contains an invalid artifact path");
  const artifactPath = path.resolve(generated, source.artifact);
  const relativePath = path.relative(generated, artifactPath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) throw new Error(`Generated data artifact escapes the package: ${source.artifact}`);
  if (artifactNames.has(source.artifact)) throw new Error(`Generated data provenance contains a duplicate artifact: ${source.artifact}`);
  artifactNames.add(source.artifact);
  const buffer = await readFile(artifactPath);
  const digest = createHash("sha256").update(buffer).digest("hex");
  if (digest !== source.sha256) throw new Error(`Generated data checksum mismatch: ${source.artifact}`);
  if (buffer.length !== source.bytes) throw new Error(`Generated data byte count mismatch: ${source.artifact}`);
}
for (const relative of required.slice(1)) {
  if (!artifactNames.has(relative)) throw new Error(`Generated data provenance is missing: ${relative}`);
}
console.log(`Validated ${provenance.sources.length} checksummed generated artifacts and provenance manifest`);
