import { describe, expect, test } from "vitest";
import {
  allowedGmsTransitions, gmsExportManifest, gmsRoleCanReadCollection, gmsRoleCanTransition, gmsSnapshotForRole, initialGmsState, transitionGmsRecord,
  type GmsState
} from "../src/gms/gmsData";
import { GMS_WORKSPACE_BY_SECTION, GMS_WORKSPACE_REGISTRY } from "../src/gms/gmsRegistry";
import { correctionQueueExportManifest, correctionRecordExportManifest } from "../src/operations/correctionExports";
import { initialOperationalState } from "../src/operations/operationalData";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";
import { WORKFLOW_DEFINITIONS, type WorkflowSection } from "../src/workspace/workflowDefinitions";
import { workflowCodeForRoute } from "../src/workspace/workflowRouteRegistry";

const operations = initialOperationalState();

function movePlan(state: GmsState, role: "programme-assistant" | "cpmt", toStatus: string, values: Record<string, unknown> = {}) {
  const plan = state.annualWorkPlans[0];
  return transitionGmsRecord(state, operations, {
    collection: "annualWorkPlans",
    id: plan.id,
    expectedVersion: plan.version,
    toStatus,
    role,
    actor: `demo-${role}`,
    reason: `WF-028 acceptance transition to ${toStatus}`,
    correlationId: `WF-028-${toStatus}`,
    idempotencyKey: `WF-028-${plan.version}-${toStatus}`,
    values
  }).state;
}

describe("CPMT operational and GMS workspace contracts", () => {
  test("crosswalks the CPMT correction, agreement, finance, safeguards and data-exchange tabs to complete WF contracts", () => {
    const sections = [
      ["corrections", "WF-012"],
      ["agreements", "WF-013"],
      ["finance", "WF-014"],
      ["safeguards", "WF-015"],
      ["data-exchange", "WF-016"]
    ] as const;
    for (const [section, workflowId] of sections) {
      expect(workflowCodeForRoute(`/workspace/${section}`)).toBe(workflowId);
      const workflow = END_TO_END_WORKFLOWS.find((item) => item.id === workflowId);
      expect(workflow, section).toMatchObject({ canonicalSection: section });
      expect(workflow?.steps.length, `${section} steps`).toBeGreaterThanOrEqual(4);
      expect(workflow?.persistedArtifacts.length, `${section} persistence`).toBeGreaterThan(0);
      expect(workflow?.exportArtifacts.length, `${section} export`).toBeGreaterThan(0);
      expect(workflow?.terminalOutcome, `${section} final`).toBeTruthy();
      if (section !== "corrections") {
        const definition = WORKFLOW_DEFINITIONS[section as WorkflowSection];
        expect(definition.roles, section).toContain("cpmt");
        expect(definition.stages.length, section).toBeGreaterThanOrEqual(4);
        expect(definition.fields.some((field) => field.required), section).toBe(true);
      }
    }
  });

  test("gives every GMS tab an explicit workflow, authority, handoff, validation and completion contract", () => {
    for (const config of GMS_WORKSPACE_REGISTRY) {
      expect(workflowCodeForRoute(`/workspace/${config.section}`)).toBe(config.workflowId);
      expect(config.roles).toContain("cpmt");
      expect(config.requiredFields.length).toBeGreaterThan(0);
      expect(config.upstreamHandoff).toBeTruthy();
      expect(config.downstreamHandoff).toBeTruthy();
      expect(config.validationSummary).toBeTruthy();
      expect(config.completionEvidence).toMatch(/audit|export/i);
      expect(config.terminalStates.length).toBeGreaterThan(0);
    }
  });

  test("keeps Programme Assistant budget preparation separate from CPMT clearance and official publication", () => {
    expect(GMS_WORKSPACE_BY_SECTION.budgets.roles).toContain("programme-assistant");
    expect(GMS_WORKSPACE_BY_SECTION.reporting.roles).not.toContain("programme-assistant");
    expect(allowedGmsTransitions("programme-assistant", "annualWorkPlans", "DRAFT")).toEqual(["SUBMITTED", "WITHDRAWN"]);
    expect(gmsRoleCanTransition("programme-assistant", "annualWorkPlans", "CPMT_CLEARED")).toBe(false);
    expect(gmsRoleCanTransition("programme-assistant", "annualWorkPlans", "GM_APPROVED")).toBe(false);
    expect(gmsRoleCanTransition("programme-assistant", "reportingPeriods", "PUBLISHED")).toBe(false);
    expect(gmsRoleCanTransition("national-coordinator", "reportingPeriods", "PUBLISHED")).toBe(false);
    expect(gmsRoleCanReadCollection("programme-assistant", "annualWorkPlans")).toBe(true);
    expect(gmsRoleCanReadCollection("programme-assistant", "allocationEvents")).toBe(false);
    expect(gmsRoleCanReadCollection("national-coordinator", "qaIssues")).toBe(true);
    expect(gmsRoleCanReadCollection("national-coordinator", "reportingPeriods")).toBe(false);
    const paSnapshot = gmsSnapshotForRole(initialGmsState(), operations, "programme-assistant");
    expect(paSnapshot.annualWorkPlans).toHaveLength(1);
    expect(paSnapshot.allocationEvents).toHaveLength(0);
    expect(paSnapshot.importRuns).toHaveLength(0);
    expect(paSnapshot.reportingPeriods).toHaveLength(0);
  });

  test("completes WF-028 from PA submission through independent CPMT and GM gates", () => {
    let state = initialGmsState();
    state = movePlan(state, "programme-assistant", "SUBMITTED");
    state = movePlan(state, "cpmt", "ELIGIBILITY_REVIEW");
    state = movePlan(state, "cpmt", "CPMT_CLEARED", {
      eligibilityDecision: "ELIGIBLE",
      eligibilityRationale: "Complete plan, valid categories, clear QA and reconciled comparison totals."
    });
    state = movePlan(state, "cpmt", "GM_APPROVED", { gmApproverId: "gm.manager.local" });
    state = movePlan(state, "cpmt", "LOCKED");
    expect(state.annualWorkPlans[0]).toMatchObject({
      status: "LOCKED",
      submittedBy: "demo-programme-assistant",
      clearedBy: "demo-cpmt",
      approvedBy: "gm.manager.local"
    });
    expect(state.auditEvents.filter((event) => event.collection === "annualWorkPlans")).toHaveLength(5);
    const manifest = gmsExportManifest(state, "annualWorkPlans", state.annualWorkPlans, { status: "LOCKED" });
    expect(manifest).toMatchObject({ schemaVersion: "sgp-gms-export-v2", collection: "annualWorkPlans", recordCount: 1, filters: { status: "LOCKED" } });
    expect(manifest.metadataTrace?.workflowId).toBe("WF-028");
  });

  test("exports scoped WF-012 queue and record evidence with completion and audit fields", () => {
    const correction = operations.corrections[0];
    const filters = { query: "project_status", scope: "all", severity: "all", entity: "all", field: "all", age: "all", source: "all", approval: "all", impact: "all", status: "all" };
    const queue = correctionQueueExportManifest(operations, "cpmt", [correction], filters, "2026-08-23T00:00:00.000Z");
    expect(queue).toMatchObject({ schemaVersion: "sgp-correction-queue-export-v1", workflowId: "WF-012", filteredCount: 1, filters });
    expect(queue.metadataTrace?.workflowId).toBe("WF-012");
    const record = correctionRecordExportManifest(operations, "cpmt", correction, "2026-08-23T00:00:00.000Z");
    expect(record).toMatchObject({
      schemaVersion: "sgp-correction-record-export-v1",
      workflowId: "WF-012",
      record: { id: correction.id, status: "Evidence verified" },
      finalEvidence: { terminal: false, approvalCount: 0, minimumApprovals: 1, impactComplete: false, reconciliationComplete: false }
    });
    expect(record.governedEvidence[0]).toMatchObject({ versionId: correction.evidenceVersionIds[0], checksum: expect.stringMatching(/^sha256:/) });
  });
});
