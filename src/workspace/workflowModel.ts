import {
  canEditWorkflowField, canEditWorkflowHeader, WORKFLOW_DEFINITIONS,
  type OperationalRole, type WorkflowSection, type WorkflowValue
} from "./workflowDefinitions";
import {
  authorizationContextForState, documentVersionById, effectiveOn, operationalSnapshotForRole, scopeAllows, type OperationalState, type RecordScope
} from "../operations/operationalData";
import { accountRoleForOperationalRole } from "./operationalRoles";

export type WorkflowAttachment = {
  id: string;
  name: string;
  size: number;
  type: string;
  storedAt: string;
  storedBy: OperationalRole;
};

export type WorkflowNote = {
  id: string;
  body: string;
  createdAt: string;
  createdBy: OperationalRole;
};

export type WorkflowAuditEvent = {
  id: string;
  action: "created" | "updated" | "advanced" | "attested" | "returned" | "noted" | "file-added" | "file-removed" | "version-frozen";
  summary: string;
  at: string;
  actor: OperationalRole;
  fromStage?: number;
  toStage?: number;
};

export type WorkflowFrozenVersion = {
  id: string;
  version: number;
  label: string;
  checksum: string;
  frozenAt: string;
  frozenBy: OperationalRole;
  title: string;
  summary: string;
  values: Record<string, WorkflowValue>;
  attachmentIds: string[];
  documentVersionIds: string[];
  documentLinkIds: string[];
  links: WorkflowRecordLink[];
  authority: { userId: string; personId?: string; appointmentIds: string[]; delegationIds: string[] };
};

export type WorkflowRecordLink = {
  collection: "programmes" | "calls" | "organizations" | "people" | "appointments" | "committees" | "reportingCycles" | "countryReports" | "workflowRecords";
  id: string;
  relationship: string;
};

export type WorkflowRecord = {
  id: string;
  section: WorkflowSection;
  title: string;
  summary: string;
  stageIndex: number;
  assignedRoles: OperationalRole[];
  version: number;
  scope: { countryCode?: string; programmeId?: string; agencyId?: string };
  links: WorkflowRecordLink[];
  frozenVersions: WorkflowFrozenVersion[];
  values: Record<string, WorkflowValue>;
  notes: WorkflowNote[];
  attachments: WorkflowAttachment[];
  history: WorkflowAuditEvent[];
  createdAt: string;
  updatedAt: string;
};

function workflowScopeMatches(left: RecordScope, right: RecordScope) {
  return (!left.countryCode || !right.countryCode || left.countryCode === right.countryCode)
    && (!left.programmeId || !right.programmeId || left.programmeId === right.programmeId)
    && (!left.agencyId || !right.agencyId || left.agencyId === right.agencyId);
}

/** Resolve a reviewer assignment from canonical person and appointment authority, never from role name alone. */
export function reviewerWorkflowAssignmentMatches(
  record: WorkflowRecord,
  operations: OperationalState,
  reviewerPersonId?: string,
  at = new Date().toISOString()
) {
  if (!reviewerPersonId || !["reviews", "monitoring"].includes(record.section)) return false;
  const appointmentId = String(record.values[record.section === "reviews" ? "reviewerAppointmentId" : "assignedAppointmentId"] || "").trim();
  const appointment = operations.appointments.find((item) => item.id === appointmentId);
  if (!appointment || appointment.personId !== reviewerPersonId || appointment.roleCode !== "TAG_REVIEWER"
    || appointment.status !== "Active" || !appointment.approved || !effectiveOn(appointment.startDate, appointment.endDate, at)
    || !workflowScopeMatches(record.scope, appointment.scope)) return false;
  if (!appointment.authority.includes("review.assigned") && !appointment.authority.includes("evidence.assigned")) return false;
  return record.section !== "reviews" || record.values.reviewerPersonId === reviewerPersonId;
}

/** Shared browser/backend read gate, including dynamic reviewer handoffs. */
export function workflowRecordAccess(
  record: WorkflowRecord | undefined,
  role: OperationalRole,
  records: WorkflowRecord[],
  operations: OperationalState
): record is WorkflowRecord {
  if (!record || !record.assignedRoles.includes(role)) return false;
  const context = authorizationContextForState(operations, accountRoleForOperationalRole(role));
  if (role !== "reviewer") return scopeAllows(context, record);
  if (record.section === "reviews" || record.section === "monitoring") {
    return reviewerWorkflowAssignmentMatches(record, operations, context.personId);
  }
  if (record.section === "proposals") {
    return records.some((candidate) => candidate.section === "reviews"
      && candidate.values.applicationRecordId === record.id
      && reviewerWorkflowAssignmentMatches(candidate, operations, context.personId));
  }
  return false;
}

export type WorkflowProgrammeReference = {
  id: string;
  countryCode: string;
  agencyId: string;
  status: string;
};

/**
 * Resolve the programme envelope for a new lifecycle record. A caller with a
 * single active programme may omit the ID; multi-programme actors must choose
 * explicitly so a newly generated record never inherits a guessed country.
 */
export function workflowCreationProgramme(
  programmes: WorkflowProgrammeReference[],
  authorizedScopeIds: string[],
  requestedProgrammeId?: string
) {
  const eligible = programmes.filter((programme) => (
    programme.status === "Active"
    && (authorizedScopeIds.includes("*") || authorizedScopeIds.includes(programme.id))
  ));
  const requested = requestedProgrammeId?.trim();
  if (requested) return eligible.find((programme) => programme.id === requested);
  return eligible.length === 1 ? eligible[0] : undefined;
}

export function workflowCreationScope(programme: WorkflowProgrammeReference) {
  return { countryCode: programme.countryCode, programmeId: programme.id, agencyId: programme.agencyId };
}

export function workflowCreationLinks(programme: WorkflowProgrammeReference): WorkflowRecordLink[] {
  return [{ collection: "programmes", id: programme.id, relationship: "governed by" }];
}

export function workflowCreationValues(
  values: Record<string, WorkflowValue>,
  section: WorkflowSection,
  programme: WorkflowProgrammeReference
) {
  if (section === "intake") return { ...values, programmeId: programme.id, country: programme.countryCode };
  if (section === "proposals") return { ...values, programmeId: programme.id };
  return values;
}

export type SupportCase = {
  id: string;
  requesterRole: OperationalRole;
  category: string;
  subject: string;
  description: string;
  status: "Open" | "In progress" | "Resolved";
  createdAt: string;
  updatedAt: string;
  history: Array<{ id: string; summary: string; at: string; actor: OperationalRole }>;
};

export type WorkspacePreferences = {
  language: string;
  deadlineEmails: boolean;
  serviceUpdates: boolean;
};

export function workflowRecordScope(id: string) {
  if (id.startsWith("UNDP-")) return { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" };
  if (id.startsWith("ECA-")) return { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" };
  return { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" };
}

export function workflowRecordLinks(id: string, section: WorkflowSection): WorkflowRecordLink[] {
  const shared: WorkflowRecordLink[] = [{ collection: "programmes", id: id.startsWith("ECA-") ? "PRG-GEO-OP8" : "PRG-KEN-OP8", relationship: "governed by" }];
  if (["intake", "proposals", "reviews", "decisions"].includes(section)) shared.push({ collection: "calls", id: "CALL-KEN-OP8-01", relationship: "submitted under call version" });
  if (["intake", "proposals", "reviews", "grants", "monitoring", "results"].includes(section)) shared.push({ collection: "organizations", id: "ORG-KEN-001", relationship: "applicant / grantee" });
  if (section === "reviews") shared.push({ collection: "appointments", id: "APT-KEN-TAG-004", relationship: "review authority" }, { collection: "workflowRecords", id: "KEN-PRP-014", relationship: "frozen application" });
  if (section === "decisions") shared.push({ collection: "committees", id: "COM-KEN-NSC", relationship: "decision authority" }, { collection: "workflowRecords", id: "KEN-PRP-014", relationship: "application decided" });
  if (section === "grants") shared.push(
    { collection: "workflowRecords", id: "KEN-DEC-2026-08", relationship: "authorizing decision" },
    { collection: "workflowRecords", id: "UNDP-AGR-014", relationship: "agreement and assurance" },
    { collection: "workflowRecords", id: "KEN-MON-014", relationship: "monitoring evidence" },
    { collection: "workflowRecords", id: "KEN-RES-014", relationship: "reported results" }
  );
  if (section === "monitoring" || section === "results") shared.push({ collection: "workflowRecords", id: "KEN-GRT-014", relationship: "grant delivery" });
  if (section === "amr") shared.push({ collection: "reportingCycles", id: "CYC-AMR-2026", relationship: "resolved reporting cycle" }, { collection: "countryReports", id: "AMR-KEN-2026", relationship: "canonical country report" });
  return shared;
}

export function canonicalWorkflowLinks(record: WorkflowRecord, values: Record<string, WorkflowValue>): WorkflowRecordLink[] {
  if (record.section === "intake") {
    const retained = record.links.filter((link) => !["programmes", "calls", "organizations"].includes(link.collection));
    const references: WorkflowRecordLink[] = [];
    if (typeof values.programmeId === "string" && values.programmeId) references.push({ collection: "programmes", id: values.programmeId, relationship: "governed by" });
    if (typeof values.callId === "string" && values.callId) references.push({ collection: "calls", id: values.callId, relationship: "submitted under call version" });
    if (typeof values.organizationId === "string" && values.organizationId) references.push({ collection: "organizations", id: values.organizationId, relationship: "canonical proponent" });
    return [...retained, ...references];
  }
  if (record.section === "decisions") {
    const retained = record.links.filter((link) => !(link.collection === "committees" || (link.collection === "workflowRecords" && ["application decided", "locked review evidence"].includes(link.relationship))));
    const references: WorkflowRecordLink[] = [];
    if (typeof values.committeeId === "string" && values.committeeId) references.push({ collection: "committees", id: values.committeeId, relationship: "decision authority" });
    if (typeof values.applicationRecordId === "string" && values.applicationRecordId) references.push({ collection: "workflowRecords", id: values.applicationRecordId, relationship: "application decided" });
    return [...retained, ...references];
  }
  if (record.section === "reviews") {
    const retained = record.links.filter((link) => !(link.collection === "workflowRecords" && link.relationship === "frozen application")
      && !(link.collection === "appointments" && link.relationship === "review authority"));
    const references: WorkflowRecordLink[] = [];
    if (typeof values.applicationRecordId === "string" && values.applicationRecordId) {
      references.push({ collection: "workflowRecords", id: values.applicationRecordId, relationship: "frozen application" });
    }
    if (typeof values.reviewerAppointmentId === "string" && values.reviewerAppointmentId) {
      references.push({ collection: "appointments", id: values.reviewerAppointmentId, relationship: "review authority" });
    }
    return [...retained, ...references];
  }
  if (record.section === "monitoring" || record.section === "results") {
    const retained = record.links.filter((link) => !(link.collection === "workflowRecords" && link.relationship === "grant delivery")
      && !(record.section === "monitoring" && link.collection === "appointments" && link.relationship === "monitoring assignment"));
    const references: WorkflowRecordLink[] = [];
    if (typeof values.grantRecordId === "string" && values.grantRecordId) references.push({ collection: "workflowRecords", id: values.grantRecordId, relationship: "grant delivery" });
    if (record.section === "monitoring" && typeof values.assignedAppointmentId === "string" && values.assignedAppointmentId) {
      references.push({ collection: "appointments", id: values.assignedAppointmentId, relationship: "monitoring assignment" });
    }
    return [...retained, ...references];
  }
  if (record.section === "finance" || record.section === "safeguards") {
    const retained = record.links.filter((link) => !(link.collection === "workflowRecords" && link.relationship === "governed grant") && !(link.collection === "appointments" && ["resolution authority", "condition owner", "independent closure authority"].includes(link.relationship)));
    const references: WorkflowRecordLink[] = [];
    if (typeof values.grantRecordId === "string" && values.grantRecordId) references.push({ collection: "workflowRecords", id: values.grantRecordId, relationship: "governed grant" });
    if (record.section === "finance" && typeof values.resolvedByAppointmentId === "string" && values.resolvedByAppointmentId) references.push({ collection: "appointments", id: values.resolvedByAppointmentId, relationship: "resolution authority" });
    if (record.section === "safeguards" && typeof values.ownerAppointmentId === "string" && values.ownerAppointmentId) references.push({ collection: "appointments", id: values.ownerAppointmentId, relationship: "condition owner" });
    if (record.section === "safeguards" && typeof values.closureVerifiedByAppointmentId === "string" && values.closureVerifiedByAppointmentId) references.push({ collection: "appointments", id: values.closureVerifiedByAppointmentId, relationship: "independent closure authority" });
    return [...retained, ...references];
  }
  if (record.section === "agreements") {
    const retained = record.links.filter((link) => !(link.collection === "workflowRecords" && ["authorizing decision", "governed grant"].includes(link.relationship))
      && !(link.collection === "appointments" && link.relationship === "agreement signatory authority"));
    const references: WorkflowRecordLink[] = [];
    if (typeof values.grantRecordId === "string" && values.grantRecordId) references.push({ collection: "workflowRecords", id: values.grantRecordId, relationship: "governed grant" });
    if (typeof values.decisionReference === "string" && values.decisionReference) references.push({ collection: "workflowRecords", id: values.decisionReference, relationship: "authorizing decision" });
    if (typeof values.signatoryAppointmentId === "string" && values.signatoryAppointmentId) references.push({ collection: "appointments", id: values.signatoryAppointmentId, relationship: "agreement signatory authority" });
    return [...retained, ...references];
  }
  if (record.section !== "proposals") return record.links;
  const retained = record.links.filter((link) => !["programmes", "calls", "organizations", "people"].includes(link.collection)
    && !(link.collection === "workflowRecords" && link.relationship === "originating intake"));
  const references: WorkflowRecordLink[] = [];
  if (typeof values.intakeRecordId === "string" && values.intakeRecordId) references.push({ collection: "workflowRecords", id: values.intakeRecordId, relationship: "originating intake" });
  if (typeof values.programmeId === "string" && values.programmeId) references.push({ collection: "programmes", id: values.programmeId, relationship: "governed by" });
  if (typeof values.callId === "string" && values.callId) references.push({ collection: "calls", id: values.callId, relationship: "submitted under call version" });
  if (typeof values.organizationId === "string" && values.organizationId) references.push({ collection: "organizations", id: values.organizationId, relationship: "applicant" });
  if (typeof values.primaryContactPersonId === "string" && values.primaryContactPersonId) references.push({ collection: "people", id: values.primaryContactPersonId, relationship: "effective primary contact" });
  return [...retained, ...references];
}

/**
 * Project the terminal CPMT agreement assurance into its governed grant. The
 * grant stores only immutable identifiers/checksums needed by delivery gates;
 * the editable agreement facts continue to live in the assurance record.
 */
export function grantAgreementAssuranceProjection(grant: WorkflowRecord, agreement: WorkflowRecord) {
  const assuranceVersion = agreement.frozenVersions.at(-1);
  const values: Record<string, WorkflowValue> = {
    ...grant.values,
    agreementAssuranceRecordId: agreement.id,
    agreementAssuranceVersionId: assuranceVersion?.id || "",
    agreementAssuranceVersionChecksum: assuranceVersion?.checksum || "",
    agreementVersionId: String(agreement.values.agreementVersionId || ""),
    agreementVersionChecksum: String(agreement.values.agreementVersionChecksum || ""),
    signatoryAppointmentId: String(agreement.values.signatoryAppointmentId || ""),
    agreementStatus: String(agreement.values.signatureStatus || ""),
    agreementSignatureStatus: String(agreement.values.signatureStatus || ""),
    activationConditionsConfirmed: agreement.values.activationConfirmed === true,
    agreementDecisionVersionId: String(agreement.values.decisionVersionId || ""),
    agreementDecisionVersionChecksum: String(agreement.values.decisionVersionChecksum || "")
  };
  const links = [
    ...grant.links.filter((link) => !(link.collection === "workflowRecords" && ["agreement and assurance", "agreement assurance"].includes(link.relationship))),
    { collection: "workflowRecords", id: agreement.id, relationship: "agreement assurance" } as const
  ];
  return { values, links, assuranceVersion };
}

function checksum(value: unknown) {
  const canonical = (candidate: unknown): unknown => {
    if (Array.isArray(candidate)) return candidate.map(canonical);
    if (candidate && typeof candidate === "object") return Object.fromEntries(
      Object.entries(candidate as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nested]) => [key, canonical(nested)])
    );
    return candidate;
  };
  const input = JSON.stringify(canonical(value));
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) hash = Math.imul(hash ^ input.charCodeAt(index), 16777619);
  return `fnv1a:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

/** Stable fingerprint of the persisted record used as the base of a draft export. */
export function workflowRecordChecksum(record: WorkflowRecord) {
  return checksum(record);
}

/** Recalculate the governed payload fingerprint without trusting its stored checksum. */
export function workflowFrozenVersionChecksum(version: Pick<WorkflowFrozenVersion,
  "values" | "attachmentIds" | "links" | "documentVersionIds" | "documentLinkIds">) {
  return checksum({
    values: version.values,
    attachments: version.attachmentIds,
    links: version.links,
    documentVersionIds: [...(version.documentVersionIds || [])].sort(),
    documentLinkIds: [...(version.documentLinkIds || [])].sort()
  });
}

export function freezeWorkflowVersion(
  record: WorkflowRecord,
  role: OperationalRole,
  label: string,
  timestamp: string,
  authority: WorkflowFrozenVersion["authority"] = { userId: `demo-${role}`, appointmentIds: [], delegationIds: [] },
  documents: Pick<WorkflowFrozenVersion, "documentVersionIds" | "documentLinkIds"> = { documentVersionIds: [], documentLinkIds: [] }
): WorkflowFrozenVersion {
  const version = record.frozenVersions.length + 1;
  const documentVersionIds = [...new Set(documents.documentVersionIds)].sort();
  const documentLinkIds = [...new Set(documents.documentLinkIds)].sort();
  const governedPayload = {
    values: record.values,
    attachmentIds: record.attachments.map((item) => item.id),
    links: record.links,
    documentVersionIds,
    documentLinkIds
  };
  return {
    id: `${record.id}-V${version}`, version, label, checksum: workflowFrozenVersionChecksum(governedPayload),
    frozenAt: timestamp, frozenBy: role, title: record.title, summary: record.summary, values: { ...record.values },
    attachmentIds: governedPayload.attachmentIds, documentVersionIds,
    documentLinkIds, links: [...record.links], authority
  };
}

function referencedDocumentVersionIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(referencedDocumentVersionIds);
  if (value && typeof value === "object") return Object.values(value as Record<string, unknown>).flatMap(referencedDocumentVersionIds);
  if (typeof value !== "string") return [];
  const direct = value.match(/\bDV-[A-Za-z0-9-]+\b/g) || [];
  try { return [...direct, ...referencedDocumentVersionIds(JSON.parse(value))]; } catch { return direct; }
}

/** Exact canonical document versions and record links present at a workflow freeze boundary. */
export function workflowDocumentManifest(record: WorkflowRecord, operations: OperationalState) {
  const directLinks = operations.recordLinks.filter((link) => link.hostCollection === "workflowRecords" && link.hostId === record.id);
  const documentVersionIds = [...new Set([
    ...directLinks.map((link) => link.documentVersionId),
    ...referencedDocumentVersionIds(record.values)
  ])].filter((versionId) => Boolean(documentVersionById(operations, versionId)));
  return {
    documentVersionIds,
    // A value may cite a governed version without granting discovery of every
    // operational host that happens to cite the same binary. Only the direct
    // application links belong in the controlled submission manifest.
    documentLinkIds: directLinks.filter((link) => documentVersionIds.includes(link.documentVersionId)).map((link) => link.id)
  };
}

/** Resolve one unambiguous frozen application version assigned to the reviewer. */
export function reviewerAssignedApplicationVersionId(
  records: WorkflowRecord[],
  applicationRecordId: string,
  reviewerPersonId?: string,
  operations?: OperationalState
) {
  const versionIds = [...new Set(records.filter((candidate) => (
    candidate.section === "reviews"
    && candidate.assignedRoles.includes("reviewer")
    && candidate.values.applicationRecordId === applicationRecordId
    && (!reviewerPersonId || candidate.values.reviewerPersonId === reviewerPersonId)
    && (!operations || reviewerWorkflowAssignmentMatches(candidate, operations, reviewerPersonId))
  )).map((candidate) => String(candidate.values.applicationVersionId || "").trim()).filter(Boolean))];
  return versionIds.length === 1 ? versionIds[0] : undefined;
}

/**
 * Build the review-purpose operational projection from live assignments rather
 * than the demo appointment's seeded record list. Only identities, authority
 * evidence and exact frozen application versions needed by those assignments
 * survive the projection.
 */
export function reviewerAssignmentOperationalState(
  state: OperationalState,
  records: WorkflowRecord[],
  reviewerPersonId = authorizationContextForState(state, "reviewer").personId
): OperationalState {
  const assignments = records.filter((record) => reviewerWorkflowAssignmentMatches(record, state, reviewerPersonId));
  const assignedReviews = assignments.filter((record) => record.section === "reviews");
  const assignedApplications = assignedReviews.flatMap((review) => {
    const application = records.find((candidate) => candidate.id === review.values.applicationRecordId && candidate.section === "proposals");
    const frozen = application?.frozenVersions.find((version) => version.id === review.values.applicationVersionId);
    return application && frozen ? [{ application, frozen }] : [];
  });
  const workflowIds = new Set([
    ...assignments.map((record) => record.id),
    ...assignedApplications.map(({ application }) => application.id),
    ...assignments.map((record) => String(record.values.grantRecordId || "")).filter(Boolean)
  ]);
  const linkIds = new Set(assignedApplications.flatMap(({ frozen }) => frozen.documentLinkIds || []));
  const versionIds = new Set(assignedApplications.flatMap(({ frozen }) => frozen.documentVersionIds || []));
  const related: Record<WorkflowRecordLink["collection"], Set<string>> = {
    programmes: new Set(), calls: new Set(), organizations: new Set(), people: new Set(), appointments: new Set(),
    committees: new Set(), reportingCycles: new Set(), countryReports: new Set(), workflowRecords: workflowIds
  };
  assignments.forEach((record) => {
    if (record.scope.programmeId) related.programmes.add(record.scope.programmeId);
    ["reviewerAppointmentId", "assignedAppointmentId", "attestedByAppointmentId", "closureVerifiedByAppointmentId"]
      .map((key) => String(record.values[key] || "").trim()).filter(Boolean).forEach((id) => related.appointments.add(id));
    const conflictId = String(record.values.conflictRecordId || "").trim();
    if (conflictId) workflowIds.add(conflictId);
  });
  assignedApplications.forEach(({ frozen }) => frozen.links.forEach((link) => related[link.collection].add(link.id)));
  if (reviewerPersonId) related.people.add(reviewerPersonId);
  for (const appointmentId of related.appointments) {
    const appointment = state.appointments.find((item) => item.id === appointmentId);
    if (!appointment) continue;
    related.people.add(appointment.personId);
    if (appointment.evidenceVersionId) versionIds.add(appointment.evidenceVersionId);
  }
  const assignmentIds = new Set(assignments.map((record) => record.id));
  const assignmentProgrammeIds = new Set(assignments.map((record) => record.scope.programmeId).filter((value): value is string => Boolean(value)));
  const assignmentCommittees = state.committees.filter((item) => (
    item.status === "Active" && item.typeCode === "NSC" && assignmentProgrammeIds.has(item.programmeId)
  ));
  const assignmentDeclarations = state.conflictDeclarations.filter((item) => (
    item.personId === reviewerPersonId && assignmentIds.has(item.decisionRecordId)
  ));
  const conflictIds = new Set([
    ...assignments.map((record) => String(record.values.conflictRecordId || "").trim()).filter(Boolean),
    ...assignmentDeclarations.map((item) => item.id)
  ]);
  state.conflictDeclarations.filter((item) => conflictIds.has(item.id)).forEach((item) => {
    related.people.add(item.personId);
    if (item.appointmentId) related.appointments.add(item.appointmentId);
    if (item.evidenceVersionId) versionIds.add(item.evidenceVersionId);
  });
  for (const record of assignments) {
    ["evidenceVersionIds", "closureEvidenceVersionId"].forEach((key) => referencedDocumentVersionIds(record.values[key]).forEach((id) => versionIds.add(id)));
  }
  const documentIds = new Set(state.documents.filter((document) => document.versions.some((version) => versionIds.has(version.id))).map((document) => document.id));
  const additionalIds = [...new Set([
    ...workflowIds,
    ...Object.values(related).flatMap((ids) => [...ids]),
    ...conflictIds,
    ...versionIds,
    ...documentIds,
    ...linkIds
  ])];
  const projected = operationalSnapshotForRole(state, "reviewer", additionalIds);
  return {
    ...projected,
    programmes: projected.programmes.filter((item) => related.programmes.has(item.id)),
    calls: projected.calls.filter((item) => related.calls.has(item.id)),
    organizations: projected.organizations.filter((item) => related.organizations.has(item.id)),
    organizationRelationships: projected.organizationRelationships.filter((item) => related.organizations.has(item.organizationId) && related.organizations.has(item.relatedOrganizationId)),
    people: projected.people.filter((item) => related.people.has(item.id)),
    appointments: projected.appointments.filter((item) => related.appointments.has(item.id)),
    delegations: [], committees: assignmentCommittees, memberships: [],
    conflictDeclarations: projected.conflictDeclarations.filter((item) => conflictIds.has(item.id)),
    reportingCycles: [], countryReports: [], corrections: [], templates: [], organizationMergeManifests: [],
    documents: projected.documents.flatMap((document) => {
      const versions = document.versions.filter((version) => versionIds.has(version.id));
      return versions.length ? [{ ...document, versions }] : [];
    }),
    recordLinks: projected.recordLinks.filter((link) => linkIds.has(link.id) && versionIds.has(link.documentVersionId)),
    auditEvents: projected.auditEvents.filter((event) => additionalIds.includes(event.targetId)),
    idempotency: {}
  };
}

/** Reviewer document discovery is restricted to the exact assigned submission manifest. */
export function reviewerFrozenOperationalState(state: OperationalState, record: WorkflowRecord, assignedVersionId?: string): OperationalState {
  const frozen = record.section === "proposals" && assignedVersionId
    ? record.frozenVersions.find((version) => version.id === assignedVersionId)
    : undefined;
  if (!frozen) return { ...state, documents: [], recordLinks: [] };
  const allowedVersions = new Set(frozen.documentVersionIds || []);
  const allowedLinks = new Set(frozen.documentLinkIds || []);
  return {
    ...state,
    documents: state.documents.flatMap((document) => {
      const versions = document.versions.filter((version) => allowedVersions.has(version.id));
      return versions.length ? [{ ...document, versions }] : [];
    }),
    recordLinks: state.recordLinks.filter((link) => allowedLinks.has(link.id) && allowedVersions.has(link.documentVersionId))
  };
}

const REVIEWER_OWNED_REVIEW_FIELDS = new Set(["conflictStatus", "conflictRecordId", "criteriaScore", "evidenceAssessment", "recommendation"]);

export function reviewerOwnedReviewField(fieldKey: string) {
  return REVIEWER_OWNED_REVIEW_FIELDS.has(fieldKey);
}

export function reviewIndependenceIssues(record: WorkflowRecord, role: OperationalRole, values: Record<string, WorkflowValue>) {
  if (record.section !== "reviews" || role === "reviewer") return [];
  return [...REVIEWER_OWNED_REVIEW_FIELDS]
    .filter((fieldKey) => values[fieldKey] !== record.values[fieldKey])
    .map((fieldKey) => `Only the assigned reviewer may change ${fieldKey}.`);
}

const ATTESTED_MONITORING_FIELDS = new Set([
  "visitDate", "planVersion", "assignedAppointmentId", "participants", "consentStatus", "observations",
  "evidenceVersionIds", "attestedByAppointmentId", "attestedAt", "evidenceConfirmed"
]);

export function monitoringEvidenceFieldLocked(record: WorkflowRecord, fieldKey: string) {
  return record.section === "monitoring" && record.stageIndex >= 1 && ATTESTED_MONITORING_FIELDS.has(fieldKey);
}

export function monitoringEvidenceMutationIssues(record: WorkflowRecord, values: Record<string, WorkflowValue>) {
  if (record.section !== "monitoring" || record.stageIndex < 1) return [];
  return [...ATTESTED_MONITORING_FIELDS]
    .filter((fieldKey) => values[fieldKey] !== record.values[fieldKey])
    .map((fieldKey) => `Attested monitoring evidence is immutable; create a correction to change ${fieldKey}.`);
}

/**
 * Enforce field-level segregation after a governed handoff. This is evaluated
 * by both persistence implementations so a crafted PATCH cannot modify a
 * prior actor's evidence even when the caller owns the current stage.
 */
export function workflowRecordMutationIssues(
  record: WorkflowRecord,
  role: OperationalRole,
  patch: Pick<WorkflowRecord, "title" | "summary" | "values">
) {
  const issues: string[] = [];
  if (record.section === "grants" && role === "cpmt") {
    if (patch.title !== record.title || patch.summary !== record.summary
      || Object.keys({ ...record.values, ...patch.values }).some((key) => patch.values[key] !== record.values[key])) {
      issues.push("CPMT assurance authority may record an explicit grant-state disposition, but cannot rewrite country-owned grant delivery content.");
    }
  }
  if (record.section === "decisions" && patch.values.decisionEvidenceSnapshot !== record.values.decisionEvidenceSnapshot) {
    issues.push("The frozen decision-source snapshot is system managed and cannot be changed directly.");
  }
  if (!canEditWorkflowHeader(record.section, record.stageIndex, role)) {
    if (patch.title !== record.title) issues.push("The governed record title is immutable after package handoff.");
    if (patch.summary !== record.summary) issues.push("The governed queue summary is immutable after package handoff.");
  }
  const definition = WORKFLOW_DEFINITIONS[record.section];
  for (const definitionField of definition.fields) {
    const currentValue = record.values[definitionField.key];
    const nextValue = patch.values[definitionField.key];
    const equivalentEmptySystemValue = definitionField.systemManaged
      && (currentValue === undefined || currentValue === "")
      && (nextValue === undefined || nextValue === "");
    if (nextValue === currentValue || equivalentEmptySystemValue) continue;
    if (!canEditWorkflowField(record.section, record.stageIndex, role, definitionField.key)) {
      issues.push(`${definitionField.label} is owned by another governed step and cannot be changed at this stage.`);
    }
  }
  return issues;
}

export type DecisionEvidencePackage = {
  application?: { recordId: string; scope: WorkflowRecord["scope"]; version: WorkflowFrozenVersion };
  reviews: Array<{ recordId: string; scope: WorkflowRecord["scope"]; stageIndex: number; links: WorkflowRecordLink[]; version: WorkflowFrozenVersion }>;
  issues: string[];
};

type DecisionEvidenceSnapshot = {
  schemaVersion: 1;
  application: NonNullable<DecisionEvidencePackage["application"]>;
  reviews: DecisionEvidencePackage["reviews"];
};

function sameWorkflowScope(left: WorkflowRecord["scope"], right: WorkflowRecord["scope"]) {
  return (!left.countryCode || !right.countryCode || left.countryCode === right.countryCode)
    && (!left.programmeId || !right.programmeId || left.programmeId === right.programmeId)
    && (!left.agencyId || !right.agencyId || left.agencyId === right.agencyId);
}

/** Resolve only the immutable sources explicitly cited by a decision package. */
export function decisionEvidencePackage(decision: WorkflowRecord, records: WorkflowRecord[]): DecisionEvidencePackage {
  if (decision.section !== "decisions") return { reviews: [], issues: ["Only a decision record has a decision evidence package."] };
  const issues: string[] = [];
  const applicationRecordId = String(decision.values.applicationRecordId || "").trim();
  const applicationVersionId = String(decision.values.applicationVersionId || "").trim();
  const applicationRecord = records.find((item) => item.id === applicationRecordId && item.section === "proposals");
  const applicationVersion = applicationRecord?.frozenVersions.find((item) => item.id === applicationVersionId);
  if (!applicationRecord || !applicationVersion || !sameWorkflowScope(decision.scope, applicationRecord.scope)) {
    issues.push("The cited application does not resolve to an immutable frozen version in this decision scope.");
  } else if (applicationVersion.checksum !== workflowFrozenVersionChecksum(applicationVersion)) {
    issues.push("The cited frozen application payload does not match its stored checksum.");
  } else if (applicationVersion.checksum !== String(decision.values.applicationVersionChecksum || "")) {
    issues.push("The cited application checksum does not match its frozen version.");
  }
  const reviewVersionIds = [...new Set(String(decision.values.reviewEvidenceVersionIds || "").split(/[\s,;]+/).filter(Boolean))];
  const reviews = reviewVersionIds.flatMap((versionId) => {
    const reviewRecord = records.find((item) => item.section === "reviews" && item.frozenVersions.some((version) => version.id === versionId));
    const version = reviewRecord?.frozenVersions.find((item) => item.id === versionId);
    if (!reviewRecord || !version || !sameWorkflowScope(decision.scope, reviewRecord.scope)) {
      issues.push(`The cited locked review version ${versionId} is unavailable in this decision scope.`);
      return [];
    }
    if (version.checksum !== workflowFrozenVersionChecksum(version)) {
      issues.push(`The cited locked review version ${versionId} does not match its stored checksum.`);
      return [];
    }
    return [{ recordId: reviewRecord.id, scope: reviewRecord.scope, stageIndex: reviewRecord.stageIndex, links: reviewRecord.links, version }];
  });
  const live: DecisionEvidencePackage = {
    application: applicationRecord && applicationVersion && sameWorkflowScope(decision.scope, applicationRecord.scope)
      ? { recordId: applicationRecord.id, scope: applicationRecord.scope, version: applicationVersion }
      : undefined,
    reviews,
    issues: [...new Set(issues)]
  };
  if (!live.issues.length) return live;
  const rawSnapshot = decision.values.decisionEvidenceSnapshot;
  if (typeof rawSnapshot !== "string" || !rawSnapshot.trim()) return live;
  try {
    const parsed = JSON.parse(rawSnapshot) as Partial<DecisionEvidenceSnapshot>;
    if (parsed.schemaVersion !== 1 || !parsed.application || !Array.isArray(parsed.reviews)) return live;
    const snapshotApplication = parsed.application;
    const snapshot: DecisionEvidencePackage = { application: snapshotApplication, reviews: parsed.reviews, issues: [] };
    if (snapshotApplication.recordId !== applicationRecordId || snapshotApplication.version.id !== applicationVersionId
      || snapshotApplication.version.checksum !== String(decision.values.applicationVersionChecksum || "")
      || !sameWorkflowScope(decision.scope, snapshotApplication.scope)
      || snapshotApplication.version.checksum !== workflowFrozenVersionChecksum(snapshotApplication.version)) {
      snapshot.issues.push("The governed decision-source snapshot does not match the cited frozen application.");
    }
    const citedReviews = [...reviewVersionIds].sort();
    const snapshotReviews = snapshot.reviews.map((item) => item?.version?.id).filter(Boolean).sort();
    if (citedReviews.length !== snapshotReviews.length || citedReviews.some((id, index) => id !== snapshotReviews[index])) {
      snapshot.issues.push("The governed decision-source snapshot does not match the cited locked reviews.");
    }
    snapshot.reviews.forEach((item) => {
      if (!item?.recordId || !item.version || !sameWorkflowScope(decision.scope, item.scope)
        || item.version.checksum !== workflowFrozenVersionChecksum(item.version)) {
        snapshot.issues.push(`The governed locked-review snapshot ${item?.version?.id || "(missing)"} failed integrity validation.`);
      }
    });
    return { ...snapshot, issues: [...new Set(snapshot.issues)] };
  } catch {
    return { ...live, issues: [...new Set([...live.issues, "The governed decision-source snapshot is unreadable."])] };
  }
}

/** Serialize the exact source versions at the NC→NSC boundary. */
export function decisionEvidenceSnapshotValue(decision: WorkflowRecord, records: WorkflowRecord[]) {
  const evidence = decisionEvidencePackage({ ...decision, values: { ...decision.values, decisionEvidenceSnapshot: "" } }, records);
  const applicationId = String(decision.values.applicationRecordId || "").trim();
  if (evidence.issues.length || !evidence.application || evidence.reviews.some((review) => (
    review.stageIndex !== WORKFLOW_DEFINITIONS.reviews.stages.length - 1
    || !review.links.some((link) => link.collection === "workflowRecords" && link.id === applicationId && link.relationship === "frozen application")
  ))) return "";
  const snapshot: DecisionEvidenceSnapshot = { schemaVersion: 1, application: evidence.application, reviews: evidence.reviews };
  return JSON.stringify(snapshot);
}

export function workflowRecordForRoleView(record: WorkflowRecord, role: OperationalRole, assignedVersionId?: string): WorkflowRecord {
  const controlledRead = record.section === "proposals" && ["reviewer", "cpmt"].includes(role);
  const frozen = role === "reviewer"
    ? record.frozenVersions.find((version) => version.id === assignedVersionId)
    : role === "cpmt" && record.section === "proposals" ? record.frozenVersions.at(-1) : undefined;
  return frozen ? {
    ...record,
    version: frozen.version,
    updatedAt: frozen.frozenAt,
    title: frozen.title,
    summary: frozen.summary,
    values: { ...frozen.values },
    links: [...frozen.links],
    attachments: record.attachments.filter((attachment) => frozen.attachmentIds.includes(attachment.id)),
    frozenVersions: [{ ...frozen, documentVersionIds: [...(frozen.documentVersionIds || [])], documentLinkIds: [...(frozen.documentLinkIds || [])] }],
    history: record.history.filter((event) => event.at <= frozen.frozenAt),
    notes: record.notes.filter((note) => note.createdAt <= frozen.frozenAt)
  } : controlledRead ? {
    ...record,
    title: "Application awaiting controlled submission",
    summary: "Draft contents are hidden until a governed submission version is frozen.",
    values: {}, links: record.links.filter((link) => link.collection === "programmes"), attachments: [], frozenVersions: []
  } : record;
}
