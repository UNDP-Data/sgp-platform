import { describe, expect, test } from "vitest";
import { BackendDomain, HttpError } from "../server/domain";
import { initialBackendState } from "../server/state";
import {
  canEditWorkflowRecord, validateWorkflowAdvance, workflowAdvanceCreatesFrozenVersion,
  WORKFLOW_DEFINITIONS, WORKFLOW_SEEDS, type WorkflowSection, type WorkflowValue
} from "../src/workspace/workflowDefinitions";

function seedValues(section: WorkflowSection) {
  return structuredClone(WORKFLOW_SEEDS.find((item) => item.section === section)!.values) as Record<string, WorkflowValue>;
}

function memoryDomain(section: WorkflowSection, stageIndex: number, values: Record<string, WorkflowValue>) {
  let backendState = initialBackendState();
  const seed = WORKFLOW_SEEDS.find((item) => item.section === section)!;
  backendState.records = backendState.records.map((record) => record.id === seed.id ? {
    ...record, stageIndex, values, version: 1, frozenVersions: []
  } : record);
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(backendState),
    writeState: (next: typeof backendState) => {
      backendState = structuredClone(next);
      return { revision: 2, updatedAt: "2026-08-23T12:00:00.000Z" };
    },
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return { domain: new BackendDomain(database), id: seed.id, state: () => structuredClone(backendState) };
}

function rejectedAdvanceDetails(domain: BackendDomain, role: Parameters<BackendDomain["advanceRecord"]>[0], id: string) {
  try {
    domain.advanceRecord(role, id);
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    const failure = error as HttpError;
    return [...(failure.details || []), failure.message].join(" ");
  }
  throw new Error("Expected the transition to be rejected.");
}

describe("stage-aware generic workflow completion gates", () => {
  test("collects review evidence by stage and blocks a recused reviewer", () => {
    const values = seedValues("reviews");
    values.criteriaScore = "";
    values.evidenceAssessment = "";
    values.recommendation = "";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.reviews, values, 0)).toEqual([]);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.reviews, values, 1)).toEqual(expect.arrayContaining([
      "Criteria score is required.", "Evidence assessment is required."
    ]));
    values.conflictStatus = "Recused";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.reviews, values, 0).join(" ")).toMatch(/recused reviewer cannot advance/i);

    const backend = memoryDomain("reviews", 0, { ...seedValues("reviews"), conflictStatus: "Recused" });
    expect(rejectedAdvanceDetails(backend.domain, "reviewer", backend.id)).toMatch(/recused reviewer cannot advance/i);
  });

  test("requires verified agreement authority, a fully signed version and activation conditions in sequence", () => {
    const values = seedValues("agreements");
    values.decisionVersionId = "KEN-DEC-TEST-V1";
    values.decisionVersionChecksum = "fnv1a:test-decision";
    values.signatureStatus = "";
    values.signatoryAppointmentId = "";
    values.activationConfirmed = false;
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.agreements, values, 0)).toEqual([]);

    values.signatureStatus = "Draft";
    values.signatoryAppointmentId = "APT-KEN-NC-001";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.agreements, values, 1).join(" ")).toMatch(/fully signed version/i);
    const backend = memoryDomain("agreements", 1, values);
    expect(rejectedAdvanceDetails(backend.domain, "cpmt", backend.id)).toMatch(/fully signed version/i);

    values.signatureStatus = "Fully signed";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.agreements, values, 1)).toEqual([]);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.agreements, values, 2).join(" ")).toMatch(/activation conditions/i);
  });

  test("rejects invalid exchange schemas and unreconciled row controls before acknowledgement", () => {
    const values = seedValues("data-exchange");
    values.schemaStatus = "Rejected";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS["data-exchange"], values, 1).join(" ")).toMatch(/revalidated before reconciliation/i);
    const backend = memoryDomain("data-exchange", 1, values);
    expect(rejectedAdvanceDetails(backend.domain, "cpmt", backend.id)).toMatch(/revalidated before reconciliation/i);

    values.schemaStatus = "Warnings";
    values.acceptedCount = 39;
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS["data-exchange"], values, 1).join(" ")).toMatch(/must equal rows received/i);
    values.acceptedCount = 40;
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS["data-exchange"], values, 1)).toEqual([]);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS["data-exchange"], values, 2).join(" ")).toMatch(/complete|acknowledged/i);
  });

  test("keeps publication, API and AI decisions separate and rights-compatible", () => {
    const values = seedValues("knowledge");
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.knowledge, { ...values, rightsStatus: "", rightsEvidenceVersionId: "" }, 1).join(" ")).toMatch(/rights and consent recommendation.*rights evidence version/i);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.knowledge, values, 2).join(" ")).toMatch(/publication decision/i);
    const backend = memoryDomain("knowledge", 2, values);
    expect(rejectedAdvanceDetails(backend.domain, "cpmt", backend.id)).toMatch(/publication decision/i);

    values.publicationStatus = "Approved for publication";
    values.rightsStatus = "Not cleared";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.knowledge, values, 2).join(" ")).toMatch(/rights are cleared/i);
    values.rightsStatus = "Cleared";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.knowledge, values, 2)).toEqual([]);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.knowledge, values, 3).join(" ")).toMatch(/API exposure decision.*AI corpus decision/is);
  });

  test("requires a reproducible analytics recipe and keeps NSC in view-only mode", () => {
    const values = seedValues("analytics");
    values.qualityNote = "";
    values.filterRecipe = "";
    values.exportAuthorized = false;
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.analytics, values, 0)).toEqual([]);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.analytics, values, 1)).toContain("Data quality note is required.");
    values.qualityNote = "Two district codes are incomplete and excluded.";
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.analytics, values, 1)).toEqual([]);
    expect(validateWorkflowAdvance(WORKFLOW_DEFINITIONS.analytics, values, 2).join(" ")).toMatch(/filter recipe.*export authorization/is);
    expect(canEditWorkflowRecord("analytics", 2, "nsc")).toBe(false);

    const backend = memoryDomain("analytics", 2, values);
    expect(rejectedAdvanceDetails(backend.domain, "national-coordinator", backend.id)).toMatch(/filter recipe|export authorization/i);
    expect(() => backend.domain.advanceRecord("nsc", backend.id)).toThrow(/assigned to another account type/i);
  });

  test("freezes governed knowledge and analytical decisions at their terminal transition", () => {
    expect(workflowAdvanceCreatesFrozenVersion("knowledge", 4)).toBe(true);
    expect(workflowAdvanceCreatesFrozenVersion("analytics", 3)).toBe(true);
    expect(workflowAdvanceCreatesFrozenVersion("knowledge", 3)).toBe(false);
    expect(workflowAdvanceCreatesFrozenVersion("analytics", 2)).toBe(false);
  });
});
