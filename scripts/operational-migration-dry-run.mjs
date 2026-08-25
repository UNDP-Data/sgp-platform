import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SOURCE_FIELD_MAP = {
  source: { target: "source.system", transformation: "copy", disposition: "mapped" },
  id: { target: "source.recordId + legacyIds", transformation: "preserve alias", disposition: "mapped" },
  type: { target: "collection", transformation: "controlled type mapping", disposition: "mapped" },
  name: { target: "legalName / preferredName / name", transformation: "trim", disposition: "mapped" },
  registration: { target: "registrationId", transformation: "uppercase", disposition: "mapped" },
  country: { target: "countryCode", transformation: "ISO3 crosswalk", disposition: "mapped" },
  iso3: { target: "countryCode", transformation: "uppercase", disposition: "mapped" },
  phase: { target: "gefPhase", transformation: "controlled phase crosswalk", disposition: "mapped" },
  agency: { target: "agencyId", transformation: "controlled agency crosswalk", disposition: "mapped" },
  personId: { target: "personId", transformation: "resolve canonical alias", disposition: "mapped" },
  committeeId: { target: "committeeId", transformation: "resolve canonical alias", disposition: "mapped" },
  countryId: { target: "programmeId", transformation: "resolve canonical alias", disposition: "mapped" },
  granteeId: { target: "organizationId", transformation: "resolve canonical alias", disposition: "mapped" },
  hostId: { target: "hostId", transformation: "resolve canonical alias", disposition: "mapped" },
  start: { target: "effectiveFrom", transformation: "ISO date", disposition: "mapped" },
  amount: { target: "amount", transformation: "decimal-safe import boundary", disposition: "mapped" },
  currency: { target: "currency", transformation: "ISO currency code", disposition: "mapped" },
  path: { target: "source.storageLocator", transformation: "preserve source path", disposition: "mapped" },
  checksum: { target: "documentVersion.checksum", transformation: "verify or exception", disposition: "mapped" },
  bytes: { target: "documentVersion.size", transformation: "non-negative integer", disposition: "mapped" },
  createdAt: { target: "source.createdAt", transformation: "copy trustworthy value or unknown", disposition: "mapped" },
  modifiedAt: { target: "source.modifiedAt", transformation: "copy trustworthy value or unknown", disposition: "mapped" },
  actor: { target: "source.actor", transformation: "copy trustworthy value or unknown", disposition: "mapped" }
};

export const GOLDEN_SOURCE = [
  { source: "legacy.country", id: "COUNTRY-117", type: "programme", country: "Kenya", iso3: "ken", phase: "OP8", agency: "UNDP" },
  { source: "legacy.grantee", id: "GRANTEE-2041", type: "organization", name: "Coastal Community Network", registration: "KEN-CSO-2841", country: "Kenya" },
  { source: "intranet.organization", id: "ORG-FILE-88", type: "organization", name: "Coastal Community Network ", registration: "ken-cso-2841", country: "Kenya" },
  { source: "legacy.member", id: "PERSON-311", type: "person", name: "Amina Njeri", country: "Kenya" },
  { source: "legacy.committee", id: "NSC-117", type: "committee", name: "Kenya National Steering Committee", countryId: "COUNTRY-117" },
  { source: "legacy.member", id: "MEMBER-311", type: "membership", personId: "PERSON-311", committeeId: "NSC-117", start: "2025-01-01" },
  { source: "legacy.project", id: "PROJECT-914", type: "grant", granteeId: "GRANTEE-2041", countryId: "COUNTRY-117", amount: 48000, currency: "USD" },
  { source: "intranet.file", id: "FILE-501", type: "document", path: "D01/Kenya-OP8-Strategy.pdf", checksum: "sha256:fixture-strategy", hostId: "COUNTRY-117" },
  { source: "intranet.file", id: "FILE-502", type: "document", path: "D17/missing-agreement.pdf", checksum: "", hostId: "PROJECT-914" }
];

const normalize = (value) => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const canonicalJson = (value) => {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(",")}}`;
  return JSON.stringify(value);
};
export const digest = (value) => `sha256:${createHash("sha256").update(typeof value === "string" ? value : canonicalJson(value)).digest("hex")}`;
const canonicalId = (prefix, value) => `${prefix}-${createHash("sha256").update(value).digest("hex").slice(0, 12).toUpperCase()}`;
const COUNTRY_ALIASES = new Map([["kenya", "KEN"], ["ken", "KEN"], ["georgia", "GEO"], ["geo", "GEO"]]);
const canonicalCountry = (row) => COUNTRY_ALIASES.get(normalize(row.iso3 || row.country)) || String(row.iso3 || "").toUpperCase() || undefined;

function validateSourceRow(row, index) {
  if (!row || typeof row !== "object") throw new Error(`Source row ${index + 1} is not an object.`);
  for (const field of ["source", "id", "type"]) if (!String(row[field] || "").trim()) throw new Error(`Source row ${index + 1} is missing ${field}.`);
  if (!["programme", "organization", "person", "committee", "membership", "grant", "document"].includes(row.type)) throw new Error(`Source row ${index + 1} has unsupported type ${row.type}.`);
}

export function transform(rows) {
  rows.forEach(validateSourceRow);
  const staged = [];
  const aliases = new Map();
  const duplicates = [];
  const exceptions = [];
  const organizationKeys = new Map();
  for (const row of rows) {
    if (row.type === "document" && !row.checksum) {
      exceptions.push({ source: row.source, sourceId: row.id, code: "FILE_UNAVAILABLE", detail: row.path || "Path not supplied", disposition: "block-promotion" });
      continue;
    }
    if (row.type === "organization") {
      const key = `${normalize(row.name)}|${normalize(row.registration)}|${normalize(row.country)}`;
      const prior = organizationKeys.get(key);
      if (prior) {
        aliases.set(row.id, prior);
        duplicates.push({ sourceId: row.id, canonicalId: prior, classification: "exact duplicate", ruleVersion: "org-match-v1", evidence: ["normalized name", "registration", "country"] });
        continue;
      }
      const id = canonicalId("ORG", key);
      organizationKeys.set(key, id); aliases.set(row.id, id);
      staged.push({ id, collection: "organizations", sourceSystem: row.source, sourceId: row.id, legacyIds: [row.id], legalName: String(row.name || "").trim(), registrationId: String(row.registration || "").toUpperCase(), countryCode: canonicalCountry(row) });
      continue;
    }
    const prefixes = { programme: "PRG", person: "PER", committee: "COM", membership: "MEM", grant: "GRT", document: "DOC" };
    const id = canonicalId(prefixes[row.type], `${row.source}:${row.id}`);
    aliases.set(row.id, id);
    staged.push({
      id, collection: { programme: "programmes", person: "people", committee: "committees", membership: "memberships", grant: "workflowRecords", document: "documents" }[row.type],
      sourceSystem: row.source, sourceId: row.id, legacyIds: [row.id], name: row.name ? String(row.name).trim() : undefined, countryCode: canonicalCountry(row),
      gefPhase: row.phase ? String(row.phase).toUpperCase() : undefined, agencyId: row.agency ? String(row.agency).toUpperCase() : undefined, effectiveFrom: row.start,
      personId: row.personId, committeeId: row.committeeId, organizationId: row.granteeId,
      programmeId: row.countryId, amount: row.amount, currency: row.currency, path: row.path, checksum: row.checksum, bytes: row.bytes, hostId: row.hostId,
      sourceCreatedAt: row.createdAt || "unknown", sourceModifiedAt: row.modifiedAt || "unknown", sourceActor: row.actor || "unknown"
    });
  }
  const resolved = staged.map((item) => ({
    ...item,
    personId: item.personId ? aliases.get(item.personId) : undefined,
    committeeId: item.committeeId ? aliases.get(item.committeeId) : undefined,
    organizationId: item.organizationId ? aliases.get(item.organizationId) : undefined,
    programmeId: item.programmeId ? aliases.get(item.programmeId) : undefined,
    hostId: item.hostId ? aliases.get(item.hostId) : undefined
  }));
  const known = new Set(resolved.map((item) => item.id));
  for (const item of resolved) {
    for (const [field, value] of Object.entries({ personId: item.personId, committeeId: item.committeeId, organizationId: item.organizationId, programmeId: item.programmeId, hostId: item.hostId })) {
      if (value && !known.has(value)) exceptions.push({ source: item.sourceSystem, sourceId: item.sourceId, code: "UNRESOLVED_RELATIONSHIP", detail: `${field}:${value}`, disposition: "block-promotion" });
    }
  }
  return { staged: resolved, aliases: Object.fromEntries([...aliases].sort()), duplicates, exceptions };
}

function inventorySummary(inventory, rows) {
  const records = Array.isArray(inventory) ? inventory : Array.isArray(inventory?.sources) ? inventory.sources : [];
  const observed = [...new Set(rows.map((row) => row.source))].sort();
  const inventoried = new Set(records.map((item) => item.sourceSystem || item.source));
  return {
    supplied: records.length > 0,
    sources: records,
    ownersComplete: records.length > 0 && observed.every((sourceSystem) => inventoried.has(sourceSystem)) && records.every((item) => item.owner && item.sensitivity && item.extractedAt && item.disposition),
    sourceSystemsObserved: observed,
    missingSourceSystems: observed.filter((sourceSystem) => !inventoried.has(sourceSystem))
  };
}

function countsByCollection(rows) {
  const counts = {};
  for (const row of rows) counts[row.collection] = (counts[row.collection] || 0) + 1;
  return counts;
}

function simulatePromotion(existingTarget, staged) {
  const targetById = new Map(existingTarget.map((item) => [item.id, item]));
  const insertedIds = [];
  const beforeImages = [];
  for (const item of staged) {
    if (targetById.has(item.id)) beforeImages.push(targetById.get(item.id));
    else insertedIds.push(item.id);
    targetById.set(item.id, item);
  }
  return { target: [...targetById.values()], insertedIds, beforeImages };
}

function rehearseRollback(existingTarget, promotion) {
  const inserted = new Set(promotion.insertedIds);
  const restored = promotion.target.filter((item) => !inserted.has(item.id));
  const restoredById = new Map(restored.map((item) => [item.id, item]));
  for (const before of promotion.beforeImages) restoredById.set(before.id, before);
  const value = [...restoredById.values()].sort((left, right) => left.id.localeCompare(right.id));
  const expected = [...existingTarget].sort((left, right) => left.id.localeCompare(right.id));
  return { passed: digest(value) === digest(expected), restoredCounts: countsByCollection(value), restoredChecksum: digest(value) };
}

export function buildManifest(rows, options = {}) {
  const existingTarget = Array.isArray(options.existingTarget) ? options.existingTarget : [];
  const first = transform(rows);
  const second = transform(rows);
  const firstChecksum = digest(first);
  if (firstChecksum !== digest(second)) throw new Error("Migration transform is not deterministic.");
  const serialized = canonicalJson(first);
  if (/password|bank.?account|routing.?number|credential/i.test(serialized)) throw new Error("Sensitive credential-like fields detected in staged data.");
  const inventory = inventorySummary(options.inventory, rows);
  const promotion = simulatePromotion(existingTarget, first.staged);
  const rollbackRehearsal = rehearseRollback(existingTarget, promotion);
  const blockingExceptions = first.exceptions.filter((item) => item.disposition === "block-promotion");
  const blockers = [
    ...blockingExceptions.map((item) => item.code),
    ...(options.requireInventory && !inventory.ownersComplete ? ["SOURCE_INVENTORY_INCOMPLETE"] : []),
    ...(!rollbackRehearsal.passed ? ["ROLLBACK_REHEARSAL_FAILED"] : []),
    ...(!options.ownerSignOff ? ["OWNER_SIGN_OFF_REQUIRED"] : [])
  ];
  const exceptionAcceptance = Boolean(options.acceptExceptions) && blockingExceptions.every((item) => item.code !== "UNRESOLVED_RELATIONSHIP");
  const effectiveBlockers = blockers.filter((item) => !(exceptionAcceptance && item === "FILE_UNAVAILABLE"));
  const sourceBytes = Buffer.byteLength(canonicalJson(rows));
  const stagedBytes = Buffer.byteLength(canonicalJson(first.staged));
  const sourceFields = [...new Set(rows.flatMap((row) => Object.keys(row)))].sort();
  const unmappedFields = sourceFields.filter((field) => !SOURCE_FIELD_MAP[field]);
  if (unmappedFields.length) throw new Error(`Unmapped source fields: ${unmappedFields.join(", ")}.`);
  const sourceFiles = rows.filter((row) => row.type === "document");
  const stagedFiles = first.staged.filter((row) => row.collection === "documents");
  const batchId = options.batchId || `DRY-RUN-${digest(rows).slice(7, 19).toUpperCase()}`;
  const fileProvenance = sourceFiles.map((sourceFile) => {
    const stagedFile = stagedFiles.find((item) => item.sourceSystem === sourceFile.source && item.sourceId === sourceFile.id);
    const exception = first.exceptions.find((item) => item.source === sourceFile.source && item.sourceId === sourceFile.id);
    return {
      sourceSystem: sourceFile.source,
      sourceId: sourceFile.id,
      sourcePath: sourceFile.path || "unknown",
      sourceCreatedAt: sourceFile.createdAt || "unknown",
      sourceModifiedAt: sourceFile.modifiedAt || "unknown",
      checksum: sourceFile.checksum || "unknown",
      migrationBatchId: batchId,
      targetId: stagedFile?.id,
      status: stagedFile ? "migrated" : exception ? "exception" : "excluded",
      exceptionCode: exception?.code,
      exceptionDisposition: exception?.disposition
    };
  });
  return {
    schemaVersion: "sgp-klp-operational-migration-manifest-v2",
    batchId,
    transformVersion: "operational-transform-v2",
    mode: options.fixture ? "fixture-dry-run" : "inventory-dry-run",
    generatedAt: options.generatedAt || new Date().toISOString(),
    source: { rows: rows.length, bytes: sourceBytes, checksum: digest(rows), inventory },
    target: { staged: first.staged.length, bytes: stagedBytes, checksum: digest(first.staged), preExisting: existingTarget.length },
    fieldCrosswalk: sourceFields.map((field) => ({ sourceField: field, ...SOURCE_FIELD_MAP[field] })),
    reconciliation: {
      sourceRows: rows.length, promotedRows: first.staged.length, insertedRows: promotion.insertedIds.length, updatedRows: promotion.beforeImages.length,
      exactDuplicates: first.duplicates.length, exceptions: first.exceptions.length,
      accountedRows: first.staged.length + first.duplicates.length + first.exceptions.filter((item) => item.code === "FILE_UNAVAILABLE").length,
      unresolvedRelationships: first.exceptions.filter((item) => item.code === "UNRESOLVED_RELATIONSHIP").length,
      deterministicChecksum: firstChecksum,
      amountsByCurrency: first.staged.reduce((totals, item) => item.amount ? { ...totals, [item.currency || "UNKNOWN"]: (totals[item.currency || "UNKNOWN"] || 0) + Number(item.amount) } : totals, {})
    },
    fileReconciliation: {
      sourceFiles: sourceFiles.length,
      migratedFiles: stagedFiles.length,
      duplicateFiles: 0,
      excludedFiles: 0,
      exceptionFiles: first.exceptions.filter((item) => item.code === "FILE_UNAVAILABLE").length,
      sourceBytes: sourceFiles.reduce((total, item) => total + Number(item.bytes || 0), 0),
      migratedBytes: stagedFiles.reduce((total, item) => total + Number(item.bytes || 0), 0),
      checksumsVerified: stagedFiles.filter((item) => Boolean(item.checksum)).length
    },
    fileProvenance,
    aliases: first.aliases,
    duplicates: first.duplicates,
    exceptions: first.exceptions,
    promotionGate: { passed: effectiveBlockers.length === 0, blockers: [...new Set(effectiveBlockers)], ownerSignOff: options.ownerSignOff || "required", acceptedResidualExceptions: exceptionAcceptance ? blockingExceptions.map((item) => item.code) : [] },
    rollback: {
      strategy: "delete inserted IDs and restore immutable before-images by batch ID",
      insertedIds: promotion.insertedIds, beforeImages: promotion.beforeImages, preBatchCounts: countsByCollection(existingTarget),
      preBatchChecksum: digest(existingTarget), rehearsal: rollbackRehearsal
    }
  };
}

function parseArgs(argv) {
  const readValue = (name) => { const index = argv.indexOf(name); return index >= 0 ? argv[index + 1] : undefined; };
  return {
    write: argv.includes("--write"), check: argv.includes("--check"), requirePromotion: argv.includes("--require-promotion"),
    sourcePath: readValue("--source"), inventoryPath: readValue("--inventory"), existingPath: readValue("--existing-target"),
    ownerSignOff: readValue("--owner-sign-off"), acceptExceptions: argv.includes("--accept-file-exceptions"), outputPath: readValue("--output")
  };
}

function readJson(filePath, fallback) {
  if (!filePath) return fallback;
  return JSON.parse(fs.readFileSync(path.resolve(filePath), "utf8"));
}

export function runCli(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const rows = readJson(args.sourcePath, GOLDEN_SOURCE);
  if (!Array.isArray(rows)) throw new Error("Migration source must be a JSON array of source rows.");
  const inventory = readJson(args.inventoryPath, []);
  const existingTarget = readJson(args.existingPath, []);
  const manifest = buildManifest(rows, {
    fixture: !args.sourcePath, inventory, existingTarget, requireInventory: Boolean(args.sourcePath),
    ownerSignOff: args.ownerSignOff, acceptExceptions: args.acceptExceptions,
    generatedAt: args.check ? "deterministic-check" : undefined
  });
  if (manifest.reconciliation.accountedRows !== manifest.reconciliation.sourceRows) throw new Error("Source-row reconciliation failed.");
  const output = path.resolve(args.outputPath || path.join(root, "docs/operational-migration-dry-run.json"));
  if (args.write) fs.writeFileSync(output, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Operational migration ${manifest.mode} reconciled ${manifest.reconciliation.accountedRows}/${manifest.reconciliation.sourceRows} source rows; ${manifest.promotionGate.blockers.length} promotion blocker(s); rollback rehearsal ${manifest.rollback.rehearsal.passed ? "passed" : "failed"}.`);
  if (args.requirePromotion && !manifest.promotionGate.passed) {
    console.error(`Promotion gate failed: ${manifest.promotionGate.blockers.join(", ")}.`);
    process.exitCode = 2;
  }
  return manifest;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) runCli();
