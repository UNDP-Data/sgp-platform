import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const register = JSON.parse(fs.readFileSync(path.join(root, "docs/operational-workspace-traceability.json"), "utf8"));
const requireComplete = process.argv.includes("--require-complete");
const testFiles = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(target);
    else if (/\.(test\.ts|spec\.ts)$/.test(entry.name)) testFiles.push(target);
  }
}
walk(path.join(root, "tests"));
const testText = testFiles.map((file) => fs.readFileSync(file, "utf8")).join("\n");
const expected = { targetRequirements: 152, legacyRequirements: 96, legacyDirect: 83, legacyDependency: 3, legacyDeferred: 10, phases: 12, documents: 31, stakeholders: 21 };
for (const [key, value] of Object.entries(expected)) {
  if (register.counts[key] !== value) throw new Error(`Traceability ${key}: expected ${value}, received ${register.counts[key]}.`);
}
const unique = (items, key) => new Set(items.map((item) => item[key])).size === items.length;
if (!unique(register.requirements, "id") || !unique(register.legacyCrosswalk, "id")) throw new Error("Requirement IDs must be unique.");
for (const item of register.requirements) {
  if (!item.source || !item.implementation?.length || !item.testIds?.length || !["implemented", "partial", "unverified"].includes(item.status)) throw new Error(`Target requirement ${item.id} has malformed evidence.`);
  const missingTestIds = item.testIds.filter((testId) => !new RegExp(`\\b${testId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(testText));
  const requirementTestFound = new RegExp(`\\b${item.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(testText);
  if (JSON.stringify(missingTestIds) !== JSON.stringify(item.evidence?.missingTestIds || [])) throw new Error(`${item.id} has stale test evidence. Regenerate the traceability register.`);
  if (requirementTestFound !== Boolean(item.evidence?.requirementTestFound)) throw new Error(`${item.id} has stale requirement-level test evidence. Regenerate the traceability register.`);
  for (const component of item.implementation) {
    const [file, anchor] = component.split("#", 2);
    if (!fs.existsSync(path.join(root, file))) throw new Error(`${item.id} references missing implementation ${file}.`);
    if (anchor && !new RegExp(`\\b${anchor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(fs.readFileSync(path.join(root, file), "utf8"))) throw new Error(`${item.id} references missing implementation anchor ${component}.`);
  }
  if (item.status === "implemented" && (missingTestIds.length || !requirementTestFound)) throw new Error(`${item.id} is marked implemented without requirement-level test evidence.`);
}
for (const item of register.legacyCrosswalk) if (!item.mapping || !["direct", "dependency", "deferred"].includes(item.disposition)) throw new Error(`Legacy requirement ${item.id} is not dispositioned.`);
for (const [name, prefix, count] of [["phases", "P", 12], ["documents", "D", 31], ["stakeholders", "ST", 21]]) {
  const items = register.metadataCrosswalk[name];
  if (items.length !== count || !unique(items, "code") || items.some((item) => !item.code.startsWith(prefix))) throw new Error(`${name} crosswalk is incomplete.`);
}
const statusCounts = register.requirements.reduce((counts, item) => ({ ...counts, [item.status]: (counts[item.status] || 0) + 1 }), {});
for (const key of ["implemented", "partial", "unverified"]) if ((register.counts[key] || 0) !== (statusCounts[key] || 0)) throw new Error(`Traceability ${key} count is stale.`);
if (requireComplete && statusCounts.implemented !== register.requirements.length) {
  const outstanding = register.requirements.filter((item) => item.status !== "implemented").map((item) => item.id);
  throw new Error(`Acceptance is incomplete: ${outstanding.length} target requirements still lack verified evidence (${outstanding.slice(0, 12).join(", ")}${outstanding.length > 12 ? ", …" : ""}).`);
}
console.log(`Operational traceability valid: ${register.counts.targetRequirements} target; ${statusCounts.implemented || 0} implemented, ${statusCounts.partial || 0} partial, ${statusCounts.unverified || 0} unverified.`);
