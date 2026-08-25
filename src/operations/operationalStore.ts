import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Role } from "../auth/roles";
import {
  allowedTransition, authorizationContextForState, calculateAmrSnapshot, canAdjustCountryReport, canFreezeCountryReport, canMutateCollection, committeeMaintenanceIssues,
  correctionFieldPolicy,
  canTransitionOperationalRecord, countryReportNotificationRecipients, countryReportPreparationMutationIssues, governedEvidenceIssues, initialOperationalState,
  migrateOperationalState, programmeMaintenanceIssues, programmeReadiness, programmeStatusTransitionIssues, reportingCycleAssignmentReadiness, representativeExampleIssues, scopeAllows, structuredOperationalPatchIssues, type CorrectionRequest, type CountryReport, type OperationalAuditEvent,
  type OperationalState, type RecordCollection, type RecordEnvelope, type ReportingCycle, validateOperationalPatch
} from "./operationalData";
import { amrResultSourceLineageIssues, mergeAmrResultSources, resolveAmrResultSources } from "./amrResultLineage";
import type { WorkflowRecord } from "../workspace/workflowModel";
import { seededWorkflowRecords } from "../workspace/workflowFixtures";

export type OperationalActionResult<T = unknown> = { ok: true; value?: T } | { ok: false; errors: string[]; conflict?: boolean };
export type OperationalSyncState = {
  status: "idle" | "loading" | "connected" | "offline" | "error" | "conflict";
  message: string;
  lastSyncedAt?: string;
};

type MutableCollection = Exclude<RecordCollection, "recordLinks" | "auditEvents">;
type MutableRecord = OperationalState[MutableCollection][number];
type OperationalStore = OperationalState & {
  syncState: OperationalSyncState;
  setSyncState: (syncState: OperationalSyncState) => void;
  replaceSnapshot: (snapshot: OperationalState) => void;
  updateRecord: (role: Role, collection: MutableCollection, id: string, expectedVersion: number, patch: Record<string, unknown>, reason: string) => OperationalActionResult<RecordEnvelope>;
  transitionRecord: (role: Role, collection: "reportingCycles" | "countryReports" | "corrections", id: string, expectedVersion: number, status: string, reason: string, idempotencyKey?: string) => OperationalActionResult<RecordEnvelope>;
  syncCountryReportSources: (role: Role, id: string, expectedVersion: number, resultVersionIds: string[], workflowRecords: WorkflowRecord[], idempotencyKey: string) => OperationalActionResult<CountryReport>;
  freezeCountryReport: (role: Role, id: string, expectedVersion: number, idempotencyKey: string, workflowRecords?: WorkflowRecord[]) => OperationalActionResult<CountryReport>;
  resetOperations: () => void;
};

function uid(prefix: string) {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`.toUpperCase();
}

function now() {
  return new Date().toISOString();
}

function collectionRecords(state: OperationalState, collection: MutableCollection) {
  return state[collection] as MutableRecord[];
}

function audit(state: OperationalState, role: Role, collection: MutableCollection, before: RecordEnvelope, after: RecordEnvelope, reason: string, action: string): OperationalAuditEvent {
  const context = authorizationContextForState(state, role);
  return {
    id: uid("AUD"), actor: context.userId, actorPersonId: context.personId, linkedUserAccountId: context.userId, actorRole: role,
    appointmentId: context.appointmentIds[0], appointmentIds: context.appointmentIds, delegationIds: context.delegationIds || [], authoritySnapshot: context.authority || [], scope: after.scope,
    action, targetCollection: collection, targetId: after.id, beforeVersion: before.version, afterVersion: after.version,
    reason, correlationId: uid("CORR"), at: now()
  };
}

function replaceInCollection(state: OperationalState, collection: MutableCollection, record: MutableRecord) {
  return collectionRecords(state, collection).map((item) => item.id === record.id ? record : item);
}

export const useOperationalStore = create<OperationalStore>()(persist((set, get) => ({
  ...initialOperationalState(),
  syncState: { status: "idle", message: "Waiting to load the authorized operational assignment." },
  setSyncState: (syncState) => set({ syncState }),
  replaceSnapshot: (snapshot) => set(migrateOperationalState(snapshot)),
  updateRecord: (role, collection, id, expectedVersion, patch, reason) => {
    const state = get();
    const record = collectionRecords(state, collection).find((item) => item.id === id);
    const context = authorizationContextForState(state, role);
    if (!record || !scopeAllows(context, record)) return { ok: false, errors: ["Record not found in the active assignment."] };
    if (!canMutateCollection(role, collection, "update")) return { ok: false, errors: ["The active appointment cannot update this record."] };
    if (record.version !== expectedVersion) return { ok: false, conflict: true, errors: [`This record changed from version ${expectedVersion} to ${record.version}. Reload and compare before saving.`] };
    if (collection === "programmes") {
      const authorizationIssues = programmeMaintenanceIssues(role, patch);
      if (authorizationIssues.length) return { ok: false, errors: authorizationIssues };
      const statusIssues = programmeStatusTransitionIssues(record.status, patch.status);
      if (statusIssues.length) return { ok: false, errors: statusIssues };
      if (patch.status === "Active" && record.status !== "Active") {
        const prospective = {
          ...state,
          programmes: state.programmes.map((item) => item.id === record.id ? { ...item, status: "Active" as const } : item)
        };
        const readiness = programmeReadiness(prospective, record.id);
        if (!readiness.ready) return { ok: false, errors: ["Country programme activation prerequisites are unresolved.", ...readiness.blockers] };
      }
    }
    if (collection === "committees") {
      const authorizationIssues = committeeMaintenanceIssues(role, record.status, patch);
      if (authorizationIssues.length) return { ok: false, errors: authorizationIssues };
    }
    if (collection === "countryReports") {
      const preparationIssues = countryReportPreparationMutationIssues(role, record as CountryReport, patch, context);
      if (preparationIssues.length) return { ok: false, errors: preparationIssues };
    }
    const validationErrors = validateOperationalPatch(collection, record, patch);
    if (validationErrors.length) return { ok: false, errors: validationErrors };
    if (["organizations", "organizationRelationships", "people", "conflictDeclarations"].includes(collection)) {
      const structureIssues = structuredOperationalPatchIssues(
        state,
        role,
        collection as "organizations" | "organizationRelationships" | "people" | "conflictDeclarations",
        record,
        patch
      );
      if (structureIssues.length) return { ok: false, errors: structureIssues };
    }
    if (collection === "countryReports" && Array.isArray(patch.representativeExampleDetails)) {
      const report = record as CountryReport;
      const exampleIssues = representativeExampleIssues(
        state,
        role,
        report,
        patch.representativeExampleDetails,
        Object.prototype.hasOwnProperty.call(patch, "representativeExamples") ? patch.representativeExamples : undefined
      );
      if (exampleIssues.length) return { ok: false, errors: exampleIssues };
    }
    if (collection === "people" && ["Inactive", "Restricted"].includes(String(patch.status || ""))) {
      const activeAppointments = state.appointments.filter((appointment) => appointment.personId === record.id && appointment.status === "Active");
      if (activeAppointments.length) return { ok: false, errors: [`End or revoke ${activeAppointments.length} active appointment(s) before deactivating this person.`] };
    }
    if (collection === "committees" && ["Inactive", "Superseded"].includes(String(patch.status || ""))) {
      const activeMemberships = state.memberships.filter((membership) => membership.committeeId === record.id && membership.status === "Active");
      if (activeMemberships.length) return { ok: false, errors: [`End ${activeMemberships.length} active membership(s) before deactivating this committee.`] };
    }
    const timestamp = now();
    let updated = { ...record, ...patch, id: record.id, code: record.code, scope: record.scope, source: record.source, version: record.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableRecord;
    if (collection === "countryReports" && Array.isArray(patch.representativeExampleDetails)) {
      updated = {
        ...updated,
        representativeExamples: patch.representativeExampleDetails.map((value) => String(value && typeof value === "object" ? (value as Record<string, unknown>).projectId || "" : "")).filter(Boolean)
      } as MutableRecord;
    }
    if (collection === "countryReports" && (record as CountryReport).snapshot && Object.keys(patch).some((field) => ["narratives", "representativeExamples", "representativeExampleDetails"].includes(field))) {
      const report = updated as CountryReport;
      const previous = record as CountryReport;
      updated = {
        ...report,
        status: previous.status === "Aggregated" ? "Projects selected" : previous.status,
        snapshotHistory: [...(previous.snapshotHistory || []), previous.snapshot!],
        snapshot: undefined,
        endorsement: undefined,
        validation: undefined,
        outputVersions: []
      } as MutableRecord;
    }
    if (collection === "conflictDeclarations" && ["Resolved", "Withdrawn"].includes(String(patch.status || ""))) {
      updated = { ...updated, resolvedAt: timestamp, resolvedBy: context.userId } as MutableRecord;
    }
    if (collection === "organizations" && typeof patch.status === "string" && patch.status !== record.status) {
      const organization = record as OperationalState["organizations"][number];
      updated = { ...updated, statusHistory: [...organization.statusHistory, { status: patch.status as OperationalState["organizations"][number]["statusHistory"][number]["status"], effectiveAt: timestamp, reason, actor: context.userId }] } as MutableRecord;
    }
    if (collection === "reportingCycles" && Object.keys(patch).length) {
      updated = { ...updated, approvals: [] } as MutableRecord;
    }
    set({ [collection]: replaceInCollection(state, collection, updated), auditEvents: [...state.auditEvents, audit(state, role, collection, record, updated, reason, `${collection}.update`)] } as Partial<OperationalStore>);
    return { ok: true, value: updated };
  },
  transitionRecord: (role, collection, id, expectedVersion, status, reason, idempotencyKey) => {
    const state = get();
    if (idempotencyKey && state.idempotency[idempotencyKey]) {
      const replay = state.idempotency[idempotencyKey];
      if (replay.resultId !== id) return { ok: false, conflict: true, errors: ["The idempotency key is already bound to a different record."] };
      const existing = state[collection].find((item) => item.id === id);
      return existing ? { ok: true, value: existing } : { ok: false, errors: ["The idempotent result is no longer available."] };
    }
    const record = collectionRecords(state, collection).find((item) => item.id === id);
    const context = authorizationContextForState(state, role);
    if (!record || !scopeAllows(context, record)) return { ok: false, errors: ["Record not found in the active assignment."] };
    if (!canMutateCollection(role, collection, "transition") || !canTransitionOperationalRecord(role, collection, record.status, status, collection === "corrections" ? (record as CorrectionRequest).requester : undefined, context)) return { ok: false, errors: ["The active appointment cannot perform this transition."] };
    if (record.version !== expectedVersion) return { ok: false, conflict: true, errors: [`Expected version ${expectedVersion}; current version is ${record.version}.`] };
    if (!reason.trim()) return { ok: false, errors: ["A transition reason is required."] };
    if (!allowedTransition(collection, record.status, status)) return { ok: false, errors: [`${record.status} cannot transition to ${status}.`] };
    if (collection === "corrections" && status === "Authorized") {
      const correction = record as CorrectionRequest;
      if (correction.requester === context.personId || correction.requester === context.userId) return { ok: false, errors: ["A requester cannot authorize their own protected-field correction."] };
      const evidenceIssues = governedEvidenceIssues(state, role, correction.evidenceVersionIds);
      if (evidenceIssues.length) return { ok: false, errors: evidenceIssues };
    }
    if (collection === "countryReports" && status === "Locked" && !(record as CountryReport).snapshot) return { ok: false, errors: ["Freeze an aggregation snapshot before locking the report."] };
    if (collection === "reportingCycles" && status === "Open") {
      const cycle = record as ReportingCycle;
      if (!cycle.eligibilityRuleVersion || !cycle.indicatorSetVersion || !cycle.templateSetVersion || !cycle.narrativeTemplateVersion || !cycle.validationRuleVersion || !cycle.assignmentRuleVersion) return { ok: false, errors: ["Eligibility, indicator, narrative, template, assignment and validation rule versions must resolve before opening."] };
      if (!(cycle.periodStart <= cycle.periodEnd && cycle.opensAt <= cycle.draftDueAt && cycle.draftDueAt <= cycle.endorsementDueAt && cycle.endorsementDueAt <= cycle.countryDueAt && cycle.countryDueAt <= cycle.validationDueAt && cycle.validationDueAt <= cycle.locksAt && cycle.locksAt <= cycle.closesAt)) return { ok: false, errors: ["Open, draft, endorsement, country due, validation, lock and close dates must be chronological before opening."] };
      if (!cycle.eligibilityContract.predicates.length || !cycle.sectionConfiguration.length || !cycle.validationRules.length) return { ok: false, errors: ["Executable eligibility, section/guidance and validation-rule contracts must resolve before opening."] };
      if (new Set(cycle.approvals.map((item) => item.actor)).size < 2) return { ok: false, errors: ["Two distinct approvals are required before opening."] };
      const assignmentReadiness = reportingCycleAssignmentReadiness(state, cycle);
      if (!assignmentReadiness.ready) return { ok: false, errors: [`Reporting assignments are unresolved for: ${assignmentReadiness.countries.filter((item) => item.missing.length).map((item) => `${item.countryCode} (${item.missing.join(", ")})`).join("; ")}.`] };
      const blockedCountries = cycle.scopeCountries.filter((countryCode) => {
        const programme = state.programmes.find((item) => item.countryCode === countryCode && item.status === "Active");
        return !programme || !programmeReadiness(state, programme.id).ready;
      });
      if (blockedCountries.length) return { ok: false, errors: [`Country programme readiness is unresolved for: ${blockedCountries.join(", ")}.`] };
    }
    const timestamp = now();
    let updated = { ...record, status, version: record.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableRecord;
    if (collection === "countryReports" && status === "Country endorsed") {
      const report = record as CountryReport;
      const delegation = state.delegations.find((item) => context.delegationIds?.includes(item.id) && item.authority.includes("report.endorse"));
      const authorityAppointmentId = delegation?.delegatingAppointmentId || context.appointmentIds[0];
      if (!report.snapshot || !context.personId || !authorityAppointmentId) return { ok: false, errors: ["A frozen snapshot and effective country appointment or delegation are required for endorsement."] };
      updated = { ...report, status, endorsement: { personId: context.personId, appointmentId: authorityAppointmentId, delegationId: delegation?.id, at: timestamp, evidenceVersionId: report.snapshot.id, snapshotId: report.snapshot.id, attestation: reason }, version: report.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableRecord;
    }
    if (collection === "countryReports" && status === "CPMT validated") {
      const report = record as CountryReport;
      if (!report.snapshot || !context.appointmentIds[0]) return { ok: false, errors: ["A frozen snapshot and effective CPMT appointment are required for validation."] };
      updated = { ...report, status, validation: { appointmentId: context.appointmentIds[0], at: timestamp, note: reason, findings: [reason], snapshotId: report.snapshot.id }, version: report.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableRecord;
    }
    if (collection === "countryReports" && ["Country endorsed", "CPMT validated", "Returned", "Locked"].includes(status)) {
      const report = updated as CountryReport;
      const eventType = status === "Country endorsed" ? "Endorsed" : status === "CPMT validated" ? "Validated" : status as "Returned" | "Locked";
      const recipients = countryReportNotificationRecipients(state, report, eventType === "Endorsed" ? "validation" : "country", timestamp);
      const deduplicationKey = `${report.id}:${eventType}:${report.snapshot?.id || report.version}`;
      if (!report.events.some((item) => item.deduplicationKey === deduplicationKey)) {
        updated = { ...report, events: [...report.events, { id: uid("EVT"), type: eventType, at: timestamp, recipientAppointmentIds: recipients.appointmentIds, recipientDelegationIds: recipients.delegationIds, recipientPersonIds: recipients.personIds, deduplicationKey }] } as MutableRecord;
      }
      const withEvent = updated as CountryReport;
      const historyType = eventType === "Endorsed" ? "Endorsed" : eventType === "Validated" ? "Validated" : eventType;
      updated = { ...withEvent, reviewHistory: [...withEvent.reviewHistory, { type: historyType, at: timestamp, actor: context.userId, appointmentId: context.appointmentIds[0], snapshotId: withEvent.snapshot?.id, reason }] } as MutableRecord;
    }
    if (collection === "corrections") {
      const correction = record as CorrectionRequest;
      if (status === "Applied") return { ok: false, errors: ["Atomic correction application and downstream recalculation require the temporary backend; no target record was changed offline."] };
      if (status === "Reconciled" && correction.reconciliation.some((item) => item.status !== "Acknowledged")) return { ok: false, errors: ["Material reconciliation failures must be acknowledged or explicitly waived before closure."] };
      let nextStatus = status;
      let approvals = correction.approvals;
      if (status === "Authorized") {
        if (approvals.some((item) => item.actor === context.userId && item.decision === "Approved")) return { ok: false, errors: ["This actor has already approved the correction."] };
        approvals = [...approvals, { actor: context.userId, role, at: timestamp, decision: "Approved" as const, reason }];
        const approvalCount = new Set(approvals.filter((item) => item.decision === "Approved").map((item) => item.actor)).size;
        if (approvalCount < (correction.minimumApprovals || correctionFieldPolicy(correction.targetCollection, correction.fieldName).minimumApprovals)) nextStatus = correction.status;
      }
      const terminal = ["Reconciled", "Rejected", "Withdrawn"].includes(nextStatus);
      const stopKey = `${correction.id}:notifications-stopped`;
      const notificationEvents = terminal && !correction.notificationEvents.some((item) => item.deduplicationKey === stopKey)
        ? [...correction.notificationEvents, { type: "Stopped" as const, at: timestamp, recipientAppointmentIds: [...new Set([correction.ownerAppointmentId, ...correction.escalationRecipientAppointmentIds].filter((item): item is string => Boolean(item)))], deduplicationKey: stopKey }]
        : correction.notificationEvents;
      updated = { ...correction, status: nextStatus, approvals, notificationEvents, appliedAt: status === "Applied" ? timestamp : correction.appliedAt, version: correction.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableRecord;
    }
    set({
      [collection]: replaceInCollection(state, collection, updated),
      auditEvents: [...state.auditEvents, audit(state, role, collection, record, updated, reason, `${collection}.transition.${status}`)],
      idempotency: idempotencyKey ? { ...state.idempotency, [idempotencyKey]: { resultId: id, at: timestamp } } : state.idempotency
    } as Partial<OperationalStore>);
    return { ok: true, value: updated };
  },
  syncCountryReportSources: (role, id, expectedVersion, resultVersionIds, workflowRecords, idempotencyKey) => {
    const state = get();
    const prior = state.idempotency[idempotencyKey];
    if (prior) {
      const report = state.countryReports.find((item) => item.id === prior.resultId);
      return report ? { ok: true, value: report } : { ok: false, errors: ["The idempotent result is no longer available."] };
    }
    const report = state.countryReports.find((item) => item.id === id);
    const context = authorizationContextForState(state, role);
    if (!report || !scopeAllows(context, report)) return { ok: false, errors: ["Country report not found in the active assignment."] };
    if (!canMutateCollection(role, "countryReports", "update") || !canAdjustCountryReport(role, report.status, context)) {
      return { ok: false, errors: ["Only the active National Coordinator appointment may add governed results while the basket is adjustable."] };
    }
    if (report.version !== expectedVersion) return { ok: false, conflict: true, errors: [`Expected version ${expectedVersion}; current version is ${report.version}.`] };
    if (!resultVersionIds.length) return { ok: false, errors: ["Select at least one frozen result version."] };
    const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
    if (!cycle) return { ok: false, errors: ["The reporting-cycle configuration cannot be resolved."] };
    const resolved = resolveAmrResultSources(report, cycle, state, workflowRecords, resultVersionIds);
    if (!resolved.ok) return { ok: false, errors: resolved.errors };
    const timestamp = now();
    const merged = mergeAmrResultSources(report, resolved.values.map((item) => item.source));
    const updated: CountryReport = {
      ...report,
      ...merged,
      candidateEvaluation: { ...merged.candidateEvaluation, evaluatedAt: timestamp },
      status: "Projects selected",
      snapshotHistory: report.snapshot ? [...(report.snapshotHistory || []), report.snapshot] : report.snapshotHistory || [],
      snapshot: undefined,
      endorsement: undefined,
      validation: undefined,
      outputVersions: [],
      version: report.version + 1,
      updatedAt: timestamp,
      updatedBy: context.userId
    };
    set({
      countryReports: state.countryReports.map((item) => item.id === id ? updated : item),
      auditEvents: [...state.auditEvents, audit(state, role, "countryReports", report, updated, `Added exact frozen result versions ${resultVersionIds.join(", ")}`, "countryReports.sources")],
      idempotency: { ...state.idempotency, [idempotencyKey]: { resultId: id, at: timestamp } }
    });
    return { ok: true, value: updated };
  },
  freezeCountryReport: (role, id, expectedVersion, idempotencyKey, workflowRecords) => {
    const state = get();
    const prior = state.idempotency[idempotencyKey];
    if (prior) {
      const report = state.countryReports.find((item) => item.id === prior.resultId);
      return report ? { ok: true, value: report } : { ok: false, errors: ["The idempotent result is no longer available."] };
    }
    const report = state.countryReports.find((item) => item.id === id);
    const context = authorizationContextForState(state, role);
    if (!report || !scopeAllows(context, report)) return { ok: false, errors: ["Country report not found in the active assignment."] };
    if (!canMutateCollection(role, "countryReports", "transition") || !canFreezeCountryReport(role, report.status, context)) return { ok: false, errors: ["The active appointment cannot freeze reporting data at this state."] };
    if (report.version !== expectedVersion) return { ok: false, conflict: true, errors: [`Expected version ${expectedVersion}; current version is ${report.version}.`] };
    const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
    if (!cycle) return { ok: false, errors: ["The reporting-cycle configuration cannot be resolved."] };
    const lineageIssues = amrResultSourceLineageIssues(report, cycle, state, workflowRecords || seededWorkflowRecords(state));
    if (lineageIssues.length) return { ok: false, errors: lineageIssues };
    const snapshot = calculateAmrSnapshot(report, now(), cycle);
    if (!snapshot.projectCount) return { ok: false, errors: ["No eligible, validated project results are available for the snapshot."] };
    const updated: CountryReport = {
      ...report,
      snapshot,
      snapshotHistory: report.snapshot ? [...(report.snapshotHistory || []), report.snapshot] : report.snapshotHistory || [],
      status: "Aggregated",
      version: report.version + 1,
      updatedAt: now(),
      updatedBy: context.userId
    };
    set({
      countryReports: state.countryReports.map((item) => item.id === id ? updated : item),
      auditEvents: [...state.auditEvents, audit(state, role, "countryReports", report, updated, "Eligible project basket frozen", "countryReports.snapshot")],
      idempotency: { ...state.idempotency, [idempotencyKey]: { resultId: id, at: now() } }
    });
    return { ok: true, value: updated };
  },
  resetOperations: () => set(initialOperationalState())
}), {
  name: "sgp-klp-operational-domain-v1",
  version: 2,
  storage: createJSONStorage(() => localStorage),
  migrate: (persisted) => migrateOperationalState(persisted),
  partialize: (state) => ({
    schemaVersion: state.schemaVersion, programmes: state.programmes, calls: state.calls, organizations: state.organizations, organizationRelationships: state.organizationRelationships, people: state.people,
    appointments: state.appointments, delegations: state.delegations, committees: state.committees, memberships: state.memberships, conflictDeclarations: state.conflictDeclarations, reportingCycles: state.reportingCycles,
    countryReports: state.countryReports, corrections: state.corrections, documents: state.documents, templates: state.templates,
    recordLinks: state.recordLinks, auditEvents: state.auditEvents, idempotency: state.idempotency
  })
}));
