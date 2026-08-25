import {
  documentVersionById, effectiveOn, type Appointment, type DocumentCode, type DocumentRecord, type OperationalState,
  type Organization, type Person, type RecordScope
} from "../operations/operationalData";
import { WORKFLOW_DEFINITIONS, type GrantState, type WorkflowValue } from "./workflowDefinitions";
import { workflowFrozenVersionChecksum, type WorkflowRecord } from "./workflowModel";

type Row = Record<string, unknown>;

function rows(values: Record<string, WorkflowValue>, key: string) {
  try {
    const value = JSON.parse(String(values[key] || "[]"));
    return Array.isArray(value) ? value.filter((item): item is Row => Boolean(item) && typeof item === "object") : [];
  } catch { return []; }
}

const present = (value: unknown) => Boolean(String(value ?? "").trim());

export type GrantDeliveryValidationContext = {
  operations: OperationalState;
  workflowRecords: WorkflowRecord[];
  grantId: string;
  scope: RecordScope;
  at?: string;
};

function sameScope(left: RecordScope, right: RecordScope) {
  return (!left.countryCode || !right.countryCode || left.countryCode === right.countryCode)
    && (!left.programmeId || !right.programmeId || left.programmeId === right.programmeId)
    && (!left.agencyId || !right.agencyId || left.agencyId === right.agencyId);
}

export function grantOrganizationSelectable(organization: Organization, scope: RecordScope) {
  return sameScope(scope, organization.scope) && !["Inactive", "Restricted", "Merged"].includes(organization.status);
}

export function grantPersonSelectable(person: Person, scope: RecordScope) {
  return person.status === "Active" && sameScope(scope, person.scope);
}

export function grantAppointmentSelectable(appointment: Appointment, scope: RecordScope, at: string, requiredAuthorities: string[] = []) {
  return appointment.status === "Active" && appointment.approved && effectiveOn(appointment.startDate, appointment.endDate, at)
    && sameScope(scope, appointment.scope)
    && (!requiredAuthorities.length || requiredAuthorities.some((authority) => appointment.authority.includes(authority)));
}

export function grantDocumentSelectable(document: DocumentRecord, scope: RecordScope, codes?: string[]) {
  return document.status === "Active" && document.retentionState === "Active" && sameScope(scope, document.scope)
    && (!codes || codes.includes(document.documentCode));
}

function governedDocumentIssues(
  context: GrantDeliveryValidationContext,
  versionId: string,
  label: string,
  codes?: DocumentCode[],
  relevantIds: string[] = [context.grantId]
) {
  if (!versionId) return [];
  const resolved = documentVersionById(context.operations, versionId);
  if (!resolved) return [`${label} ${versionId} does not resolve to a governed document version.`];
  const issues: string[] = [];
  if (!sameScope(context.scope, resolved.document.scope)) issues.push(`${label} ${versionId} is outside this grant scope.`);
  if (resolved.document.status !== "Active" || resolved.document.retentionState !== "Active") issues.push(`${label} ${versionId} is not an active retained source version.`);
  if (codes?.length && !codes.includes(resolved.document.documentCode)) issues.push(`${label} must use ${codes.join(" or ")} evidence; ${versionId} is ${resolved.document.documentCode}.`);
  const associated = relevantIds.some((id) => resolved.document.ownerIds.includes(id) || resolved.document.scope.recordIds?.includes(id))
    || context.operations.recordLinks.some((link) => link.documentVersionId === versionId && relevantIds.includes(link.hostId));
  if (!associated) issues.push(`${label} ${versionId} is not linked to the referenced grant, party or authority.`);
  if (!resolved.version.checksum.startsWith("sha256:") || !resolved.document.source.recordId || !resolved.document.source.observedAt) {
    issues.push(`${label} ${versionId} is missing checksum or source provenance.`);
  }
  return issues;
}

function organizationIssues(context: GrantDeliveryValidationContext, organizationId: string, label: string) {
  const organization = context.operations.organizations.find((item) => item.id === organizationId);
  if (!organization) return [`${label} ${organizationId || "(missing)"} does not resolve to the canonical organization directory.`];
  const issues: string[] = [];
  if (!sameScope(context.scope, organization.scope)) issues.push(`${label} ${organizationId} is outside this grant scope.`);
  if (["Inactive", "Restricted", "Merged"].includes(organization.status)) issues.push(`${label} ${organizationId} cannot deliver while its status is ${organization.status}.`);
  return issues;
}

function personIssues(context: GrantDeliveryValidationContext, personId: string, organizationId: string, label: string) {
  if (!personId) return [];
  const person = context.operations.people.find((item) => item.id === personId);
  if (!person) return [`${label} ${personId} does not resolve to the canonical people directory.`];
  const issues: string[] = [];
  const at = context.at || new Date().toISOString();
  if (person.status !== "Active" || !sameScope(context.scope, person.scope)) issues.push(`${label} ${personId} is not active in this grant scope.`);
  if (organizationId && !person.affiliations.some((item) => item.organizationId === organizationId && effectiveOn(item.startDate, item.endDate, at))) {
    issues.push(`${label} ${personId} lacks an effective affiliation with ${organizationId}.`);
  }
  return issues;
}

function appointmentIssues(
  context: GrantDeliveryValidationContext,
  appointmentId: string,
  label: string,
  requiredAuthorities: string[] = []
) {
  if (!appointmentId) return [];
  const appointment = context.operations.appointments.find((item) => item.id === appointmentId);
  if (!appointment) return [`${label} ${appointmentId} does not resolve to the canonical appointment register.`];
  const issues: string[] = [];
  const at = context.at || new Date().toISOString();
  if (appointment.status !== "Active" || !appointment.approved || !effectiveOn(appointment.startDate, appointment.endDate, at)) {
    issues.push(`${label} ${appointmentId} is not approved and effective on ${at.slice(0, 10)}.`);
  }
  if (!sameScope(context.scope, appointment.scope)) issues.push(`${label} ${appointmentId} is outside this grant scope.`);
  if (requiredAuthorities.length && !requiredAuthorities.some((authority) => appointment.authority.includes(authority))) {
    issues.push(`${label} ${appointmentId} lacks ${requiredAuthorities.join(" or ")} authority.`);
  }
  if (!appointment.evidenceVersionId) issues.push(`${label} ${appointmentId} lacks governed authority evidence.`);
  else issues.push(...governedDocumentIssues(context, appointment.evidenceVersionId, `${label} authority evidence`, undefined, [appointment.id]));
  return issues;
}

function referenceIssues(values: Record<string, WorkflowValue>, target: GrantState | undefined, context: GrantDeliveryValidationContext) {
  const issues: string[] = [];
  const parties = rows(values, "deliveryParties");
  const workplan = rows(values, "deliveryWorkplan");
  const tranches = rows(values, "deliveryTranches");
  const progress = rows(values, "deliveryProgress");
  const risks = rows(values, "deliveryRisks");
  const gated = Boolean(target && ["Signed", "Active", "Suspended", "Closing", "Closed"].includes(target));

  for (const party of parties) {
    const organizationId = String(party.organizationId || "").trim();
    const personId = String(party.personId || "").trim();
    issues.push(...organizationIssues(context, organizationId, "Delivery organization"));
    issues.push(...personIssues(context, personId, organizationId, "Delivery-party person"));
    issues.push(...governedDocumentIssues(context, String(party.authorityEvidenceVersionId || "").trim(), "Delivery-party authority evidence", undefined, [organizationId, personId, context.grantId].filter(Boolean)));
  }
  for (const activity of workplan) {
    const responsibleId = String(activity.responsiblePartyId || "").trim();
    if (responsibleId) issues.push(...organizationIssues(context, responsibleId, "Workplan responsible organization"));
    const approverId = String(activity.approvedByAppointmentId || "").trim();
    if (approverId) issues.push(...appointmentIssues(context, approverId, "Workplan approver", ["grant.manage", "grant.prepare"]));
  }
  for (const tranche of tranches) {
    const evidenceId = String(tranche.evidenceVersionId || "").trim();
    if (evidenceId) issues.push(...governedDocumentIssues(context, evidenceId, "Tranche evidence", ["D17", "D18", "D19", "D21"]));
  }
  for (const report of progress) {
    const status = String(report.status || "");
    if (["Submitted", "Accepted"].includes(status)) {
      issues.push(...governedDocumentIssues(context, String(report.documentVersionId || "").trim(), "Progress report", ["D19"]));
      issues.push(...appointmentIssues(context, String(report.attestedByAppointmentId || "").trim(), "Progress-report attestor", ["grant.manage", "grant.prepare"]));
    }
  }
  for (const risk of risks) {
    const ownerId = String(risk.ownerAppointmentId || "").trim();
    if (ownerId) issues.push(...appointmentIssues(context, ownerId, "Corrective-action owner", ["grant.manage", "grant.prepare"]));
    const requiredEvidenceId = String(risk.requiredEvidenceVersionId || "").trim();
    if (requiredEvidenceId) issues.push(...governedDocumentIssues(context, requiredEvidenceId, "Corrective-action required evidence"));
    if (risk.status === "Closed") {
      const closureEvidenceId = String(risk.closureEvidenceVersionId || "").trim();
      const verifierId = String(risk.closureVerifiedByAppointmentId || "").trim();
      issues.push(...governedDocumentIssues(context, closureEvidenceId, "Corrective-action closure evidence"));
      issues.push(...appointmentIssues(context, verifierId, "Corrective-action closure verifier", ["grant.manage", "report.validate"]));
      if (ownerId && verifierId === ownerId) issues.push("A corrective-action owner cannot verify their own closure.");
    }
  }

  const agreementVersionId = String(values.agreementVersionId || "").trim();
  const signatoryAppointmentId = String(values.signatoryAppointmentId || "").trim();
  if (agreementVersionId) issues.push(...governedDocumentIssues(context, agreementVersionId, "Signed agreement", ["D17"]));
  if (signatoryAppointmentId) issues.push(...appointmentIssues(context, signatoryAppointmentId, "Agreement signatory", ["grant.manage"]));
  if (gated && !agreementVersionId) issues.push("A canonical signed D17 document version is required for this state.");
  if (gated && !signatoryAppointmentId) issues.push("An effective grant-management signatory appointment is required for this state.");

  if (target === "Closed") {
    issues.push(...governedDocumentIssues(context, String(values.finalTechnicalReportVersionId || "").trim(), "Final technical report", ["D22"]));
    issues.push(...governedDocumentIssues(context, String(values.finalFinancialReportVersionId || "").trim(), "Final financial report", ["D23"]));
    issues.push(...governedDocumentIssues(context, String(values.cofinancingActualEvidenceVersionId || "").trim(), "Co-financing actuals", ["D23"]));
    issues.push(...governedDocumentIssues(context, String(values.assetSustainabilityVersionId || "").trim(), "Asset and sustainability record", ["D24"]));
    issues.push(...governedDocumentIssues(context, String(values.finalAcquittalEvidenceVersionId || "").trim(), "Final disbursement and acquittal evidence", ["D23"]));
    const resultVersionId = String(values.finalIndicatorVersionId || "").trim();
    const result = context.workflowRecords.find((item) => item.section === "results"
      && item.frozenVersions.some((version) => version.id === resultVersionId));
    if (!result || !sameScope(context.scope, result.scope)
      || !result.links.some((link) => link.collection === "workflowRecords" && link.id === context.grantId && link.relationship === "grant delivery")) {
      issues.push(`Final indicator version ${resultVersionId || "(missing)"} is not a country-validated frozen result linked to this grant.`);
    }
  }
  return issues;
}

function agreementAssuranceIssues(values: Record<string, WorkflowValue>, target: GrantState | undefined, context: GrantDeliveryValidationContext) {
  if (!target || !["Signed", "Active", "Suspended", "Closing", "Closed"].includes(target)) return [];
  const issues: string[] = [];
  const assuranceId = String(values.agreementAssuranceRecordId || "").trim();
  const assurance = context.workflowRecords.find((item) => item.id === assuranceId && item.section === "agreements");
  if (!assurance) return ["A terminal CPMT agreement-assurance record is required; direct grant agreement fields cannot authorize activation."];
  if (!sameScope(context.scope, assurance.scope)) issues.push(`Agreement assurance ${assurance.id} is outside this grant scope.`);
  if (assurance.stageIndex !== WORKFLOW_DEFINITIONS.agreements.stages.length - 1) issues.push(`Agreement assurance ${assurance.id} is not activated by CPMT.`);
  if (assurance.values.grantRecordId !== context.grantId
    || !assurance.links.some((link) => link.collection === "workflowRecords" && link.id === context.grantId && link.relationship === "governed grant")) {
    issues.push(`Agreement assurance ${assurance.id} is not canonically linked to this grant.`);
  }

  const assuranceVersionId = String(values.agreementAssuranceVersionId || "").trim();
  const assuranceVersion = assurance.frozenVersions.find((version) => version.id === assuranceVersionId);
  if (!assuranceVersion || assuranceVersion.id !== assurance.frozenVersions.at(-1)?.id
    || String(values.agreementAssuranceVersionChecksum || "") !== assuranceVersion.checksum
    || assuranceVersion.checksum !== workflowFrozenVersionChecksum(assuranceVersion)) {
    issues.push(`Agreement assurance ${assurance.id} does not match its exact activated frozen version and checksum.`);
  }

  const matchingFields: Array<[string, string]> = [
    ["agreementVersionId", "signed D17 version"],
    ["agreementVersionChecksum", "signed D17 checksum"],
    ["signatoryAppointmentId", "signatory authority"],
    ["agreementDecisionVersionId", "attested decision version"],
    ["agreementDecisionVersionChecksum", "attested decision checksum"]
  ];
  matchingFields.forEach(([grantKey, label]) => {
    const agreementKey = grantKey === "agreementDecisionVersionId" ? "decisionVersionId"
      : grantKey === "agreementDecisionVersionChecksum" ? "decisionVersionChecksum" : grantKey;
    if (String(values[grantKey] || "") !== String(assurance.values[agreementKey] || "")) issues.push(`Grant ${label} does not match activated assurance ${assurance.id}.`);
  });
  if (Number(values.amount) !== Number(assurance.values.approvedAmount)) issues.push(`Grant amount does not match activated assurance ${assurance.id}.`);
  if (values.agreementSignatureStatus !== "Fully signed" || assurance.values.signatureStatus !== "Fully signed") issues.push("The activated agreement assurance must preserve a Fully signed D17 status.");
  if (values.activationConditionsConfirmed !== true || assurance.values.activationConfirmed !== true) issues.push("The activated agreement assurance must confirm activation conditions.");

  const decisionId = String(values.decisionReference || "").trim();
  const decision = context.workflowRecords.find((item) => item.id === decisionId && item.section === "decisions");
  const decisionVersion = decision?.frozenVersions.find((version) => version.id === String(values.agreementDecisionVersionId || ""));
  if (!decision || decision.stageIndex !== WORKFLOW_DEFINITIONS.decisions.stages.length - 1 || !decisionVersion
    || decisionVersion.checksum !== String(values.agreementDecisionVersionChecksum || "")
    || decisionVersion.checksum !== workflowFrozenVersionChecksum(decisionVersion)) {
    issues.push("Grant activation requires the exact frozen version of its terminal attested decision.");
  }
  return issues;
}

export function grantDeliveryValidation(
  values: Record<string, WorkflowValue>,
  target?: GrantState,
  context?: GrantDeliveryValidationContext
) {
  const issues: string[] = [];
  const parties = rows(values, "deliveryParties");
  const workplan = rows(values, "deliveryWorkplan");
  const tranches = rows(values, "deliveryTranches");
  const progress = rows(values, "deliveryProgress");
  const risks = rows(values, "deliveryRisks");
  const approvedAmount = Number(values.amount || 0);
  const plannedTotal = tranches.reduce((total, item) => total + Number(item.plannedAmount || item.amount || 0), 0);

  if (!parties.length || parties.some((item) => !present(item.organizationId) || !present(item.role) || !present(item.authorityEvidenceVersionId))) issues.push("Every delivery party must reference a canonical organization and authority evidence.");
  if (!workplan.length || workplan.some((item) => !present(item.activity) || !present(item.responsiblePartyId) || !present(item.effectiveFrom) || !present(item.revisionReason) || Number(item.version || 0) < 1)) issues.push("Workplan activities require version, effective date, responsible party and revision reason.");
  if (Math.abs(plannedTotal - approvedAmount) >= 0.01) issues.push("Planned tranches must reconcile to the approved amount and currency.");
  if (tranches.some((item) => !present(item.currency) || !present(item.condition) || !present(item.verificationStatus))) issues.push("Each tranche requires currency, release condition and verification status.");
  const periods = progress.map((item) => String(item.period || "").trim()).filter(Boolean);
  if (new Set(periods).size !== periods.length) issues.push("Progress-report periods must be unique within a grant.");
  if (progress.some((item) => item.status === "Submitted" || item.status === "Accepted") && progress.some((item) => !present(item.documentVersionId) || !present(item.attestedByAppointmentId))) issues.push("Submitted D19 progress reports require an immutable document version and effective attestation appointment.");
  if (risks.some((item) => item.status === "Closed" && (!present(item.closureEvidenceVersionId) || !present(item.closureVerifiedByAppointmentId)))) issues.push("Closed corrective actions require closure evidence and independent verification.");

  if (target === "Signed" && (!present(values.agreementVersionId) || !present(values.signatoryAppointmentId) || values.agreementSignatureStatus !== "Fully signed")) issues.push("Signed status requires a fully signed D17 version and effective signatory authority.");
  if (target === "Active" && (!present(values.agreementVersionId) || values.agreementSignatureStatus !== "Fully signed" || values.activationConditionsConfirmed !== true)) issues.push("Active status requires the signed D17 version and satisfied or waived activation conditions.");
  if (target === "Closed") {
    for (const [key, label] of [
      ["finalTechnicalReportVersionId", "final technical report"], ["finalFinancialReportVersionId", "final financial report"],
      ["finalIndicatorVersionId", "final validated indicators"], ["cofinancingActualEvidenceVersionId", "co-financing actuals"],
      ["assetSustainabilityVersionId", "asset and sustainability record"], ["finalAcquittalEvidenceVersionId", "final disbursement and acquittal evidence"]
    ] as const) if (!present(values[key])) issues.push(`Closure requires ${label} evidence.`);
    if (values.closureEvidenceComplete !== true || !present(values.closureChecklist)) issues.push("D22–D24 closure checklist and completion attestation are required.");
    if (risks.some((item) => !["Closed", "Accepted"].includes(String(item.status)))) issues.push("Open corrective actions must be closed or formally accepted before grant closure.");
  }
  if (context) issues.push(...referenceIssues(values, target, context), ...agreementAssuranceIssues(values, target, context));
  return [...new Set(issues)];
}
