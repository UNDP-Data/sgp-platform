import { beforeEach, describe, expect, test } from "vitest";
import { BackendDomain, HttpError } from "../server/domain";
import { initialBackendState, type BackendState } from "../server/state";
import { initialOperationalState, operationalSnapshotForRole } from "../src/operations/operationalData";
import { useOperationalStore } from "../src/operations/operationalStore";
import { WORKFLOW_DEFINITIONS, type WorkflowValue } from "../src/workspace/workflowDefinitions";
import { grantAppointmentSelectable, grantDocumentSelectable, grantOrganizationSelectable, grantPersonSelectable } from "../src/workspace/grantDeliveryModel";
import { canonicalWorkflowLinks, decisionEvidencePackage, freezeWorkflowVersion } from "../src/workspace/workflowModel";
import { clientAgreementDecisionEnvelopeResolved, decisionGovernanceValues, validateWorkflowReconciliation, workflowReferenceOptions } from "../src/workspace/workflowReconciliation";
import { useWorkflowStore } from "../src/workspace/workflowStore";

function record(state: BackendState, id: string) {
  return state.records.find((item) => item.id === id)!;
}

function memoryDomain(initial: BackendState) {
  let state = structuredClone(initial);
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(state),
    writeState: (next: BackendState) => {
      state = structuredClone(next);
      return { revision: 2, updatedAt: "2026-08-23T12:00:00.000Z" };
    },
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return { domain: new BackendDomain(database), state: () => structuredClone(state) };
}

function rejectedDetails(action: () => unknown) {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    const failure = error as HttpError;
    return [...(failure.details || []), failure.message].join(" ");
  }
  throw new Error("Expected a governed transition rejection.");
}

function validDecisionState() {
  const state = initialBackendState();
  const application = record(state, "KEN-PRP-014");
  application.frozenVersions = [freezeWorkflowVersion(application, "national-coordinator", "Submitted application", "2026-08-19T09:00:00.000Z")];
  const review = record(state, "KEN-REV-014");
  review.stageIndex = WORKFLOW_DEFINITIONS.reviews.stages.length - 1;
  review.frozenVersions = [freezeWorkflowVersion(review, "reviewer", "Locked recommendation", "2026-08-19T12:00:00.000Z")];
  state.operations.committees = state.operations.committees.map((committee) => committee.id === "COM-KEN-NSC"
    ? { ...committee, quorumRule: { ...committee.quorumRule, minimum: 1 } } : committee);
  const decision = record(state, "KEN-DEC-2026-08");
  decision.stageIndex = 2;
  decision.values = {
    ...decision.values,
    applicationRecordId: application.id,
    applicationVersionId: application.frozenVersions[0].id,
    applicationVersionChecksum: application.frozenVersions[0].checksum,
    reviewEvidenceVersionIds: review.frozenVersions[0].id,
    eligibleMembershipIds: "MEM-KEN-001, MEM-KEN-003, MEM-KEN-004",
    conflictDeclarationIds: "CFD-KEN-DEC-001, CFD-KEN-DEC-004, CFD-KEN-DEC-005, CFD-KEN-DEC-006",
    quorumRuleMinimum: 1,
    quorumRuleBasis: "eligible-active-voting",
    minutesVersionId: "DV-KEN-D16-001"
  };
  return state;
}

describe("referential lifecycle reconciliation", () => {
  test("grant selectors offer only active, in-scope and authority-eligible canonical references", () => {
    const operations = initialOperationalState();
    const scope = record(initialBackendState(), "KEN-GRT-014").scope;
    const organization = operations.organizations.find((item) => item.id === "ORG-KEN-001")!;
    expect(grantOrganizationSelectable(organization, scope)).toBe(true);
    expect(grantOrganizationSelectable({ ...organization, status: "Inactive" }, scope)).toBe(false);
    expect(grantOrganizationSelectable({ ...organization, scope: { ...organization.scope, programmeId: "PRG-GEO-OP8", countryCode: "GEO" } }, scope)).toBe(false);

    const person = operations.people.find((item) => item.id === "PER-KEN-003")!;
    expect(grantPersonSelectable(person, scope)).toBe(true);
    expect(grantPersonSelectable({ ...person, status: "Inactive" }, scope)).toBe(false);
    const ncAppointment = operations.appointments.find((item) => item.id === "APT-KEN-NC-001")!;
    const nscAppointment = operations.appointments.find((item) => item.id === "APT-KEN-NSC-004")!;
    expect(grantAppointmentSelectable(ncAppointment, scope, "2026-08-23T00:00:00.000Z", ["grant.manage"])).toBe(true);
    expect(grantAppointmentSelectable(nscAppointment, scope, "2026-08-23T00:00:00.000Z", ["grant.manage"])).toBe(false);
    expect(grantAppointmentSelectable({ ...ncAppointment, approved: false }, scope, "2026-08-23T00:00:00.000Z", ["grant.manage"])).toBe(false);

    const d17 = operations.documents.find((item) => item.documentCode === "D17")!;
    expect(grantDocumentSelectable(d17, scope, ["D17"])).toBe(true);
    expect(grantDocumentSelectable(d17, scope, ["D22"])).toBe(false);
    expect(grantDocumentSelectable({ ...d17, retentionState: "Archived" }, scope, ["D17"])).toBe(false);
  });

  test("keeps assigned confidential assurance evidence visible only to CPMT and Platform Admin", () => {
    const operations = initialOperationalState();
    const cpmtVersions = operationalSnapshotForRole(operations, "cpmt").documents.flatMap((document) => document.versions.map((version) => version.id));
    const countryVersions = operationalSnapshotForRole(operations, "national-coordinator").documents.flatMap((document) => document.versions.map((version) => version.id));
    expect(cpmtVersions).toEqual(expect.arrayContaining(["DV-KEN-D13-001", "DV-KEN-D18-001"]));
    expect(countryVersions).not.toEqual(expect.arrayContaining(["DV-KEN-D13-001", "DV-KEN-D18-001"]));
  });

  test("intake resolves one canonical organization/programme and freezes an accepted completeness decision", () => {
    const invalid = initialBackendState();
    const intake = record(invalid, "KEN-INT-001");
    intake.stageIndex = 2;
    intake.values = { ...intake.values, organizationId: "ORG-MISSING", completenessDecision: "Requires follow-up" };
    expect(validateWorkflowReconciliation(intake, invalid.records, invalid.operations).join(" ")).toMatch(/does not resolve.*only an intake with a Complete/is);
    expect(rejectedDetails(() => memoryDomain(invalid).domain.advanceRecord("national-coordinator", intake.id))).toMatch(/canonical organization|Complete completeness/i);

    const valid = initialBackendState();
    const accepted = record(valid, "KEN-INT-001");
    accepted.stageIndex = 2;
    accepted.values = { ...accepted.values, completenessDecision: "Complete" };
    expect(validateWorkflowReconciliation(accepted, valid.records, valid.operations)).toEqual([]);
    const backend = memoryDomain(valid);
    backend.domain.advanceRecord("national-coordinator", accepted.id);
    const terminal = record(backend.state(), accepted.id);
    expect(terminal.stageIndex).toBe(3);
    expect(terminal.frozenVersions).toHaveLength(1);
    expect(terminal.links).toEqual(expect.arrayContaining([
      expect.objectContaining({ collection: "organizations", id: "ORG-KEN-001", relationship: "canonical proponent" }),
      expect.objectContaining({ collection: "programmes", id: "PRG-KEN-OP8" })
    ]));
  });

  test("intake call selection rejects closed and cross-program call versions while retaining the exact canonical link", () => {
    const state = initialBackendState();
    const intake = record(state, "KEN-INT-001");
    intake.stageIndex = 1;
    const kenyaCall = state.operations.calls.find((item) => item.id === "CALL-KEN-OP8-01")!;

    state.operations.calls = state.operations.calls.map((item) => item.id === kenyaCall.id ? { ...item, status: "Closed" } : item);
    expect(validateWorkflowReconciliation(intake, state.records, state.operations).join(" ")).toMatch(/was not open/i);

    const crossProgramCall = {
      ...kenyaCall,
      id: "CALL-GEO-OP8-01",
      programmeId: "PRG-GEO-OP8",
      scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" }
    };
    state.operations.calls = [kenyaCall, crossProgramCall];
    intake.values = { ...intake.values, callId: crossProgramCall.id };
    intake.links = canonicalWorkflowLinks(intake, intake.values);
    expect(validateWorkflowReconciliation(intake, state.records, state.operations).join(" ")).toMatch(/does not belong to this intake programme and scope/i);

    intake.values = { ...intake.values, callId: kenyaCall.id };
    intake.links = canonicalWorkflowLinks(intake, intake.values);
    expect(validateWorkflowReconciliation(intake, state.records, state.operations)).toEqual([]);
    expect(intake.links).toContainEqual({ collection: "calls", id: kenyaCall.id, relationship: "submitted under call version" });
  });

  test("generic selectors expose only purpose-authorized scoped calls, TAG assignments, D17 versions and signatories", () => {
    const state = initialBackendState();
    const intake = record(state, "KEN-INT-001");
    const review = record(state, "KEN-REV-014");
    const monitoring = record(state, "KEN-MON-014");
    const agreement = { ...record(state, "UNDP-AGR-014"), stageIndex: 0 };
    const field = (section: keyof typeof WORKFLOW_DEFINITIONS, key: string) => WORKFLOW_DEFINITIONS[section].fields.find((item) => item.key === key)!;

    expect(workflowReferenceOptions(field("intake", "callId"), state.records, state.operations, intake).map((item) => item.value)).toEqual(["CALL-KEN-OP8-01"]);
    for (const [candidate, key] of [[review, "reviewerAppointmentId"], [monitoring, "assignedAppointmentId"]] as const) {
      const options = workflowReferenceOptions(field(candidate.section, key), state.records, state.operations, candidate).map((item) => item.value);
      expect(options).toContain("APT-KEN-TAG-004");
      expect(options).not.toContain("APT-KEN-NC-001");
      expect(options).not.toContain("APT-KEN-NSC-004");
    }
    expect(workflowReferenceOptions(field("agreements", "agreementVersionId"), state.records, state.operations, agreement).map((item) => item.value)).toEqual(["DV-KEN-D17-001"]);
    const signatories = workflowReferenceOptions(field("agreements", "signatoryAppointmentId"), state.records, state.operations, agreement).map((item) => item.value);
    expect(signatories).toContain("APT-KEN-NC-001");
    expect(signatories).not.toContain("APT-KEN-NSC-004");
    expect(signatories).not.toContain("APT-CPMT-ECA-001");
  });

  test("accepts only an exact opaque decision envelope for CPMT client-side agreement reconciliation", () => {
    const state = initialBackendState();
    const grant = record(state, "KEN-GRT-014");
    const agreement = record(state, "UNDP-AGR-014");
    agreement.values = {
      ...agreement.values,
      grantRecordId: grant.id,
      decisionReference: grant.values.decisionReference,
      decisionVersionId: grant.values.decisionBaselineVersion,
      decisionVersionChecksum: grant.values.decisionBaselineChecksum
    };
    agreement.links = canonicalWorkflowLinks(agreement, agreement.values);
    expect(clientAgreementDecisionEnvelopeResolved(agreement, [grant, agreement])).toBe(true);
    agreement.values = { ...agreement.values, decisionVersionChecksum: "fnv1a:forged" };
    expect(clientAgreementDecisionEnvelopeResolved(agreement, [grant, agreement])).toBe(false);
  });

  test("converts one accepted frozen intake into one provenance-linked application on safe replay", () => {
    const state = initialBackendState();
    const intake = record(state, "KEN-INT-001");
    intake.stageIndex = WORKFLOW_DEFINITIONS.intake.stages.length - 1;
    intake.values = { ...intake.values, completenessDecision: "Complete" };
    intake.frozenVersions = [freezeWorkflowVersion(intake, "national-coordinator", "Accepted intake", "2026-08-23T09:00:00.000Z")];
    const backend = memoryDomain(state);
    const first = backend.domain.createApplicationFromIntake("national-coordinator", intake.id, "intake-conversion-1").result;
    const replay = backend.domain.createApplicationFromIntake("national-coordinator", intake.id, "intake-conversion-1").result;
    const alternateReplay = backend.domain.createApplicationFromIntake("national-coordinator", intake.id, "intake-conversion-2").result;
    expect(replay.id).toBe(first.id);
    expect(alternateReplay.id).toBe(first.id);
    const applications = backend.state().records.filter((item) => item.section === "proposals" && item.values.intakeRecordId === intake.id);
    expect(applications).toHaveLength(1);
    expect(applications[0].values).toMatchObject({
      intakeSourceChannel: intake.values.sourceChannel,
      intakeSourceReference: intake.values.sourceReference,
      programmeId: intake.values.programmeId,
      organizationId: intake.values.organizationId
    });
    expect(applications[0].links).toEqual(expect.arrayContaining([
      expect.objectContaining({ collection: "workflowRecords", id: intake.id, relationship: "originating intake" }),
      expect.objectContaining({ collection: "programmes", id: "PRG-KEN-OP8" }),
      expect.objectContaining({ collection: "organizations", id: "ORG-KEN-001" })
    ]));
    expect(record(backend.state(), intake.id).links).toContainEqual(expect.objectContaining({ id: first.id, relationship: "application created" }));
  });

  test("decision blocks stale frozen inputs and below-quorum rosters, then attests a referentially complete D16 package", () => {
    const invalid = initialBackendState();
    const decision = record(invalid, "KEN-DEC-2026-08");
    const issues = validateWorkflowReconciliation(decision, invalid.records, invalid.operations).join(" ");
    expect(issues).toMatch(/immutable frozen version/i);
    expect(issues).toMatch(/locked review version/i);
    expect(issues).toMatch(/eligible membership|conflict declaration/i);
    decision.stageIndex = 0;
    const rejected = rejectedDetails(() => memoryDomain(invalid).domain.advanceRecord("national-coordinator", decision.id));
    expect(rejected).toMatch(/frozen version/i);

    const valid = validDecisionState();
    const attested = record(valid, "KEN-DEC-2026-08");
    expect(validateWorkflowReconciliation(attested, valid.records, valid.operations)).toEqual([]);
    const backend = memoryDomain(valid);
    backend.domain.attestDecision("national-coordinator", attested.id, { expectedVersion: attested.version, attestation: "The saved package faithfully records the authorized NSC outcome." });
    const terminal = record(backend.state(), attested.id);
    expect(terminal.stageIndex).toBe(3);
    expect(terminal.frozenVersions.at(-1)?.values.minutesVersionId).toBe("DV-KEN-D16-001");
    expect(terminal.links).toContainEqual(expect.objectContaining({ collection: "workflowRecords", id: "KEN-PRP-014", relationship: "application decided" }));
  });

  test("hands the NSC an exact protected decision-source snapshot without granting proposal or review queues", () => {
    const state = validDecisionState();
    const decision = record(state, "KEN-DEC-2026-08");
    decision.stageIndex = 0;
    decision.values = decisionGovernanceValues(decision, state.operations, state.records);
    expect(String(decision.values.decisionEvidenceSnapshot)).toContain("KEN-PRP-014-V1");
    const nscPackage = decisionEvidencePackage(decision, [decision]);
    expect(nscPackage.issues).toEqual([]);
    expect(nscPackage.application?.version.id).toBe("KEN-PRP-014-V1");
    expect(nscPackage.reviews.map((item) => item.version.id)).toEqual(["KEN-REV-014-V1"]);

    const forged = { ...decision, values: { ...decision.values, applicationVersionChecksum: "fnv1a:forged" } };
    expect(decisionEvidencePackage(forged, [forged]).issues.join(" ")).toMatch(/does not match.*application/i);
  });

  test("reviewer API, document and download boundaries remain pinned to assigned application V1 after V2 exists", () => {
    const state = initialBackendState();
    const application = record(state, "KEN-PRP-014");
    const submittedFile = { id: "FILE-SUBMITTED-V1", name: "submitted-v1.pdf", size: 100, type: "application/pdf", storedAt: "2026-08-19T09:00:00.000Z", storedBy: "national-coordinator" as const };
    const laterFile = { id: "FILE-LATER-V2", name: "later-v2.pdf", size: 200, type: "application/pdf", storedAt: "2026-08-21T09:00:00.000Z", storedBy: "national-coordinator" as const };
    application.title = "Assigned frozen V1";
    application.summary = "The reviewer-controlled submission.";
    application.values = { ...application.values, summary: "V1 governed contents" };
    application.attachments = [submittedFile];
    const v1 = freezeWorkflowVersion(application, "national-coordinator", "Submitted V1", "2026-08-19T10:00:00.000Z", undefined, {
      documentVersionIds: ["DV-KEN-D05-001"], documentLinkIds: ["LNK-KEN-PRP-D05"]
    });
    application.frozenVersions = [v1];
    application.title = "Confidential later V2";
    application.summary = "Must not reach the V1 reviewer.";
    application.values = { ...application.values, summary: "V2 confidential contents" };
    application.attachments = [submittedFile, laterFile];
    application.links = [...application.links, { collection: "people", id: "PER-KEN-006", relationship: "later confidential contact" }];
    const v2 = freezeWorkflowVersion(application, "national-coordinator", "Submitted V2", "2026-08-21T10:00:00.000Z", undefined, {
      documentVersionIds: ["DV-KEN-D06-001"], documentLinkIds: ["LNK-KEN-PRP-D06"]
    });
    application.frozenVersions = [v1, v2];
    application.history.push({ id: "EVT-CONFIDENTIAL-V2", action: "updated", actor: "national-coordinator", summary: "Confidential V2 updated", at: "2026-08-21T11:00:00.000Z" });
    application.notes.push({ id: "NOTE-CONFIDENTIAL-V2", body: "Later confidential section note", createdBy: "national-coordinator", createdAt: "2026-08-21T11:00:00.000Z" });
    application.updatedAt = "2026-08-21T11:00:00.000Z";

    const review = record(state, "KEN-REV-014");
    review.values = { ...review.values, applicationRecordId: application.id, applicationVersionId: v1.id, applicationVersionChecksum: v1.checksum };
    const { domain } = memoryDomain(state);
    const visible = domain.snapshot("reviewer").records.find((item) => item.id === application.id)!;
    expect(visible).toMatchObject({ title: "Assigned frozen V1", summary: "The reviewer-controlled submission.", values: { summary: "V1 governed contents" } });
    expect(visible.frozenVersions.map((version) => version.id)).toEqual([v1.id]);
    expect(visible.attachments.map((attachment) => attachment.id)).toEqual([submittedFile.id]);
    expect(visible.links).not.toContainEqual(expect.objectContaining({ relationship: "later confidential contact" }));
    expect(visible.history.map((event) => event.id)).not.toContain("EVT-CONFIDENTIAL-V2");
    expect(visible.notes.map((note) => note.id)).not.toContain("NOTE-CONFIDENTIAL-V2");

    const documents = domain.operationsSnapshot("reviewer");
    expect(documents.documents.flatMap((document) => document.versions.map((version) => version.id))).toContain("DV-KEN-D05-001");
    expect(documents.documents.flatMap((document) => document.versions.map((version) => version.id))).not.toContain("DV-KEN-D06-001");
    expect(documents.recordLinks.map((link) => link.id)).toContain("LNK-KEN-PRP-D05");
    expect(documents.recordLinks.map((link) => link.id)).not.toContain("LNK-KEN-PRP-D06");
    expect(() => domain.assertFileRead("reviewer", application.id, submittedFile.id)).not.toThrow();
    expect(() => domain.assertFileRead("reviewer", application.id, laterFile.id)).toThrow(/assigned frozen submission/i);
    expect(() => domain.assertDocumentVersionRead("reviewer", "DOC-KEN-D06-001", "DV-KEN-D06-001")).toThrow(/active assignment/i);
  });

  test("finance reconciles source identity, signed variance disposition, authority evidence and equal control totals", () => {
    const invalid = initialBackendState();
    const finance = record(invalid, "UNDP-FIN-014");
    finance.stageIndex = 2;
    finance.values = { ...finance.values, approvedAmount: 47000, varianceAmount: 1, controlTotalActual: 47000, controlTotalsReconciled: true };
    const issues = validateWorkflowReconciliation(finance, invalid.records, invalid.operations).join(" ");
    expect(issues).toMatch(/approved amount.*variance amount.*control totals/is);
    expect(rejectedDetails(() => memoryDomain(invalid).domain.advanceRecord("cpmt", finance.id))).toMatch(/approved amount|control totals/i);

    const valid = initialBackendState();
    const reconciled = record(valid, "UNDP-FIN-014");
    reconciled.stageIndex = 2;
    reconciled.values = { ...reconciled.values, controlTotalsReconciled: true };
    expect(validateWorkflowReconciliation(reconciled, valid.records, valid.operations)).toEqual([]);
    const backend = memoryDomain(valid);
    backend.domain.advanceRecord("cpmt", reconciled.id);
    const terminal = record(backend.state(), reconciled.id);
    expect(terminal.stageIndex).toBe(3);
    expect(terminal.frozenVersions.at(-1)?.values).toMatchObject({
      sourceSystem: "UNDP Quantum", sourceAsOfDate: "2026-08-02", disposition: "Authorized variance",
      resolutionEvidenceVersionId: "DV-KEN-D21-001", controlTotalsReconciled: true
    });
    expect(terminal.links).toEqual(expect.arrayContaining([
      expect.objectContaining({ collection: "workflowRecords", id: "KEN-GRT-014", relationship: "governed grant" }),
      expect.objectContaining({ collection: "appointments", id: "APT-CPMT-ECA-001", relationship: "resolution authority" })
    ]));
  });

  test("safeguards requires consent-governed evidence, an effective owner and independent CPMT closure", () => {
    const invalid = initialBackendState();
    const safeguards = record(invalid, "UNDP-SAF-014");
    safeguards.values = {
      ...safeguards.values,
      consentStatus: "Not cleared",
      ownerAppointmentId: "APT-CPMT-ECA-001",
      closureVerifiedByAppointmentId: "APT-CPMT-ECA-001",
      closureConfirmed: true
    };
    const issues = validateWorkflowReconciliation(safeguards, invalid.records, invalid.operations).join(" ");
    expect(issues).toMatch(/cannot verify their own.*consent is Not cleared/is);
    expect(rejectedDetails(() => memoryDomain(invalid).domain.advanceRecord("cpmt", safeguards.id))).toMatch(/own safeguards closure|consent/i);

    const valid = initialBackendState();
    const closed = record(valid, "UNDP-SAF-014");
    closed.values = { ...closed.values, closureConfirmed: true };
    expect(validateWorkflowReconciliation(closed, valid.records, valid.operations)).toEqual([]);
    const backend = memoryDomain(valid);
    backend.domain.advanceRecord("cpmt", closed.id);
    const terminal = record(backend.state(), closed.id);
    expect(terminal.stageIndex).toBe(3);
    expect(terminal.frozenVersions.at(-1)?.values).toMatchObject({
      consentEvidenceVersionId: "DV-KEN-D06-001", ownerAppointmentId: "APT-KEN-NC-001",
      evidenceVersionId: "DV-KEN-D20-001", closureEvidenceVersionId: "DV-KEN-D13-001",
      closureVerifiedByAppointmentId: "APT-CPMT-ECA-001", closureConfirmed: true
    });
  });
});

describe("offline workflow-store parity", () => {
  beforeEach(() => {
    useOperationalStore.getState().replaceSnapshot(initialOperationalState());
    useWorkflowStore.getState().reset();
  });

  test.each([
    { id: "KEN-INT-001", role: "national-coordinator" as const, firstAdvance: true, patch: { completenessDecision: "Complete" } },
    { id: "UNDP-FIN-014", role: "cpmt" as const, firstAdvance: true, patch: { controlTotalsReconciled: true } },
    { id: "UNDP-SAF-014", role: "cpmt" as const, firstAdvance: false, patch: { closureConfirmed: true } }
  ])("uses the same contextual completion evidence for $id", ({ id, role, firstAdvance, patch }) => {
    if (firstAdvance) expect(useWorkflowStore.getState().advanceRecord(id, role).ok).toBe(true);
    const before = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    expect(useWorkflowStore.getState().advanceRecord(id, role)).toMatchObject({ ok: false });
    const values: Record<string, WorkflowValue> = { ...before.values };
    for (const [key, value] of Object.entries(patch)) if (value !== undefined) values[key] = value;
    expect(useWorkflowStore.getState().updateRecord(id, role, { title: before.title, summary: before.summary, values, expectedVersion: before.version })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(id, role)).toEqual({ ok: true });
    const terminal = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    expect(terminal.stageIndex).toBe(WORKFLOW_DEFINITIONS[terminal.section].stages.length - 1);
    expect(terminal.frozenVersions.length).toBeGreaterThan(0);
  });
});
