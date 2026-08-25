import { describe, expect, test } from "vitest";
import { ADMIN_CONFIGS } from "../src/admin/adminConfig";
import { initialBackendState } from "../server/state";
import { BackendDomain, HttpError } from "../server/domain";
import { END_TO_END_WORKFLOWS, workflowsForRoute } from "../src/workspace/endToEndWorkflows";
import { learningCourseContractForRole } from "../src/workspace/learningContract";
import {
  emptyWorkflowValues, WORKFLOW_DEFINITIONS, WORKFLOW_PERMISSIONS, WORKFLOW_SECTIONS, WORKFLOW_SEEDS,
  type OperationalRole, type WorkflowSection, type WorkflowValue
} from "../src/workspace/workflowDefinitions";
import { accountRoleForOperationalRole } from "../src/workspace/operationalRoles";
import { freezeWorkflowVersion } from "../src/workspace/workflowModel";
import sitemap from "../src/sitemap.json";

function memoryDomain(configure?: (state: ReturnType<typeof initialBackendState>) => void) {
  let backendState = initialBackendState();
  configure?.(backendState);
  let revision = 1;
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(backendState),
    writeState: (next: typeof backendState) => {
      backendState = structuredClone(next);
      revision += 1;
      return { revision, updatedAt: "2026-08-22T12:00:00.000Z" };
    },
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return { domain: new BackendDomain(database), state: () => structuredClone(backendState) };
}

function completeValues(section: WorkflowSection) {
  const definition = WORKFLOW_DEFINITIONS[section];
  const seed = WORKFLOW_SEEDS.find((item) => item.section === section);
  if (!seed) throw new Error(`Missing workflow seed for ${section}`);
  const values = { ...emptyWorkflowValues(definition), ...structuredClone(seed.values) } as Record<string, WorkflowValue>;
  for (const field of definition.fields) {
    if (field.systemManaged) continue;
    if (field.type === "checkbox" && field.required) values[field.key] = true;
    else if ((values[field.key] === "" || values[field.key] === undefined) && field.required) {
      if (field.type === "number") values[field.key] = Math.max(field.min || 1, 1);
      else if (field.type === "select") values[field.key] = field.options?.[0] || "Selected";
      else if (field.type === "date") values[field.key] = "2026-08-22";
      else values[field.key] = `Complete ${field.label.toLowerCase()} test value`;
    }
  }
  if (section === "monitoring") Object.assign(values, {
    evidenceConfirmed: true,
    closureEvidenceVersionId: "DV-KEN-D20-001",
    closureVerifiedByAppointmentId: "APT-KEN-NC-001"
  });
  if (section === "intake") Object.assign(values, {
    completenessDecision: "Complete"
  });
  if (section === "results") Object.assign(values, {
    grantRecordId: "KEN-GRT-014",
    evidenceVersionId: "DV-KEN-D20-001",
    sourceChecksum: "sha256:e2e-result-source-v1",
    countryValidated: true
  });
  if (section === "knowledge") Object.assign(values, {
    publicationStatus: "Approved for publication",
    apiEligibility: "Eligible",
    aiEligibility: "Eligible"
  });
  if (section === "analytics") Object.assign(values, {
    exportAuthorized: true
  });
  if (section === "data-exchange") Object.assign(values, {
    schemaStatus: "Valid",
    receivedCount: 42,
    acceptedCount: 42,
    exceptionCount: 0,
    exceptionDetail: "No unresolved exchange exceptions.",
    completenessConfirmed: true,
    acknowledged: true
  });
  if (section === "grants") Object.assign(values, {
    agreementSignatureStatus: "Fully signed",
    activationConditionsConfirmed: true,
    closureChecklist: "D22-D24 and final acquittal verified",
    closureEvidenceComplete: true,
    finalTechnicalReportVersionId: "DV-KEN-D22-001",
    finalFinancialReportVersionId: "DV-KEN-D23-001",
    finalIndicatorVersionId: "KEN-RES-014-V1",
    cofinancingActualEvidenceVersionId: "DV-KEN-D23-001",
    assetSustainabilityVersionId: "DV-KEN-D24-001",
    finalAcquittalEvidenceVersionId: "DV-KEN-D23-001",
    deliveryRisks: JSON.stringify(JSON.parse(String(values.deliveryRisks)).map((item: Record<string, unknown>) => ({
      ...item,
      status: "Closed",
      closureEvidenceVersionId: "DV-KEN-D13-001",
      closureVerifiedByAppointmentId: "APT-CPMT-ECA-001"
    })))
  });
  return values;
}

const QUEUE_FLOW_CASES: Array<{ id: string; section: WorkflowSection; actor: OperationalRole }> = [
  { id: "WF-001", section: "intake", actor: "national-coordinator" },
  { id: "WF-002", section: "proposals", actor: "national-coordinator" },
  { id: "WF-010", section: "analytics", actor: "national-coordinator" },
  { id: "WF-014", section: "finance", actor: "cpmt" },
  { id: "WF-015", section: "safeguards", actor: "cpmt" },
  { id: "WF-016", section: "data-exchange", actor: "cpmt" }
];

function prepareAgreementChain(backend: ReturnType<typeof initialBackendState>) {
  backend.records = backend.records.map((record) => {
    if (record.id === "KEN-DEC-2026-08") {
      const terminal = { ...record, stageIndex: WORKFLOW_DEFINITIONS.decisions.stages.length - 1 };
      return { ...terminal, frozenVersions: [freezeWorkflowVersion(terminal, "national-coordinator", "Outcome-attested decision package", "2026-08-20T12:00:00.000Z")] };
    }
    if (record.id === "UNDP-AGR-014") return {
      ...record, stageIndex: 0, version: 1, frozenVersions: [], history: [],
      values: {
        ...emptyWorkflowValues(WORKFLOW_DEFINITIONS.agreements), grantRecordId: "KEN-GRT-014", agreementCode: "UNDP-SGP-KEN-014",
        agreementVersionId: "DV-KEN-D17-001", assuranceNote: "Grant, attested decision, amount and D17 source independently verified."
      }
    };
    return record;
  });
}

function activateAgreementThroughDomain(domain: BackendDomain, state: () => ReturnType<typeof initialBackendState>) {
  let agreement = state().records.find((item) => item.id === "UNDP-AGR-014")!;
  domain.updateRecord("cpmt", agreement.id, { expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary, values: agreement.values });
  domain.advanceRecord("cpmt", agreement.id);
  domain.transitionGrantRecord("national-coordinator", "KEN-GRT-014", "Sent for signature", "Decision and agreement source verified");
  agreement = state().records.find((item) => item.id === agreement.id)!;
  domain.updateRecord("cpmt", agreement.id, {
    expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary,
    values: { ...agreement.values, signatureStatus: "Fully signed", signatoryAppointmentId: "APT-KEN-NC-001" }
  });
  domain.advanceRecord("cpmt", agreement.id);
  agreement = state().records.find((item) => item.id === agreement.id)!;
  domain.updateRecord("cpmt", agreement.id, {
    expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary,
    values: { ...agreement.values, activationConfirmed: true }
  });
  domain.advanceRecord("cpmt", agreement.id);
}

describe("complete end-to-end workflow catalogue", () => {
  test("documents every workflow family and maps every signed-in route to at least one journey", () => {
    expect(END_TO_END_WORKFLOWS).toHaveLength(31);
    expect(new Set(END_TO_END_WORKFLOWS.map((item) => item.id)).size).toBe(31);
    expect(new Set(END_TO_END_WORKFLOWS.flatMap((item) => item.canonicalSection ? [item.canonicalSection] : []))).toEqual(new Set([...WORKFLOW_SECTIONS, "allocations", "imports", "budgets", "qa", "transitions", "reporting"]));
    const internal = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
    expect(internal).toHaveLength(68);
    for (const route of internal) expect(workflowsForRoute(route.path).length, route.path).toBeGreaterThan(0);
    for (const workflow of END_TO_END_WORKFLOWS) {
      expect(workflow.steps.length, workflow.id).toBeGreaterThanOrEqual(3);
      expect(workflow.terminalOutcome, workflow.id).not.toBe("");
      expect(workflow.persistedArtifacts.length, workflow.id).toBeGreaterThan(0);
      expect(workflow.failurePaths.length, workflow.id).toBeGreaterThan(0);
      expect(workflow.evidence.length, workflow.id).toBeGreaterThan(0);
    }
    for (const section of WORKFLOW_SECTIONS) {
      expect(WORKFLOW_PERMISSIONS[section].stageOwners, `${section} stage-owner coverage`).toHaveLength(WORKFLOW_DEFINITIONS[section].stages.length);
    }
  });

  test("WF-003 segregates NC assignment from reviewer evidence and produces a decision-ready locked version", () => {
    const { domain, state } = memoryDomain((backend) => {
      const application = backend.records.find((item) => item.id === "KEN-PRP-014")!;
      application.frozenVersions = [freezeWorkflowVersion(application, "national-coordinator", "Controlled submission", "2026-08-19T09:00:00.000Z")];
      const review = backend.records.find((item) => item.id === "KEN-REV-014")!;
      review.stageIndex = 0; review.version = 1; review.frozenVersions = []; review.history = [];
      const decision = backend.records.find((item) => item.id === "KEN-DEC-2026-08")!;
      decision.stageIndex = 0; decision.version = 1; decision.values = emptyWorkflowValues(WORKFLOW_DEFINITIONS.decisions); decision.history = [];
    });
    const application = state().records.find((item) => item.id === "KEN-PRP-014")!;
    let review = state().records.find((item) => item.id === "KEN-REV-014")!;
    domain.updateRecord("national-coordinator", review.id, {
      expectedVersion: review.version, title: review.title, summary: review.summary,
      values: { ...review.values, applicationRecordId: application.id, applicationVersionId: application.frozenVersions[0].id, applicationVersionChecksum: application.frozenVersions[0].checksum }
    });
    review = state().records.find((item) => item.id === review.id)!;
    expect(() => domain.advanceRecord("national-coordinator", review.id)).toThrow(/cannot perform its governed handoff/i);
    expect(() => domain.updateRecord("reviewer", review.id, { expectedVersion: review.version, title: review.title, summary: review.summary, values: { ...review.values, reviewerPersonId: "PER-KEN-001" } })).toThrow(/owned by another governed step/i);
    domain.advanceRecord("reviewer", review.id);
    review = state().records.find((item) => item.id === review.id)!;
    domain.updateRecord("reviewer", review.id, { expectedVersion: review.version, title: review.title, summary: review.summary, values: { ...review.values, criteriaScore: 86, evidenceAssessment: "Immutable evidence assessed against the assigned rule version." } });
    domain.advanceRecord("reviewer", review.id);
    review = state().records.find((item) => item.id === review.id)!;
    domain.updateRecord("reviewer", review.id, { expectedVersion: review.version, title: review.title, summary: review.summary, values: { ...review.values, recommendation: "Recommend with conditions" } });
    domain.advanceRecord("reviewer", review.id);
    review = state().records.find((item) => item.id === review.id)!;
    expect(review.frozenVersions).toHaveLength(1);
    expect(review.links).toContainEqual({ collection: "workflowRecords", id: application.id, relationship: "frozen application" });

    const decision = state().records.find((item) => item.id === "KEN-DEC-2026-08")!;
    domain.updateRecord("national-coordinator", decision.id, {
      expectedVersion: decision.version, title: "Decision-ready review package", summary: "Controlled sources selected.",
      values: { ...decision.values, committeeId: "COM-KEN-NSC", meetingDate: "2026-08-20", agendaItem: "Community corridors", applicationRecordId: application.id, applicationVersionId: application.frozenVersions[0].id, applicationVersionChecksum: application.frozenVersions[0].checksum, reviewEvidenceVersionIds: review.frozenVersions[0].id }
    });
    expect(() => domain.advanceRecord("national-coordinator", decision.id)).not.toThrow();
  });

  test("WF-005 validates canonical delivery references and closes through all permitted grant states", () => {
    const { domain, state } = memoryDomain((backend) => {
      prepareAgreementChain(backend);
      const grant = backend.records.find((item) => item.id === "KEN-GRT-014")!;
      grant.stageIndex = 0; grant.version = 1; grant.values = completeValues("grants"); grant.frozenVersions = []; grant.history = [];
    });
    expect(() => domain.transitionGrantRecord("national-coordinator", "KEN-GRT-014", "Active", "Illegal shortcut")).toThrow(/cannot transition/i);
    domain.transitionGrantRecord("national-coordinator", "KEN-GRT-014", "Agreement preparation", "Governed transition to Agreement preparation");
    activateAgreementThroughDomain(domain, state);
    for (const status of ["Signed", "Active", "Closing", "Closed"] as const) {
      domain.transitionGrantRecord("national-coordinator", "KEN-GRT-014", status, `Governed transition to ${status}`);
    }
    const terminal = state().records.find((item) => item.id === "KEN-GRT-014")!;
    expect(WORKFLOW_DEFINITIONS.grants.stages[terminal.stageIndex]).toBe("Closed");
    expect(terminal.frozenVersions).toHaveLength(1);
  });

  test("WF-013 activates one canonical CPMT agreement assurance before grant signing", () => {
    const { domain, state } = memoryDomain((backend) => {
      prepareAgreementChain(backend);
      const grant = backend.records.find((item) => item.id === "KEN-GRT-014")!;
      grant.stageIndex = 0;
      grant.values = completeValues("grants");
      grant.frozenVersions = [];
      grant.history = [];
    });
    let agreement = state().records.find((item) => item.id === "UNDP-AGR-014")!;
    domain.updateRecord("cpmt", agreement.id, { expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary, values: agreement.values });
    try {
      domain.advanceRecord("cpmt", agreement.id);
      throw new Error("Expected out-of-sequence agreement assurance to be rejected.");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).details?.join(" ")).toMatch(/Agreement preparation/i);
    }
    domain.transitionGrantRecord("national-coordinator", "KEN-GRT-014", "Agreement preparation", "Open governed agreement assurance");
    activateAgreementThroughDomain(domain, state);

    agreement = state().records.find((item) => item.id === agreement.id)!;
    const grant = state().records.find((item) => item.id === "KEN-GRT-014")!;
    expect(agreement.stageIndex).toBe(WORKFLOW_DEFINITIONS.agreements.stages.length - 1);
    expect(agreement.frozenVersions).toHaveLength(1);
    expect(agreement.frozenVersions[0].documentVersionIds).toContain("DV-KEN-D17-001");
    expect(grant.values).toMatchObject({
      agreementAssuranceRecordId: agreement.id,
      agreementAssuranceVersionId: agreement.frozenVersions[0].id,
      agreementAssuranceVersionChecksum: agreement.frozenVersions[0].checksum,
      agreementVersionId: "DV-KEN-D17-001",
      agreementVersionChecksum: "sha256:ken-d17-v1",
      signatoryAppointmentId: "APT-KEN-NC-001",
      agreementSignatureStatus: "Fully signed",
      activationConditionsConfirmed: true
    });
    expect(grant.links).toContainEqual({ collection: "workflowRecords", id: agreement.id, relationship: "agreement assurance" });
    expect(() => domain.updateRecord("national-coordinator", grant.id, {
      expectedVersion: grant.version, title: grant.title, summary: grant.summary,
      values: { ...grant.values, agreementVersionChecksum: "sha256:forged-direct-grant-field" }
    })).toThrow(/owned by another governed step/i);

    const duplicate = domain.createRecord("cpmt", "agreements", "PRG-KEN-OP8").result;
    domain.updateRecord("cpmt", duplicate.id, {
      expectedVersion: duplicate.version, title: "Duplicate assurance attempt", summary: "Must reuse the governed assurance record.",
      values: {
        ...duplicate.values, grantRecordId: grant.id, agreementCode: "DUPLICATE-AGR",
        agreementVersionId: "DV-KEN-D17-001", assuranceNote: "Attempt duplicate assurance."
      }
    });
    try {
      domain.advanceRecord("cpmt", duplicate.id);
      throw new Error("Expected duplicate agreement assurance to be rejected.");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).details?.join(" ")).toMatch(/already has agreement assurance/i);
    }
    domain.transitionGrantRecord("national-coordinator", grant.id, "Signed", "Activated CPMT assurance accepted");
  });

  test.each(QUEUE_FLOW_CASES)("$id submits complete $section test data to the terminal backend state", ({ section, actor }) => {
    const seed = WORKFLOW_SEEDS.find((item) => item.section === section)!;
    const { domain, state } = memoryDomain((backend) => {
      backend.records = backend.records.map((record) => record.id === seed.id ? {
        ...record,
        stageIndex: 0,
        version: 1,
        values: emptyWorkflowValues(WORKFLOW_DEFINITIONS[section]),
        frozenVersions: [],
        notes: [],
        history: []
      } : record);
      if (section === "decisions") {
        backend.operations.committees = backend.operations.committees.map((committee) => committee.id === "COM-KEN-NSC"
          ? { ...committee, quorumRule: { ...committee.quorumRule, minimum: 1 } } : committee);
        backend.records = backend.records.map((record) => {
          if (record.id === "KEN-PRP-014") return {
            ...record,
            frozenVersions: [freezeWorkflowVersion(record, "national-coordinator", "Submitted application source version", "2026-08-19T09:00:00.000Z")]
          };
          if (record.id === "KEN-REV-014") return {
            ...record,
            stageIndex: WORKFLOW_DEFINITIONS.reviews.stages.length - 1,
            frozenVersions: [freezeWorkflowVersion(record, "reviewer", "Locked review evidence", "2026-08-19T12:00:00.000Z")]
          };
          return record;
        });
      }
    });
    const accountRole = accountRoleForOperationalRole(actor);
    expect(() => domain.advanceRecord(accountRole, seed.id)).toThrow(/required|complete/i);
    const values = completeValues(section);
    if (section === "decisions") {
      const application = state().records.find((item) => item.id === "KEN-PRP-014")!;
      Object.assign(values, {
        applicationRecordId: application.id,
        applicationVersionId: application.frozenVersions[0].id,
        applicationVersionChecksum: application.frozenVersions[0].checksum,
        reviewEvidenceVersionIds: state().records.find((item) => item.id === "KEN-REV-014")!.frozenVersions[0].id,
        eligibleMembershipIds: "MEM-KEN-001",
        conflictDeclarationIds: "CFD-KEN-DEC-001, CFD-KEN-DEC-004"
      });
    }
    const saved = domain.updateRecord(accountRole, seed.id, {
      expectedVersion: 1,
      title: `${WORKFLOW_DEFINITIONS[section].singular} complete E2E test`,
      summary: `Complete test data submitted through every ${section} step.`,
      values
    }).result;
    expect(saved.version).toBe(2);

    if (section === "grants") {
      expect(() => domain.transitionGrantRecord(accountRole, seed.id, "Active", "Illegal shortcut test")).toThrow(/cannot transition/i);
      for (const status of ["Agreement preparation", "Sent for signature", "Signed", "Active", "Closing", "Closed"] as const) {
        domain.transitionGrantRecord(accountRole, seed.id, status, `E2E transition to ${status}`);
      }
      const closed = state().records.find((item) => item.id === seed.id)!;
      expect(WORKFLOW_DEFINITIONS.grants.stages[closed.stageIndex]).toBe("Closed");
      expect(closed.frozenVersions).toHaveLength(1);
      expect(() => domain.transitionGrantRecord(accountRole, seed.id, "Active", "Attempt reopen without governance")).toThrow(/cannot transition/i);
      return;
    }

    const definition = WORKFLOW_DEFINITIONS[section];
    while (state().records.find((item) => item.id === seed.id)!.stageIndex < definition.stages.length - 1) {
      domain.advanceRecord(accountRole, seed.id);
    }
    const terminal = state().records.find((item) => item.id === seed.id)!;
    expect(terminal.stageIndex).toBe(definition.stages.length - 1);
    expect(definition.stages[terminal.stageIndex]).toBe(definition.stages.at(-1));
    expect(terminal.history.filter((item) => item.action === "advanced")).toHaveLength(definition.stages.length - 1);
    const terminalOwners = WORKFLOW_PERMISSIONS[section].stageOwners.at(-1)!;
    const terminalActor = terminalOwners.includes(actor) ? actor : terminalOwners[0];
    expect(() => domain.advanceRecord(accountRoleForOperationalRole(terminalActor), seed.id)).toThrow();
    expect(state().records.find((item) => item.id === seed.id)!.stageIndex).toBe(definition.stages.length - 1);
    if (["proposals", "reviews", "decisions", "monitoring", "results"].includes(section)) expect(terminal.frozenVersions.length).toBeGreaterThan(0);
  });

  test("WF-006 hands a canonical monitoring assignment from NC to its effective reviewer and back for independent closure", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.section === "monitoring")!;
    const { domain, state } = memoryDomain((backend) => {
      backend.records = backend.records.map((record) => record.id === seed.id ? {
        ...record, stageIndex: 0, version: 1, values: emptyWorkflowValues(WORKFLOW_DEFINITIONS.monitoring), frozenVersions: [], history: []
      } : record);
    });
    let monitoring = state().records.find((item) => item.id === seed.id)!;
    domain.updateRecord("national-coordinator", seed.id, {
      expectedVersion: monitoring.version,
      title: "Assigned field monitoring visit",
      summary: "NC source envelope assigned to an effective TAG reviewer.",
      values: {
        ...monitoring.values,
        grantRecordId: "KEN-GRT-014",
        visitDate: "2026-09-12",
        planVersion: "MON-PLAN-v1",
        assignedAppointmentId: "APT-KEN-TAG-004"
      }
    });
    monitoring = state().records.find((item) => item.id === seed.id)!;
    expect(monitoring.links).toContainEqual(expect.objectContaining({ collection: "appointments", id: "APT-KEN-TAG-004", relationship: "monitoring assignment" }));
    expect(() => domain.advanceRecord("national-coordinator", seed.id)).toThrow(/governed handoff/i);
    expect(() => domain.updateRecord("nsc", seed.id, { expectedVersion: monitoring.version, title: monitoring.title, summary: monitoring.summary, values: monitoring.values })).toThrow();

    domain.updateRecord("reviewer", seed.id, {
      expectedVersion: monitoring.version, title: monitoring.title, summary: monitoring.summary,
      values: {
        ...monitoring.values,
        participants: "Assigned reviewer; Programme Assistant; community representatives",
        consentStatus: "Cleared",
        observations: "Controlled field observations captured.",
        evidenceVersionIds: "DV-KEN-D20-001",
        attestedByAppointmentId: "APT-KEN-TAG-004",
        attestedAt: "2026-09-12",
        evidenceConfirmed: true
      }
    });
    domain.advanceRecord("reviewer", seed.id);
    monitoring = state().records.find((item) => item.id === seed.id)!;
    expect(monitoring.frozenVersions.at(-1)?.values.observations).toBe("Controlled field observations captured.");
    domain.updateRecord("reviewer", seed.id, {
      expectedVersion: monitoring.version, title: monitoring.title, summary: monitoring.summary,
      values: { ...monitoring.values, findings: "Evidence assessed.", communityFeedback: "Consent-cleared feedback recorded.", followUp: "Country follow-up assigned." }
    });
    domain.advanceRecord("reviewer", seed.id);
    monitoring = state().records.find((item) => item.id === seed.id)!;
    domain.updateRecord("national-coordinator", seed.id, {
      expectedVersion: monitoring.version, title: monitoring.title, summary: monitoring.summary,
      values: { ...monitoring.values, closureEvidenceVersionId: "DV-KEN-D20-001", closureVerifiedByAppointmentId: "APT-KEN-NC-001" }
    });
    domain.advanceRecord("national-coordinator", seed.id);
    const terminal = state().records.find((item) => item.id === seed.id)!;
    expect(terminal.stageIndex).toBe(WORKFLOW_DEFINITIONS.monitoring.stages.length - 1);
    expect(terminal.history.filter((item) => item.action === "advanced")).toHaveLength(3);
  });

  test("WF-004 GPD-011 GPD-012 separates decision authority and creates one idempotent immutable-source grant", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.section === "decisions")!;
    const { domain, state } = memoryDomain((backend) => {
      const application = backend.records.find((item) => item.id === "KEN-PRP-014")!;
      application.frozenVersions = [freezeWorkflowVersion(application, "national-coordinator", "Submitted application", "2026-08-19T09:00:00.000Z")];
      const review = backend.records.find((item) => item.id === "KEN-REV-014")!;
      review.stageIndex = WORKFLOW_DEFINITIONS.reviews.stages.length - 1;
      review.frozenVersions = [freezeWorkflowVersion(review, "reviewer", "Locked review", "2026-08-19T12:00:00.000Z")];
      backend.operations.committees = backend.operations.committees.map((committee) => committee.id === "COM-KEN-NSC"
        ? { ...committee, quorumRule: { ...committee.quorumRule, minimum: 2 } } : committee);
      backend.operations.conflictDeclarations = backend.operations.conflictDeclarations.map((declaration) => declaration.personId === "PER-KEN-004"
        ? { ...declaration, declaration: "No conflict", reason: "Eligible for the controlled workflow test." } : declaration);
      backend.records = backend.records.map((record) => record.id === seed.id ? {
        ...record, stageIndex: 0, version: 1, values: emptyWorkflowValues(WORKFLOW_DEFINITIONS.decisions), frozenVersions: [], history: []
      } : record);
      backend.records = backend.records.filter((record) => record.id !== "KEN-GRT-014");
    });
    const application = state().records.find((item) => item.id === "KEN-PRP-014")!;
    const review = state().records.find((item) => item.id === "KEN-REV-014")!;
    domain.updateRecord("national-coordinator", seed.id, {
      expectedVersion: 1,
      title: "Controlled committee decision package",
      summary: "Immutable sources prepared for an authorized NSC outcome.",
      values: {
        ...emptyWorkflowValues(WORKFLOW_DEFINITIONS.decisions),
        committeeId: "COM-KEN-NSC",
        meetingDate: "2026-08-20",
        agendaItem: "Community biodiversity corridors",
        applicationRecordId: application.id,
        applicationVersionId: application.frozenVersions[0].id,
        applicationVersionChecksum: application.frozenVersions[0].checksum,
        reviewEvidenceVersionIds: review.frozenVersions[0].id
      }
    });
    domain.advanceRecord("national-coordinator", seed.id);
    expect(state().records.find((item) => item.id === seed.id)?.values).toMatchObject({
      quorumRuleVersion: "KEN-NSC-Q1", quorumRuleMinimum: 2, quorumRuleBasis: "eligible-active-voting"
    });

    let decision = state().records.find((item) => item.id === seed.id)!;
    expect(() => domain.updateRecord("national-coordinator", seed.id, { expectedVersion: decision.version, title: decision.title, summary: decision.summary, values: { ...decision.values, conflictRecord: "NC rewrite" } })).toThrow(/another account type/i);
    domain.updateRecord("nsc", seed.id, {
      expectedVersion: decision.version, title: decision.title, summary: decision.summary,
      values: {
        ...decision.values,
        eligibleMembershipIds: "MEM-KEN-001, MEM-KEN-003, MEM-KEN-004",
        conflictDeclarationIds: "CFD-KEN-DEC-001, CFD-KEN-DEC-004, CFD-KEN-DEC-005, CFD-KEN-DEC-006",
        quorumConfirmed: true,
        conflictRecord: "The effective voting roster declared conflicts and one member was recused."
      }
    });
    domain.advanceRecord("nsc", seed.id);
    decision = state().records.find((item) => item.id === seed.id)!;
    domain.updateRecord("nsc", seed.id, {
      expectedVersion: decision.version, title: decision.title, summary: decision.summary,
      values: { ...decision.values, outcome: "Approved with conditions", conditions: "Complete the safeguard condition before activation.", minutesVersionId: "DV-KEN-D16-001" }
    });
    decision = state().records.find((item) => item.id === seed.id)!;
    expect(() => domain.advanceRecord("nsc", seed.id)).toThrow(/governed decision attestation/i);
    expect(() => domain.updateRecord("national-coordinator", seed.id, { expectedVersion: decision.version, title: decision.title, summary: decision.summary, values: { ...decision.values, outcome: "Not approved" } })).toThrow(/another account type/i);
    domain.attestDecision("national-coordinator", seed.id, { expectedVersion: decision.version, attestation: "The saved package faithfully records the authorized NSC outcome." });
    const terminal = state().records.find((item) => item.id === seed.id)!;
    expect(terminal.stageIndex).toBe(WORKFLOW_DEFINITIONS.decisions.stages.length - 1);
    expect(terminal.values).toMatchObject({ outcome: "Approved with conditions", attestedByPersonId: "PER-KEN-001", attestedByAppointmentId: "APT-KEN-NC-001" });
    expect(terminal.frozenVersions.at(-1)?.values.outcome).toBe("Approved with conditions");
    expect(terminal.history.at(-1)?.action).toBe("attested");
    expect(() => domain.returnRecord("national-coordinator", seed.id, "Rewrite the outcome")).toThrow(/immutable/i);

    const decisionBeforeConversion = structuredClone(terminal);
    const applicationBeforeConversion = structuredClone(application);
    const idempotencyKey = `GPD-012:${terminal.id}:${terminal.frozenVersions.at(-1)!.id}`;
    const grant = domain.createGrantFromDecision("national-coordinator", terminal.id, idempotencyKey).result;
    const replay = domain.createGrantFromDecision("national-coordinator", terminal.id, idempotencyKey).result;
    expect(replay.id).toBe(grant.id);
    expect(state().records.filter((item) => item.section === "grants" && item.id === grant.id)).toHaveLength(1);
    expect(grant.values).toMatchObject({
      decisionReference: terminal.id,
      decisionBaselineVersion: terminal.frozenVersions.at(-1)!.id,
      decisionBaselineChecksum: terminal.frozenVersions.at(-1)!.checksum,
      applicationBaselineVersion: application.frozenVersions[0].id,
      applicationBaselineChecksum: application.frozenVersions[0].checksum,
      amount: application.frozenVersions[0].values.requestedAmount
    });
    expect(() => domain.createGrantFromDecision("national-coordinator", terminal.id, `${idempotencyKey}:different`)).toThrow(/already converted/i);
    expect(() => domain.updateRecord("national-coordinator", grant.id, {
      expectedVersion: grant.version, title: grant.title, summary: grant.summary,
      values: { ...grant.values, decisionReference: "DEC-FORGED", decisionBaselineVersion: "DEC-FORGED-V1", decisionBaselineChecksum: "fnv1a:forged-decision", applicationBaselineChecksum: "fnv1a:forged" }
    })).toThrow(/owned by another governed step/i);
    expect(state().records.find((item) => item.id === terminal.id)).toEqual(decisionBeforeConversion);
    expect(state().records.find((item) => item.id === application.id)).toEqual(applicationBeforeConversion);

    const notApproved = memoryDomain((backend) => {
      const rejected = backend.records.find((item) => item.id === seed.id)!;
      rejected.stageIndex = WORKFLOW_DEFINITIONS.decisions.stages.length - 1;
      rejected.values = { ...rejected.values, outcome: "Not approved" };
      rejected.frozenVersions = [freezeWorkflowVersion(rejected, "national-coordinator", "Attested non-award", "2026-08-20T12:00:00.000Z")];
    });
    expect(() => notApproved.domain.createGrantFromDecision("national-coordinator", seed.id, "GPD-012:not-approved")).toThrow(/only an approved/i);
    const unattested = memoryDomain();
    expect(() => unattested.domain.createGrantFromDecision("national-coordinator", seed.id, "GPD-012:unattested")).toThrow(/attested and frozen/i);
  });

  test("WF-007 hands country validation from NC to CPMT reporting-ready review", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.section === "results")!;
    const { domain, state } = memoryDomain((backend) => {
      backend.records = backend.records.map((record) => record.id === seed.id ? { ...record, stageIndex: 0, values: completeValues("results"), frozenVersions: [], history: [] } : record);
    });
    domain.advanceRecord("national-coordinator", seed.id);
    domain.advanceRecord("national-coordinator", seed.id);
    expect(state().records.find((item) => item.id === seed.id)?.stageIndex).toBe(2);
    expect(() => domain.advanceRecord("national-coordinator", seed.id)).toThrow(/another account type/i);
    const validated = state().records.find((item) => item.id === seed.id)!;
    expect(() => domain.updateRecord("cpmt", seed.id, {
      expectedVersion: validated.version, title: validated.title, summary: validated.summary,
      values: { ...validated.values, reportedValue: 999999 }
    })).toThrow(/owned by another governed step/i);
    domain.advanceRecord("cpmt", seed.id);
    const terminal = state().records.find((item) => item.id === seed.id)!;
    expect(WORKFLOW_DEFINITIONS.results.stages[terminal.stageIndex]).toBe("Reporting ready");
    expect(terminal.frozenVersions).toHaveLength(1);
  });

  test("WF-009 enforces nomination, rights, publication and AI/API actor handoffs", () => {
    const seed = WORKFLOW_SEEDS.find((item) => item.section === "knowledge")!;
    const { domain, state } = memoryDomain((backend) => {
      backend.records = backend.records.map((record) => record.id === seed.id ? {
        ...record, stageIndex: 0, version: 1, values: emptyWorkflowValues(WORKFLOW_DEFINITIONS.knowledge), frozenVersions: [], history: []
      } : record);
    });
    let knowledge = state().records.find((item) => item.id === seed.id)!;
    domain.updateRecord("programme-assistant", seed.id, {
      expectedVersion: knowledge.version, title: "Community restoration guide", summary: "Nominated immutable source.",
      values: { ...knowledge.values, documentTitle: "Community restoration guide", documentVersionId: "DV-KEN-KNW-014-V1", classification: "Public" }
    });
    domain.advanceRecord("programme-assistant", seed.id);
    knowledge = state().records.find((item) => item.id === seed.id)!;
    expect(() => domain.updateRecord("programme-assistant", seed.id, { expectedVersion: knowledge.version, title: knowledge.title, summary: knowledge.summary, values: { ...knowledge.values, rightsStatus: "Cleared" } })).toThrow(/another account type/i);
    domain.updateRecord("national-coordinator", seed.id, {
      expectedVersion: knowledge.version, title: knowledge.title, summary: knowledge.summary,
      values: { ...knowledge.values, rightsStatus: "Cleared", rightsEvidenceVersionId: "DV-KEN-RIGHTS-014-V1" }
    });
    domain.advanceRecord("national-coordinator", seed.id);
    knowledge = state().records.find((item) => item.id === seed.id)!;
    expect(() => domain.updateRecord("cpmt", seed.id, { expectedVersion: knowledge.version, title: "Rewritten nomination", summary: knowledge.summary, values: knowledge.values })).toThrow(/immutable after package handoff|owned by another governed step/i);
    domain.updateRecord("cpmt", seed.id, { expectedVersion: knowledge.version, title: knowledge.title, summary: knowledge.summary, values: { ...knowledge.values, publicationStatus: "Approved for publication" } });
    domain.advanceRecord("cpmt", seed.id);
    knowledge = state().records.find((item) => item.id === seed.id)!;
    domain.updateRecord("cpmt", seed.id, { expectedVersion: knowledge.version, title: knowledge.title, summary: knowledge.summary, values: { ...knowledge.values, apiEligibility: "Eligible", aiEligibility: "Eligible" } });
    domain.advanceRecord("cpmt", seed.id);
    const terminal = state().records.find((item) => item.id === seed.id)!;
    expect(WORKFLOW_DEFINITIONS.knowledge.stages[terminal.stageIndex]).toBe("AI/API decided");
    expect(terminal.frozenVersions).toHaveLength(1);
    expect(terminal.frozenVersions[0].values).toMatchObject({ rightsStatus: "Cleared", publicationStatus: "Approved for publication", apiEligibility: "Eligible", aiEligibility: "Eligible" });
  });

  test("uses canonical operational-workspace evidence for AMR, programmes and corrections instead of duplicate generic workflow seeds", () => {
    expect(QUEUE_FLOW_CASES.map((item) => item.id)).not.toEqual(expect.arrayContaining(["WF-008", "WF-011", "WF-012"]));
    for (const workflowId of ["WF-008", "WF-011", "WF-012"] as const) {
      const workflow = END_TO_END_WORKFLOWS.find((item) => item.id === workflowId)!;
      expect(workflow.evidence.some((item) => item.file === "tests/end-to-end-workflows.test.ts")).toBe(false);
      expect(workflow.evidence.some((item) => item.file === "tests/operational-domain.test.ts")).toBe(true);
      expect(workflow.evidence.some((item) => item.level === "browser" && item.file.includes("operational"))).toBe(true);
    }
  });

  test("WF-020 creates, updates and resolves an isolated support case", () => {
    const { domain } = memoryDomain();
    expect(() => domain.createSupport("national-coordinator", { category: "Data", subject: "", description: "Missing subject" })).toThrow(/required/i);
    const created = domain.createSupport("national-coordinator", { category: "Portfolio data correction", subject: "Correct country code", description: "Replace a retired code with its canonical value." }).result;
    const resolved = domain.updateSupport("national-coordinator", created.id, { status: "Resolved", note: "Canonical code applied and verified." }).result;
    expect(resolved).toMatchObject({ status: "Resolved", history: [expect.any(Object), expect.objectContaining({ summary: expect.stringContaining("Canonical code applied") })] });
    expect(() => domain.updateSupport("cpmt", created.id, { status: "Resolved", note: "Cross-account attempt" })).toThrow(/not found/i);
  });

  test("WF-021 completes valid lessons and rejects cross-role or stale learning updates", () => {
    const { domain } = memoryDomain();
    const progress = Object.fromEntries(learningCourseContractForRole("national-coordinator").map((course) => [course.id, course.lessonIds]));
    const saved = domain.saveLearningProgress("national-coordinator", { expectedVersion: 0, progress }).result;
    expect(saved.progress).toEqual(progress);
    expect(() => domain.saveLearningProgress("national-coordinator", { expectedVersion: 0, progress })).toThrow(/changed in another session/i);
    expect(() => domain.saveLearningProgress("reviewer", { expectedVersion: 0, progress: { "complete-application": ["validate-submit"] } })).toThrow(/outside the active role catalogue/i);
  });

  test("WF-022 saves items and restores isolated assistant history", () => {
    const { domain } = memoryDomain();
    expect(domain.toggleSaved("national-coordinator", "KEN-PRP-014").result).toEqual(["KEN-PRP-014"]);
    const snapshot = { messages: [{ id: "msg-1", role: "human", content: "Review Kenya reporting readiness", createdAt: "2026-08-22T12:00:00.000Z" }], sources: [], ideas: [] };
    domain.saveAssistantSnapshot("national-coordinator", "workspace:national-coordinator", snapshot);
    expect(domain.assistantSnapshot("national-coordinator", "workspace:national-coordinator").messages[0].content).toContain("Kenya");
    expect(domain.assistantSnapshot("reviewer", "workspace:national-coordinator").messages).toEqual([]);
  });

  test("WF-023 persists preferences and exposes no authoritative lifecycle import method", () => {
    const source = memoryDomain();
    source.domain.savePreferences("national-coordinator", { language: "Francais", deadlineEmails: true, serviceUpdates: false });
    const snapshot = source.domain.snapshot("national-coordinator");
    expect(snapshot.preferences["national-coordinator"]).toMatchObject({ language: "Francais", serviceUpdates: false });
    expect(snapshot.records.every((record) => record.assignedRoles.includes("national-coordinator"))).toBe(true);
    expect("importSnapshot" in source.domain).toBe(false);
  });

  test("WF-024 keeps five bounded administration destinations and routes changes to governed systems", () => {
    const config = ADMIN_CONFIGS[0];
    expect(config.sections.map((section) => section.id)).toEqual(["overview", "reporting-cycles", "data", "access", "operations"]);
    expect(config.sections.every((section) => /persisted|audited|read-only|available|visible/.test(section.completion))).toBe(true);
    expect(JSON.stringify(config)).not.toMatch(/pending invitations|active incidents|jobs and data pipelines|current release/i);
  });

  test("catalog evidence uses explicit, resolvable test identifiers", () => {
    for (const workflow of END_TO_END_WORKFLOWS) {
      expect(workflow.evidence.every((item) => item.assertion.includes(workflow.id)), workflow.id).toBe(true);
      expect(workflow.evidence.every((item) => /^(tests\/|server\/)/.test(item.file)), workflow.id).toBe(true);
    }
  });

  test("WF-026 through WF-031 keep grant-management authority inside PA, NC and CPMT workspaces", () => {
    const gmsWorkflows = END_TO_END_WORKFLOWS.filter((workflow) => Number(workflow.id.slice(3)) >= 26);
    expect(gmsWorkflows).toHaveLength(6);
    for (const workflow of gmsWorkflows) {
      expect(JSON.stringify(workflow), workflow.id).not.toMatch(/platform administrator/i);
      expect(workflow.preconditions.join(" "), workflow.id).toMatch(/identity|account|assignment|source/i);
    }
  });
});
