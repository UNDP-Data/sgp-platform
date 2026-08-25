import {
  authorizationContextForState, documentVersionById, effectiveOn, governedEvidenceIssues, hasEffectiveAppointment, scopeAllows,
  type OperationalState, type RecordScope
} from "../operations/operationalData";
import { WORKFLOW_DEFINITIONS, type OperationalRole, type WorkflowFieldDefinition, type WorkflowValue } from "./workflowDefinitions";
import { decisionEvidencePackage, decisionEvidenceSnapshotValue, reviewerWorkflowAssignmentMatches, workflowFrozenVersionChecksum, type WorkflowRecord } from "./workflowModel";
import { accountRoleForOperationalRole } from "./operationalRoles";

export type WorkflowReferenceOption = { value: string; label: string };

function text(value: WorkflowValue | undefined) {
  return String(value ?? "").trim();
}

export function workflowReferenceIds(value: WorkflowValue | undefined) {
  return [...new Set(text(value).split(/[\s,;]+/).filter(Boolean))];
}

function sameIds(left: string[], right: string[]) {
  return left.length === right.length && [...left].sort().every((value, index) => value === [...right].sort()[index]);
}

function scopeMatches(left: RecordScope, right: RecordScope) {
  return (!left.countryCode || !right.countryCode || left.countryCode === right.countryCode)
    && (!left.programmeId || !right.programmeId || left.programmeId === right.programmeId)
    && (!left.agencyId || !right.agencyId || left.agencyId === right.agencyId);
}

function evidenceIssue(operations: OperationalState, versionId: string, scope: RecordScope, label: string) {
  if (!versionId) return [];
  const resolved = documentVersionById(operations, versionId);
  if (!resolved) return [`${label} ${versionId} does not resolve to a governed document version.`];
  if (!scopeMatches(scope, resolved.document.scope)) return [`${label} ${versionId} is outside this workflow scope.`];
  if (resolved.document.retentionState === "Withdrawn") return [`${label} ${versionId} belongs to a withdrawn document.`];
  if (!resolved.version.checksum.startsWith("sha256:") || !resolved.document.source.recordId || !resolved.document.source.observedAt) {
    return [`${label} ${versionId} is missing checksum or source provenance.`];
  }
  return [];
}

/** Governed evidence authorization with assignment-derived reviewer scope. */
export function workflowEvidenceAuthorityIssues(record: WorkflowRecord, role: OperationalRole, operations: OperationalState) {
  const versionIds = record.section === "monitoring"
    ? workflowReferenceIds(record.values.evidenceVersionIds)
    : record.section === "results" && record.values.evidenceVersionId ? [text(record.values.evidenceVersionId)] : [];
  if (!versionIds.length) return ["At least one governed evidence version is required."];
  if (role !== "reviewer") return governedEvidenceIssues(operations, accountRoleForOperationalRole(role), versionIds);
  const personId = authorizationContextForState(operations, "reviewer").personId;
  if (!reviewerWorkflowAssignmentMatches(record, operations, personId)) return ["The reviewer is not the effective assignee for this evidence record."];
  return versionIds.flatMap((versionId) => evidenceIssue(operations, versionId, record.scope, "Evidence version"));
}

function appointmentIssues(
  operations: OperationalState,
  appointmentId: string,
  scope: RecordScope,
  at: string,
  label: string,
  requiredRole?: string
) {
  if (!appointmentId) return [];
  const appointment = operations.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return [`${label} ${appointmentId} does not resolve to an appointment.`];
  const issues: string[] = [];
  if (appointment.status !== "Active" || !appointment.approved || !effectiveOn(appointment.startDate, appointment.endDate, at)) {
    issues.push(`${label} ${appointmentId} is not approved and effective on ${at.slice(0, 10)}.`);
  }
  if (!scopeMatches(scope, appointment.scope)) issues.push(`${label} ${appointmentId} is outside this workflow scope.`);
  if (requiredRole && appointment.roleCode !== requiredRole) issues.push(`${label} must resolve to an active ${requiredRole} appointment.`);
  if (appointment.evidenceVersionId) issues.push(...evidenceIssue(operations, appointment.evidenceVersionId, scope, `${label} authority evidence`));
  else issues.push(`${label} ${appointmentId} has no governed authority evidence.`);
  return issues;
}

function validateIntake(record: WorkflowRecord, operations: OperationalState, stageIndex: number) {
  const values = record.values;
  const issues: string[] = [];
  const organizationId = text(values.organizationId);
  const organization = operations.organizations.find((item) => item.id === organizationId);
  if (organizationId && !organization) issues.push(`Canonical organization ${organizationId} does not resolve in the organization directory.`);
  if (organization) {
    if (!scopeMatches(record.scope, organization.scope)) issues.push(`Canonical organization ${organizationId} is outside this intake scope.`);
    if (["Merged", "Inactive", "Restricted"].includes(organization.status)) issues.push(`Canonical organization ${organizationId} cannot receive a new intake while its status is ${organization.status}.`);
  }
  if (stageIndex >= 1) {
    const programmeId = text(values.programmeId);
    const programme = operations.programmes.find((item) => item.id === programmeId);
    if (programmeId && !programme) issues.push(`Country programme ${programmeId} does not resolve to a governed programme record.`);
    if (programme && (!scopeMatches(record.scope, programme.scope) || (record.scope.programmeId && record.scope.programmeId !== programme.id))) {
      issues.push(`Country programme ${programmeId} does not match this intake assignment.`);
    }
    const callId = text(values.callId);
    const call = operations.calls.find((item) => item.id === callId);
    if (!call) issues.push(`Governed call ${callId || "(missing)"} does not resolve to a programme call.`);
    else {
      if (call.status !== "Open" || !effectiveOn(call.effectiveFrom, call.effectiveTo, record.createdAt)) issues.push(`Governed call ${callId} was not open when this intake was received.`);
      if (call.programmeId !== programmeId || !scopeMatches(record.scope, call.scope)) issues.push(`Governed call ${callId} does not belong to this intake programme and scope.`);
      if (!record.links.some((link) => link.collection === "calls" && link.id === call.id && link.relationship === "submitted under call version")) {
        issues.push(`Intake ${record.id} must retain its canonical governed-call link.`);
      }
    }
  }
  if (stageIndex >= 2 && values.completenessDecision !== "Complete") {
    issues.push("Only an intake with a Complete completeness decision can enter the country process.");
  }
  return issues;
}

function validateDecision(record: WorkflowRecord, records: WorkflowRecord[], operations: OperationalState, stageIndex: number) {
  const values = record.values;
  const issues: string[] = [];
  const committeeId = text(values.committeeId);
  const committee = operations.committees.find((item) => item.id === committeeId);
  if (committeeId && !committee) issues.push(`Decision committee ${committeeId} does not resolve to a governed committee.`);
  if (committee) {
    if (committee.status !== "Active") issues.push(`Decision committee ${committeeId} is not active.`);
    if (!scopeMatches(record.scope, committee.scope) || (record.scope.programmeId && committee.programmeId !== record.scope.programmeId)) {
      issues.push(`Decision committee ${committeeId} is outside this decision scope.`);
    }
  }

  const applicationId = text(values.applicationRecordId);
  const evidencePackage = decisionEvidencePackage(record, records);
  issues.push(...evidencePackage.issues);

  const reviewVersionIds = workflowReferenceIds(values.reviewEvidenceVersionIds);
  for (const versionId of reviewVersionIds) {
    const review = evidencePackage.reviews.find((item) => item.version.id === versionId);
    if (!review) continue;
    if (review.stageIndex !== 3) issues.push(`Review evidence ${versionId} is not from a terminal locked review.`);
    if (applicationId && !review.links.some((link) => link.collection === "workflowRecords" && link.id === applicationId)) {
      issues.push(`Review evidence ${versionId} is not linked to application ${applicationId}.`);
    }
  }

  if (stageIndex >= 1 && committee) {
    const meetingDate = text(values.meetingDate);
    const activeVoting = operations.memberships.filter((item) => item.committeeId === committee.id
      && item.status === "Active" && item.voting && effectiveOn(item.startDate, item.endDate, meetingDate));
    const declarations = operations.conflictDeclarations.filter((item) => item.committeeId === committee.id
      && item.decisionRecordId === record.id && item.status === "Active");
    const latestByPerson = declarations.sort((left, right) => left.declaredAt.localeCompare(right.declaredAt))
      .reduce<Map<string, (typeof declarations)[number]>>((map, item) => map.set(item.personId, item), new Map());
    const currentDeclarations = [...latestByPerson.values()];
    const undeclared = activeVoting.filter((membership) => !latestByPerson.has(membership.personId));
    if (undeclared.length) issues.push(`Every effective voting member needs a conflict declaration; missing ${undeclared.map((item) => item.id).join(", ")}.`);
    const recusedPeople = currentDeclarations.filter((item) => item.declaration === "Recused").map((item) => item.personId);
    const eligibleIds = activeVoting.filter((item) => !recusedPeople.includes(item.personId)).map((item) => item.id);
    const suppliedEligibleIds = workflowReferenceIds(values.eligibleMembershipIds);
    if (!sameIds(suppliedEligibleIds, eligibleIds)) {
      issues.push(`Eligible membership IDs must exactly match the effective, voting, non-recused roster: ${eligibleIds.join(", ") || "none"}.`);
    }
    const declarationIds = currentDeclarations.map((item) => item.id);
    if (!sameIds(workflowReferenceIds(values.conflictDeclarationIds), declarationIds)) {
      issues.push(`Conflict declaration IDs must exactly match the effective decision declarations: ${declarationIds.join(", ") || "none"}.`);
    }
    const snapshotVersion = text(values.quorumRuleVersion);
    const snapshotMinimum = Number(values.quorumRuleMinimum);
    const snapshotBasis = text(values.quorumRuleBasis);
    if (!snapshotVersion) issues.push("The decision package lacks its frozen quorum-rule version.");
    if (!Number.isInteger(snapshotMinimum) || snapshotMinimum < 1) issues.push("The decision package lacks a valid frozen quorum minimum.");
    if (snapshotBasis !== "eligible-active-voting") issues.push("The frozen quorum basis must be eligible-active-voting.");
    if (Number.isInteger(snapshotMinimum) && snapshotMinimum > 0 && eligibleIds.length < snapshotMinimum) {
      issues.push(`Effective non-recused quorum is ${eligibleIds.length} of the frozen minimum ${snapshotMinimum}; this decision cannot advance.`);
    }
  }

  if (stageIndex >= 2) issues.push(...evidenceIssue(operations, text(values.minutesVersionId), record.scope, "Decision minutes version"));
  return issues;
}

function validateReview(record: WorkflowRecord, records: WorkflowRecord[], operations: OperationalState) {
  const values = record.values;
  const issues: string[] = [];
  const applicationId = text(values.applicationRecordId);
  const application = records.find((item) => item.id === applicationId && item.section === "proposals");
  if (!application) issues.push(`Assigned application ${applicationId || "(missing)"} does not resolve to a grant application.`);
  else if (!scopeMatches(record.scope, application.scope)) issues.push(`Assigned application ${applicationId} is outside this review scope.`);
  const applicationVersionId = text(values.applicationVersionId);
  const applicationVersion = application?.frozenVersions.find((item) => item.id === applicationVersionId);
  if (!applicationVersion) issues.push(`Assigned application version ${applicationVersionId || "(missing)"} is not an immutable frozen version of ${applicationId || "the selected application"}.`);
  else if (applicationVersion.checksum !== workflowFrozenVersionChecksum(applicationVersion)) issues.push(`Assigned application version ${applicationVersion.id} failed its governed payload checksum.`);
  else if (text(values.applicationVersionChecksum) !== applicationVersion.checksum) issues.push(`Assigned application checksum must match frozen version ${applicationVersion.id}.`);
  if (application && !record.links.some((link) => link.collection === "workflowRecords" && link.id === application.id && link.relationship === "frozen application")) {
    issues.push(`Review ${record.id} must retain a canonical link to its assigned application ${application.id}.`);
  }

  const reviewerPersonId = text(values.reviewerPersonId);
  const person = operations.people.find((item) => item.id === reviewerPersonId);
  if (!person || person.status !== "Active") issues.push(`Assigned reviewer ${reviewerPersonId || "(missing)"} does not resolve to an active person.`);
  else if (!scopeMatches(record.scope, person.scope)) issues.push(`Assigned reviewer ${reviewerPersonId} is outside this review scope.`);
  const appointmentId = text(values.reviewerAppointmentId);
  const appointment = operations.appointments.find((item) => item.id === appointmentId);
  issues.push(...appointmentIssues(operations, appointmentId, record.scope, record.updatedAt, "Reviewer appointment", "TAG_REVIEWER"));
  if (appointment && appointment.personId !== reviewerPersonId) issues.push(`Reviewer appointment ${appointmentId} is not held by ${reviewerPersonId}.`);
  if (appointment && !appointment.authority.includes("review.assigned")) issues.push(`Reviewer appointment ${appointmentId} lacks assigned-review authority.`);
  if (appointment && !record.links.some((link) => link.collection === "appointments" && link.id === appointment.id && link.relationship === "review authority")) {
    issues.push(`Review ${record.id} must retain its canonical review-authority link.`);
  }

  const conflictId = text(values.conflictRecordId);
  const conflict = operations.conflictDeclarations.find((item) => item.id === conflictId && item.status === "Active");
  if (!conflict) issues.push(`Conflict declaration ${conflictId || "(missing)"} does not resolve to an active declaration.`);
  else {
    if (conflict.personId !== reviewerPersonId || (conflict.appointmentId && conflict.appointmentId !== appointmentId)) issues.push(`Conflict declaration ${conflictId} does not belong to the assigned reviewer authority.`);
    if (conflict.decisionRecordId !== record.id) issues.push(`Conflict declaration ${conflictId} is not scoped to review ${record.id}.`);
    const selectedConflict = text(values.conflictStatus) === "Potential conflict disclosed" ? "Potential conflict" : text(values.conflictStatus);
    if (selectedConflict !== conflict.declaration) issues.push(`Conflict status must match governed declaration ${conflictId}.`);
    if (conflict.declaration === "Recused") issues.push("A recused reviewer cannot advance the assigned review.");
    if (!scopeMatches(record.scope, conflict.scope)) issues.push(`Conflict declaration ${conflictId} is outside this review scope.`);
    if (conflict.evidenceVersionId) issues.push(...evidenceIssue(operations, conflict.evidenceVersionId, record.scope, "Conflict declaration evidence"));
    else issues.push(`Conflict declaration ${conflictId} lacks governed evidence.`);
  }
  return issues;
}

/** Stamp the complete live quorum rule before committee work begins. */
export function decisionGovernanceValues(record: WorkflowRecord, operations: OperationalState, records: WorkflowRecord[] = []) {
  if (record.section !== "decisions") return record.values;
  const committee = operations.committees.find((item) => item.id === text(record.values.committeeId));
  if (!committee) return record.values;
  return {
    ...record.values,
    quorumRuleVersion: committee.quorumRule.version,
    quorumRuleMinimum: committee.quorumRule.minimum,
    quorumRuleBasis: committee.quorumRule.basis,
    decisionEvidenceSnapshot: decisionEvidenceSnapshotValue(record, records)
  };
}

/** Derive agreement assurance baselines from canonical grant, decision and D17 records. */
export function agreementGovernanceValues(
  record: WorkflowRecord,
  values: Record<string, WorkflowValue>,
  records: WorkflowRecord[],
  operations: OperationalState
) {
  if (record.section !== "agreements") return values;
  const grant = records.find((item) => item.id === text(values.grantRecordId) && item.section === "grants");
  const decisionId = grant ? text(grant.values.decisionReference) || grant.links.find((link) => link.collection === "workflowRecords" && link.relationship === "authorizing decision")?.id || "" : "";
  const decision = records.find((item) => item.id === decisionId && item.section === "decisions");
  const decisionVersion = decision?.stageIndex === 3 ? decision.frozenVersions.at(-1) : undefined;
  const agreementVersion = documentVersionById(operations, text(values.agreementVersionId))?.version;
  return {
    ...values,
    decisionReference: decision?.id || "",
    decisionVersionId: decisionVersion?.id || "",
    decisionVersionChecksum: decisionVersion?.checksum || "",
    approvedAmount: grant ? Number(grant.values.amount || 0) : 0,
    agreementVersionChecksum: agreementVersion?.checksum || ""
  };
}

export type DecisionAttestationAuthority = {
  personId?: string;
  appointmentId?: string;
  issues: string[];
};

/**
 * Attestation is deliberately distinct from recording the NSC outcome. An
 * effective NC may attest the recorded package; an NSC actor must also be an
 * effective, voting, non-recused member on the decision's frozen roster.
 */
export function decisionAttestationAuthority(
  record: WorkflowRecord,
  role: OperationalRole,
  operations: OperationalState,
  at = new Date().toISOString()
): DecisionAttestationAuthority {
  const issues: string[] = [];
  if (record.section !== "decisions" || record.stageIndex !== 2) {
    return { issues: ["Only an NSC decision-stage package can be attested."] };
  }
  if (!["national-coordinator", "nsc"].includes(role)) {
    return { issues: ["Only an effective National Coordinator or eligible NSC member can attest a decision."] };
  }
  const context = authorizationContextForState(operations, role, at);
  if (!hasEffectiveAppointment(context) || !scopeAllows(context, record)) {
    issues.push("The active appointment does not authorize attestation for this decision scope.");
  }
  const appointment = operations.appointments.find((item) => context.appointmentIds.includes(item.id));
  if (role === "national-coordinator") {
    if (!appointment || appointment.roleCode !== "NC") issues.push("An effective National Coordinator appointment is required for attestation.");
    return { personId: context.personId, appointmentId: appointment?.id, issues: [...new Set(issues)] };
  }

  const committeeId = text(record.values.committeeId);
  const meetingDate = text(record.values.meetingDate);
  const eligibleIds = workflowReferenceIds(record.values.eligibleMembershipIds);
  const membership = operations.memberships.find((item) => (
    item.committeeId === committeeId
    && item.personId === context.personId
    && eligibleIds.includes(item.id)
    && item.status === "Active"
    && item.voting
    && effectiveOn(item.startDate, item.endDate, meetingDate)
  ));
  if (!membership) issues.push("The NSC actor is not an effective voting member on the decision's eligible roster.");
  const declaration = operations.conflictDeclarations.filter((item) => (
    item.committeeId === committeeId && item.decisionRecordId === record.id && item.personId === context.personId && item.status === "Active"
  )).sort((left, right) => right.declaredAt.localeCompare(left.declaredAt))[0];
  if (!declaration || declaration.declaration === "Recused") issues.push("The NSC actor lacks an active non-recused conflict declaration for this decision.");
  if (!appointment || !["NSC_MEMBER", "NSC_CHAIR"].includes(appointment.roleCode)) issues.push("An effective NSC appointment is required for attestation.");
  return { personId: context.personId, appointmentId: appointment?.id, issues: [...new Set(issues)] };
}

function validateFinance(record: WorkflowRecord, records: WorkflowRecord[], operations: OperationalState, stageIndex: number) {
  const values = record.values;
  const issues: string[] = [];
  const grantId = text(values.grantRecordId);
  const grant = records.find((item) => item.id === grantId && item.section === "grants");
  if (grantId && !grant) issues.push(`Grant ${grantId} does not resolve to a grant workflow record.`);
  if (grant) {
    if (!scopeMatches(record.scope, grant.scope)) issues.push(`Grant ${grantId} is outside this finance scope.`);
    if (text(values.grantCode) !== text(grant.values.grantCode)) issues.push(`Grant code must match ${grant.id}.`);
    if (Number(values.approvedAmount) !== Number(grant.values.amount)) issues.push(`Approved amount must match the governed grant amount of ${Number(grant.values.amount)}.`);
  }
  issues.push(...evidenceIssue(operations, text(values.sourceEvidenceVersionId), record.scope, "Authoritative finance source evidence"));
  const commitment = Number(values.commitmentAmount);
  const paid = Number(values.paidAmount);
  const approved = Number(values.approvedAmount);
  if ([paid, commitment].every(Number.isFinite) && paid > commitment) issues.push("Paid amount cannot exceed the recorded commitment amount.");
  if (stageIndex >= 1 && [approved, commitment, Number(values.varianceAmount)].every(Number.isFinite)) {
    const expectedVariance = approved - commitment;
    if (Math.abs(Number(values.varianceAmount) - expectedVariance) > 0.005) issues.push(`Variance amount must equal approved minus committed (${expectedVariance}).`);
    if (values.disposition === "No variance" && Math.abs(expectedVariance) > 0.005) issues.push("No variance can be selected only when the calculated variance is zero.");
    if (values.disposition === "Unresolved") issues.push("A finance variance needs a recorded disposition before resolution.");
  }
  if (stageIndex >= 2) {
    const asOf = text(values.sourceAsOfDate) || record.updatedAt;
    issues.push(...appointmentIssues(operations, text(values.resolvedByAppointmentId), record.scope, asOf, "Finance resolver", "CPMT"));
    issues.push(...evidenceIssue(operations, text(values.resolutionEvidenceVersionId), record.scope, "Finance resolution evidence"));
    const expected = Number(values.controlTotalExpected);
    const actual = Number(values.controlTotalActual);
    if ([expected, actual].every(Number.isFinite) && Math.abs(expected - actual) > 0.005) issues.push("Expected and actual control totals must reconcile exactly.");
    if (values.controlTotalsReconciled !== true) issues.push("Control-total reconciliation must be confirmed before completion.");
  }
  return issues;
}

export const AGREEMENT_DECISION_UNRESOLVED_ISSUE = "Agreement assurance requires the exact frozen version of a terminal attested decision linked to its grant.";

/**
 * CPMT receives the immutable decision identity carried by the grant and
 * agreement, but not the committee's broader decision workspace. This
 * least-privilege envelope lets the browser distinguish an intentionally
 * opaque source from a missing reference; backend/offline transitions still
 * resolve and verify the complete frozen decision record.
 */
export function clientAgreementDecisionEnvelopeResolved(record: WorkflowRecord, records: WorkflowRecord[]) {
  if (record.section !== "agreements") return false;
  const grantId = text(record.values.grantRecordId);
  const decisionId = text(record.values.decisionReference);
  const decisionVersionId = text(record.values.decisionVersionId);
  const decisionChecksum = text(record.values.decisionVersionChecksum);
  const grant = records.find((item) => item.id === grantId && item.section === "grants");
  return Boolean(grant
    && scopeMatches(record.scope, grant.scope)
    && decisionId
    && decisionVersionId
    && decisionChecksum
    && text(grant.values.decisionReference) === decisionId
    && text(grant.values.decisionBaselineVersion) === decisionVersionId
    && text(grant.values.decisionBaselineChecksum) === decisionChecksum
    && record.links.some((link) => link.collection === "workflowRecords" && link.id === grant.id && link.relationship === "governed grant")
    && record.links.some((link) => link.collection === "workflowRecords" && link.id === decisionId && link.relationship === "authorizing decision"));
}

function validateAgreement(record: WorkflowRecord, records: WorkflowRecord[], operations: OperationalState, stageIndex: number) {
  const values = record.values;
  const issues: string[] = [];
  const grantId = text(values.grantRecordId);
  const grant = records.find((item) => item.id === grantId && item.section === "grants");
  if (!grant) issues.push(`Agreement grant ${grantId || "(missing)"} does not resolve to a grant record.`);
  else {
    if (!scopeMatches(record.scope, grant.scope)) issues.push(`Agreement grant ${grantId} is outside this assurance scope.`);
    const grantState = WORKFLOW_DEFINITIONS.grants.stages[grant.stageIndex];
    if (stageIndex === 0 && !["Agreement preparation", "Sent for signature"].includes(grantState)) {
      issues.push(`Grant ${grantId} must be in Agreement preparation or Sent for signature before CPMT assurance can begin.`);
    }
    if (stageIndex >= 1 && grantState !== "Sent for signature") {
      issues.push(`Grant ${grantId} must be Sent for signature before signed agreement assurance can advance.`);
    }
    const duplicate = records.find((item) => item.id !== record.id && item.section === "agreements" && text(item.values.grantRecordId) === grantId);
    if (duplicate) issues.push(`Grant ${grantId} already has agreement assurance ${duplicate.id}; reuse that governed record instead of creating a duplicate.`);
  }
  const decisionId = grant ? text(grant.values.decisionReference) || grant.links.find((link) => link.collection === "workflowRecords" && link.relationship === "authorizing decision")?.id || "" : "";
  const decision = records.find((item) => item.id === decisionId && item.section === "decisions");
  const decisionVersion = decision?.frozenVersions.find((version) => version.id === text(values.decisionVersionId));
  if (!decision || decision.stageIndex !== 3 || !decisionVersion) issues.push(AGREEMENT_DECISION_UNRESOLVED_ISSUE);
  else {
    if (!scopeMatches(record.scope, decision.scope)) issues.push(`Attested decision ${decision.id} is outside this assurance scope.`);
    if (text(values.decisionReference) !== decision.id || text(values.decisionVersionChecksum) !== decisionVersion.checksum
      || decisionVersion.checksum !== workflowFrozenVersionChecksum(decisionVersion)) issues.push("Agreement decision identity or checksum does not match its attested package.");
  }
  if (grant && Number(values.approvedAmount) !== Number(grant.values.amount)) issues.push("Agreement approved amount must exactly match the governed grant amount.");
  const d17Id = text(values.agreementVersionId);
  const d17 = documentVersionById(operations, d17Id);
  if (!d17 || d17.document.documentCode !== "D17") issues.push(`Agreement version ${d17Id || "(missing)"} does not resolve to a governed D17 version.`);
  else {
    issues.push(...evidenceIssue(operations, d17Id, record.scope, "Agreement version"));
    if (d17.document.status !== "Active" || d17.document.retentionState !== "Active") issues.push(`Agreement version ${d17Id} is not an active retained source.`);
    if (text(values.agreementVersionChecksum) !== d17.version.checksum) issues.push(`Agreement version checksum must match ${d17Id}.`);
    if (grant && !(d17.document.ownerIds.includes(grant.id) || operations.recordLinks.some((link) => link.hostCollection === "workflowRecords" && link.hostId === grant.id && link.documentVersionId === d17Id))) {
      issues.push(`Agreement version ${d17Id} is not linked to governed grant ${grant.id}.`);
    }
  }
  if (grant && !record.links.some((link) => link.collection === "workflowRecords" && link.id === grant.id && link.relationship === "governed grant")) issues.push(`Agreement must retain its canonical grant link to ${grant.id}.`);
  if (decision && !record.links.some((link) => link.collection === "workflowRecords" && link.id === decision.id && link.relationship === "authorizing decision")) issues.push(`Agreement must retain its canonical attested-decision link to ${decision.id}.`);
  if (stageIndex >= 1) {
    const signatoryId = text(values.signatoryAppointmentId);
    issues.push(...appointmentIssues(operations, signatoryId, record.scope, record.updatedAt, "Agreement signatory"));
    const appointment = operations.appointments.find((item) => item.id === signatoryId);
    if (appointment && !appointment.authority.includes("grant.manage")) issues.push(`Agreement signatory ${signatoryId} lacks grant-management authority.`);
    if (appointment && !record.links.some((link) => link.collection === "appointments" && link.id === appointment.id && link.relationship === "agreement signatory authority")) issues.push("Agreement must retain its canonical signatory-authority link.");
    if (values.signatureStatus !== "Fully signed") issues.push("Agreement assurance cannot reach Signed until the D17 status is Fully signed.");
  }
  if (stageIndex >= 2 && values.activationConfirmed !== true) issues.push("Agreement activation conditions must be independently confirmed.");
  return issues;
}

function validateSafeguards(record: WorkflowRecord, records: WorkflowRecord[], operations: OperationalState, stageIndex: number) {
  const values = record.values;
  const issues: string[] = [];
  const grantId = text(values.grantRecordId);
  const grant = records.find((item) => item.id === grantId && item.section === "grants");
  if (grantId && !grant) issues.push(`Grant ${grantId} does not resolve to a grant workflow record.`);
  if (grant && !scopeMatches(record.scope, grant.scope)) issues.push(`Grant ${grantId} is outside this safeguards scope.`);
  issues.push(...evidenceIssue(operations, text(values.screeningEvidenceVersionId), record.scope, "Screening evidence"));
  issues.push(...evidenceIssue(operations, text(values.consentEvidenceVersionId), record.scope, "Consent evidence"));
  if (stageIndex >= 1) {
    issues.push(...appointmentIssues(operations, text(values.ownerAppointmentId), record.scope, text(values.dueDate) || record.updatedAt, "Condition owner"));
  }
  if (stageIndex >= 2) {
    issues.push(...evidenceIssue(operations, text(values.evidenceVersionId), record.scope, "Safeguards action evidence"));
    issues.push(...evidenceIssue(operations, text(values.closureEvidenceVersionId), record.scope, "Safeguards closure evidence"));
    issues.push(...appointmentIssues(operations, text(values.closureVerifiedByAppointmentId), record.scope, record.updatedAt, "Independent closure verifier", "CPMT"));
    if (values.closureVerifiedByAppointmentId === values.ownerAppointmentId) issues.push("The condition owner cannot verify their own safeguards closure.");
    if (values.consentStatus === "Not cleared") issues.push("Safeguards closure is blocked while consent is Not cleared.");
    if (values.consentStatus === "Conditional" && !text(values.condition)) issues.push("Conditional consent requires a recorded safeguard condition.");
    if (values.closureConfirmed !== true) issues.push("Independent safeguards closure must be confirmed before completion.");
  }
  return issues;
}

function validateGrantLink(record: WorkflowRecord, records: WorkflowRecord[]) {
  const grantId = text(record.values.grantRecordId);
  const grant = records.find((item) => item.id === grantId && item.section === "grants");
  const label = record.section === "monitoring" ? "Monitoring record" : "Result record";
  if (!grant) return [`${label} must select a canonical grant; ${grantId || "(missing)"} does not resolve.`];
  const issues: string[] = [];
  if (!scopeMatches(record.scope, grant.scope)) issues.push(`Linked grant ${grantId} is outside this ${record.section} scope.`);
  if (!record.links.some((link) => link.collection === "workflowRecords" && link.id === grantId && link.relationship === "grant delivery")) {
    issues.push(`${label} must retain a canonical inverse link to grant ${grantId}.`);
  }
  return issues;
}

function validateMonitoring(record: WorkflowRecord, records: WorkflowRecord[], operations: OperationalState, stageIndex: number) {
  const issues = validateGrantLink(record, records);
  const appointmentId = text(record.values.assignedAppointmentId);
  const appointment = operations.appointments.find((item) => item.id === appointmentId);
  issues.push(...appointmentIssues(operations, appointmentId, record.scope, text(record.values.visitDate) || record.updatedAt, "Assigned monitoring reviewer", "TAG_REVIEWER"));
  if (appointment && !appointment.authority.some((authority) => ["review.assigned", "evidence.assigned"].includes(authority))) {
    issues.push(`Assigned monitoring reviewer ${appointmentId} lacks evidence-assignment authority.`);
  }
  if (appointment && !record.links.some((link) => link.collection === "appointments" && link.id === appointment.id && link.relationship === "monitoring assignment")) {
    issues.push(`Monitoring record ${record.id} must retain its canonical assignment-authority link.`);
  }
  if (stageIndex >= 0 && text(record.values.attestedByAppointmentId) && record.values.attestedByAppointmentId !== appointmentId) {
    issues.push("The visit attestation appointment must match the assigned monitoring reviewer.");
  }
  return issues;
}

/** Shared contextual gates used by the browser, offline store and backend. */
export function validateWorkflowReconciliation(
  record: WorkflowRecord,
  records: WorkflowRecord[],
  operations: OperationalState,
  stageIndex = record.stageIndex
) {
  const scoped = { ...record, stageIndex };
  const issues = scoped.section === "intake" ? validateIntake(scoped, operations, stageIndex)
    : scoped.section === "reviews" ? validateReview(scoped, records, operations)
      : scoped.section === "decisions" ? validateDecision(scoped, records, operations, stageIndex)
        : scoped.section === "agreements" ? validateAgreement(scoped, records, operations, stageIndex)
        : scoped.section === "monitoring" ? validateMonitoring(scoped, records, operations, stageIndex)
          : scoped.section === "results" ? validateGrantLink(scoped, records)
          : scoped.section === "finance" ? validateFinance(scoped, records, operations, stageIndex)
            : scoped.section === "safeguards" ? validateSafeguards(scoped, records, operations, stageIndex)
              : [];
  return [...new Set(issues)];
}

export function workflowReferenceOptions(
  field: WorkflowFieldDefinition,
  records: WorkflowRecord[],
  operations: OperationalState,
  record?: WorkflowRecord
): WorkflowReferenceOption[] {
  const reference = field.reference;
  if (!reference) return [];
  if (reference === "organizations") return operations.organizations.filter((item) => !["Inactive", "Restricted", "Merged"].includes(item.status)
    && (!record || scopeMatches(record.scope, item.scope))).map((item) => ({ value: item.id, label: `${item.displayName} · ${item.id}` }));
  if (reference === "programmes") return operations.programmes.map((item) => ({ value: item.id, label: `${item.countryName} ${item.gefPhase} · ${item.id}` }));
  if (reference === "calls") return operations.calls.filter((item) => item.status === "Open"
    && (!record || (!record.values.programmeId || item.programmeId === record.values.programmeId) && scopeMatches(record.scope, item.scope)))
    .map((item) => ({ value: item.id, label: `${item.title} · v${item.callVersion} · ${item.id}` }));
  if (reference === "committees") return operations.committees.map((item) => ({ value: item.id, label: `${item.name} · ${item.id}` }));
  if (reference === "appointments") {
    const at = record?.updatedAt || new Date().toISOString();
    const requiredAuthority = record?.section === "agreements" && field.key === "signatoryAppointmentId" ? "grant.manage" : undefined;
    return operations.appointments.filter((item) => item.status === "Active" && item.approved
      && effectiveOn(item.startDate, item.endDate, at)
      && (!record || scopeMatches(record.scope, item.scope))
      && (!requiredAuthority || item.authority.includes(requiredAuthority)))
      .map((item) => ({ value: item.id, label: `${item.roleCode} · ${item.id}` }));
  }
  if (reference === "memberships") return operations.memberships.map((item) => ({ value: item.id, label: `${item.seat} · ${item.voting ? "voting" : "non-voting"} · ${item.id}` }));
  if (reference === "conflictDeclarations") return operations.conflictDeclarations.map((item) => ({ value: item.id, label: `${item.declaration} · ${item.personId} · ${item.id}` }));
  if (reference === "documentVersions") return operations.documents.filter((document) => document.status === "Active" && document.retentionState === "Active"
    && (!record || scopeMatches(record.scope, document.scope))
    && (!(record?.section === "agreements" && field.key === "agreementVersionId") || document.documentCode === "D17"))
    .flatMap((document) => document.versions.map((version) => ({ value: version.id, label: `${document.documentCode} · ${document.title} · ${version.id}` })));
  if (reference === "proposalRecords") return records.filter((item) => item.section === "proposals").map((item) => ({ value: item.id, label: `${item.title} · ${item.id}` }));
  if (reference === "grantRecords") return records.filter((item) => item.section === "grants"
    && (!record || scopeMatches(record.scope, item.scope))
    && (record?.section !== "agreements" || Boolean(text(item.values.decisionReference))))
    .map((item) => ({ value: item.id, label: `${item.title} · ${item.id}` }));
  if (reference === "decisionRecords") return records.filter((item) => item.section === "decisions" && item.stageIndex === 3).map((item) => ({ value: item.id, label: `${item.title} · ${item.id}` }));
  if (reference === "proposalVersions") return records.filter((item) => item.section === "proposals").flatMap((item) => item.frozenVersions.map((version) => ({ value: version.id, label: `${item.id} · ${version.label} · ${version.id}` })));
  if (reference === "reviewVersions") return records.filter((item) => item.section === "reviews").flatMap((item) => item.frozenVersions.map((version) => ({ value: version.id, label: `${item.id} · ${version.label} · ${version.id}` })));
  const at = record?.section === "monitoring" && text(record.values.visitDate)
    ? text(record.values.visitDate)
    : record?.updatedAt || new Date().toISOString();
  const activeReviewAppointments = operations.appointments.filter((item) => item.roleCode === "TAG_REVIEWER" && item.status === "Active" && item.approved
    && effectiveOn(item.startDate, item.endDate, at) && item.authority.some((authority) => ["review.assigned", "evidence.assigned"].includes(authority))
    && (!record || scopeMatches(record.scope, item.scope)));
  if (reference === "reviewerAppointments" || reference === "monitoringAppointments") {
    return activeReviewAppointments.map((item) => ({ value: item.id, label: `${item.roleCode} · ${item.personId} · ${item.id}` }));
  }
  if (reference === "reviewerPeople") {
    const personIds = new Set(activeReviewAppointments.map((item) => item.personId));
    return operations.people.filter((item) => item.status === "Active" && personIds.has(item.id))
      .map((item) => ({ value: item.id, label: `${item.preferredName} · ${item.id}` }));
  }
  return [];
}
