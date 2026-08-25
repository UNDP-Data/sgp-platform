import { beforeEach, describe, expect, test } from "vitest";
import { useOperationalStore } from "../src/operations/operationalStore";
import { GRANT_STATES, allowedGrantTransition, canEditWorkflowField, emptyWorkflowValues, isGenericWorkflowSection, WORKFLOW_DEFINITIONS, WORKFLOW_SEEDS, type WorkflowValue } from "../src/workspace/workflowDefinitions";
import {
  freezeWorkflowVersion, recordForRole, recordsForRole, reviewerAssignedApplicationVersionId, reviewerAssignmentOperationalState, useWorkflowStore,
  workflowDocumentManifest, workflowRecordForRoleView
} from "../src/workspace/workflowStore";

function validValues(section: keyof typeof WORKFLOW_DEFINITIONS) {
  const definition = WORKFLOW_DEFINITIONS[section];
  const values = emptyWorkflowValues(definition);
  for (const field of definition.fields) {
    if (field.systemManaged) continue;
    if (field.type === "checkbox") values[field.key] = true;
    else if (field.type === "number") values[field.key] = field.min || 1;
    else if (field.type === "select") values[field.key] = field.options?.[0] || "Selected";
    else if (field.type === "date") values[field.key] = "2026-08-03";
    else values[field.key] = `${field.label} value`;
  }
  if (section === "proposals") Object.assign(values, {
    ...WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!.values,
    programmeId: "PRG-KEN-OP8", callId: "CALL-KEN-OP8-01", organizationId: "ORG-KEN-001", primaryContactPersonId: "PER-KEN-003"
  });
  if (section === "results") Object.assign(values, {
    grantRecordId: "KEN-GRT-014", evidenceVersionId: "DV-KEN-D20-001", sourceChecksum: "sha256:test-result-v1", validationRuleVersion: "AMR-VAL-2026.1"
  });
  return values;
}

function prepareTerminalDecisionAndAgreement() {
  useWorkflowStore.setState((state) => ({ records: state.records.map((item) => {
    if (item.id === "KEN-DEC-2026-08") {
      const terminal = { ...item, stageIndex: WORKFLOW_DEFINITIONS.decisions.stages.length - 1 };
      return { ...terminal, frozenVersions: [freezeWorkflowVersion(terminal, "national-coordinator", "Outcome-attested decision package", "2026-08-20T12:00:00.000Z")] };
    }
    if (item.id === "KEN-GRT-014") return {
      ...item, stageIndex: 1,
      values: {
        ...item.values, agreementAssuranceRecordId: "", agreementAssuranceVersionId: "", agreementAssuranceVersionChecksum: "",
        agreementDecisionVersionId: "", agreementDecisionVersionChecksum: ""
      }
    };
    if (item.id === "UNDP-AGR-014") return {
      ...item, stageIndex: 0, version: 1, frozenVersions: [],
      values: {
        ...emptyWorkflowValues(WORKFLOW_DEFINITIONS.agreements), grantRecordId: "KEN-GRT-014", agreementCode: "UNDP-SGP-KEN-014",
        agreementVersionId: "DV-KEN-D17-001", assuranceNote: "Grant, decision, amount and signed source will be independently assured."
      }
    };
    return item;
  }) }));
}

function activateAgreementAssurance() {
  prepareTerminalDecisionAndAgreement();
  let agreement = useWorkflowStore.getState().records.find((item) => item.id === "UNDP-AGR-014")!;
  expect(useWorkflowStore.getState().updateRecord(agreement.id, "cpmt", {
    expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary, values: agreement.values
  })).toEqual({ ok: true });
  expect(useWorkflowStore.getState().advanceRecord(agreement.id, "cpmt")).toEqual({ ok: true });
  expect(useWorkflowStore.getState().transitionGrantRecord("KEN-GRT-014", "national-coordinator", "Sent for signature", "Decision and agreement source verified")).toEqual({ ok: true });
  agreement = useWorkflowStore.getState().records.find((item) => item.id === agreement.id)!;
  expect(useWorkflowStore.getState().updateRecord(agreement.id, "cpmt", {
    expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary,
    values: { ...agreement.values, signatureStatus: "Fully signed", signatoryAppointmentId: "APT-KEN-NC-001" }
  })).toEqual({ ok: true });
  expect(useWorkflowStore.getState().advanceRecord(agreement.id, "cpmt")).toEqual({ ok: true });
  agreement = useWorkflowStore.getState().records.find((item) => item.id === agreement.id)!;
  expect(useWorkflowStore.getState().updateRecord(agreement.id, "cpmt", {
    expectedVersion: agreement.version, title: agreement.title, summary: agreement.summary,
    values: { ...agreement.values, activationConfirmed: true }
  })).toEqual({ ok: true });
  expect(useWorkflowStore.getState().advanceRecord(agreement.id, "cpmt")).toEqual({ ok: true });
}

describe("operational workflow store", () => {
  beforeEach(() => {
    useOperationalStore.getState().resetOperations();
    useWorkflowStore.getState().reset();
  });

  test("seeds every generic workflow family while specialized operational records stay in their canonical stores", () => {
    const state = useWorkflowStore.getState();
    expect(new Set(state.records.map((record) => record.section))).toEqual(new Set(Object.keys(WORKFLOW_DEFINITIONS).filter((section) => isGenericWorkflowSection(section as keyof typeof WORKFLOW_DEFINITIONS))));
    expect(state.records.some((record) => !isGenericWorkflowSection(record.section))).toBe(false);
    expect(recordsForRole(state.records, "cpmt").every((record) => record.assignedRoles.includes("cpmt"))).toBe(true);
    expect(recordsForRole(state.records, "national-coordinator").some((record) => record.section === "reviews")).toBe(true);
    expect(recordsForRole(state.records, "national-coordinator").some((record) => record.section === "finance")).toBe(false);
    expect(recordsForRole(state.records, "reviewer").some((record) => record.section === "finance")).toBe(false);
  });

  test("OPS-FROZEN-VERSION GPD-003 GPD-004 GPD-005 validates, saves, submits and freezes canonical application evidence", () => {
    const store = useWorkflowStore.getState();
    const id = store.createRecord("proposals", "national-coordinator");
    expect(id).toBeTruthy();
    expect(store.createRecord("finance", "national-coordinator")).toBe("");

    expect(useWorkflowStore.getState().advanceRecord(id, "national-coordinator")).toMatchObject({ ok: false });
    expect(useWorkflowStore.getState().updateRecord(id, "national-coordinator", {
      title: "Functional proposal",
      summary: "Complete proposal record ready for progression.",
      values: validValues("proposals")
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(id, "national-coordinator")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(id, "national-coordinator")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().returnRecord(id, "national-coordinator", "Budget source needs a second check.")).toEqual({ ok: true });

    const record = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    expect(record.stageIndex).toBe(1);
    expect(record.notes.at(-1)?.body).toContain("Budget source");
    expect(record.history.map((item) => item.action)).toEqual(["created", "updated", "advanced", "version-frozen", "advanced", "returned"]);
    expect(record.frozenVersions).toHaveLength(1);
    expect(record.frozenVersions[0]).toMatchObject({
      frozenBy: "national-coordinator", title: "Functional proposal", summary: "Complete proposal record ready for progression.",
      authority: { userId: "demo-national-coordinator", personId: "PER-KEN-001", appointmentIds: ["APT-KEN-NC-001"] }
    });
    expect(record.frozenVersions[0].label).toContain("source version");
    expect(record.frozenVersions[0].checksum).toMatch(/^fnv1a:/);
    expect(record.frozenVersions[0].links).toEqual(expect.arrayContaining([
      { collection: "programmes", id: "PRG-KEN-OP8", relationship: "governed by" },
      { collection: "calls", id: "CALL-KEN-OP8-01", relationship: "submitted under call version" },
      { collection: "organizations", id: "ORG-KEN-001", relationship: "applicant" }
    ]));
  });

  test("OPS-CREATE-SCOPE requires multi-programme actors to choose a governed programme and never guesses Kenya", () => {
    useOperationalStore.setState((state) => ({
      programmes: state.programmes.map((programme) => programme.id === "PRG-GEO-OP8" ? { ...programme, status: "Active" } : programme)
    }));
    expect(useWorkflowStore.getState().createRecord("finance", "cpmt")).toBe("");
    const id = useWorkflowStore.getState().createRecord("finance", "cpmt", "PRG-GEO-OP8");
    expect(id).toBeTruthy();
    expect(useWorkflowStore.getState().records.find((record) => record.id === id)).toMatchObject({
      scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" },
      links: [{ collection: "programmes", id: "PRG-GEO-OP8", relationship: "governed by" }]
    });
    expect(useWorkflowStore.getState().createRecord("finance", "cpmt", "PRG-OUTSIDE-SCOPE")).toBe("");

    const proposalId = useWorkflowStore.getState().createRecord("proposals", "national-coordinator");
    expect(useWorkflowStore.getState().records.find((record) => record.id === proposalId)).toMatchObject({
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" },
      values: { programmeId: "PRG-KEN-OP8" },
      links: [{ collection: "programmes", id: "PRG-KEN-OP8", relationship: "governed by" }]
    });
  });

  test("OPS-LIFECYCLE-LINKS GPD-001 GPD-024 connects independent records in one governed lifecycle graph", () => {
    const records = useWorkflowStore.getState().records;
    const review = records.find((item) => item.id === "KEN-REV-014")!;
    const decision = records.find((item) => item.id === "KEN-DEC-2026-08")!;
    const grant = records.find((item) => item.id === "KEN-GRT-014")!;
    expect(review.links).toContainEqual({ collection: "workflowRecords", id: "KEN-PRP-014", relationship: "frozen application" });
    expect(decision.links).toContainEqual({ collection: "workflowRecords", id: "KEN-PRP-014", relationship: "application decided" });
    expect(grant.links).toEqual(expect.arrayContaining([
      { collection: "workflowRecords", id: "KEN-DEC-2026-08", relationship: "authorizing decision" },
      { collection: "workflowRecords", id: "KEN-MON-014", relationship: "monitoring evidence" },
      { collection: "workflowRecords", id: "KEN-RES-014", relationship: "reported results" }
    ]));
    expect(new Set([review.id, decision.id, grant.id]).size).toBe(3);
  });

  test("GPD-010 binds reviewer access and locks reviewer-owned recommendations", () => {
    expect(useWorkflowStore.getState().advanceRecord("KEN-PRP-014", "national-coordinator")).toEqual({ ok: true });
    let initial = useWorkflowStore.getState().records;
    const proposal = initial.find((item) => item.id === "KEN-PRP-014")!;
    const outOfScopeProposal = { ...proposal, id: "ECA-PRP-UNASSIGNED", assignedRoles: ["reviewer" as const], scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" } };
    expect(recordsForRole([...initial, outOfScopeProposal], "reviewer", "proposals").map((item) => item.id)).not.toContain(outOfScopeProposal.id);
    expect(recordForRole([...initial, outOfScopeProposal], "reviewer", outOfScopeProposal.id, "proposals")).toBeUndefined();

    const grant = initial.find((item) => item.id === "KEN-GRT-014")!;
    const outOfScopeGrant = { ...grant, id: "ECA-GRT-UNASSIGNED", scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" } };
    expect(recordForRole([...initial, outOfScopeGrant], "national-coordinator", outOfScopeGrant.id, "grants")).toBeUndefined();
    expect(recordForRole(initial, "national-coordinator", proposal.id, "grants")).toBeUndefined();

    let review = initial.find((item) => item.id === "KEN-REV-014")!;
    expect(useWorkflowStore.getState().updateRecord(review.id, "national-coordinator", {
      title: review.title, summary: review.summary, values: { ...review.values, recommendation: "Recommend" }
    })).toMatchObject({ ok: false, errors: [expect.stringContaining("assigned reviewer")] });
    expect(useWorkflowStore.getState().updateRecord(review.id, "national-coordinator", {
      title: review.title, summary: review.summary, values: {
        ...review.values, applicationRecordId: proposal.id, applicationVersionId: proposal.frozenVersions[0].id,
        applicationVersionChecksum: proposal.frozenVersions[0].checksum
      }
    })).toEqual({ ok: true });
    review = useWorkflowStore.getState().records.find((item) => item.id === review.id)!;
    expect(useWorkflowStore.getState().updateRecord(review.id, "reviewer", {
      title: review.title, summary: review.summary, values: { ...review.values, reviewerPersonId: "PER-KEN-001" }
    })).toMatchObject({ ok: false, errors: [expect.stringContaining("another governed step")] });
    expect(useWorkflowStore.getState().advanceRecord(review.id, "national-coordinator")).toMatchObject({ ok: false });
    expect(useWorkflowStore.getState().advanceRecord(review.id, "reviewer")).toEqual({ ok: true });
    review = useWorkflowStore.getState().records.find((item) => item.id === review.id)!;
    expect(useWorkflowStore.getState().updateRecord(review.id, "reviewer", {
      title: review.title, summary: review.summary, values: { ...review.values, criteriaScore: 88, evidenceAssessment: "Frozen application evidence assessed." }
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(review.id, "reviewer")).toEqual({ ok: true });
    review = useWorkflowStore.getState().records.find((item) => item.id === review.id)!;
    expect(useWorkflowStore.getState().updateRecord(review.id, "reviewer", {
      title: review.title, summary: review.summary, values: { ...review.values, recommendation: "Recommend with conditions" }
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(review.id, "reviewer")).toEqual({ ok: true });
    const locked = useWorkflowStore.getState().records.find((item) => item.id === review.id)!;
    expect(useWorkflowStore.getState().updateRecord(review.id, "reviewer", { title: locked.title, summary: locked.summary, values: { ...locked.values, recommendation: "Do not recommend" } })).toMatchObject({ ok: false });
  });

  test("GPD-003 keeps reviewer reads on the assigned frozen application while a later draft changes", () => {
    const application = useWorkflowStore.getState().records.find((item) => item.id === "KEN-PRP-014")!;
    const attachments = [{ id: "submitted-file", name: "submitted.pdf", size: 1, type: "application/pdf", storedAt: "2026-08-20T00:00:00.000Z", storedBy: "national-coordinator" as const }, { id: "later-file", name: "later.pdf", size: 1, type: "application/pdf", storedAt: "2026-08-21T00:00:00.000Z", storedBy: "national-coordinator" as const }];
    const v1Source = { ...application, title: "Frozen title", summary: "Frozen summary", values: { ...application.values, summary: "Frozen design" }, attachments: [attachments[0]] };
    const v1 = freezeWorkflowVersion(v1Source, "national-coordinator", "Submitted V1", "2026-08-20T00:00:00.000Z", undefined, { documentVersionIds: ["DV-KEN-D05-001"], documentLinkIds: ["LNK-KEN-PRP-D05"] });
    const v2Source = { ...application, frozenVersions: [v1], title: "Later frozen title", summary: "Later frozen summary", values: { ...application.values, summary: "Later frozen design" }, attachments };
    const v2 = freezeWorkflowVersion(v2Source, "national-coordinator", "Submitted V2", "2026-08-21T00:00:00.000Z", undefined, { documentVersionIds: ["DV-KEN-D06-001"], documentLinkIds: ["LNK-KEN-PRP-D06"] });
    const frozen = { ...v2Source, frozenVersions: [v1, v2], title: "Unsubmitted draft title", values: { ...application.values, summary: "Unsubmitted draft" }, notes: [{ id: "NOTE-V1", body: "Submission-era note", createdAt: "2026-08-19T00:00:00.000Z", createdBy: "national-coordinator" as const }, { id: "NOTE-LATER", body: "Later confidential note", createdAt: "2026-08-22T00:00:00.000Z", createdBy: "national-coordinator" as const }], history: [...application.history, { id: "EVT-LATER", action: "updated" as const, actor: "national-coordinator" as const, summary: "Later confidential edit", at: "2026-08-22T00:00:00.000Z" }] };
    const review = useWorkflowStore.getState().records.find((item) => item.id === "KEN-REV-014")!;
    const assignedReview = { ...review, values: { ...review.values, applicationRecordId: frozen.id, applicationVersionId: v1.id, applicationVersionChecksum: v1.checksum } };
    const records = useWorkflowStore.getState().records.map((item) => item.id === frozen.id ? frozen : item.id === review.id ? assignedReview : item);
    const assignedVersionId = reviewerAssignedApplicationVersionId(records, frozen.id, "PER-KEN-004");
    expect(assignedVersionId).toBe(v1.id);
    expect(workflowRecordForRoleView(frozen, "reviewer", assignedVersionId)).toMatchObject({ title: "Frozen title", values: { summary: "Frozen design" }, frozenVersions: [{ id: v1.id }] });
    expect(workflowRecordForRoleView(frozen, "reviewer", assignedVersionId).attachments.map((item) => item.id)).toEqual(["submitted-file"]);
    expect(workflowRecordForRoleView(frozen, "reviewer", assignedVersionId).history.map((item) => item.id)).not.toContain("EVT-LATER");
    expect(workflowRecordForRoleView(frozen, "reviewer", assignedVersionId).notes.map((item) => item.id)).toEqual(["NOTE-V1"]);
    expect(workflowRecordForRoleView(frozen, "national-coordinator")).toMatchObject({ title: "Unsubmitted draft title", values: { summary: "Unsubmitted draft" } });
    expect(workflowRecordForRoleView(frozen, "reviewer")).toMatchObject({ title: "Application awaiting controlled submission", values: {} });
    expect(v1.checksum).not.toBe(freezeWorkflowVersion(v1Source, "national-coordinator", "Submitted V1", "2026-08-20T00:00:00.000Z", undefined, { documentVersionIds: ["DV-KEN-D06-001"], documentLinkIds: ["LNK-KEN-PRP-D06"] }).checksum);

    const operations = useOperationalStore.getState();
    const direct = operations.recordLinks.find((link) => link.hostId === frozen.id && link.documentVersionId === "DV-KEN-D05-001")!;
    const unrelated = { ...direct, id: "LNK-UNRELATED-SHARED", hostId: "UNRELATED-HOST" };
    const manifest = workflowDocumentManifest({ ...frozen, values: { ...frozen.values, supportingDocuments: "DV-KEN-D05-001" } }, { ...operations, recordLinks: [...operations.recordLinks, unrelated] });
    expect(manifest.documentLinkIds).toContain(direct.id);
    expect(manifest.documentLinkIds).not.toContain(unrelated.id);
  });

  test("derives new review and monitoring access from the effective TAG assignment instead of seeded record IDs", () => {
    const records = useWorkflowStore.getState().records;
    const seededReview = records.find((item) => item.id === "KEN-REV-014")!;
    const seededMonitoring = records.find((item) => item.id === "KEN-MON-014")!;
    const newReview = {
      ...structuredClone(seededReview), id: "KEN-REV-NEW-ASSIGNMENT", stageIndex: 0,
      values: { ...seededReview.values, reviewerPersonId: "PER-KEN-004", reviewerAppointmentId: "APT-KEN-TAG-004", conflictRecordId: "" } as Record<string, WorkflowValue>,
      links: seededReview.links.map((link) => link.relationship === "review authority" ? { ...link, id: "APT-KEN-TAG-004" } : link)
    };
    const newMonitoring = {
      ...structuredClone(seededMonitoring), id: "KEN-MON-NEW-ASSIGNMENT", stageIndex: 0,
      values: { ...seededMonitoring.values, assignedAppointmentId: "APT-KEN-TAG-004", attestedByAppointmentId: "APT-KEN-TAG-004" },
      links: [...seededMonitoring.links, { collection: "appointments" as const, id: "APT-KEN-TAG-004", relationship: "monitoring assignment" }]
    };
    const assignedRecords = [...records, newReview, newMonitoring];
    expect(recordForRole(assignedRecords, "reviewer", newReview.id, "reviews")).toBeDefined();
    expect(recordForRole(assignedRecords, "reviewer", newMonitoring.id, "monitoring")).toBeDefined();
    expect(reviewerAssignedApplicationVersionId(assignedRecords, String(newReview.values.applicationRecordId), "PER-KEN-004", useOperationalStore.getState())).toBe(newReview.values.applicationVersionId);

    const wrongAppointment = { ...newMonitoring, id: "KEN-MON-WRONG-ACTOR", values: { ...newMonitoring.values, assignedAppointmentId: "APT-KEN-NC-001" } };
    expect(recordForRole([...assignedRecords, wrongAppointment], "reviewer", wrongAppointment.id, "monitoring")).toBeUndefined();
    useWorkflowStore.setState({ records: [...assignedRecords, wrongAppointment] });
    expect(useWorkflowStore.getState().updateRecord(wrongAppointment.id, "reviewer", {
      title: wrongAppointment.title, summary: wrongAppointment.summary, values: { ...wrongAppointment.values, observations: "Hostile unassigned write" }
    })).toMatchObject({ ok: false, errors: [expect.stringContaining("outside the active assignment")] });

    const projected = reviewerAssignmentOperationalState(useOperationalStore.getState(), assignedRecords, "PER-KEN-004");
    expect(projected.people.map((item) => item.id)).toContain("PER-KEN-004");
    expect(projected.people.map((item) => item.id)).not.toContain("PER-KEN-006");
    expect(projected.documents.flatMap((document) => document.versions.map((version) => version.id))).not.toContain("DV-KEN-D06-001");
  });

  test("OPS-GRANT-DELIVERY GPD-013 GPD-014 GPD-015 covers all nine states and agreement activation gates", () => {
    expect(GRANT_STATES).toHaveLength(9);
    expect(allowedGrantTransition("Approved", "Agreement preparation")).toBe(true);
    expect(allowedGrantTransition("Approved", "Active")).toBe(false);
    expect(allowedGrantTransition("Closing", "Closed")).toBe(true);
    expect(allowedGrantTransition("Closed", "Active")).toBe(false);
    activateAgreementAssurance();
    expect(useWorkflowStore.getState().advanceRecord("KEN-GRT-014", "national-coordinator")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord("KEN-GRT-014", "national-coordinator")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().records.find((item) => item.id === "KEN-GRT-014")?.stageIndex).toBe(4);
  });

  test("offline grant transitions enforce assignment, freeze the approved baseline and reject fabricated references", () => {
    useWorkflowStore.setState((state) => ({ records: state.records.map((item) => item.id === "KEN-GRT-014"
      ? { ...item, stageIndex: 0, frozenVersions: [] }
      : item) }));
    expect(useWorkflowStore.getState().transitionGrantRecord("KEN-GRT-014", "cpmt", "Agreement preparation", "Unauthorized preparation")).toMatchObject({ ok: false, errors: [expect.stringContaining("assigned")] });
    expect(useWorkflowStore.getState().transitionGrantRecord("KEN-GRT-014", "national-coordinator", "Agreement preparation", "Open governed agreement preparation")).toEqual({ ok: true });
    let grant = useWorkflowStore.getState().records.find((item) => item.id === "KEN-GRT-014")!;
    expect(grant.stageIndex).toBe(1);
    expect(grant.frozenVersions).toHaveLength(1);
    expect(grant.frozenVersions[0].label).toBe("Approved grant baseline");
    expect(grant.history.map((event) => event.action)).toEqual(expect.arrayContaining(["version-frozen", "advanced"]));

    useWorkflowStore.setState((state) => ({ records: state.records.map((item) => item.id === grant.id
      ? { ...item, stageIndex: 2, values: { ...item.values, agreementVersionId: "DV-FAKE", signatoryAppointmentId: "APT-FAKE", agreementSignatureStatus: "Fully signed", agreementStatus: "Fully signed" } }
      : item) }));
    grant = useWorkflowStore.getState().records.find((item) => item.id === grant.id)!;
    expect(useWorkflowStore.getState().transitionGrantRecord(grant.id, "national-coordinator", "Signed", "Attempt fabricated signature references")).toMatchObject({
      ok: false,
      errors: expect.arrayContaining([expect.stringMatching(/does not resolve/i)])
    });
  });

  test("keeps CPMT assurance transitions separate from country-owned grant content", () => {
    activateAgreementAssurance();
    useWorkflowStore.setState((state) => ({ records: state.records.map((item) => item.id === "KEN-GRT-014" ? { ...item, stageIndex: 5 } : item) }));
    const grant = useWorkflowStore.getState().records.find((item) => item.id === "KEN-GRT-014")!;
    expect(useWorkflowStore.getState().updateRecord(grant.id, "cpmt", {
      title: grant.title, summary: grant.summary, values: { ...grant.values, milestone: "Hostile CPMT rewrite" }
    })).toMatchObject({ ok: false, errors: [expect.stringContaining("cannot rewrite country-owned")] });
    expect(useWorkflowStore.getState().transitionGrantRecord(grant.id, "cpmt", "Closing", "Independent assurance disposition")).toEqual({ ok: true });
  });

  test("GPD-019 freezes attested visit evidence while permitting governed follow-up and independent closure", () => {
    useWorkflowStore.setState((state) => ({ records: state.records.map((item) => item.id === "KEN-MON-014" ? {
      ...item,
      values: { ...item.values, assignedAppointmentId: "APT-KEN-TAG-004", attestedByAppointmentId: "APT-KEN-TAG-004" },
      links: [...item.links.filter((link) => link.relationship !== "monitoring assignment"), { collection: "appointments" as const, id: "APT-KEN-TAG-004", relationship: "monitoring assignment" }]
    } : item) }));
    const initial = useWorkflowStore.getState().records.find((item) => item.id === "KEN-MON-014")!;
    expect(recordForRole(useWorkflowStore.getState().records, "reviewer", initial.id, "monitoring")).toBeDefined();
    expect(useWorkflowStore.getState().updateRecord(initial.id, "reviewer", {
      title: initial.title, summary: initial.summary, values: { ...initial.values, evidenceConfirmed: true }
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(initial.id, "national-coordinator")).toMatchObject({ ok: false });
    expect(useWorkflowStore.getState().advanceRecord(initial.id, "reviewer")).toEqual({ ok: true });
    const attested = useWorkflowStore.getState().records.find((item) => item.id === initial.id)!;
    expect(attested.frozenVersions).toHaveLength(1);
    expect(attested.frozenVersions[0].values).toMatchObject({ evidenceVersionIds: "DV-KEN-D20-001", attestedByAppointmentId: "APT-KEN-TAG-004" });

    expect(useWorkflowStore.getState().updateRecord(initial.id, "reviewer", {
      title: attested.title, summary: attested.summary, values: { ...attested.values, observations: "Silently overwritten" }
    })).toMatchObject({ ok: false, errors: [expect.stringContaining("immutable")] });
    expect(useWorkflowStore.getState().updateRecord(initial.id, "reviewer", {
      title: attested.title, summary: attested.summary, values: { ...attested.values, followUp: "Consent-cleared corrective visit assigned." }
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(initial.id, "reviewer")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(initial.id, "national-coordinator")).toMatchObject({ ok: false, errors: expect.arrayContaining([expect.stringContaining("Closure evidence")]) });

    const followUp = useWorkflowStore.getState().records.find((item) => item.id === initial.id)!;
    expect(useWorkflowStore.getState().updateRecord(initial.id, "national-coordinator", {
      title: followUp.title, summary: followUp.summary,
      values: { ...followUp.values, closureEvidenceVersionId: "DV-KEN-D20-001", closureVerifiedByAppointmentId: "APT-KEN-NC-001" }
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(initial.id, "national-coordinator")).toEqual({ ok: true });
  });

  test("GPD-021 freezes the country-validated result lineage before reporting readiness", () => {
    const id = useWorkflowStore.getState().createRecord("results", "national-coordinator");
    const full = validValues("results");
    const created = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    const sourceValues = { ...created.values, ...Object.fromEntries(Object.entries(full).filter(([key]) => canEditWorkflowField("results", 0, "national-coordinator", key))) };
    expect(useWorkflowStore.getState().updateRecord(id, "national-coordinator", {
      title: "Verified result", summary: "Validated result with immutable indicator and evidence lineage.", values: sourceValues
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(id, "national-coordinator")).toEqual({ ok: true });
    const evidenceStage = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    expect(useWorkflowStore.getState().updateRecord(id, "national-coordinator", {
      title: evidenceStage.title, summary: evidenceStage.summary, values: { ...evidenceStage.values, ...full }
    })).toEqual({ ok: true });
    expect(useWorkflowStore.getState().advanceRecord(id, "national-coordinator")).toEqual({ ok: true });
    const validated = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    expect(validated.frozenVersions).toHaveLength(1);
    expect(validated.frozenVersions[0].values).toMatchObject({
      indicatorVersion: expect.any(String), reportingPeriod: expect.any(String), evidenceVersionId: "DV-KEN-D20-001",
      sourceChecksum: expect.any(String), validationRuleVersion: expect.any(String), countryValidated: true
    });
    expect(useWorkflowStore.getState().updateRecord(id, "cpmt", {
      title: validated.title, summary: validated.summary, values: { ...validated.values, reportedValue: 999999 }
    })).toMatchObject({ ok: false, errors: [expect.stringContaining("owned by another governed step")] });
    expect(useWorkflowStore.getState().advanceRecord(id, "cpmt")).toEqual({ ok: true });
  });

  test("persists attributable notes and attachment metadata", () => {
    const id = "KEN-MON-014";
    expect(useWorkflowStore.getState().addNote(id, "programme-assistant", "Consent confirmation received.")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().addAttachment(id, "programme-assistant", {
      id: "FILE-1", name: "visit-evidence.pdf", size: 2048, type: "application/pdf",
      storedAt: "2026-08-03T12:00:00.000Z", storedBy: "programme-assistant"
    })).toEqual({ ok: true });
    const record = useWorkflowStore.getState().records.find((item) => item.id === id)!;
    expect(record.notes.at(-1)?.createdBy).toBe("programme-assistant");
    expect(record.attachments[0].name).toBe("visit-evidence.pdf");
    expect(record.history.at(-1)?.action).toBe("file-added");
  });

  test("separates workflow visibility, creation permission and stage ownership", () => {
    expect(useWorkflowStore.getState().createRecord("proposals", "reviewer")).toBe("");
    expect(useWorkflowStore.getState().updateRecord("KEN-PRP-014", "reviewer", {
      title: "TAG Reviewer should not overwrite a complete application",
      summary: "Read-only record",
      values: validValues("proposals")
    })).toEqual({ ok: false, errors: ["This stage is assigned to another role."] });

    const review = useWorkflowStore.getState().records.find((item) => item.id === "KEN-REV-014")!;
    expect(useWorkflowStore.getState().updateRecord(review.id, "reviewer", {
      title: review.title, summary: review.summary, values: { ...review.values, reviewerPersonId: "PER-KEN-001" }
    })).toMatchObject({ ok: false });
    expect(useWorkflowStore.getState().advanceRecord(review.id, "national-coordinator")).toMatchObject({ ok: false, errors: [expect.stringContaining("governed handoff")] });
    useWorkflowStore.setState((state) => ({ records: state.records.map((item) => item.id === review.id ? { ...item, stageIndex: 1 } : item) }));
    expect(useWorkflowStore.getState().addNote("KEN-REV-014", "national-coordinator", "Attempted override")).toEqual({
      ok: false,
      errors: ["This stage is assigned to another role."]
    });
  });

  test("creates and resolves account-scoped support cases", () => {
    const id = useWorkflowStore.getState().createSupportCase("cpmt", "Data quality", "Country total mismatch", "The country summary differs from the reporting snapshot.");
    expect(id).toBeTruthy();
    expect(useWorkflowStore.getState().updateSupportCase(id, "national-coordinator", "Resolved", "Incorrect account")).toMatchObject({ ok: false });
    expect(useWorkflowStore.getState().updateSupportCase(id, "cpmt", "Resolved", "Source refresh corrected the total.")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().supportCases.find((item) => item.id === id)?.status).toBe("Resolved");
  });

  test("rejects malformed trusted backend hydration without replacing current records", () => {
    const before = useWorkflowStore.getState().records.length;
    expect(useWorkflowStore.getState().hydrateSnapshot({ records: "invalid" }, "national-coordinator")).toMatchObject({ ok: false });
    expect(useWorkflowStore.getState().records).toHaveLength(before);

    const state = useWorkflowStore.getState();
    const finance = state.records.find((record) => record.section === "finance")!;
    expect(state.hydrateSnapshot({
      records: [finance],
      supportCases: [],
      preferences: { cpmt: { language: "English", deadlineEmails: true, serviceUpdates: true } }
    }, "national-coordinator")).toMatchObject({ ok: false, errors: [expect.stringMatching(/outside the active role|another account/i)] });
    expect(useWorkflowStore.getState().records).toHaveLength(before);
  });

  test("role-scoped backend hydration updates matching records without deleting another assignment's shared-role data", () => {
    const state = useWorkflowStore.getState();
    const kenya = state.records.find((record) => record.id === "KEN-PRP-014")!;
    const georgia = {
      ...kenya,
      id: "GEO-PRP-PRESERVE",
      title: "Georgia record owned by another country assignment",
      scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" }
    };
    useWorkflowStore.setState({ records: [georgia, ...state.records] });
    expect(useWorkflowStore.getState().hydrateSnapshot({
      records: [{ ...kenya, title: "Hydrated Kenya application" }],
      supportCases: [],
      preferences: {}
    }, "national-coordinator")).toEqual({ ok: true });
    expect(useWorkflowStore.getState().records.find((record) => record.id === kenya.id)?.title).toBe("Hydrated Kenya application");
    expect(useWorkflowStore.getState().records.find((record) => record.id === georgia.id)?.title).toBe(georgia.title);
  });
});
