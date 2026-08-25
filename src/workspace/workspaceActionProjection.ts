import type { Role } from "../auth/roles";
import {
  allowedGmsTransitions, gmsSnapshotForRole, type GmsCollection, type GmsRecord, type GmsState
} from "../gms/gmsData";
import { GMS_WORKSPACE_REGISTRY } from "../gms/gmsRegistry";
import {
  CORRECTION_TRANSITIONS, authorizationContextForState, canFreezeCountryReport, canMutateCollection,
  canPerformMembershipAction, canTransitionOperationalRecord, operationalSnapshotForRole, organizationQuality,
  scopeAllows, type CountryProgramme, type CountryReport, type CorrectionRequest,
  type OperationalState
} from "../operations/operationalData";
import {
  canEditWorkflowRecord, isGenericWorkflowSection, workflowContentLocked, WORKFLOW_DEFINITIONS
} from "./workflowDefinitions";
import { operationalRoleForAccount } from "./operationalRoles";
import {
  reviewerAssignedApplicationVersionId, workflowRecordForRoleView, type SupportCase, type WorkflowRecord
} from "./workflowModel";
import { workspaceEntitlementIdsForRole, type WorkspaceDestinationId } from "./workspaceConfig";

export type WorkspaceActionSource = "workflow" | "operations" | "gms";

/**
 * A read-only projection over the three canonical stores. It intentionally
 * keeps source identities separate, so the workspace queue cannot become a
 * fourth writable workflow model.
 */
export type WorkspaceActionItem = {
  key: string;
  source: WorkspaceActionSource;
  id: string;
  section: WorkspaceDestinationId;
  title: string;
  summary: string;
  status: string;
  href: string;
  updatedAt: string;
  actionable: boolean;
  complete: boolean;
};

export type WorkspaceActionProjectionInput = {
  role: Exclude<Role, "public">;
  workflowRecords: WorkflowRecord[];
  supportCases: SupportCase[];
  operations: OperationalState;
  gms: GmsState;
};

function workflowItems(input: WorkspaceActionProjectionInput, entitled: ReadonlySet<string>): WorkspaceActionItem[] {
  const operatingRole = operationalRoleForAccount(input.role);
  if (!operatingRole) return [];
  const context = authorizationContextForState(input.operations, input.role);
  return input.workflowRecords.flatMap((record) => {
    if (!isGenericWorkflowSection(record.section) || !entitled.has(record.section)) return [];
    if (!record.assignedRoles.includes(operatingRole) || !scopeAllows(context, record)) return [];
    const assignedVersionId = operatingRole === "reviewer" && record.section === "proposals"
      ? reviewerAssignedApplicationVersionId(input.workflowRecords, record.id, context.personId)
      : undefined;
    const visible = workflowRecordForRoleView(record, operatingRole, assignedVersionId);
    const definition = WORKFLOW_DEFINITIONS[record.section];
    const complete = record.stageIndex === definition.stages.length - 1;
    return [{
      key: `workflow:${record.id}`,
      source: "workflow" as const,
      id: record.id,
      section: record.section,
      title: visible.title,
      summary: assignedVersionId ? `${visible.summary} · ${assignedVersionId}` : visible.summary,
      status: assignedVersionId ? `Assigned frozen version ${assignedVersionId}` : definition.stages[record.stageIndex] || "Unknown stage",
      href: `/workspace/${record.section}/${encodeURIComponent(record.id)}`,
      updatedAt: visible.updatedAt,
      actionable: canEditWorkflowRecord(record.section, record.stageIndex, operatingRole)
        && !workflowContentLocked(record.section, record.stageIndex),
      complete
    }];
  });
}

function supportItems(input: WorkspaceActionProjectionInput, entitled: ReadonlySet<string>): WorkspaceActionItem[] {
  const operatingRole = operationalRoleForAccount(input.role);
  if (!operatingRole || !entitled.has("support")) return [];
  return input.supportCases.filter((item) => item.requesterRole === operatingRole).map((item): WorkspaceActionItem => ({
    key: `workflow:${item.id}`,
    source: "workflow",
    id: item.id,
    section: "support",
    title: item.subject,
    summary: `${item.category} · requester-owned support case`,
    status: item.status,
    href: `/workspace/support/${encodeURIComponent(item.id)}`,
    updatedAt: item.updatedAt,
    actionable: item.status !== "Resolved",
    complete: item.status === "Resolved"
  }));
}

function programmeActionable(role: Role, programme: CountryProgramme) {
  if (["programme-assistant", "national-coordinator"].includes(role)) {
    return programme.status === "Preparing strategy" || ["Draft", "In review"].includes(programme.strategy.status);
  }
  if (role === "cpmt") {
    return programme.strategy.status === "In review" || programme.assurance.status !== "Confirmed";
  }
  return false;
}

function programmeComplete(programme: CountryProgramme) {
  return programme.status === "Active" && programme.strategy.status === "Approved" && programme.assurance.status === "Confirmed";
}

function reportActionable(state: OperationalState, role: Role, report: CountryReport) {
  const context = authorizationContextForState(state, role);
  if (canFreezeCountryReport(role, report.status, context)) return true;
  if (["Country endorsed", "CPMT validated", "Returned", "Locked", "Superseded"].some((status) => (
    (status !== "Country endorsed" || Boolean(report.snapshot))
    && canTransitionOperationalRecord(role, "countryReports", report.status, status, undefined, context)
  ))) return true;
  return role === "cpmt" && report.status === "Locked"
    && new Set(report.outputVersions.map((output) => output.format)).size < 4;
}

function reportComplete(report: CountryReport) {
  return report.status === "Superseded" || (report.status === "Locked"
    && new Set(report.outputVersions.map((output) => output.format)).size >= 4);
}

function correctionActionable(state: OperationalState, role: Role, correction: CorrectionRequest) {
  const context = authorizationContextForState(state, role);
  return Object.values(CORRECTION_TRANSITIONS).flat().some((status) => canTransitionOperationalRecord(
    role, "corrections", correction.status, status, correction.requester, context
  ));
}

function endingWithin(endDate: string | undefined, days: number) {
  if (!endDate) return false;
  const end = Date.parse(`${endDate}T23:59:59.999Z`);
  const now = Date.now();
  return Number.isFinite(end) && end <= now + days * 86_400_000;
}

function masterDataItems(input: WorkspaceActionProjectionInput, state: OperationalState, entitled: ReadonlySet<string>): WorkspaceActionItem[] {
  const organizations = entitled.has("organizations") ? state.organizations.flatMap((organization): WorkspaceActionItem[] => {
    const issues = organizationQuality(state, organization.id);
    if (!issues.length) return [];
    return [{
      key: `operations:${organization.id}`, source: "operations", id: organization.id, section: "organizations",
      title: organization.displayName, summary: issues.map((issue) => issue.label).join(" · "), status: "Identity or eligibility action",
      href: issues[0].href, updatedAt: organization.updatedAt,
      actionable: canMutateCollection(input.role, "organizations", "update"), complete: false
    }];
  }) : [];

  const people = entitled.has("people") ? state.people.flatMap((person): WorkspaceActionItem[] => {
    const appointments = state.appointments.filter((appointment) => appointment.personId === person.id);
    const pending = appointments.filter((appointment) => appointment.status === "Pending approval" && !appointment.approved);
    const evidenceGaps = appointments.filter((appointment) => ["Pending approval", "Active"].includes(appointment.status) && !appointment.evidenceVersionId);
    const ending = appointments.filter((appointment) => appointment.status === "Active" && endingWithin(appointment.endDate, 90));
    const issueCount = new Set([...pending, ...evidenceGaps, ...ending].map((appointment) => appointment.id)).size;
    if (!issueCount) return [];
    const canApprove = input.role === "platform-admin" && pending.length > 0;
    const canPrepare = canMutateCollection(input.role, "appointments", "create");
    return [{
      key: `operations:${person.id}`, source: "operations", id: person.id, section: "people", title: person.preferredName,
      summary: `${pending.length} pending approval · ${evidenceGaps.length} evidence gap(s) · ${ending.length} term(s) ending within 90 days`,
      status: "Appointment action", href: `/workspace/people/${encodeURIComponent(person.id)}?tab=appointments`, updatedAt: person.updatedAt,
      actionable: canApprove || canPrepare, complete: false
    }];
  }) : [];

  const committees = entitled.has("committees") ? state.committees.flatMap((committee): WorkspaceActionItem[] => {
    const memberships = state.memberships.filter((membership) => membership.committeeId === committee.id);
    const draftMemberships = memberships.filter((membership) => membership.status === "Draft");
    const evidenceGaps = memberships.filter((membership) => ["Draft", "Active"].includes(membership.status) && !membership.evidenceVersionId);
    const ending = memberships.filter((membership) => membership.status === "Active" && endingWithin(membership.endDate, 90));
    const draftCommittee = committee.status === "Draft";
    if (!draftCommittee && !draftMemberships.length && !evidenceGaps.length && !ending.length) return [];
    const canActOnDraft = draftMemberships.some((membership) => canPerformMembershipAction(input.role, membership.status, "activate"));
    const canPrepare = canMutateCollection(input.role, "memberships", "create") || canMutateCollection(input.role, "committees", "update");
    return [{
      key: `operations:${committee.id}`, source: "operations", id: committee.id, section: "committees", title: committee.name,
      summary: `${draftMemberships.length} draft membership(s) · ${evidenceGaps.length} evidence gap(s) · ${ending.length} term(s) ending within 90 days`,
      status: draftCommittee ? "Draft committee governance" : "Roster action",
      href: `/workspace/committees/${encodeURIComponent(committee.id)}?tab=${draftCommittee ? "mandate" : "terms"}`, updatedAt: committee.updatedAt,
      actionable: canActOnDraft || canPrepare, complete: false
    }];
  }) : [];

  return [...organizations, ...people, ...committees];
}

function operationalItems(input: WorkspaceActionProjectionInput, entitled: ReadonlySet<string>): WorkspaceActionItem[] {
  const state = operationalSnapshotForRole(input.operations, input.role);
  const programmes = entitled.has("programmes") ? state.programmes.map((programme): WorkspaceActionItem => ({
    key: `operations:${programme.id}`,
    source: "operations",
    id: programme.id,
    section: "programmes",
    title: `${programme.countryName} ${programme.gefPhase} Country Programme`,
    summary: `${programme.strategy.status} strategy · ${programme.assurance.status} UNDP assurance`,
    status: programme.status,
    href: `/workspace/programmes/${encodeURIComponent(programme.id)}`,
    updatedAt: programme.updatedAt,
    actionable: programmeActionable(input.role, programme),
    complete: programmeComplete(programme)
  })) : [];
  const reports = entitled.has("amr") ? state.countryReports.map((report): WorkspaceActionItem => ({
    key: `operations:${report.id}`,
    source: "operations",
    id: report.id,
    section: "amr",
    title: `${state.programmes.find((programme) => programme.id === report.programmeId)?.countryName || report.programmeId} AMR ${report.reportingYear}`,
    summary: report.snapshot
      ? `${report.snapshot.projectCount} projects in snapshot ${report.snapshot.id}`
      : `${report.candidateEvaluation.candidateProjectIds.length} candidate projects · snapshot pending`,
    status: report.status,
    href: `/workspace/amr/${encodeURIComponent(report.id)}`,
    updatedAt: report.updatedAt,
    actionable: reportActionable(input.operations, input.role, report),
    complete: reportComplete(report)
  })) : [];
  const corrections = entitled.has("corrections") ? state.corrections.map((correction): WorkspaceActionItem => ({
    key: `operations:${correction.id}`,
    source: "operations",
    id: correction.id,
    section: "corrections",
    title: `${correction.code} · ${correction.fieldName}`,
    summary: `${correction.workflowClass} · ${correction.targetCollection}/${correction.targetId}`,
    status: correction.status,
    href: `/workspace/corrections/${encodeURIComponent(correction.id)}`,
    updatedAt: correction.updatedAt,
    actionable: correctionActionable(input.operations, input.role, correction),
    complete: ["Reconciled", "Rejected", "Withdrawn"].includes(correction.status)
  })) : [];
  return [...programmes, ...reports, ...corrections, ...masterDataItems(input, state, entitled)];
}

function gmsItems(input: WorkspaceActionProjectionInput, entitled: ReadonlySet<string>): WorkspaceActionItem[] {
  const state = gmsSnapshotForRole(input.gms, input.operations, input.role);
  return GMS_WORKSPACE_REGISTRY.flatMap((config) => {
    if (!entitled.has(config.section) || !config.roles.some((role) => role === input.role)) return [];
    const records = state[config.collection] as GmsRecord[];
    return records.map((record): WorkspaceActionItem => ({
      key: `gms:${record.id}`,
      source: "gms",
      id: record.id,
      section: config.section,
      title: `${record.code} · ${config.title}`,
      summary: `${config.recordLabel} · version ${record.version}`,
      status: record.status,
      href: `/workspace/${config.section}/${encodeURIComponent(record.id)}`,
      updatedAt: record.updatedAt,
      actionable: allowedGmsTransitions(input.role, config.collection as GmsCollection, record.status).length > 0,
      complete: (config.terminalStates as readonly string[]).includes(record.status)
    }));
  });
}

export function projectWorkspaceActions(input: WorkspaceActionProjectionInput): WorkspaceActionItem[] {
  const entitled = new Set(workspaceEntitlementIdsForRole(input.role));
  return [
    ...workflowItems(input, entitled),
    ...supportItems(input, entitled),
    ...operationalItems(input, entitled),
    ...gmsItems(input, entitled)
  ].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.key.localeCompare(right.key));
}
