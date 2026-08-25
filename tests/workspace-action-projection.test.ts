import { describe, expect, test } from "vitest";
import { initialGmsState } from "../src/gms/gmsData";
import { calculateAmrSnapshot, initialOperationalState } from "../src/operations/operationalData";
import { projectWorkspaceActions } from "../src/workspace/workspaceActionProjection";
import { freezeWorkflowVersion } from "../src/workspace/workflowModel";
import { useWorkflowStore } from "../src/workspace/workflowStore";

function workflowState() {
  useWorkflowStore.getState().reset();
  const state = useWorkflowStore.getState();
  return { records: state.records, supportCases: state.supportCases };
}

describe("workspace action projection", () => {
  test("combines entitled generic, operational, GMS and support work without creating a ghost store", () => {
    const workflow = workflowState();
    const operations = initialOperationalState();
    const gms = initialGmsState();
    const items = projectWorkspaceActions({ role: "cpmt", workflowRecords: workflow.records, supportCases: workflow.supportCases, operations, gms });

    expect(items.some((item) => item.source === "workflow")).toBe(true);
    expect(items.some((item) => item.source === "operations" && item.section === "corrections" && item.id === "COR-KEN-014" && item.actionable)).toBe(true);
    expect(items.some((item) => item.source === "gms" && item.actionable)).toBe(true);
    expect(new Set(items.map((item) => item.key)).size).toBe(items.length);
  });

  test("includes requester-owned support cases and excludes non-entitled workflow ghosts", () => {
    const workflow = workflowState();
    const items = projectWorkspaceActions({
      role: "national-coordinator", workflowRecords: workflow.records, supportCases: workflow.supportCases,
      operations: initialOperationalState(), gms: initialGmsState()
    });

    expect(items).toContainEqual(expect.objectContaining({ id: "SUP-KEN-001", section: "support", actionable: true }));
    const nscItems = projectWorkspaceActions({
      role: "nsc", workflowRecords: workflow.records, supportCases: workflow.supportCases,
      operations: initialOperationalState(), gms: initialGmsState()
    });
    expect(nscItems.some((item) => item.section === "proposals" || item.section === "reviews")).toBe(false);
  });

  test("projects a programme assistant report action only from an active scoped endorsement delegation", () => {
    const workflow = workflowState();
    const operations = initialOperationalState();
    const report = operations.countryReports.find((item) => item.id === "AMR-KEN-2026")!;
    const cycle = operations.reportingCycles.find((item) => item.id === report.cycleId)!;
    report.snapshot = calculateAmrSnapshot(report, "2026-08-23T00:00:00.000Z", cycle);
    report.status = "Aggregated";
    operations.delegations[0] = { ...operations.delegations[0], startDate: "2020-01-01", endDate: "2099-12-31" };
    const projected = projectWorkspaceActions({
      role: "programme-assistant", workflowRecords: workflow.records, supportCases: workflow.supportCases,
      operations, gms: initialGmsState()
    });
    expect(projected).toContainEqual(expect.objectContaining({ id: report.id, section: "amr", status: "Aggregated", actionable: true }));

    operations.delegations[0] = { ...operations.delegations[0], status: "Revoked", revokedAt: "2026-08-22T00:00:00.000Z" };
    const revoked = projectWorkspaceActions({
      role: "programme-assistant", workflowRecords: workflow.records, supportCases: workflow.supportCases,
      operations, gms: initialGmsState()
    });
    expect(revoked.find((item) => item.id === report.id)?.actionable).toBe(false);
  });

  test("projects current master-data actions without inventing a merged work store", () => {
    const workflow = workflowState();
    const operations = initialOperationalState();
    operations.memberships[0] = { ...operations.memberships[0], status: "Draft" };
    const items = projectWorkspaceActions({
      role: "national-coordinator", workflowRecords: workflow.records, supportCases: workflow.supportCases,
      operations, gms: initialGmsState()
    });
    expect(items).toContainEqual(expect.objectContaining({ id: "ORG-KEN-001", section: "organizations", actionable: true }));
    expect(items).toContainEqual(expect.objectContaining({ id: "PER-KEN-004", section: "people", actionable: true }));
    expect(items).toContainEqual(expect.objectContaining({ id: "COM-KEN-NSC", section: "committees", actionable: true }));
  });

  test("uses the reviewer's exact assigned frozen application version in the overview projection", () => {
    const workflow = workflowState();
    const proposal = workflow.records.find((item) => item.id === "KEN-PRP-014")!;
    const frozen = freezeWorkflowVersion(proposal, "national-coordinator", "Reviewer source", "2026-08-23T10:00:00.000Z");
    const records = workflow.records.map((record) => record.id === proposal.id
      ? { ...record, frozenVersions: [frozen] }
      : record.id === "KEN-REV-014" ? { ...record, values: { ...record.values, applicationVersionId: frozen.id, applicationVersionChecksum: frozen.checksum } } : record);
    const items = projectWorkspaceActions({
      role: "reviewer", workflowRecords: records, supportCases: workflow.supportCases,
      operations: initialOperationalState(), gms: initialGmsState()
    });
    expect(items).toContainEqual(expect.objectContaining({
      id: proposal.id, title: proposal.title, status: `Assigned frozen version ${frozen.id}`,
      summary: expect.stringContaining(frozen.id)
    }));
  });
});
