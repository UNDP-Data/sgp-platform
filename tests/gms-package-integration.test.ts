import { describe, expect, test } from "vitest";
import { calculateAmrSnapshot, initialOperationalState, type OperationalState } from "../src/operations/operationalData";
import {
  annualWorkPlanTotals, balancedAdjustment, createGmsRecord, filterGmsRecords, gmsExportManifest, gmsRoleCanCreate, gmsRoleCanEdit, gmsSnapshotForRole, importRunControls, importRunValidationIssues,
  initialGmsState, migrateGmsState, transitionGmsRecord, updateGmsRecord, type GmsCollection, type GmsState
} from "../src/gms/gmsData";
import {
  GMS_WORKFLOW_BY_COLLECTION, GMS_WORKSPACE_BY_SECTION, GMS_WORKSPACE_REGISTRY, isGmsWorkspaceSection
} from "../src/gms/gmsRegistry";

const operations = initialOperationalState();

function operationsWithLockedAmr(): OperationalState {
  const next = initialOperationalState();
  const report = next.countryReports.find((item) => item.id === "AMR-KEN-2026")!;
  const snapshot = calculateAmrSnapshot(report, "2026-11-16T09:00:00.000Z", next.reportingCycles.find((item) => item.id === report.cycleId)!);
  next.countryReports = next.countryReports.map((item) => item.id === report.id ? {
    ...item,
    status: "Locked",
    version: 6,
    snapshot,
    outputVersions: (["docx", "xlsx", "pdf", "json"] as const).map((format) => ({
      id: `AMR-KEN-2026-${format.toUpperCase()}`,
      format,
      generatedAt: "2026-11-16T09:05:00.000Z",
      snapshotId: snapshot.id,
      checksum: `sha256:ken-amr-2026-${format}`,
      templateSetVersion: snapshot.templateSetVersion,
      sourceReportVersion: 5,
      size: 1000
    }))
  } : item);
  return next;
}

function transition(
  state: GmsState,
  collection: GmsCollection,
  id: string,
  role: "national-coordinator" | "cpmt",
  toStatus: string,
  values: Record<string, unknown> = {},
  operationalState: OperationalState = operations
) {
  const record = state[collection].find((item) => item.id === id)!;
  return transitionGmsRecord(state, operationalState, {
    collection, id, expectedVersion: record.version, toStatus, role, actor: `demo-${role}`,
    reason: `${collection} end-to-end test to ${toStatus}`, correlationId: `TEST-${collection}-${toStatus}`, idempotencyKey: `${collection}:${record.version}:${toStatus}`, values
  }).state;
}

describe("integrated operational GMS package", () => {
  test("keeps one typed registry for the six GMS workspace, collection and workflow definitions", () => {
    expect(GMS_WORKSPACE_REGISTRY).toHaveLength(6);
    expect(new Set(GMS_WORKSPACE_REGISTRY.map((item) => item.section)).size).toBe(6);
    expect(new Set(GMS_WORKSPACE_REGISTRY.map((item) => item.collection)).size).toBe(6);
    expect(new Set(GMS_WORKSPACE_REGISTRY.map((item) => item.workflowId))).toEqual(new Set(["WF-026", "WF-027", "WF-028", "WF-029", "WF-030", "WF-031"]));
    for (const item of GMS_WORKSPACE_REGISTRY) {
      expect(GMS_WORKSPACE_BY_SECTION[item.section]).toBe(item);
      expect(GMS_WORKFLOW_BY_COLLECTION[item.collection]).toBe(item.workflowId);
      expect(item.roles.length, item.section).toBeGreaterThan(0);
      expect(item.requiredFields.length, item.section).toBeGreaterThan(0);
      expect(isGmsWorkspaceSection(item.section)).toBe(true);
    }
    expect(GMS_WORKFLOW_BY_COLLECTION.projectionScenarios).toBe("WF-031");
    expect(isGmsWorkspaceSection("proposals")).toBe(false);
  });

  test("keeps command idempotency metadata out of role-scoped GMS snapshots", () => {
    const state = initialGmsState();
    state.idempotency["private-command-key"] = { recordId: "ALL-KEN-2026-01", status: "PENDING_REVIEW", at: "2026-08-23T00:00:00.000Z" };
    expect(gmsSnapshotForRole(state, operations, "cpmt").idempotency).toEqual({});
  });

  test("migrates legacy official periods to the typed WF-008 lineage schema without inventing AMR evidence", () => {
    const legacy = structuredClone(initialGmsState()) as unknown as { schemaVersion: number; reportingPeriods: Array<Record<string, unknown>> };
    legacy.schemaVersion = 1;
    delete legacy.reportingPeriods[0].countryReportSources;
    const migrated = migrateGmsState(legacy);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.reportingPeriods[0].countryReportSources).toEqual([]);
  });

  test("WF-026 submits and independently approves an allocation with balanced recoding controls", () => {
    let state = initialGmsState();
    expect(balancedAdjustment(state.allocationEvents[1])).toBe(true);
    state = transition(state, "allocationEvents", "ALL-GLOBAL-REC-01", "cpmt", "PENDING_REVIEW");
    state = transition(state, "allocationEvents", "ALL-GLOBAL-REC-01", "cpmt", "APPROVED");
    expect(state.allocationEvents.find((item) => item.id === "ALL-GLOBAL-REC-01")).toMatchObject({ status: "APPROVED", submittedBy: "cpmt.preparer.local", approvedBy: "demo-cpmt", version: 3 });
    const selfApproved = initialGmsState();
    selfApproved.allocationEvents[1].submittedBy = "demo-cpmt";
    const pendingSelfApproved = transition(selfApproved, "allocationEvents", "ALL-GLOBAL-REC-01", "cpmt", "PENDING_REVIEW");
    expect(() => transition(pendingSelfApproved, "allocationEvents", "ALL-GLOBAL-REC-01", "cpmt", "APPROVED")).toThrow(/reviewer different/i);
    const unbalanced = structuredClone(initialGmsState());
    unbalanced.allocationEvents[1].adjustmentEntries[1].credit = 14000;
    expect(() => transition(unbalanced, "allocationEvents", "ALL-GLOBAL-REC-01", "cpmt", "PENDING_REVIEW")).toThrow(/balance/i);
  });

  test("WF-027 validates every import row and amount before atomic apply and reconciliation", () => {
    let state = initialGmsState();
    const run = state.importRuns[0];
    const controls = importRunControls(run);
    expect(controls).toMatchObject({ sourceRows: 5, accountedRows: 5, sourceAmount: 50000, accountedAmount: 50000 });
    expect(importRunValidationIssues(run, state.sourceContracts[0])).toEqual([]);
    state = transition(state, "importRuns", run.id, "cpmt", "VALIDATING");
    state = transition(state, "importRuns", run.id, "cpmt", "READY");
    state = transition(state, "importRuns", run.id, "cpmt", "APPLIED");
    state = transition(state, "importRuns", run.id, "cpmt", "RECONCILED");
    expect(state.importRuns[0]).toMatchObject({ status: "RECONCILED", submittedBy: "finance.preparer.local", approvedBy: "demo-cpmt", appliedAt: expect.any(String), reconciledAt: expect.any(String) });
    expect(state.auditEvents.filter((event) => event.collection === "importRuns")).toHaveLength(4);

    let selfApproved = initialGmsState();
    selfApproved.importRuns[0].submittedBy = "demo-cpmt";
    selfApproved = transition(selfApproved, "importRuns", run.id, "cpmt", "VALIDATING");
    selfApproved = transition(selfApproved, "importRuns", run.id, "cpmt", "READY");
    expect(() => transition(selfApproved, "importRuns", run.id, "cpmt", "APPLIED")).toThrow(/submitter cannot approve/i);

    const invalid = initialGmsState();
    invalid.importRuns[0].rows[0].sourceLineId = undefined;
    invalid.importRuns[0].rows[0].expenditureType = "UNKNOWN";
    expect(importRunValidationIssues(invalid.importRuns[0], invalid.sourceContracts[0]).join(" ")).toMatch(/stable transaction.*Unknown/i);
  });

  test("WF-028 carries a normalized annual work plan through country, CPMT and GM approval", () => {
    let state = initialGmsState();
    const paSnapshot = gmsSnapshotForRole(state, operations, "programme-assistant");
    expect(paSnapshot.budgetCycles.map((cycle) => cycle.id)).toEqual(["BUD-CYCLE-2027"]);
    expect(paSnapshot.annualWorkPlans.every((plan) => plan.programmeId === "PRG-KEN-OP8")).toBe(true);
    expect(annualWorkPlanTotals(state.annualWorkPlans[0])).toEqual({ sgp: 50000, cofinancing: 13000, total: 63000, prior: 45000, actual: 43700, variance: 6300 });
    state = transition(state, "annualWorkPlans", "AWP-KEN-2027", "national-coordinator", "SUBMITTED");
    state = transition(state, "annualWorkPlans", "AWP-KEN-2027", "cpmt", "ELIGIBILITY_REVIEW");
    state = transition(state, "annualWorkPlans", "AWP-KEN-2027", "cpmt", "CPMT_CLEARED", { eligibilityDecision: "ELIGIBLE", eligibilityRationale: "Complete lines, eligible categories and explainable variance." });
    expect(() => transition(state, "annualWorkPlans", "AWP-KEN-2027", "cpmt", "GM_APPROVED")).toThrow(/GM approver account ID/i);
    state = transition(state, "annualWorkPlans", "AWP-KEN-2027", "cpmt", "GM_APPROVED", { gmApproverId: "gm.manager.local" });
    state = transition(state, "annualWorkPlans", "AWP-KEN-2027", "cpmt", "LOCKED");
    expect(state.annualWorkPlans[0]).toMatchObject({ status: "LOCKED", submittedBy: "demo-national-coordinator", clearedBy: "demo-cpmt", approvedBy: "gm.manager.local", eligibilityDecision: "ELIGIBLE" });
  });

  test("WF-029 assigns, resolves and independently verifies a versioned QA issue", () => {
    let state = initialGmsState();
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "cpmt", "ASSIGNED", { assignee: "demo-national-coordinator" });
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "national-coordinator", "IN_PROGRESS");
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "national-coordinator", "RESOLUTION_PROPOSED", { resolutionNote: "Credit linked to VCH-0999 and verified against source evidence." });
    expect(() => transition(state, "qaIssues", "QAI-IMP-RAW-003", "national-coordinator", "CLOSED")).toThrow(/verifier different/i);
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "cpmt", "CLOSED");
    expect(state.qaIssues[0]).toMatchObject({ status: "CLOSED", assignee: "demo-national-coordinator", resolutionNote: expect.stringContaining("VCH-0999"), resolutionProposedBy: "demo-national-coordinator", closedBy: "demo-cpmt" });
  });

  test("WF-030 calculates transition evidence and retains an explicit human decision", () => {
    let state = initialGmsState();
    state = transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "CALCULATED");
    expect(state.transitionAssessments[0]).toMatchObject({ calculatedScore: 9, recommendation: "High transition readiness" });
    state = transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "REGIONAL_REVIEW", { regionalReviewerId: "regional.reviewer.local" });
    expect(() => transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "CPMT_REVIEW", { cpmtReviewerId: "regional.reviewer.local", regionalReviewNote: "Same reviewer attempt." })).toThrow(/different/i);
    state = transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "CPMT_REVIEW", { cpmtReviewerId: "cpmt.reviewer.local", regionalReviewNote: "Source snapshot and component thresholds reviewed." });
    state = transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "FINAL_DECISION", { decisionMakerId: "transition.decision.local", finalDecision: "High transition readiness", effectiveDate: "2027-01-01" });
    expect(() => transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "PUBLISHED", { publisherId: "regional.reviewer.local" })).toThrow(/different from the regional reviewer/i);
    state = transition(state, "transitionAssessments", "TRN-KEN-2026", "cpmt", "PUBLISHED", { publisherId: "transition.publisher.local" });
    expect(state.transitionAssessments[0]).toMatchObject({ status: "PUBLISHED", finalDecision: "High transition readiness", regionalReviewedBy: "regional.reviewer.local", cpmtReviewedBy: "cpmt.reviewer.local", decisionBy: "transition.decision.local", publishedBy: "transition.publisher.local" });
  });

  test("WF-008→WF-031 publishes only from reconciled imports and locked checksummed AMR output manifests with programme-period coverage", () => {
    let state = initialGmsState();
    expect(() => transition(state, "reportingPeriods", "RPT-PERIOD-2026-Q3", "cpmt", "READY_FOR_SIGN_OFF")).toThrow(/Reconciled source|resolved blocking/i);
    state = transition(state, "importRuns", "IMP-ONEUNOPS-2026-08", "cpmt", "VALIDATING");
    state = transition(state, "importRuns", "IMP-ONEUNOPS-2026-08", "cpmt", "READY");
    state = transition(state, "importRuns", "IMP-ONEUNOPS-2026-08", "cpmt", "APPLIED");
    state = transition(state, "importRuns", "IMP-ONEUNOPS-2026-08", "cpmt", "RECONCILED");
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "cpmt", "ASSIGNED", { assignee: "demo-national-coordinator" });
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "national-coordinator", "IN_PROGRESS");
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "national-coordinator", "RESOLUTION_PROPOSED", { resolutionNote: "Verified source correction." });
    state = transition(state, "qaIssues", "QAI-IMP-RAW-003", "cpmt", "CLOSED");
    expect(() => transition(state, "reportingPeriods", "RPT-PERIOD-2026-Q3", "cpmt", "READY_FOR_SIGN_OFF")).toThrow(/locked.*AMR output manifest|no locked AMR/i);
    expect(() => updateGmsRecord(state, operations, {
      collection: "reportingPeriods", id: "RPT-PERIOD-2026-Q3", expectedVersion: state.reportingPeriods[0].version,
      role: "cpmt", actor: "demo-cpmt", reason: "Attempt an unsupported cross-year official period", correlationId: "CROSS-YEAR-WF-031",
      values: { periodStart: "2026-12-01", periodEnd: "2027-01-31" }
    })).toThrow(/within one reporting year/i);

    const lockedOperations = operationsWithLockedAmr();
    const incompleteOutputs = structuredClone(lockedOperations);
    incompleteOutputs.countryReports[0].outputVersions = incompleteOutputs.countryReports[0].outputVersions.filter((output) => output.format !== "json");
    expect(() => updateGmsRecord(state, incompleteOutputs, {
      collection: "reportingPeriods", id: "RPT-PERIOD-2026-Q3", expectedVersion: state.reportingPeriods[0].version,
      role: "cpmt", actor: "demo-cpmt", reason: "Attempt to bind an incomplete AMR output manifest", correlationId: "LINK-INCOMPLETE-AMR-WF-031",
      values: { countryReportSources: [{ countryReportId: "AMR-KEN-2026" }] }
    })).toThrow(/missing checksummed JSON/i);
    expect(() => updateGmsRecord(state, lockedOperations, {
      collection: "reportingPeriods", id: "RPT-PERIOD-2026-Q3", expectedVersion: state.reportingPeriods[0].version,
      role: "cpmt", actor: "demo-cpmt", reason: "Attempt to use the 2026 AMR outside its configured period", correlationId: "LINK-OUT-OF-PERIOD-AMR-WF-031",
      values: { periodStart: "2027-01-01", periodEnd: "2027-03-31", countryReportSources: [{ countryReportId: "AMR-KEN-2026" }] }
    })).toThrow(/does not cover 2027/i);
    const linked = updateGmsRecord(state, lockedOperations, {
      collection: "reportingPeriods", id: "RPT-PERIOD-2026-Q3", expectedVersion: state.reportingPeriods[0].version,
      role: "cpmt", actor: "demo-cpmt", reason: "Bind the locked country AMR and its checksummed output manifest", correlationId: "LINK-AMR-WF-031",
      values: { countryReportSources: [{ countryReportId: "AMR-KEN-2026" }] }
    });
    state = linked.state;
    expect(linked.record).toMatchObject({
      countryReportSources: [{
        kind: "LOCKED_COUNTRY_REPORT", countryReportId: "AMR-KEN-2026", programmeId: "PRG-KEN-OP8", reportingYear: 2026,
        snapshotId: expect.stringMatching(/^SNP-/), snapshotChecksum: expect.stringMatching(/^deterministic:/), outputs: expect.arrayContaining([
          expect.objectContaining({ format: "docx", checksum: expect.stringMatching(/^sha256:/) }),
          expect.objectContaining({ format: "xlsx", checksum: expect.stringMatching(/^sha256:/) }),
          expect.objectContaining({ format: "pdf", checksum: expect.stringMatching(/^sha256:/) }),
          expect.objectContaining({ format: "json", checksum: expect.stringMatching(/^sha256:/) })
        ])
      }]
    });

    const unlockedOperations = structuredClone(lockedOperations);
    unlockedOperations.countryReports[0].status = "CPMT validated";
    expect(() => transition(state, "reportingPeriods", "RPT-PERIOD-2026-Q3", "cpmt", "READY_FOR_SIGN_OFF", {}, unlockedOperations)).toThrow(/must be Locked/i);

    state = transition(state, "reportingPeriods", "RPT-PERIOD-2026-Q3", "cpmt", "READY_FOR_SIGN_OFF", {}, lockedOperations);
    expect(() => transition(state, "reportingPeriods", "RPT-PERIOD-2026-Q3", "cpmt", "PUBLISHED", {}, unlockedOperations)).toThrow(/must be Locked/i);
    state = transition(state, "reportingPeriods", "RPT-PERIOD-2026-Q3", "cpmt", "PUBLISHED", {}, lockedOperations);
    const manifest = gmsExportManifest(state, "reportingPeriods", state.reportingPeriods);
    expect(state.reportingPeriods[0]).toMatchObject({ status: "PUBLISHED", reconciliationSignOffBy: "finance.reconciler.local", publicationApprovalBy: "programme.publisher.local", publishedBy: "demo-cpmt", publishedAt: expect.any(String) });
    expect(JSON.parse(JSON.stringify(manifest))).toMatchObject({ schemaVersion: "sgp-gms-export-v2", collection: "reportingPeriods", recordCount: 1, packageVersion: "1.1.0" });
    expect(manifest.reportingSourceLineage).toMatchObject({
      schemaVersion: "sgp-reporting-source-lineage-v1", workflowHandoff: "WF-008→WF-031",
      reconciledImportRunIds: ["IMP-ONEUNOPS-2026-08"],
      lockedCountryReportManifests: [expect.objectContaining({ reportingPeriodId: "RPT-PERIOD-2026-Q3", countryReportId: "AMR-KEN-2026", outputs: expect.arrayContaining([expect.objectContaining({ format: "json" })]) })]
    });
    expect(manifest.metadataTrace?.childCodes.workflowSubprocesses).toContain("WF-031-REPORT");
  });

  test("rejects stale and out-of-scope GMS commands without terminal writes", () => {
    const state = initialGmsState();
    expect(() => transitionGmsRecord(state, operations, { collection: "annualWorkPlans", id: "AWP-KEN-2027", expectedVersion: 99, toStatus: "SUBMITTED", role: "national-coordinator", actor: "demo-national-coordinator", reason: "stale", correlationId: "STALE" })).toThrow(/Expected version/);
    expect(() => transitionGmsRecord(state, operations, { collection: "importRuns", id: "IMP-ONEUNOPS-2026-08", expectedVersion: 1, toStatus: "VALIDATING", role: "national-coordinator", actor: "demo-national-coordinator", reason: "forbidden", correlationId: "FORBIDDEN" })).toThrow(/active role/i);
    expect(gmsRoleCanCreate("platform-admin", "allocationEvents")).toBe(false);
    expect(gmsRoleCanEdit("platform-admin", "allocationEvents", "DRAFT")).toBe(false);
    expect(() => transitionGmsRecord(state, operations, { collection: "allocationEvents", id: "ALL-KEN-2026-01", expectedVersion: 1, toStatus: "PENDING_REVIEW", role: "platform-admin", actor: "demo-platform-admin", reason: "forbidden admin business action", correlationId: "ADMIN-FORBIDDEN" })).toThrow(/active role/i);
    expect(state.importRuns[0].status).toBe("RECEIVED");
  });

  test("creates and edits structured records with the same role, scope and validation rules used by the backend", () => {
    const created = createGmsRecord(initialGmsState(), operations, {
      collection: "annualWorkPlans", role: "national-coordinator", actor: "demo-national-coordinator", reason: "Prepare the 2027 field delivery plan", correlationId: "CREATE-AWP",
      values: {
        code: "KEN-AWP-2027-TEST", programmeId: "PRG-KEN-OP8", cycleId: "BUD-CYCLE-2027", planType: "ANNUAL", blockingQaIssueIds: [],
        lines: [{ id: "LINE-TEST-1", activity: "Community monitoring", costCategory: "MONITORING", sgpAmount: 12000, cofinancingAmount: 3000, priorApprovedAmount: 9000, actualAmount: 8500, explanation: "Expanded evidence coverage." }]
      }
    });
    expect(created.record).toMatchObject({ status: "DRAFT", version: 1, scope: { programmeId: "PRG-KEN-OP8" } });
    const edited = updateGmsRecord(created.state, operations, {
      collection: "annualWorkPlans", id: created.record.id, expectedVersion: 1, role: "national-coordinator", actor: "demo-national-coordinator", reason: "Reconcile the confirmed co-financing amount", correlationId: "EDIT-AWP",
      values: { lines: [{ id: "LINE-TEST-1", activity: "Community monitoring", costCategory: "MONITORING", sgpAmount: 12000, cofinancingAmount: 3500, priorApprovedAmount: 9000, actualAmount: 8500, explanation: "Confirmed co-financing evidence received." }] }
    });
    expect(edited.record).toMatchObject({ status: "DRAFT", version: 2, lines: [expect.objectContaining({ cofinancingAmount: 3500 })] });
    expect(edited.state.auditEvents.filter((event) => event.recordId === created.record.id)).toHaveLength(2);
  });

  test("searches stable source, PO and invoice identifiers and exports only the applied view", () => {
    const state = initialGmsState();
    const records = state.importRuns;
    expect(filterGmsRecords(records, { q: "PO-2026-0014" })).toHaveLength(1);
    expect(filterGmsRecords(records, { q: "INV-KEN-1042", status: "RECEIVED" })).toHaveLength(1);
    expect(filterGmsRecords(records, { q: "does-not-exist" })).toHaveLength(0);
    const manifest = gmsExportManifest(state, "importRuns", filterGmsRecords(records, { q: "VCH-1001" }), { q: "VCH-1001" });
    expect(manifest).toMatchObject({ collection: "importRuns", recordCount: 1, filters: { q: "VCH-1001" } });
    expect(manifest.records[0]).toMatchObject({ id: "IMP-ONEUNOPS-2026-08" });
  });
});
