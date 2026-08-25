import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { Role } from "../auth/roles";
import { applicationSubmissionReadiness, authorizationContextForState } from "../operations/operationalData";
import { useOperationalStore } from "../operations/operationalStore";
import {
  allowedGrantTransition, canAdvanceWorkflowRecord, canCreateWorkflowRecord, canEditWorkflowRecord, emptyWorkflowValues, isGenericWorkflowSection, validateWorkflowAdvance,
  workflowAdvanceCreatesFrozenVersion, workflowContentLocked, WORKFLOW_DEFINITIONS, WORKFLOW_SEEDS,
  type GrantState, type OperationalRole, type WorkflowSection, type WorkflowValue
} from "./workflowDefinitions";
import { grantDeliveryValidation } from "./grantDeliveryModel";
import { validateGrantApplication } from "./grantApplicationModel";
import {
  agreementGovernanceValues, decisionAttestationAuthority, decisionGovernanceValues, validateWorkflowReconciliation, workflowEvidenceAuthorityIssues
} from "./workflowReconciliation";
import {
  accountRoleForOperationalRole, isOperationalRole, operationalRoleForAccount, parseOperationalRole
} from "./operationalRoles";
import {
  canonicalWorkflowLinks, freezeWorkflowVersion, grantAgreementAssuranceProjection, monitoringEvidenceMutationIssues, reviewIndependenceIssues, workflowDocumentManifest, workflowRecordAccess, workflowRecordMutationIssues,
  workflowCreationLinks, workflowCreationProgramme, workflowCreationScope, workflowCreationValues, workflowRecordLinks, workflowRecordScope,
  type SupportCase, type WorkflowAttachment, type WorkflowAuditEvent, type WorkflowRecord, type WorkspacePreferences
} from "./workflowModel";
import { seededWorkflowRecords } from "./workflowFixtures";

export { accountRoleForOperationalRole } from "./operationalRoles";
export * from "./workflowModel";

type WorkflowSnapshot = {
  records: WorkflowRecord[];
  supportCases: SupportCase[];
  preferences: Partial<Record<OperationalRole, WorkspacePreferences>>;
};

export type WorkflowBackendStatus = {
  state: "loading" | "ready" | "offline" | "error";
  message: string;
};

type ActionResult = { ok: true } | { ok: false; errors: string[] };

type WorkflowState = WorkflowSnapshot & {
  backendStatus: WorkflowBackendStatus;
  setBackendStatus: (status: WorkflowBackendStatus) => void;
  createRecord: (section: WorkflowSection, role: OperationalRole, programmeId?: string) => string;
  updateRecord: (id: string, role: OperationalRole, patch: { title: string; summary: string; values: Record<string, WorkflowValue>; expectedVersion?: number }) => ActionResult;
  advanceRecord: (id: string, role: OperationalRole) => ActionResult;
  attestDecision: (id: string, role: OperationalRole, attestation: string, expectedVersion?: number) => ActionResult;
  convertIntakeToApplication: (id: string, role: OperationalRole) => ActionResult & { value?: string };
  transitionGrantRecord: (id: string, role: OperationalRole, status: GrantState, reason: string) => ActionResult;
  returnRecord: (id: string, role: OperationalRole, reason: string) => ActionResult;
  addNote: (id: string, role: OperationalRole, body: string) => ActionResult;
  addAttachment: (id: string, role: OperationalRole, attachment: WorkflowAttachment) => ActionResult;
  removeAttachment: (id: string, role: OperationalRole, attachmentId: string) => ActionResult;
  createSupportCase: (role: OperationalRole, category: string, subject: string, description: string) => string;
  updateSupportCase: (id: string, role: OperationalRole, status: SupportCase["status"], note: string) => ActionResult;
  savePreferences: (role: OperationalRole, preferences: WorkspacePreferences) => void;
  /** Hydrates a trusted, role-scoped snapshot returned by the local backend. */
  hydrateSnapshot: (value: unknown, role: OperationalRole) => ActionResult;
  reset: () => void;
};

const FIXTURE_TIME = "2026-08-03T09:00:00.000Z";

function uid(prefix: string) {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${random}`.toUpperCase();
}

function now() {
  return new Date().toISOString();
}

function event(actor: OperationalRole, action: WorkflowAuditEvent["action"], summary: string, extras: Partial<WorkflowAuditEvent> = {}): WorkflowAuditEvent {
  return { id: uid("EVT"), actor, action, summary, at: now(), ...extras };
}

function governedWorkflowEvidenceIssues(record: WorkflowRecord, role: OperationalRole, state = useOperationalStore.getState()) {
  return workflowEvidenceAuthorityIssues(record, role, state);
}

function seedRecords(): WorkflowRecord[] {
  return seededWorkflowRecords(useOperationalStore.getState());
}

function initialSnapshot(): WorkflowSnapshot {
  return {
    records: seedRecords(),
    supportCases: [{
      id: "SUP-KEN-001",
      requesterRole: "national-coordinator",
      category: "Portfolio data correction",
      subject: "Correct district coding for two grants",
      description: "The source records use a legacy district name. Evidence and corrected codes are ready for review.",
      status: "In progress",
      createdAt: FIXTURE_TIME,
      updatedAt: FIXTURE_TIME,
      history: [{ id: "EVT-SUP-KEN-001", actor: "national-coordinator", summary: "Support case opened", at: FIXTURE_TIME }]
    }],
    preferences: {}
  };
}

function recordAccess(record: WorkflowRecord | undefined, role: OperationalRole, records = useWorkflowStore.getState().records): record is WorkflowRecord {
  return Boolean(record && isGenericWorkflowSection(record.section)
    && workflowRecordAccess(record, role, records, useOperationalStore.getState()));
}

function recordEditAccess(record: WorkflowRecord | undefined, role: OperationalRole, records = useWorkflowStore.getState().records): record is WorkflowRecord {
  return recordAccess(record, role, records) && canEditWorkflowRecord(record.section, record.stageIndex, role);
}

function updateMatchingRecord(records: WorkflowRecord[], id: string, update: (record: WorkflowRecord) => WorkflowRecord) {
  return records.map((record) => record.id === id ? update(record) : record);
}

const memory = new Map<string, string>();
const memoryStorage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => { memory.set(name, value); },
  removeItem: (name) => { memory.delete(name); }
};

function migratePersistedWorkflowState(value: unknown, legacyKnowledgeStages = false) {
  if (!value || typeof value !== "object") return initialSnapshot();
  const candidate = value as Partial<WorkflowSnapshot>;
  const records = Array.isArray(candidate.records) ? candidate.records.flatMap((record) => {
    const definition = record && WORKFLOW_DEFINITIONS[record.section];
    if (!record || !definition || !isGenericWorkflowSection(record.section)) return [];
    const seedValues = WORKFLOW_SEEDS.find((seed) => seed.id === record.id)?.values || {};
    return [{
      ...record,
      stageIndex: legacyKnowledgeStages && record.section === "knowledge"
        ? ([0, 2, 3, 4][record.stageIndex] ?? record.stageIndex)
        : record.stageIndex,
      assignedRoles: [...definition.roles],
      version: Number.isInteger(record.version) && record.version > 0 ? record.version : 1,
      scope: record.scope || workflowRecordScope(record.id),
      links: Array.isArray(record.links) ? record.links : workflowRecordLinks(record.id, record.section),
      frozenVersions: Array.isArray(record.frozenVersions) ? record.frozenVersions.map((version) => ({
        ...version, title: version.title || record.title, summary: version.summary || record.summary, links: Array.isArray(version.links) ? version.links : record.links,
        documentVersionIds: Array.isArray(version.documentVersionIds) ? version.documentVersionIds : [],
        documentLinkIds: Array.isArray(version.documentLinkIds) ? version.documentLinkIds : [],
        authority: version.authority || { userId: "unknown", appointmentIds: [], delegationIds: [] }
      })) : [],
      values: { ...emptyWorkflowValues(definition), ...seedValues, ...record.values },
      notes: (record.notes || []).flatMap((note) => {
        const createdBy = parseOperationalRole(note.createdBy);
        return createdBy ? [{ ...note, createdBy }] : [];
      }),
      attachments: (record.attachments || []).flatMap((attachment) => {
        const storedBy = parseOperationalRole(attachment.storedBy);
        return storedBy ? [{ ...attachment, storedBy }] : [];
      }),
      history: (record.history || []).flatMap((history) => {
        const actor = parseOperationalRole(history.actor);
        return actor ? [{ ...history, actor }] : [];
      })
    } satisfies WorkflowRecord];
  }) : seedRecords();
  const supportCases = Array.isArray(candidate.supportCases) ? candidate.supportCases.flatMap((item) => {
    const requesterRole = parseOperationalRole(item.requesterRole);
    if (!requesterRole) return [];
    return [{
      ...item,
      requesterRole,
      history: (item.history || []).flatMap((history) => {
        const actor = parseOperationalRole(history.actor);
        return actor ? [{ ...history, actor }] : [];
      })
    } satisfies SupportCase];
  }) : [];
  const preferences: WorkflowSnapshot["preferences"] = {};
  for (const [role, preference] of Object.entries(candidate.preferences || {})) {
    const nextRole = parseOperationalRole(role);
    if (nextRole && preference) preferences[nextRole] = preference;
  }
  return { records, supportCases, preferences };
}

function isWorkflowValue(value: unknown): value is WorkflowValue {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function isTimestamp(value: unknown) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function parseSnapshot(value: unknown): WorkflowSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<WorkflowSnapshot>;
  if (!Array.isArray(candidate.records) || !Array.isArray(candidate.supportCases) || !candidate.preferences || typeof candidate.preferences !== "object") return null;
  const migrated = migratePersistedWorkflowState(candidate);
  const records = migrated.records.filter((record): record is WorkflowRecord => {
    if (!record || typeof record !== "object") return false;
    const item = record as WorkflowRecord;
    const definition = WORKFLOW_DEFINITIONS[item.section];
    return typeof item.id === "string" && Boolean(definition)
      && typeof item.title === "string" && typeof item.summary === "string"
      && Number.isInteger(item.stageIndex) && item.stageIndex >= 0 && item.stageIndex < definition.stages.length
      && Number.isInteger(item.version) && item.version > 0 && item.scope && typeof item.scope === "object"
      && Array.isArray(item.links) && Array.isArray(item.frozenVersions)
      && Array.isArray(item.assignedRoles) && item.assignedRoles.length > 0 && item.assignedRoles.every(isOperationalRole)
      && item.values && typeof item.values === "object" && Object.values(item.values).every(isWorkflowValue)
      && Array.isArray(item.notes) && item.notes.every((note) => note && typeof note.id === "string" && typeof note.body === "string" && isOperationalRole(note.createdBy) && isTimestamp(note.createdAt))
      && Array.isArray(item.attachments) && item.attachments.every((file) => file && typeof file.id === "string" && typeof file.name === "string" && typeof file.size === "number" && typeof file.type === "string" && isOperationalRole(file.storedBy) && isTimestamp(file.storedAt))
      && Array.isArray(item.history) && item.history.every((history) => history && typeof history.id === "string" && typeof history.summary === "string" && isOperationalRole(history.actor) && isTimestamp(history.at))
      && isTimestamp(item.createdAt) && isTimestamp(item.updatedAt);
  });
  if (records.length !== migrated.records.length) return null;
  const supportCases = migrated.supportCases.filter((supportCase): supportCase is SupportCase => {
    if (!supportCase || typeof supportCase !== "object") return false;
    const item = supportCase as SupportCase;
    return typeof item.id === "string" && isOperationalRole(item.requesterRole)
      && typeof item.category === "string" && typeof item.subject === "string" && typeof item.description === "string"
      && ["Open", "In progress", "Resolved"].includes(item.status)
      && isTimestamp(item.createdAt) && isTimestamp(item.updatedAt)
      && Array.isArray(item.history) && item.history.every((history) => history && typeof history.id === "string" && typeof history.summary === "string" && isOperationalRole(history.actor) && isTimestamp(history.at));
  });
  if (supportCases.length !== migrated.supportCases.length) return null;
  const preferences = Object.entries(migrated.preferences).every(([role, preference]) => (
    isOperationalRole(role) && preference && typeof preference === "object"
      && typeof preference.language === "string"
      && typeof preference.deadlineEmails === "boolean"
      && typeof preference.serviceUpdates === "boolean"
  ));
  if (!preferences) return null;
  return { records, supportCases, preferences: migrated.preferences };
}

export const useWorkflowStore = create<WorkflowState>()(persist((set, get) => ({
  ...initialSnapshot(),
  backendStatus: { state: "loading", message: "Loading the current workflow snapshot." },
  setBackendStatus: (backendStatus) => set({ backendStatus }),
  createRecord: (section, role, programmeId) => {
    const definition = WORKFLOW_DEFINITIONS[section];
    if (!isGenericWorkflowSection(section) || !definition.roles.includes(role) || !canCreateWorkflowRecord(section, role)) return "";
    const operations = useOperationalStore.getState();
    const context = authorizationContextForState(operations, accountRoleForOperationalRole(role));
    const programme = workflowCreationProgramme(operations.programmes, [...context.programmeIds, ...context.recordIds], programmeId);
    if (!programme) return "";
    const id = uid(section.slice(0, 3));
    const timestamp = now();
    const record: WorkflowRecord = {
      id,
      section,
      title: `New ${definition.singular}`,
      summary: "Complete the required fields and save this record.",
      stageIndex: 0,
      assignedRoles: [...definition.roles],
      version: 1,
      scope: workflowCreationScope(programme),
      links: workflowCreationLinks(programme),
      frozenVersions: [],
      values: workflowCreationValues(emptyWorkflowValues(definition), section, programme),
      notes: [], attachments: [],
      history: [event(role, "created", `${definition.singular} created`)],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    set((state) => ({ records: [record, ...state.records] }));
    return id;
  },
  updateRecord: (id, role, patch) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role)) return { ok: false, errors: ["This record is outside the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This stage is assigned to another role."] };
    if (workflowContentLocked(record.section, record.stageIndex)) return { ok: false, errors: ["This submitted or terminal source version is immutable. Return or supersede it through a governed action."] };
    if (patch.expectedVersion !== undefined && patch.expectedVersion !== record.version) return { ok: false, errors: [`This record changed from version ${patch.expectedVersion} to ${record.version}. Reload and compare before saving.`] };
    const independenceIssues = reviewIndependenceIssues(record, role, patch.values);
    if (independenceIssues.length) return { ok: false, errors: independenceIssues };
    const monitoringIssues = monitoringEvidenceMutationIssues(record, patch.values);
    if (monitoringIssues.length) return { ok: false, errors: monitoringIssues };
    const ownershipIssues = workflowRecordMutationIssues(record, role, patch);
    if (ownershipIssues.length) return { ok: false, errors: ownershipIssues };
    const errors = [!patch.title.trim() ? "Record title is required." : "", !patch.summary.trim() ? "Record summary is required." : ""].filter(Boolean);
    if (errors.length) return { ok: false, errors };
    const timestamp = now();
    const { expectedVersion: _expectedVersion, ...changes } = patch;
    const nextValues = record.section === "agreements"
      ? agreementGovernanceValues(record, changes.values, get().records, useOperationalStore.getState())
      : changes.values;
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({ ...item, ...changes, values: nextValues, links: canonicalWorkflowLinks(item, nextValues), version: item.version + 1, updatedAt: timestamp, history: [...item.history, event(role, "updated", "Record fields saved")] })) }));
    return { ok: true };
  },
  advanceRecord: (id, role) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role)) return { ok: false, errors: ["This record is outside the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This stage is assigned to another role."] };
    if (!canAdvanceWorkflowRecord(record.section, record.stageIndex, role)) return { ok: false, errors: ["This role may prepare fields in the current stage but cannot perform its governed handoff."] };
    const definition = WORKFLOW_DEFINITIONS[record.section];
    if (record.section === "decisions" && record.stageIndex === 2) {
      return { ok: false, errors: ["Use the governed decision attestation action; a generic advance cannot attest or rewrite the NSC outcome."] };
    }
    const errors = [...new Set([
      ...validateWorkflowAdvance(definition, record.values, record.stageIndex),
      ...validateWorkflowReconciliation(record, get().records, useOperationalStore.getState(), record.stageIndex)
    ])];
    if (errors.length) return { ok: false, errors };
    if (record.stageIndex >= definition.stages.length - 1) return { ok: false, errors: ["This workflow is already complete."] };
    const next = record.stageIndex + 1;
    if (record.section === "proposals" && next === 2) {
      const applicationIssues = validateGrantApplication(record.values, record.title, record.summary);
      if (applicationIssues.length) return { ok: false, errors: applicationIssues.map((item) => item.message) };
      const readiness = applicationSubmissionReadiness(useOperationalStore.getState(), record.values);
      if (!readiness.ready) return { ok: false, errors: readiness.issues.map((item) => item.message) };
    }
    if (record.section === "grants") {
      const fromState = definition.stages[record.stageIndex];
      const toState = definition.stages[next];
      if (!allowedGrantTransition(fromState, toState)) return { ok: false, errors: [`${fromState} cannot transition to ${toState}.`] };
      const deliveryIssues = grantDeliveryValidation(record.values, toState as GrantState, {
        operations: useOperationalStore.getState(), workflowRecords: get().records, grantId: record.id, scope: record.scope
      });
      if (deliveryIssues.length) return { ok: false, errors: deliveryIssues };
    }
    if (record.section === "monitoring" || (record.section === "results" && record.stageIndex >= 1)) {
      const evidenceIssues = governedWorkflowEvidenceIssues(record, role);
      if (evidenceIssues.length) return { ok: false, errors: evidenceIssues };
    }
    if (record.section === "monitoring" && next === definition.stages.length - 1) {
      const closureIssues = [
        !String(record.values.closureEvidenceVersionId || "").trim() ? "Closure evidence version is required before closing the visit." : "",
        !String(record.values.closureVerifiedByAppointmentId || "").trim() ? "An independent closure verifier appointment is required before closing the visit." : "",
        record.values.closureVerifiedByAppointmentId === record.values.attestedByAppointmentId ? "The closure verifier must be independent from the visit attestor." : ""
      ].filter(Boolean);
      if (closureIssues.length) return { ok: false, errors: closureIssues };
    }
    const timestamp = now();
    const frozen = workflowAdvanceCreatesFrozenVersion(record.section, next);
    const nextValues = record.section === "decisions" && next === 1
      ? decisionGovernanceValues(record, useOperationalStore.getState(), get().records)
      : record.section === "agreements"
        ? agreementGovernanceValues(record, record.values, get().records, useOperationalStore.getState())
        : record.values;
    const reconciledRecord = { ...record, values: nextValues, links: canonicalWorkflowLinks(record, nextValues) };
    const authority = (() => {
      const context = authorizationContextForState(useOperationalStore.getState(), accountRoleForOperationalRole(role));
      return { userId: context.userId, personId: context.personId, appointmentIds: context.appointmentIds, delegationIds: context.delegationIds || [] };
    })();
    const nextFrozenVersions = frozen ? [...record.frozenVersions, freezeWorkflowVersion(
      reconciledRecord, role, `${definition.stages[next]} source version`, timestamp, authority,
      ["proposals", "agreements"].includes(record.section)
        ? workflowDocumentManifest(reconciledRecord, useOperationalStore.getState())
        : { documentVersionIds: [], documentLinkIds: [] }
    )] : record.frozenVersions;
    const advancedRecord: WorkflowRecord = {
      ...reconciledRecord, stageIndex: next, version: record.version + 1, updatedAt: timestamp,
      frozenVersions: nextFrozenVersions,
      history: [...record.history, ...(frozen ? [event(role, "version-frozen", `${definition.singular} source version frozen`)] : []), event(role, "advanced", `Advanced to ${definition.stages[next]}`, { fromStage: record.stageIndex, toStage: next })]
    };
    set((state) => {
      let records = updateMatchingRecord(state.records, id, () => advancedRecord);
      if (advancedRecord.section === "agreements" && next === definition.stages.length - 1) {
        const grantId = String(advancedRecord.values.grantRecordId || "");
        records = updateMatchingRecord(records, grantId, (grant) => {
          const projection = grantAgreementAssuranceProjection(grant, advancedRecord);
          return {
            ...grant,
            values: projection.values,
            links: projection.links,
            version: grant.version + 1,
            updatedAt: timestamp,
            history: [...grant.history, event(role, "updated", `Activated agreement assurance ${advancedRecord.id} linked to grant delivery`)]
          };
        });
      }
      return { records };
    });
    return { ok: true };
  },
  attestDecision: (id, role, attestation, expectedVersion) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role) || record.section !== "decisions") return { ok: false, errors: ["Decision not found in the active assignment."] };
    if (record.stageIndex !== 2) return { ok: false, errors: ["Only a recorded NSC outcome can be attested."] };
    if (expectedVersion !== undefined && expectedVersion !== record.version) return { ok: false, errors: [`This decision changed from version ${expectedVersion} to ${record.version}. Reload before attesting.`] };
    const statement = attestation.trim();
    if (!statement) return { ok: false, errors: ["An attestation statement is required."] };
    const operations = useOperationalStore.getState();
    const authority = decisionAttestationAuthority(record, role, operations);
    const errors = [...new Set([
      ...authority.issues,
      ...validateWorkflowAdvance(WORKFLOW_DEFINITIONS.decisions, record.values, record.stageIndex),
      ...validateWorkflowReconciliation(record, get().records, operations, record.stageIndex)
    ])];
    if (errors.length) return { ok: false, errors };
    const timestamp = now();
    const context = authorizationContextForState(operations, accountRoleForOperationalRole(role));
    const values = {
      ...record.values,
      attestation: statement,
      attestedByPersonId: authority.personId || "",
      attestedByAppointmentId: authority.appointmentId || "",
      attestedAt: timestamp
    };
    const attested = { ...record, values, links: canonicalWorkflowLinks(record, values) };
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({
      ...item,
      values,
      links: attested.links,
      stageIndex: WORKFLOW_DEFINITIONS.decisions.stages.length - 1,
      version: item.version + 1,
      updatedAt: timestamp,
      frozenVersions: [...item.frozenVersions, freezeWorkflowVersion(attested, role, "Outcome-attested decision package", timestamp, {
        userId: context.userId,
        personId: authority.personId,
        appointmentIds: authority.appointmentId ? [authority.appointmentId] : [],
        delegationIds: context.delegationIds || []
      })],
      history: [
        ...item.history,
        event(role, "version-frozen", "Outcome-attested decision package frozen"),
        event(role, "attested", "Decision outcome attested without changing the recorded NSC outcome", { fromStage: item.stageIndex, toStage: WORKFLOW_DEFINITIONS.decisions.stages.length - 1 })
      ]
    })) }));
    return { ok: true };
  },
  convertIntakeToApplication: (id, role) => {
    const records = get().records;
    const intake = records.find((item) => item.id === id);
    if (role !== "national-coordinator" || !recordAccess(intake, role, records) || intake.section !== "intake") {
      return { ok: false, errors: ["Only the assigned National Coordinator can start an application from an accepted intake."] };
    }
    const existing = records.find((item) => item.section === "proposals" && item.values.intakeRecordId === intake.id);
    if (existing) return { ok: true, value: existing.id };
    if (intake.stageIndex !== WORKFLOW_DEFINITIONS.intake.stages.length - 1 || intake.values.completenessDecision !== "Complete" || !intake.frozenVersions.length) {
      return { ok: false, errors: ["The intake must be accepted, complete and frozen before an application can start."] };
    }
    const timestamp = now();
    const applicationId = uid("PRP");
    const callId = String(intake.values.callId || intake.links.find((link) => link.collection === "calls")?.id || "");
    const values = {
      ...emptyWorkflowValues(WORKFLOW_DEFINITIONS.proposals),
      intakeRecordId: intake.id,
      intakeSourceChannel: String(intake.values.sourceChannel || ""),
      intakeSourceReference: String(intake.values.sourceReference || ""),
      proposalCode: `${intake.scope.countryCode || "COUNTRY"}-${applicationId}`,
      programmeId: String(intake.values.programmeId || intake.scope.programmeId || ""),
      callId,
      organizationId: String(intake.values.organizationId || ""),
      summary: intake.summary
    };
    const application: WorkflowRecord = {
      id: applicationId, section: "proposals", title: intake.title, summary: `Application started from accepted intake ${intake.id}.`,
      stageIndex: 0, assignedRoles: [...WORKFLOW_DEFINITIONS.proposals.roles], version: 1, scope: intake.scope,
      links: canonicalWorkflowLinks({
        ...intake, id: applicationId, section: "proposals", assignedRoles: [...WORKFLOW_DEFINITIONS.proposals.roles], stageIndex: 0, values
      }, values),
      frozenVersions: [], values, notes: [], attachments: [],
      history: [event(role, "created", `Application created idempotently from accepted intake ${intake.id}`)], createdAt: timestamp, updatedAt: timestamp
    };
    set({ records: [application, ...records.map((item) => item.id === intake.id ? {
      ...item,
      version: item.version + 1,
      updatedAt: timestamp,
      links: [...item.links.filter((link) => !(link.collection === "workflowRecords" && link.relationship === "application created")), { collection: "workflowRecords", id: application.id, relationship: "application created" } as const],
      history: [...item.history, event(role, "updated", `Accepted intake converted to application ${application.id}`)]
    } : item)] });
    return { ok: true, value: application.id };
  },
  transitionGrantRecord: (id, role, status, reason) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role) || record.section !== "grants") return { ok: false, errors: ["Grant not found in the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This grant state is assigned to another role."] };
    if (!reason.trim()) return { ok: false, errors: ["A grant-state transition reason is required."] };
    const definition = WORKFLOW_DEFINITIONS.grants;
    const from = definition.stages[record.stageIndex];
    if (!allowedGrantTransition(from, status)) return { ok: false, errors: [`${from} cannot transition to ${status}.`] };
    const deliveryIssues = grantDeliveryValidation(record.values, status, {
      operations: useOperationalStore.getState(), workflowRecords: get().records, grantId: record.id, scope: record.scope
    });
    if (deliveryIssues.length) return { ok: false, errors: deliveryIssues };
    if (status === "Suspended" && !String(record.values.suspensionReason || reason).trim()) return { ok: false, errors: ["A suspension reason is required."] };
    const timestamp = now();
    const toIndex = definition.stages.indexOf(status);
    const freeze = from === "Approved" && status === "Agreement preparation";
    const context = authorizationContextForState(useOperationalStore.getState(), accountRoleForOperationalRole(role));
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({
      ...item, stageIndex: toIndex, version: item.version + 1, updatedAt: timestamp,
      values: status === "Suspended" ? { ...item.values, suspensionReason: String(item.values.suspensionReason || reason) } : item.values,
      frozenVersions: freeze ? [...item.frozenVersions, freezeWorkflowVersion(item, role, "Approved grant baseline", timestamp, {
        userId: context.userId,
        personId: context.personId,
        appointmentIds: context.appointmentIds,
        delegationIds: context.delegationIds || []
      })] : item.frozenVersions,
      history: [
        ...item.history,
        ...(freeze ? [event(role, "version-frozen", "Approved grant baseline frozen")] : []),
        event(role, "advanced", `Grant state changed from ${from} to ${status}: ${reason}`, { fromStage: item.stageIndex, toStage: toIndex })
      ]
    })) }));
    return { ok: true };
  },
  returnRecord: (id, role, reason) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role)) return { ok: false, errors: ["This record is outside the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This stage is assigned to another role."] };
    if (!reason.trim()) return { ok: false, errors: ["A return reason is required."] };
    if (record.stageIndex === 0) return { ok: false, errors: ["This record is already at its first stage."] };
    if (record.section === "decisions" && record.stageIndex === WORKFLOW_DEFINITIONS.decisions.stages.length - 1) {
      return { ok: false, errors: ["An attested decision is immutable; use a governed correction or superseding decision package."] };
    }
    const previous = record.stageIndex - 1;
    const definition = WORKFLOW_DEFINITIONS[record.section];
    if (record.section === "grants" && !allowedGrantTransition(definition.stages[record.stageIndex], definition.stages[previous])) return { ok: false, errors: [`${definition.stages[record.stageIndex]} cannot return to ${definition.stages[previous]}.`] };
    const timestamp = now();
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({
      ...item, stageIndex: previous, version: item.version + 1, updatedAt: timestamp,
      notes: [...item.notes, { id: uid("NOTE"), body: reason.trim(), createdAt: timestamp, createdBy: role }],
      history: [...item.history, event(role, "returned", `Returned to ${definition.stages[previous]}: ${reason.trim()}`, { fromStage: item.stageIndex, toStage: previous })]
    })) }));
    return { ok: true };
  },
  addNote: (id, role, body) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role)) return { ok: false, errors: ["This record is outside the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This stage is assigned to another role."] };
    if (!body.trim()) return { ok: false, errors: ["Enter a note before adding it."] };
    const timestamp = now();
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({
      ...item, version: item.version + 1, updatedAt: timestamp,
      notes: [...item.notes, { id: uid("NOTE"), body: body.trim(), createdAt: timestamp, createdBy: role }],
      history: [...item.history, event(role, "noted", "Record note added")]
    })) }));
    return { ok: true };
  },
  addAttachment: (id, role, attachment) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role)) return { ok: false, errors: ["This record is outside the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This stage is assigned to another role."] };
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({
      ...item, version: item.version + 1, updatedAt: now(), attachments: [...item.attachments, attachment],
      history: [...item.history, event(role, "file-added", `Evidence file added: ${attachment.name}`)]
    })) }));
    return { ok: true };
  },
  removeAttachment: (id, role, attachmentId) => {
    const record = get().records.find((item) => item.id === id);
    if (!recordAccess(record, role)) return { ok: false, errors: ["This record is outside the active assignment."] };
    if (!recordEditAccess(record, role)) return { ok: false, errors: ["This stage is assigned to another role."] };
    const attachment = record.attachments.find((item) => item.id === attachmentId);
    if (!attachment) return { ok: false, errors: ["Evidence file not found."] };
    set((state) => ({ records: updateMatchingRecord(state.records, id, (item) => ({
      ...item, version: item.version + 1, updatedAt: now(), attachments: item.attachments.filter((file) => file.id !== attachmentId),
      history: [...item.history, event(role, "file-removed", `Evidence file removed: ${attachment.name}`)]
    })) }));
    return { ok: true };
  },
  createSupportCase: (role, category, subject, description) => {
    if (!subject.trim() || !description.trim()) return "";
    const id = uid("SUP");
    const timestamp = now();
    const item: SupportCase = {
      id, requesterRole: role, category, subject: subject.trim(), description: description.trim(), status: "Open",
      createdAt: timestamp, updatedAt: timestamp,
      history: [{ id: uid("EVT"), actor: role, summary: "Support case opened", at: timestamp }]
    };
    set((state) => ({ supportCases: [item, ...state.supportCases] }));
    return id;
  },
  updateSupportCase: (id, role, status, note) => {
    const supportCase = get().supportCases.find((item) => item.id === id && item.requesterRole === role);
    if (!supportCase) return { ok: false, errors: ["Support case not found in this account."] };
    if (!note.trim()) return { ok: false, errors: ["Add an update note."] };
    const timestamp = now();
    set((state) => ({ supportCases: state.supportCases.map((item) => item.id === id ? {
      ...item, status, updatedAt: timestamp,
      history: [...item.history, { id: uid("EVT"), actor: role, summary: `${status}: ${note.trim()}`, at: timestamp }]
    } : item) }));
    return { ok: true };
  },
  savePreferences: (role, preferences) => set((state) => ({ preferences: { ...state.preferences, [role]: preferences } })),
  hydrateSnapshot: (value, role) => {
    const parsed = parseSnapshot(value);
    if (!parsed) return { ok: false, errors: ["The backend returned an invalid operational workspace snapshot."] };
    if (parsed.records.some((record) => !recordForRole(parsed.records, role, record.id, record.section))) {
      return { ok: false, errors: ["The backend snapshot contains a workflow record outside the active role or assignment."] };
    }
    if (parsed.supportCases.some((item) => item.requesterRole !== role)) {
      return { ok: false, errors: ["The backend snapshot contains a support case from another account."] };
    }
    if (Object.keys(parsed.preferences).some((candidate) => candidate !== role)) {
      return { ok: false, errors: ["The backend snapshot contains preferences from another account."] };
    }
    set((state) => {
      const hydratedRecords = new Map(parsed.records.map((record) => [record.id, record]));
      const hydratedCases = new Map(parsed.supportCases.map((item) => [item.id, item]));
      return {
      records: [
        ...parsed.records.filter((record) => !state.records.some((current) => current.id === record.id)),
        ...state.records.map((record) => hydratedRecords.get(record.id) || record)
      ],
      supportCases: [
        ...parsed.supportCases.filter((item) => !state.supportCases.some((current) => current.id === item.id)),
        ...state.supportCases.map((item) => hydratedCases.get(item.id) || item)
      ],
      preferences: parsed.preferences[role]
        ? { ...state.preferences, [role]: parsed.preferences[role] }
        : state.preferences
    };
    });
    return { ok: true };
  },
  reset: () => set({ ...initialSnapshot(), backendStatus: { state: "loading", message: "Loading the current workflow snapshot." } }),
}), {
  name: "sgp-klp-operational-workflows-v1",
  version: 5,
  migrate: (persistedState, persistedVersion) => migratePersistedWorkflowState(persistedState, persistedVersion < 4),
  storage: createJSONStorage(() => typeof localStorage === "undefined" ? memoryStorage : localStorage),
  partialize: (state) => ({ records: state.records, supportCases: state.supportCases, preferences: state.preferences })
}));

export function recordsForRole(records: WorkflowRecord[], role: OperationalRole, section?: WorkflowSection) {
  return records.filter((record) => isGenericWorkflowSection(record.section) && recordAccess(record, role, records) && (!section || record.section === section));
}

/**
 * Resolve detail records through the same assignment boundary used by queues.
 * A raw persisted-store lookup is insufficient because a stale or guessed deep
 * link may reference a record assigned to the same role in another programme.
 */
export function recordForRole(records: WorkflowRecord[], role: OperationalRole, id: string, section?: WorkflowSection) {
  return records.find((record) => record.id === id && isGenericWorkflowSection(record.section) && recordAccess(record, role, records) && (!section || record.section === section));
}

export function operationalRole(role: Role): OperationalRole | null {
  return operationalRoleForAccount(role);
}
