import { beforeEach, describe, expect, test } from "vitest";
import {
  amrResultSourceLineageIssues,
  resolveAmrResultSource
} from "../src/operations/amrResultLineage";
import { calculateAmrSnapshot } from "../src/operations/operationalData";
import { useOperationalStore } from "../src/operations/operationalStore";
import {
  freezeWorkflowVersion,
  workflowDocumentManifest,
  workflowFrozenVersionChecksum
} from "../src/workspace/workflowModel";
import { BackendDomain } from "../server/domain";
import { generateAmrOutput } from "../server/reportOutputs";
import { initialBackendState, type BackendState } from "../server/state";

function stateWithFrozenResult() {
  const state = initialBackendState();
  const result = state.records.find((record) => record.id === "KEN-RES-014")!;
  const manifest = workflowDocumentManifest(result, state.operations);
  const version = freezeWorkflowVersion(
    result,
    "national-coordinator",
    "Country validated source version",
    "2026-08-22T09:00:00.000Z",
    { userId: "demo-national-coordinator", personId: "PER-KEN-001", appointmentIds: ["APT-KEN-NC-001"], delegationIds: [] },
    manifest
  );
  result.frozenVersions = [version];
  return { state, result, version };
}

function memoryDomain(initial: BackendState) {
  let backendState = structuredClone(initial);
  let revision = 1;
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(backendState),
    writeState: (next: BackendState) => {
      backendState = structuredClone(next);
      revision += 1;
      return { revision, updatedAt: "2026-08-22T12:00:00.000Z" };
    },
    revision: () => ({ revision, updatedAt: "2026-08-22T12:00:00.000Z" }),
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return { domain: new BackendDomain(database), state: () => structuredClone(backendState) };
}

describe("WF-007 to WF-008 exact result lineage", () => {
  beforeEach(() => useOperationalStore.getState().resetOperations());

  test("resolves an AMR source from the latest frozen result rather than client values", () => {
    const { state, result, version } = stateWithFrozenResult();
    const report = state.operations.countryReports[0];
    const cycle = state.operations.reportingCycles[0];
    const resolved = resolveAmrResultSource(report, cycle, state.operations, state.records, version.id);

    expect(resolved).toMatchObject({
      ok: true,
      value: {
        source: {
          projectId: "KEN-GRT-014",
          resultRecordId: result.id,
          resultVersionId: version.id,
          resultVersion: version.version,
          sourceChecksum: version.checksum,
          evidenceVersionIds: ["DV-KEN-D20-001"],
          indicatorVersion: cycle.indicatorSetVersion,
          reportingPeriod: "2026",
          value: 120,
          validated: true,
          eligible: true
        }
      }
    });
    expect(version.checksum).toBe(workflowFrozenVersionChecksum(version));
  });

  test("rejects an unfrozen, superseded, forged, out-of-year or ungoverned result version", () => {
    const { state, result, version } = stateWithFrozenResult();
    const report = state.operations.countryReports[0];
    const cycle = state.operations.reportingCycles[0];
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records, "MISSING-V1")).toMatchObject({ ok: false });

    const countryValidatedOnly = structuredClone(result);
    countryValidatedOnly.stageIndex = 2;
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records.map((item) => item.id === countryValidatedOnly.id ? countryValidatedOnly : item), version.id)).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("Reporting ready")])
    });

    const incompleteScope = structuredClone(result);
    incompleteScope.scope.agencyId = undefined;
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records.map((item) => item.id === incompleteScope.id ? incompleteScope : item), version.id)).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("exact country, programme and UNDP scope")])
    });

    const forged = structuredClone(result);
    forged.frozenVersions[0].checksum = "fnv1a:forged";
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records.map((item) => item.id === forged.id ? forged : item), version.id)).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("frozen checksum")])
    });

    const wrongYear = structuredClone(result);
    wrongYear.frozenVersions[0].values.reportingPeriod = "2025";
    wrongYear.frozenVersions[0].checksum = workflowFrozenVersionChecksum(wrongYear.frozenVersions[0]);
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records.map((item) => item.id === wrongYear.id ? wrongYear : item), version.id)).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("reporting year")])
    });

    const missingEvidence = structuredClone(result);
    missingEvidence.frozenVersions[0].values.evidenceVersionId = "DV-MISSING";
    missingEvidence.frozenVersions[0].documentVersionIds = [];
    missingEvidence.frozenVersions[0].checksum = workflowFrozenVersionChecksum(missingEvidence.frozenVersions[0]);
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records.map((item) => item.id === missingEvidence.id ? missingEvidence : item), version.id)).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("does not resolve")])
    });
  });

  test("accepts grant-owned D20 evidence but rejects an unrelated same-programme document", () => {
    const { state, result, version } = stateWithFrozenResult();
    const report = state.operations.countryReports[0];
    const cycle = state.operations.reportingCycles[0];
    const grantOwnedOperations = structuredClone(state.operations);
    const d20 = grantOwnedOperations.documents.find((document) => document.id === "DOC-KEN-D20-001")!;
    d20.ownerIds = ["KEN-GRT-014"];
    d20.scope.recordIds = ["KEN-GRT-014"];
    grantOwnedOperations.recordLinks = grantOwnedOperations.recordLinks.filter((link) => !(link.hostId === result.id && link.documentVersionId === "DV-KEN-D20-001"));
    expect(resolveAmrResultSource(report, cycle, grantOwnedOperations, state.records, version.id)).toMatchObject({ ok: true });

    const unrelated = structuredClone(result);
    unrelated.frozenVersions[0].values.evidenceVersionId = "DV-KEN-REG-001";
    unrelated.frozenVersions[0].documentVersionIds = ["DV-KEN-REG-001"];
    unrelated.frozenVersions[0].documentLinkIds = [];
    unrelated.frozenVersions[0].checksum = workflowFrozenVersionChecksum(unrelated.frozenVersions[0]);
    expect(resolveAmrResultSource(report, cycle, state.operations, state.records.map((item) => item.id === unrelated.id ? unrelated : item), version.id)).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringContaining("not linked to result")])
    });
  });

  test("backend and offline mutations derive the same exact source and enforce authority, version and idempotency", () => {
    const { state, version } = stateWithFrozenResult();
    const { domain, state: backendState } = memoryDomain(state);
    const initialReport = state.operations.countryReports[0];

    const first = domain.syncCountryReportSources("national-coordinator", initialReport.id, {
      expectedVersion: initialReport.version,
      resultVersionIds: [version.id],
      reason: "Add validated result",
      sourceProjects: [{ projectId: "FORGED", value: 999999, sourceChecksum: "forged" }]
    }, "WF-007-WF-008", "WF-007-WF-008").result;
    expect(first.sourceProjects.find((source) => source.projectId === "KEN-GRT-014")).toMatchObject({
      resultVersionId: version.id,
      sourceChecksum: version.checksum,
      value: 120
    });
    expect(first.sourceProjects.some((source) => source.projectId === "FORGED")).toBe(false);
    expect(domain.syncCountryReportSources("national-coordinator", initialReport.id, {
      expectedVersion: initialReport.version,
      resultVersionIds: [version.id], reason: "Replay"
    }, "WF-007-WF-008", "WF-007-WF-008").result.version).toBe(first.version);
    expect(() => domain.syncCountryReportSources("national-coordinator", initialReport.id, {
      expectedVersion: initialReport.version,
      resultVersionIds: [version.id], reason: "Stale write"
    }, "WF-007-WF-008-STALE", "WF-007-WF-008-STALE")).toThrow(/version conflict/i);
    expect(() => domain.syncCountryReportSources("cpmt", initialReport.id, {
      expectedVersion: first.version,
      resultVersionIds: [version.id], reason: "Unauthorized write"
    }, "WF-007-WF-008-DENIED", "WF-007-WF-008-DENIED")).toThrow(/cannot add results/i);

    const offline = useOperationalStore.getState().syncCountryReportSources(
      "national-coordinator",
      initialReport.id,
      initialReport.version,
      [version.id],
      state.records,
      "WF-007-WF-008-OFFLINE"
    );
    expect(offline).toMatchObject({ ok: true, value: { sourceProjects: expect.arrayContaining([
      expect.objectContaining({ resultVersionId: version.id, sourceChecksum: version.checksum, value: 120 })
    ]) } });
    expect(backendState().operations.auditEvents.at(-1)).toMatchObject({ action: "countryReports.sources", targetId: initialReport.id });
  });

  test("freeze catches governed-source drift, blocks eligible legacy rows and permits visibly excluded migration evidence", () => {
    const { state, version } = stateWithFrozenResult();
    const report = structuredClone(state.operations.countryReports[0]);
    const cycle = state.operations.reportingCycles[0];
    const resolved = resolveAmrResultSource(report, cycle, state.operations, state.records, version.id);
    if (!resolved.ok) throw new Error(resolved.errors.join("; "));
    report.sourceProjects = [resolved.value.source, ...report.sourceProjects.filter((source) => source.projectId !== resolved.value.source.projectId)];
    expect(amrResultSourceLineageIssues(report, cycle, state.operations, state.records)).toEqual([]);
    report.sourceProjects[0].value = 999999;
    expect(amrResultSourceLineageIssues(report, cycle, state.operations, state.records)).toEqual([
      expect.stringContaining(`exact frozen version ${version.id}`)
    ]);
    const legacy = report.sourceProjects.find((source) => source.projectId === "KEN-GRT-011")!;
    legacy.eligible = true;
    expect(amrResultSourceLineageIssues(report, cycle, state.operations, state.records)).toEqual(expect.arrayContaining([
      expect.stringContaining("migrated source without an exact frozen result version")
    ]));
  });

  test("machine-readable AMR output carries the exact result-version lineage", async () => {
    const { state, version } = stateWithFrozenResult();
    const report = structuredClone(state.operations.countryReports[0]);
    const cycle = state.operations.reportingCycles[0];
    const resolved = resolveAmrResultSource(report, cycle, state.operations, state.records, version.id);
    if (!resolved.ok) throw new Error(resolved.errors.join("; "));
    report.sourceProjects = [resolved.value.source];
    report.snapshot = calculateAmrSnapshot(report, "2026-08-22T10:00:00.000Z", cycle);
    report.status = "Locked";
    const output = JSON.parse((await generateAmrOutput(report, cycle, "json", "2026-08-22T11:00:00.000Z")).toString());
    expect(output.resultSources).toEqual([
      expect.objectContaining({ resultRecordId: "KEN-RES-014", resultVersionId: version.id, resultChecksum: version.checksum })
    ]);
  });
});
