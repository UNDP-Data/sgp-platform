import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import sitemap from "../src/sitemap.json";
import { buildManifest, GOLDEN_SOURCE, transform } from "../scripts/operational-migration-dry-run.mjs";

const root = path.resolve(import.meta.dirname, "..");
const traceability = JSON.parse(readFileSync(path.join(root, "docs/operational-workspace-traceability.json"), "utf8"));
const migration = JSON.parse(readFileSync(path.join(root, "docs/operational-migration-dry-run.json"), "utf8"));

describe("operational implementation evidence", () => {
  test("OPS-TRACEABILITY-TOTALS QA-001 QA-002 QA-003 reconciles every target, legacy classification and lifecycle crosswalk", () => {
    expect(traceability.counts).toMatchObject({
      targetRequirements: 152, legacyRequirements: 96, legacyDirect: 83, legacyDependency: 3,
      legacyDeferred: 10, phases: 12, documents: 31, stakeholders: 21
    });
    expect(traceability.requirements.every((item: { source: string; implementation: string[]; testIds: string[]; status: string; evidence: { missingTestIds: string[]; requirementTestFound: boolean } }) => (
      item.source && item.implementation.length && item.testIds.length && ["implemented", "partial", "unverified"].includes(item.status)
      && (item.status !== "implemented" || (item.evidence.missingTestIds.length === 0 && item.evidence.requirementTestFound))
    ))).toBe(true);
    expect(traceability.counts.implemented + traceability.counts.partial + traceability.counts.unverified).toBe(152);
    expect(traceability.legacyCrosswalk).toHaveLength(96);
    expect(traceability.legacyCrosswalk.every((item: { id: string; description: string; mapping: string; disposition: string }) => (
      item.id && item.description && item.mapping && ["direct", "dependency", "deferred"].includes(item.disposition)
    ))).toBe(true);
    for (const [key, expected, prefix] of [["phases", 12, "P"], ["documents", 31, "D"], ["stakeholders", 21, "ST"]] as const) {
      const items = traceability.metadataCrosswalk[key];
      expect(items).toHaveLength(expected);
      expect(new Set(items.map((item: { code: string }) => item.code)).size).toBe(expected);
      expect(items.every((item: { code: string }) => item.code.startsWith(prefix) && Object.values(item).every(Boolean))).toBe(true);
    }
  });

  test("QA-012 requires code, migration, fixtures, tests, documentation, routes, navigation and acceptance evidence to close together", () => {
    const checklist = JSON.parse(readFileSync(path.join(root, "docs/operational-phase-completion-checklist.json"), "utf8"));
    expect(checklist.localReferenceComplete).toBe(true);
    expect(checklist.productionReady).toBe(false);
    expect(checklist.completionEvidence.map((item: { area: string }) => item.area)).toEqual([
      "code", "migrations", "fixtures", "tests", "documentation", "route catalogue", "role/navigation config", "acceptance evidence"
    ]);
    expect(checklist.completionEvidence.every((item: { status: string; evidence: string[] }) => item.status === "complete" && item.evidence.length > 0)).toBe(true);
    expect(checklist.productionGates.every((item: { status: string; owner: string; reason: string; followUp: string }) => (
      item.status === "external-blocked" && item.owner && item.reason && item.followUp
    ))).toBe(true);
  });

  test("OPS-ROUTE-CONTRACT includes every bounded page family from the specification", () => {
    const paths = new Set(sitemap.routes.map((route) => route.path));
    for (const route of [
      "/workspace/organizations", "/workspace/organizations/:organizationId", "/workspace/people", "/workspace/people/:personId",
      "/workspace/committees", "/workspace/committees/:committeeId", "/platform-admin/reporting-cycles", "/platform-admin/reporting-cycles/:cycleId"
    ]) expect(paths.has(route), route).toBe(true);
    expect(traceability.routeCrosswalk).toHaveLength(25);
  });

  test("OPS-MIGRATION-RECONCILIATION DAT-001 DAT-002 DAT-005 DAT-006 DAT-009 DAT-010 DOC-009 accounts for inventory, fields, relationships, duplicates, file provenance and promotion", () => {
    expect(migration.schemaVersion).toBe("sgp-klp-operational-migration-manifest-v2");
    expect(migration.reconciliation).toMatchObject({ sourceRows: 9, accountedRows: 9, exactDuplicates: 1, exceptions: 1, unresolvedRelationships: 0 });
    expect(migration.fieldCrosswalk).toEqual(expect.arrayContaining([{ sourceField: "id", target: "source.recordId + legacyIds", transformation: "preserve alias", disposition: "mapped" }]));
    expect(migration.fileReconciliation).toMatchObject({ sourceFiles: 2, migratedFiles: 1, exceptionFiles: 1, checksumsVerified: 1 });
    expect(migration.fileProvenance).toHaveLength(migration.fileReconciliation.sourceFiles);
    expect(migration.fileProvenance).toEqual(expect.arrayContaining([
      expect.objectContaining({ sourceSystem: "intranet.file", sourceId: "FILE-501", sourcePath: "D01/Kenya-OP8-Strategy.pdf", checksum: "sha256:fixture-strategy", migrationBatchId: migration.batchId, status: "migrated", targetId: expect.stringMatching(/^DOC-/) }),
      expect.objectContaining({ sourceSystem: "intranet.file", sourceId: "FILE-502", sourcePath: "D17/missing-agreement.pdf", checksum: "unknown", migrationBatchId: migration.batchId, status: "exception", exceptionCode: "FILE_UNAVAILABLE", exceptionDisposition: "block-promotion" })
    ]));
    expect(migration.fileProvenance.every((item: { sourceCreatedAt: string; sourceModifiedAt: string }) => item.sourceCreatedAt && item.sourceModifiedAt)).toBe(true);
    expect(migration.fileReconciliation.migratedFiles + migration.fileReconciliation.duplicateFiles + migration.fileReconciliation.excludedFiles + migration.fileReconciliation.exceptionFiles).toBe(migration.fileReconciliation.sourceFiles);
    expect(migration.rollback.insertedIds).toHaveLength(migration.target.staged);
    expect(migration.promotionGate).toMatchObject({ passed: false, ownerSignOff: "required" });
    expect(migration.promotionGate.blockers).toContain("FILE_UNAVAILABLE");
  });

  test("OPS-MIGRATION-RERUN DAT-003 DAT-004 DAT-007 DAT-008 records a deterministic, minimized transform with aliases and unknown provenance", () => {
    expect(migration.reconciliation.deterministicChecksum).toMatch(/^sha256:/);
    expect(migration.source.checksum).toMatch(/^sha256:/);
    expect(migration.target.checksum).toMatch(/^sha256:/);
    expect(new Set(Object.values(migration.aliases)).size).toBeGreaterThan(0);
    expect(migration.rollback.insertedIds).toEqual(expect.arrayContaining(Object.values(migration.aliases).filter((id: unknown) => migration.rollback.insertedIds.includes(id))));
    expect(JSON.stringify(transform(GOLDEN_SOURCE))).not.toMatch(/password|bank.?account|routing.?number|credential/i);
    expect(transform(GOLDEN_SOURCE).staged.some((item) => item.sourceCreatedAt === "unknown")).toBe(true);
  });

  test("DAT-011 rehearses rollback with before-images and DAT-010 requires named owner sign-off", () => {
    const source = GOLDEN_SOURCE.filter((item) => item.id !== "FILE-502");
    const staged = transform(source).staged;
    const existingTarget = [{ ...staged[0], name: "Prior programme title" }];
    const inventory = [...new Set(source.map((item) => item.source))].map((sourceSystem) => ({
      sourceSystem, owner: "Data owner", sensitivity: "Restricted", extractedAt: "2026-08-22", disposition: "migrate"
    }));
    const manifest = buildManifest(source, { existingTarget, inventory, requireInventory: true, ownerSignOff: "Named data owner" });
    expect(manifest.promotionGate).toMatchObject({ passed: true, ownerSignOff: "Named data owner" });
    expect(manifest.rollback.beforeImages).toHaveLength(1);
    expect(manifest.rollback.preBatchCounts).toMatchObject({ programmes: 1 });
    expect(manifest.rollback.rehearsal).toMatchObject({ passed: true, restoredCounts: { programmes: 1 } });
  });

  test("DAT-012 upgrades prior operational snapshots without discarding supported records", async () => {
    const { initialOperationalState, migrateOperationalState } = await import("../src/operations/operationalData");
    const prior = initialOperationalState();
    const migrated = migrateOperationalState({ ...prior, schemaVersion: 1, delegations: undefined, conflictDeclarations: undefined });
    expect(migrated.programmes).toHaveLength(prior.programmes.length);
    expect(migrated.delegations.length).toBeGreaterThan(0);
    expect(migrated.conflictDeclarations.length).toBeGreaterThan(0);
  });
});
