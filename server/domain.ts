import { createHash, randomUUID } from "node:crypto";
import {
  ROLE_ACCESS_LEVELS, isRole, type Role
} from "../src/auth/roles";
import { parseAssistantSnapshot, type AssistantSnapshot } from "../src/lib/ai/assistantPersistence";
import {
  allowedGrantTransition, canAdvanceWorkflowRecord, canCreateWorkflowRecord, canEditWorkflowRecord, emptyWorkflowValues, isGenericWorkflowSection, validateWorkflowAdvance,
  workflowAdvanceCreatesFrozenVersion, workflowContentLocked,
  WORKFLOW_DEFINITIONS, WORKFLOW_SECTIONS, type OperationalRole, type WorkflowSection, type WorkflowValue
} from "../src/workspace/workflowDefinitions";
import {
  accountRoleForOperationalRole, isOperationalRole, operationalRoleForAccount
} from "../src/workspace/operationalRoles";
import { grantDeliveryValidation } from "../src/workspace/grantDeliveryModel";
import { validateGrantApplication } from "../src/workspace/grantApplicationModel";
import {
  agreementGovernanceValues, decisionAttestationAuthority, decisionGovernanceValues, validateWorkflowReconciliation, workflowEvidenceAuthorityIssues
} from "../src/workspace/workflowReconciliation";
import { LEARNING_CATALOGUE_VERSION, learningCourseContractForRole } from "../src/workspace/learningContract";
import {
  canonicalWorkflowLinks, freezeWorkflowVersion, grantAgreementAssuranceProjection, monitoringEvidenceMutationIssues, reviewIndependenceIssues, reviewerAssignedApplicationVersionId, reviewerAssignmentOperationalState, reviewerWorkflowAssignmentMatches, workflowCreationLinks, workflowCreationProgramme, workflowCreationScope, workflowCreationValues, workflowDocumentManifest, workflowRecordAccess, workflowRecordForRoleView, workflowRecordMutationIssues,
  type SupportCase, type WorkflowAttachment, type WorkflowAuditEvent, type WorkflowRecord, type WorkspacePreferences
} from "../src/workspace/workflowModel";
import {
  allowedTransition, applicationSubmissionReadiness, authorizationContextForState, calculateAmrSnapshot, callReadiness, canAdjustCountryReport, canFreezeCountryReport, canMutateCollection, canPublishProgrammeStrategy,
  canPerformMembershipAction, canTransitionOperationalRecord, committeeMaintenanceIssues, containsSensitiveFinancialField, controlledVocabularyIssues, correctionFieldPolicy, correctionSla, correctionWorkflowClass, countryReportNotificationRecipients, governedOperationalCreateStatus, hasEffectiveAppointment, migrateOperationalState,
  countryReportPreparationMutationIssues, governedEvidenceIssues, operationalSnapshotForRole, programmeMaintenanceIssues, programmePeriodsOverlap, programmeReadiness, programmeStatusTransitionIssues, reportingCycleAssignmentReadiness, repointOrganizationRelationships, representativeExampleIssues, scopeAllows, structuredOperationalPatchIssues, type Appointment, type CommitteeMembership, type CorrectionRequest,
  type CountryProgramme, type CountryReport, type Delegation, type DocumentRecord, type OperationalAuditEvent, type OperationalState, type ProgrammeCall,
  type Organization, type OrganizationMergeManifest, type RecordCollection, type RecordEnvelope, type ReportingCycle, validateOperationalPatch
} from "../src/operations/operationalData";
import { amrResultSourceLineageIssues, mergeAmrResultSources, resolveAmrResultSources } from "../src/operations/amrResultLineage";
import type { BackendDatabase } from "./database";
import { emptyAssistantSnapshot, type BackendState } from "./state";
import type { LearningProgress, LearningProgressRecord } from "./internalInfrastructure";
import {
  createGmsRecord, filterGmsRecords, gmsExportManifest, gmsSnapshotForRole, migrateGmsState, transitionGmsRecord, updateGmsRecord,
  type GmsCollection, type GmsRecord
} from "../src/gms/gmsData";
import { generateAmrOutputArtifacts, type AmrOutputFormat } from "./reportOutputs";

export class HttpError extends Error {
  readonly status: number;
  readonly details?: string[];

  constructor(status: number, message: string, details?: string[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function operationalRole(value: Role): OperationalRole {
  const role = operationalRoleForAccount(value);
  if (!role) throw new HttpError(403, "This account does not have an operational workspace.");
  return role;
}

type MutableActorRole = Exclude<Role, "public"> | OperationalRole;

function accountRoleForActor(role: MutableActorRole): Exclude<Role, "public"> {
  return isOperationalRole(role) ? accountRoleForOperationalRole(role) : role;
}

export function requireAccessLevel(role: Role, level: number) {
  if (ROLE_ACCESS_LEVELS[role] < level) throw new HttpError(403, `Access level L${level} or higher is required.`);
}

export function requireRole(value: unknown): Role {
  if (!isRole(value) || value === "public") throw new HttpError(400, "Select a valid signed-in account type.");
  return value;
}

function uid(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`.toUpperCase();
}

function now() {
  return new Date().toISOString();
}

function correctionValue(current: unknown, proposed: string): WorkflowValue | string | number | boolean {
  if (typeof current === "number") {
    const parsed = Number(proposed);
    if (!Number.isFinite(parsed)) throw new HttpError(422, "The proposed value must be numeric for the protected target field.");
    return parsed;
  }
  if (typeof current === "boolean") {
    if (!/^(true|false)$/i.test(proposed)) throw new HttpError(422, "The proposed value must be true or false for the protected target field.");
    return proposed.toLowerCase() === "true";
  }
  return proposed;
}

function assistantKey(role: Role, scope: string) {
  const normalized = String(scope || "workspace").trim().slice(0, 160) || "workspace";
  return `${role}::${normalized}`;
}

function event(actor: OperationalRole, action: WorkflowAuditEvent["action"], summary: string, extras: Partial<WorkflowAuditEvent> = {}): WorkflowAuditEvent {
  return { id: uid("EVT"), actor, action, summary, at: now(), ...extras };
}

function recordForRole(state: BackendState, id: string, role: OperationalRole) {
  const record = state.records.find((item) => item.id === id);
  const operations = migrateOperationalState(state.operations);
  if (!record || !isGenericWorkflowSection(record.section) || !workflowRecordAccess(record, role, state.records, operations)) throw new HttpError(404, "Record not found in this assignment.");
  return record;
}

function editableRecord(state: BackendState, id: string, role: OperationalRole) {
  const record = recordForRole(state, id, role);
  if (!canEditWorkflowRecord(record.section, record.stageIndex, role)) throw new HttpError(403, "This lifecycle stage is assigned to another account type.");
  return record;
}

function replaceRecord(state: BackendState, record: WorkflowRecord) {
  state.records = state.records.map((item) => item.id === record.id ? record : item);
}

function validValues(values: unknown): values is Record<string, WorkflowValue> {
  return Boolean(values) && typeof values === "object" && !Array.isArray(values)
    && Object.values(values as Record<string, unknown>).every((value) => ["string", "number", "boolean"].includes(typeof value));
}

function validatedPreferences(value: unknown): WorkspacePreferences {
  const candidate = value as Partial<WorkspacePreferences> | null;
  if (!candidate || typeof candidate.language !== "string"
    || typeof candidate.deadlineEmails !== "boolean" || typeof candidate.serviceUpdates !== "boolean") {
    throw new HttpError(422, "Language and notification preferences are required.");
  }
  return {
    language: candidate.language,
    deadlineEmails: candidate.deadlineEmails,
    serviceUpdates: candidate.serviceUpdates
  };
}

function preferenceForAccount(state: BackendState, role: Exclude<Role, "public">) {
  const legacyAccountPreference = state.accountPreferences[role];
  if (legacyAccountPreference) return legacyAccountPreference;
  const workspaceRole = operationalRoleForAccount(role);
  return workspaceRole ? state.preferences[workspaceRole] || null : null;
}

function storePreferenceForAccount(state: BackendState, role: Exclude<Role, "public">, value: WorkspacePreferences) {
  const workspaceRole = operationalRoleForAccount(role);
  if (workspaceRole) {
    state.preferences[workspaceRole] = value;
    delete state.accountPreferences[role];
    return state.preferences[workspaceRole];
  }
  state.accountPreferences[role] = value;
  return state.accountPreferences[role];
}

export type RoleSnapshot = {
  records: WorkflowRecord[];
  supportCases: SupportCase[];
  preferences: Partial<Record<OperationalRole, WorkspacePreferences>>;
};

type MutableOperationalCollection = Exclude<RecordCollection, "auditEvents">;
type MutableOperationalRecord = OperationalState[MutableOperationalCollection][number];

function operationRecords(state: OperationalState, collection: MutableOperationalCollection) {
  return state[collection] as MutableOperationalRecord[];
}

function operationalAudit(
  role: Role,
  collection: MutableOperationalCollection,
  before: RecordEnvelope | undefined,
  after: RecordEnvelope,
  reason: string,
  action: string,
  correlationId: string,
  context: ReturnType<typeof authorizationContextForState>
): OperationalAuditEvent {
  return {
    id: uid("AUD"), actor: context.userId, actorPersonId: context.personId, linkedUserAccountId: context.userId, actorRole: role,
    appointmentId: context.appointmentIds[0], appointmentIds: context.appointmentIds, delegationIds: context.delegationIds || [], authoritySnapshot: context.authority || [], scope: after.scope,
    action, targetCollection: collection, targetId: after.id, beforeVersion: before?.version, afterVersion: after.version,
    reason, correlationId, at: now()
  };
}

function operationalPrefix(collection: MutableOperationalCollection) {
  return ({
    programmes: "PRG", calls: "CALL", organizations: "ORG", organizationRelationships: "OREL", people: "PER", appointments: "APT", delegations: "DLG", committees: "COM", memberships: "MEM", conflictDeclarations: "CFD",
    reportingCycles: "CYC", countryReports: "AMR", corrections: "COR", documents: "DOC", templates: "TPL", recordLinks: "LNK"
  } satisfies Record<MutableOperationalCollection, string>)[collection];
}

const REQUIRED_OPERATIONAL_FIELDS: Record<MutableOperationalCollection, string[]> = {
  programmes: ["status", "countryCode", "countryName", "regionCode", "gefPhase", "agencyId", "modality", "effectiveFrom", "effectiveTo", "landscapeRationale", "priorPhaseLessons", "strategy", "assurance"],
  calls: ["programmeId", "title", "callVersion", "effectiveFrom", "effectiveTo", "eligibilityRuleVersion", "templateRequirementVersion", "requiredDocumentCodes", "allowedOrganizationTypes", "currency", "maximumRequestAmount"],
  organizations: ["legalName", "displayName", "typeCode", "registrationCountry", "eligibility", "bankReadiness"],
  organizationRelationships: ["organizationId", "relatedOrganizationId", "role", "effectiveFrom"],
  people: ["preferredName", "officialName", "countryCode", "contactVisibility", "affiliations"],
  appointments: ["personId", "roleCode", "authority", "startDate", "appointingBody"],
  delegations: ["delegatingAppointmentId", "delegatePersonId", "delegateRole", "authority", "startDate", "endDate", "reason", "evidenceVersionId"],
  committees: ["name", "typeCode", "programmeId", "mandate", "quorumRule"],
  memberships: ["committeeId", "personId", "seat", "representation", "voting", "startDate"],
  conflictDeclarations: ["committeeId", "personId", "decisionRecordId", "declaration", "reason", "declaredAt"],
  reportingCycles: ["title", "reportingType", "reportingYear", "periodStart", "periodEnd", "gefPhase", "agencyId", "programmeIds", "timezone", "scopeCountries", "opensAt", "draftDueAt", "endorsementDueAt", "countryDueAt", "validationDueAt", "locksAt", "closesAt", "eligibilityRuleVersion", "indicatorSetVersion", "templateSetVersion", "narrativeTemplateVersion", "validationRuleVersion", "assignmentRuleVersion", "eligibilityContract", "sectionConfiguration", "validationRules"],
  countryReports: ["programmeId", "cycleId", "reportingYear", "sourceProjects", "narratives"],
  corrections: ["targetCollection", "targetId", "targetVersion", "fieldName", "originalValue", "proposedValue", "reason", "severity", "evidenceVersionIds", "impact"],
  documents: ["documentCode", "title", "language", "lifecyclePhases", "classification", "sensitivity", "rightsStatus", "publicationStatus", "apiExposure", "aiEligibility", "versions"],
  templates: ["templateCode", "title", "documentCodes", "lifecyclePhases", "effectiveFrom", "documentVersionId"],
  recordLinks: ["documentVersionId", "hostCollection", "hostId", "purpose"]
};

function validateOperationalCreate(collection: MutableOperationalCollection, body: Record<string, unknown>) {
  const missing = REQUIRED_OPERATIONAL_FIELDS[collection].filter((key) => body[key] === undefined || body[key] === null || body[key] === "");
  if (missing.length) throw new HttpError(422, `Required operational fields are missing: ${missing.join(", ")}.`);
  const vocabularyIssues = controlledVocabularyIssues(collection, body);
  if (vocabularyIssues.length) throw new HttpError(422, vocabularyIssues[0], vocabularyIssues);
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function requestedCreateScope(body: Record<string, unknown>) {
  const value = body.scope && typeof body.scope === "object" && !Array.isArray(body.scope)
    ? body.scope as Record<string, unknown>
    : {};
  return {
    countryCode: optionalString(value.countryCode),
    programmeId: optionalString(value.programmeId),
    agencyId: optionalString(value.agencyId),
    recordIds: Array.isArray(value.recordIds) ? [...new Set(value.recordIds.map(String).filter(Boolean))] : []
  };
}

function countryReportOutputManifest(
  report: CountryReport,
  outputs: CountryReport["outputVersions"],
  idempotentReplay = false
) {
  if (!report.snapshot) throw new HttpError(409, "The output manifest no longer resolves to a frozen report snapshot.");
  return {
    reportId: report.id,
    reportVersion: outputs[0]?.sourceReportVersion || report.version,
    scope: report.scope,
    generatedAt: outputs[0]?.generatedAt,
    snapshotId: report.snapshot.id,
    templateSetVersion: outputs[0]?.templateSetVersion || report.snapshot.templateSetVersion,
    outputs,
    resultSources: report.sourceProjects.map((source) => ({
      projectId: source.projectId,
      resultRecordId: source.resultRecordId,
      resultVersionId: source.resultVersionId,
      resultVersion: source.resultVersion,
      resultChecksum: source.sourceChecksum,
      evidenceVersionIds: source.evidenceVersionIds
    })),
    reconciliation: {
      projectCount: report.snapshot.projectCount,
      indicatorTotals: report.snapshot.indicatorTotals,
      cofinancingActual: report.snapshot.cofinancingActual
    },
    ...(idempotentReplay ? { idempotentReplay: true } : {})
  };
}

function countryReportOutputBytesAreAvailable(
  database: BackendDatabase,
  reportId: string,
  output: CountryReport["outputVersions"][number]
) {
  const stored = database.reportOutput(output.id);
  if (!stored || stored.reportId !== reportId || stored.size !== stored.content.length) return false;
  const checksum = `sha256:${createHash("sha256").update(stored.content).digest("hex")}`;
  return stored.checksum === checksum && output.checksum === checksum && (output.size === undefined || output.size === stored.size);
}

function assertCreateDimension(context: ReturnType<typeof authorizationContextForState>, dimension: "country" | "programme" | "agency", value?: string) {
  if (!value) return;
  const authorized = dimension === "country" ? context.countryCodes : dimension === "programme" ? context.programmeIds : context.agencyIds;
  if (!authorized.includes("*") && !authorized.includes(value)) {
    throw new HttpError(403, `The requested ${dimension} scope is outside the active appointment.`);
  }
}

export class BackendDomain {
  constructor(readonly database: BackendDatabase) {}

  private mutate<T>(role: MutableActorRole, action: string, target: string, summary: string, fn: (state: BackendState) => T): { result: T; revision: number; updatedAt: string } {
    this.database.db.exec("BEGIN IMMEDIATE");
    try {
      const state = this.database.state();
      const result = fn(state);
      const revision = this.database.writeState(state);
      this.database.audit(accountRoleForActor(role), action, target, summary);
      this.database.db.exec("COMMIT");
      return { result, ...revision };
    } catch (error) {
      this.database.db.exec("ROLLBACK");
      throw error;
    }
  }

  snapshot(roleValue: Role): RoleSnapshot {
    const role = operationalRole(roleValue);
    const state = this.database.state();
    const context = authorizationContextForState(migrateOperationalState(state.operations), roleValue);
    const operations = migrateOperationalState(state.operations);
    const records = state.records.filter((record) => isGenericWorkflowSection(record.section) && workflowRecordAccess(record, role, state.records, operations));
    return {
      records: records.map((record) => workflowRecordForRoleView(
        record,
        role,
        role === "reviewer" ? reviewerAssignedApplicationVersionId(state.records, record.id, context.personId, operations) : undefined
      )),
      supportCases: state.supportCases.filter((item) => item.requesterRole === role),
      preferences: state.preferences[role] ? { [role]: state.preferences[role] } : {}
    };
  }

  operationsSnapshot(roleValue: Role) {
    if (roleValue === "public") throw new HttpError(403, "Operational business data is not available to this account type.");
    const state = this.database.state();
    const operationsState = migrateOperationalState(state.operations);
    const context = authorizationContextForState(operationsState, roleValue);
    const accessibleDecisionIds = roleValue === "nsc" ? state.records.filter((record) => (
      record.section === "decisions" && record.assignedRoles.includes("nsc") && scopeAllows(context, record)
    )).map((record) => record.id) : [];
    if (roleValue === "reviewer") return reviewerAssignmentOperationalState(operationsState, state.records, context.personId);
    return operationalSnapshotForRole(operationsState, roleValue, accessibleDecisionIds);
  }

  gmsSnapshot(roleValue: Role) {
    if (!["programme-assistant", "national-coordinator", "cpmt"].includes(roleValue)) {
      throw new HttpError(403, "Operational GMS data is not available to this account type.");
    }
    const state = this.database.state();
    return gmsSnapshotForRole(migrateGmsState(state.gms), migrateOperationalState(state.operations), roleValue);
  }

  createGms(roleValue: Role, collection: Exclude<GmsCollection, "projectionScenarios">, payload: unknown, correlationIdValue?: string) {
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const values = body.values && typeof body.values === "object" && !Array.isArray(body.values) ? body.values as Record<string, unknown> : {};
    const reason = String(body.reason || "").trim();
    if (!reason) throw new HttpError(422, "A creation reason is required.");
    return this.mutate(roleValue as MutableActorRole, `gms.${collection}.create`, String(values.code || collection), reason, (state) => {
      try {
        const result = createGmsRecord(migrateGmsState(state.gms), migrateOperationalState(state.operations), {
          collection, role: roleValue, actor: `demo-${roleValue}`, reason,
          correlationId: String(correlationIdValue || uid("CORR")), values
        });
        state.gms = result.state;
        return result.record;
      } catch (error) {
        const message = error instanceof Error ? error.message : "The GMS record could not be created.";
        throw new HttpError(/active role|active appointment|outside the active/i.test(message) ? 403 : /already exists/i.test(message) ? 409 : 422, message);
      }
    });
  }

  updateGms(roleValue: Role, collection: Exclude<GmsCollection, "projectionScenarios">, id: string, payload: unknown, correlationIdValue?: string) {
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const values = body.values && typeof body.values === "object" && !Array.isArray(body.values) ? body.values as Record<string, unknown> : {};
    const reason = String(body.reason || "").trim();
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1 || !reason) throw new HttpError(422, "Expected version and edit reason are required.");
    return this.mutate(roleValue as MutableActorRole, `gms.${collection}.update`, id, reason, (state) => {
      try {
        const result = updateGmsRecord(migrateGmsState(state.gms), migrateOperationalState(state.operations), {
          collection, id, expectedVersion, role: roleValue, actor: `demo-${roleValue}`, reason,
          correlationId: String(correlationIdValue || uid("CORR")), values
        });
        state.gms = result.state;
        return result.record;
      } catch (error) {
        const message = error instanceof Error ? error.message : "The GMS record could not be updated.";
        throw new HttpError(/Expected version|already exists/i.test(message) ? 409 : /active role|active appointment|outside the active/i.test(message) ? 403 : /not found/i.test(message) ? 404 : 422, message);
      }
    });
  }

  transitionGms(roleValue: Role, collection: GmsCollection, id: string, payload: unknown, correlationIdValue?: string, idempotencyKeyValue?: string) {
    if (["public", "reviewer"].includes(roleValue)) throw new HttpError(403, "The active account cannot perform operational GMS transitions.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const toStatus = String(body.toStatus || "").trim();
    const reason = String(body.reason || "").trim();
    const values = body.values && typeof body.values === "object" && !Array.isArray(body.values) ? body.values as Record<string, unknown> : {};
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1 || !toStatus || !reason) throw new HttpError(422, "Expected version, target state and reason are required.");
    const correlationId = String(correlationIdValue || uid("CORR"));
    const idempotencyKey = String(idempotencyKeyValue || "");
    return this.mutate(roleValue as MutableActorRole, `gms.${collection}.transition.${toStatus}`, id, reason, (state) => {
      try {
        const result = transitionGmsRecord(migrateGmsState(state.gms), migrateOperationalState(state.operations), {
          collection, id, expectedVersion, toStatus, reason, role: roleValue, actor: `demo-${roleValue}`, correlationId, idempotencyKey, values
        });
        state.gms = result.state;
        return result.record;
      } catch (error) {
        const message = error instanceof Error ? error.message : "The GMS transition failed.";
        throw new HttpError(/Expected version|idempotency|cannot transition/i.test(message) ? 409 : /active role|active assignment/i.test(message) ? 403 : 422, message);
      }
    });
  }

  gmsExport(roleValue: Role, collection: GmsCollection, filters: Record<string, string> = {}) {
    const snapshot = this.gmsSnapshot(roleValue);
    const records = filterGmsRecords(snapshot[collection] as GmsRecord[], filters);
    return gmsExportManifest(snapshot, collection, records, filters);
  }

  learningProgress(roleValue: Role): LearningProgressRecord {
    if (roleValue === "public") throw new HttpError(401, "Sign in to save learning progress.");
    return this.database.state().learningProgress[roleValue] || {
      role: roleValue, progress: {}, catalogueVersion: LEARNING_CATALOGUE_VERSION, version: 0, updatedAt: ""
    };
  }

  saveLearningProgress(roleValue: Role, payload: unknown) {
    if (roleValue === "public") throw new HttpError(401, "Sign in to save learning progress.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const value = body.progress;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(422, "Learning progress must be grouped by course.");
    const courses = learningCourseContractForRole(roleValue);
    const courseLessons = new Map(courses.map((course) => [course.id, new Set(course.lessonIds)]));
    const progress: LearningProgress = {};
    for (const [courseId, lessonIds] of Object.entries(value)) {
      const allowedLessons = courseLessons.get(courseId);
      if (!allowedLessons || !Array.isArray(lessonIds) || lessonIds.some((lesson) => typeof lesson !== "string" || !allowedLessons.has(lesson))) {
        throw new HttpError(422, "Learning progress contains a course or lesson outside the active role catalogue.");
      }
      progress[courseId] = [...new Set(lessonIds as string[])];
    }
    const expectedVersion = Number(body.expectedVersion);
    return this.mutate(roleValue, "learning.progress", roleValue, "Role-aware learning progress saved", (state) => {
      const current = state.learningProgress[roleValue];
      const currentVersion = current?.version || 0;
      if (Number.isInteger(expectedVersion) && expectedVersion >= 0 && expectedVersion !== currentVersion) {
        throw new HttpError(409, "Learning progress changed in another session. Refresh before saving again.");
      }
      const record: LearningProgressRecord = {
        role: roleValue,
        progress,
        catalogueVersion: LEARNING_CATALOGUE_VERSION,
        version: currentVersion + 1,
        updatedAt: now()
      };
      state.learningProgress[roleValue] = record;
      return record;
    });
  }

  createOperationalRecord(roleValue: Role, collection: MutableOperationalCollection, payload: unknown, correlationIdValue?: string) {
    if (!canMutateCollection(roleValue, collection, "create")) throw new HttpError(403, "The active appointment cannot create this record type.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    validateOperationalCreate(collection, body);
    if (containsSensitiveFinancialField(body)) {
      throw new HttpError(422, "Bank account and routing credentials cannot be stored in operational master data.");
    }
    const requestState = this.database.state();
    const requestOperations = migrateOperationalState(requestState.operations);
    const context = authorizationContextForState(requestOperations, roleValue);
    if (!hasEffectiveAppointment(context)) throw new HttpError(403, "No active approved appointment authorizes this operational action.");
    const timestamp = now();
    const requestedScope = requestedCreateScope(body);
    let relatedProgrammeId = optionalString(body.programmeId) || requestedScope.programmeId;
    if (collection === "memberships") {
      relatedProgrammeId = requestOperations.committees.find((item) => item.id === String(body.committeeId || ""))?.programmeId || relatedProgrammeId;
    }
    if (collection === "delegations") {
      relatedProgrammeId = requestOperations.appointments.find((item) => item.id === String(body.delegatingAppointmentId || ""))?.scope.programmeId || relatedProgrammeId;
    }
    if (optionalString(body.programmeId) && requestedScope.programmeId && body.programmeId !== requestedScope.programmeId) {
      throw new HttpError(422, "The record programme and supplied scope programme must match.");
    }
    const relatedProgramme = collection === "programmes" || !relatedProgrammeId
      ? undefined
      : requestOperations.programmes.find((item) => item.id === relatedProgrammeId);
    if (relatedProgrammeId && !relatedProgramme) throw new HttpError(422, "The requested country programme does not exist.");
    let scope: RecordEnvelope["scope"] = {
      countryCode: collection === "programmes"
        ? optionalString(body.countryCode)
        : relatedProgramme?.countryCode || requestedScope.countryCode || context.countryCodes.find((item) => item !== "*"),
      programmeId: collection === "programmes"
        ? undefined
        : relatedProgramme?.id || requestedScope.programmeId || context.programmeIds.find((item) => item !== "*"),
      agencyId: collection === "programmes"
        ? optionalString(body.agencyId)
        : relatedProgramme?.agencyId || requestedScope.agencyId || context.agencyIds.find((item) => item !== "*") || "UNDP",
      recordIds: requestedScope.recordIds.length ? requestedScope.recordIds : undefined
    };
    if (relatedProgramme && requestedScope.countryCode && requestedScope.countryCode !== relatedProgramme.countryCode) {
      throw new HttpError(422, "The supplied country scope does not match the selected country programme.");
    }
    if (relatedProgramme && requestedScope.agencyId && requestedScope.agencyId !== relatedProgramme.agencyId) {
      throw new HttpError(422, "The supplied UNDP scope does not match the selected country programme.");
    }
    let scopeAnchoredByAuthorizedTarget = false;
    if (collection === "corrections") {
      const targetCollection = String(body.targetCollection || "") as CorrectionRequest["targetCollection"];
      const targetId = String(body.targetId || "");
      const target = targetCollection === "workflowRecords"
        ? requestState.records.find((item) => item.id === targetId)
        : targetCollection && targetCollection !== "auditEvents"
          ? operationRecords(requestOperations, targetCollection as MutableOperationalCollection).find((item) => item.id === targetId)
          : undefined;
      if (target && scopeAllows(context, target)) {
        if (requestedScope.countryCode && target.scope.countryCode && requestedScope.countryCode !== target.scope.countryCode) throw new HttpError(422, "Correction scope must match its target country.");
        if (requestedScope.programmeId && target.scope.programmeId && requestedScope.programmeId !== target.scope.programmeId) throw new HttpError(422, "Correction scope must match its target programme.");
        if (requestedScope.agencyId && target.scope.agencyId && requestedScope.agencyId !== target.scope.agencyId) throw new HttpError(422, "Correction scope must match its target organization.");
        const targetRecordIds = "recordIds" in target.scope && Array.isArray(target.scope.recordIds) ? target.scope.recordIds : [];
        scope = { ...target.scope, recordIds: [...new Set([...targetRecordIds, target.id, ...requestedScope.recordIds])] };
        scopeAnchoredByAuthorizedTarget = true;
      }
    }
    if (!scopeAnchoredByAuthorizedTarget) {
      assertCreateDimension(context, "country", scope.countryCode);
      const countryAuthorizesProgramme = Boolean(relatedProgramme && (context.countryCodes.includes("*") || context.countryCodes.includes(relatedProgramme.countryCode)));
      if (!countryAuthorizesProgramme) assertCreateDimension(context, "programme", scope.programmeId);
      // Programme and country assignment already constrain records whose agency is
      // inherited from the canonical programme. Require a direct agency grant only
      // when the caller supplied that dimension (or is creating the programme).
      if (requestedScope.agencyId || collection === "programmes" || context.agencyIds.length) {
        assertCreateDimension(context, "agency", scope.agencyId);
      }
    }
    for (const recordId of requestedScope.recordIds) {
      const target = requestState.records.find((item) => item.id === recordId)
        || (Object.keys(REQUIRED_OPERATIONAL_FIELDS) as MutableOperationalCollection[])
          .flatMap((item) => operationRecords(requestOperations, item)).find((item) => item.id === recordId);
      if (!target) throw new HttpError(422, `Scoped record ${recordId} does not exist.`);
      if (!scopeAllows(context, target)) throw new HttpError(403, `Scoped record ${recordId} is outside the active appointment.`);
    }
    const correlationId = String(correlationIdValue || uid("CORR"));
    return this.mutate(roleValue as MutableActorRole, `operations.${collection}.create`, collection, `Created ${collection} record`, (state) => {
      const operations = migrateOperationalState(state.operations);
      let governedBody = { ...body };
      if (collection === "programmes") {
        const suppliedStrategy = body.strategy && typeof body.strategy === "object" && !Array.isArray(body.strategy)
          ? body.strategy as CountryProgramme["strategy"]
          : undefined;
        const strategy: CountryProgramme["strategy"] = {
          version: 1,
          status: "Draft",
          summary: String(suppliedStrategy?.summary || ""),
          priorities: Array.isArray(suppliedStrategy?.priorities) ? suppliedStrategy.priorities.map(String) : [],
          focalAreas: Array.isArray(suppliedStrategy?.focalAreas) ? suppliedStrategy.focalAreas.map(String) : [],
          targetGroups: Array.isArray(suppliedStrategy?.targetGroups) ? suppliedStrategy.targetGroups.map(String) : [],
          targetGeographies: Array.isArray(suppliedStrategy?.targetGeographies) ? suppliedStrategy.targetGeographies.map(String) : [],
          selectionCriteria: Array.isArray(suppliedStrategy?.selectionCriteria) ? suppliedStrategy.selectionCriteria.map(String) : []
        };
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          strategy,
          strategyVersions: [{ ...strategy, createdAt: timestamp, createdBy: context.userId }],
          assurance: { status: "Not reviewed", note: "", agencyId: String(body.agencyId) }
        };
        const candidate = {
          countryCode: String(body.countryCode), agencyId: String(body.agencyId), effectiveFrom: String(body.effectiveFrom),
          effectiveTo: typeof body.effectiveTo === "string" ? body.effectiveTo : undefined,
          status: String(governedBody.status)
        };
        const overlap = operations.programmes.find((programme) => programmePeriodsOverlap(programme, candidate));
        if (overlap) throw new HttpError(409, `Country programme period overlaps ${overlap.code}. Close, supersede or link the prior programme first.`);
      }
      if (collection === "calls") {
        const programmeId = String(body.programmeId || "");
        const programme = operations.programmes.find((item) => item.id === programmeId);
        if (!programme || !scopeAllows(context, programme)) throw new HttpError(404, "The call's country programme is not available in the active appointment.");
        const duplicate = operations.calls.find((item) => item.programmeId === programmeId && item.callVersion === Number(body.callVersion));
        if (duplicate) throw new HttpError(409, `Call version ${body.callVersion} already exists for ${programme.code}.`);
        governedBody = { ...body, status: governedOperationalCreateStatus(roleValue, collection), openedAt: undefined, closedAt: undefined };
      }
      if (collection === "organizations") {
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          addresses: Array.isArray(body.addresses) ? body.addresses : [],
          contactLinks: Array.isArray(body.contactLinks) ? body.contactLinks : [],
          eligibility: [],
          bankReadiness: { status: "Not assessed" },
          statusHistory: [{ status: "Prospect", effectiveAt: timestamp, reason: "Organization created", actor: context.userId }],
          identityProvenance: {
            legalName: { sourceSystem: "SGP KLP temporary backend", sourceRecordId: "created-in-klp", verificationStatus: "Unverified" }
          }
        };
        const structureIssues = structuredOperationalPatchIssues(operations, roleValue, "organizations", {} as RecordEnvelope, {
          addresses: governedBody.addresses,
          contactLinks: governedBody.contactLinks,
          primaryContactPersonId: governedBody.primaryContactPersonId,
          websites: governedBody.websites
        });
        if (structureIssues.length) throw new HttpError(422, structureIssues[0], structureIssues);
      }
      if (collection === "organizationRelationships") {
        const organization = operations.organizations.find((item) => item.id === String(body.organizationId || ""));
        const relatedOrganization = operations.organizations.find((item) => item.id === String(body.relatedOrganizationId || ""));
        if (!organization || !relatedOrganization || !scopeAllows(context, organization) || !scopeAllows(context, relatedOrganization)) {
          throw new HttpError(422, "Both organizations in a relationship must exist in the active assignment.");
        }
        if (organization.id === relatedOrganization.id) throw new HttpError(422, "An organization cannot have an effective relationship with itself.");
        if (String(body.effectiveTo || "9999-12-31") < String(body.effectiveFrom || "")) throw new HttpError(422, "The organization relationship ends before it starts.");
        const evidenceVersionId = optionalString(body.evidenceVersionId);
        if (!evidenceVersionId) throw new HttpError(422, "Governed organization relationship evidence is required.");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, [evidenceVersionId]);
        if (evidenceIssues.length) throw new HttpError(422, "Organization relationship evidence is unresolved.", evidenceIssues);
        const duplicate = operations.organizationRelationships.find((item) => (
          item.status === "Active" && item.role === body.role
          && ((item.organizationId === organization.id && item.relatedOrganizationId === relatedOrganization.id)
            || (item.organizationId === relatedOrganization.id && item.relatedOrganizationId === organization.id))
          && item.effectiveFrom <= String(body.effectiveTo || "9999-12-31")
          && String(body.effectiveFrom) <= (item.effectiveTo || "9999-12-31")
        ));
        if (duplicate) throw new HttpError(409, `The effective relationship overlaps ${duplicate.code}. End or supersede it first.`);
        scope = {
          ...organization.scope,
          recordIds: [...new Set([...(organization.scope.recordIds || []), organization.id, relatedOrganization.id])]
        };
        governedBody = { ...body, status: governedOperationalCreateStatus(roleValue, collection) };
      }
      if (collection === "people") {
        const personBody = { ...body };
        // Account binding belongs to the identity service, never to the generic
        // person-create endpoint—even when the caller is a platform administrator.
        delete personBody.linkedUserId;
        delete personBody.linkedUserIds;
        const affiliations = Array.isArray(personBody.affiliations) ? personBody.affiliations : [];
        for (const value of affiliations) {
          const affiliation = value && typeof value === "object" ? value as Record<string, unknown> : {};
          const organization = operations.organizations.find((item) => item.id === String(affiliation.organizationId || ""));
          if (!organization || !scopeAllows(context, organization)) throw new HttpError(422, "Every affiliation must resolve to an organization in the active appointment.");
        }
        const structureIssues = structuredOperationalPatchIssues(operations, roleValue, "people", {} as RecordEnvelope, { affiliations });
        if (structureIssues.length) throw new HttpError(422, structureIssues[0], structureIssues);
        governedBody = personBody;
      }
      if (collection === "reportingCycles") {
        const scopeCountries = new Set(Array.isArray(body.scopeCountries) ? body.scopeCountries.map(String) : []);
        const overlap = operations.reportingCycles.find((cycle) => (
          cycle.reportingYear === Number(body.reportingYear)
          && cycle.reportingType === String(body.reportingType)
          && cycle.agencyId === String(body.agencyId)
          && !["Closed", "Archived"].includes(cycle.status)
          && cycle.scopeCountries.some((countryCode) => scopeCountries.has(countryCode))
        ));
        if (overlap) throw new HttpError(409, `Reporting-cycle scope overlaps ${overlap.code}. Clone as a successor only after the existing scope is closed or archived.`);
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          configurationVersion: 1,
          overrides: [],
          approvals: [],
          assignmentExceptions: [],
          materialChangeImpact: undefined
        };
      }
      if (collection === "countryReports") {
        const programmeId = String(body.programmeId || "");
        const cycleId = String(body.cycleId || "");
        const reportingYear = Number(body.reportingYear);
        const duplicate = operations.countryReports.find((report) => (
          report.programmeId === programmeId && report.cycleId === cycleId && report.reportingYear === reportingYear
          && report.status !== "Superseded"
        ));
        if (duplicate) throw new HttpError(409, `An active country report already exists for this programme, cycle and reporting year (${duplicate.code}).`);
        const cycle = operations.reportingCycles.find((item) => item.id === cycleId);
        const programme = operations.programmes.find((item) => item.id === programmeId);
        if (!cycle || !programme || !cycle.programmeIds.includes(programmeId)) throw new HttpError(422, "The reporting cycle and country programme combination is not configured.");
        if (cycle.status !== "Open") throw new HttpError(422, "A country report can be opened only from an Open reporting cycle.");
        if (reportingYear !== cycle.reportingYear) throw new HttpError(422, "The country report year must match its reporting cycle.");
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          sourceProjects: [],
          candidateEvaluation: { ruleVersion: cycle.eligibilityRuleVersion, evaluatedAt: timestamp, candidateProjectIds: [], systemExcludedProjectIds: [] },
          adjustments: [],
          representativeExamples: [],
          representativeExampleDetails: [],
          narrativeGovernance: {
            progress: { guidanceVersion: cycle.narrativeTemplateVersion, maxWords: 180, sourceLinks: [] },
            inclusion: { guidanceVersion: cycle.narrativeTemplateVersion, maxWords: 140, sourceLinks: [] },
            broaderContributions: { guidanceVersion: cycle.narrativeTemplateVersion, maxWords: 140, sourceLinks: [] }
          },
          snapshot: undefined,
          snapshotHistory: [],
          endorsement: undefined,
          validation: undefined,
          supersedesId: undefined,
          supersededById: undefined,
          reopenImpact: undefined,
          reviewHistory: [],
          outputVersions: [],
          events: [{ id: uid("EVT"), type: "Opened", at: timestamp, recipientAppointmentIds: operations.appointments.filter((appointment) => appointment.scope.programmeId === programmeId && appointment.status === "Active").map((appointment) => appointment.id), deduplicationKey: `${cycleId}:${programme.countryCode}:opened` }]
        };
      }
      if (collection === "conflictDeclarations") {
        const personId = String(body.personId || "");
        const decisionRecordId = String(body.decisionRecordId || "");
        const committee = operations.committees.find((item) => item.id === String(body.committeeId || ""));
        const person = operations.people.find((item) => item.id === personId);
        const decision = state.records.find((item) => item.id === decisionRecordId && item.section === "decisions");
        const review = state.records.find((item) => item.id === decisionRecordId && item.section === "reviews");
        const reviewerDeclaration = roleValue === "reviewer";
        const governedTarget = reviewerDeclaration ? review : decision;
        const governedTargetAuthorized = reviewerDeclaration
          ? Boolean(committee && context.programmeIds.includes(committee.programmeId))
          : Boolean(committee && person && scopeAllows(context, committee) && scopeAllows(context, person));
        if (!committee || !person || !governedTarget || !governedTargetAuthorized) {
          throw new HttpError(422, reviewerDeclaration
            ? "Review conflict declarations require the assigned reviewer, an in-scope committee register and an actual governed review record."
            : "Conflict declarations require an in-scope committee member and an actual governed decision record.");
        }
        if (reviewerDeclaration && (!reviewerWorkflowAssignmentMatches(review!, operations, context.personId)
          || personId !== context.personId || review!.values.reviewerPersonId !== personId)) {
          throw new HttpError(403, "A reviewer can record a conflict declaration only for their own effective governed review assignment.");
        }
        if (!reviewerDeclaration && !scopeAllows(context, decision!)) {
          throw new HttpError(422, "Conflict declarations require an in-scope committee member and an actual governed decision record.");
        }
        if (committee.programmeId !== governedTarget.scope.programmeId) throw new HttpError(422, "The selected committee and governed record must belong to the same country programme.");
        const effectiveDate = timestamp.slice(0, 10);
        const membership = reviewerDeclaration ? undefined : operations.memberships.find((item) => item.committeeId === committee.id && item.personId === person.id
          && item.status === "Active" && item.startDate <= effectiveDate && (!item.endDate || item.endDate >= effectiveDate));
        if (!reviewerDeclaration && !membership) throw new HttpError(422, "The person is not an effective member of the selected committee.");
        if (roleValue === "nsc" && personId !== context.personId) throw new HttpError(403, "A committee member can record only their own conflict declaration.");
        if (roleValue === "nsc" && !context.recordIds.includes(decisionRecordId)) throw new HttpError(403, "The decision record is outside the active committee appointment.");
        const evidenceVersionId = String(body.evidenceVersionId || "");
        const assignedAppointmentId = reviewerDeclaration ? String(review!.values.reviewerAppointmentId || "") : "";
        const assignedAppointment = reviewerDeclaration ? operations.appointments.find((item) => item.id === assignedAppointmentId) : undefined;
        if (reviewerDeclaration && (!assignedAppointment || assignedAppointment.personId !== personId
          || assignedAppointment.roleCode !== "TAG_REVIEWER" || assignedAppointment.evidenceVersionId !== evidenceVersionId)) {
          throw new HttpError(422, "Review conflict evidence must be the exact evidence for the effective assigned TAG appointment.");
        }
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, evidenceVersionId ? [evidenceVersionId] : []);
        if (evidenceIssues.length) throw new HttpError(422, "Conflict declaration evidence is unresolved.", evidenceIssues);
        const duplicate = operations.conflictDeclarations.find((item) => item.personId === personId && item.decisionRecordId === decisionRecordId && item.status === "Active");
        if (duplicate) throw new HttpError(409, `An active declaration already exists for this member and decision (${duplicate.code}).`);
        const appointmentId = assignedAppointment?.id || operations.appointments.find((item) => item.personId === personId && item.status === "Active" && item.approved
          && item.startDate <= effectiveDate && (!item.endDate || item.endDate >= effectiveDate)
          && (item.scope.programmeId === committee.programmeId || item.scope.recordIds?.includes(decisionRecordId)))?.id;
        const governedTargetRecordIds = "recordIds" in governedTarget.scope && Array.isArray(governedTarget.scope.recordIds)
          ? governedTarget.scope.recordIds : [];
        scope = { ...governedTarget.scope, recordIds: [...new Set([...governedTargetRecordIds, governedTarget.id])] };
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          declaredAt: timestamp,
          appointmentId,
          resolvedAt: undefined,
          resolvedBy: undefined
        };
      }
      if (collection === "appointments") {
        const personId = String(body.personId || "");
        const person = operations.people.find((item) => item.id === personId);
        if (!person || !scopeAllows(context, person)) throw new HttpError(404, "The appointed person is not available in the active assignment.");
        const roleCode = String(body.roleCode || "");
        const startDate = String(body.startDate || "");
        const suppliedEndDate = typeof body.endDate === "string" && body.endDate ? body.endDate : undefined;
        const endDate = suppliedEndDate || "9999-12-31";
        const authority = Array.isArray(body.authority) ? [...new Set(body.authority.map(String).map((value) => value.trim()).filter(Boolean))] : [];
        if (startDate > endDate) throw new HttpError(422, "Appointment dates must form a valid effective period.");
        const overlap = operations.appointments.find((appointment) => appointment.personId === personId && appointment.roleCode === roleCode
          && appointment.status === "Active" && appointment.scope.programmeId === scope.programmeId
          && appointment.startDate <= endDate && startDate <= (appointment.endDate || "9999-12-31"));
        if (overlap) throw new HttpError(409, `The appointment overlaps active term ${overlap.code}. End or supersede the existing term first.`);
        if (!authority.length || !body.evidenceVersionId) throw new HttpError(422, "Appointment authority and governed appointment evidence are required.");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, [String(body.evidenceVersionId)]);
        if (evidenceIssues.length) throw new HttpError(422, "Appointment evidence is unresolved.", evidenceIssues);
        governedBody = {
          ...body,
          authority,
          endDate: suppliedEndDate,
          status: governedOperationalCreateStatus(roleValue, collection),
          approved: false
        };
      }
      if (collection === "committees") {
        governedBody = { ...body, status: governedOperationalCreateStatus(roleValue, collection) };
      }
      if (collection === "delegations") {
        const sourceAppointment = operations.appointments.find((appointment) => appointment.id === String(body.delegatingAppointmentId || ""));
        const delegatePerson = operations.people.find((person) => person.id === String(body.delegatePersonId || ""));
        const delegatedAuthority = Array.isArray(body.authority) ? body.authority.map(String) : [];
        const effectiveDate = timestamp.slice(0, 10);
        if (!sourceAppointment || !sourceAppointment.approved || sourceAppointment.status !== "Active"
          || sourceAppointment.startDate > effectiveDate || (sourceAppointment.endDate && sourceAppointment.endDate < effectiveDate)) {
          throw new HttpError(422, "Delegation requires an effective active approved source appointment.");
        }
        if (!scopeAllows(context, sourceAppointment)) throw new HttpError(403, "The source appointment is outside the active assignment.");
        if (roleValue !== "platform-admin" && (sourceAppointment.personId !== context.personId || !context.appointmentIds.includes(sourceAppointment.id))) {
          throw new HttpError(403, "A country user may delegate authority only from their own effective appointment.");
        }
        if (!delegatePerson || delegatePerson.status !== "Active" || !scopeAllows(context, delegatePerson)) throw new HttpError(422, "The delegate person must be active and exist in the active assignment.");
        if (delegatePerson.id === sourceAppointment.personId) throw new HttpError(422, "Delegated authority must be assigned to another person.");
        const delegateRole = String(body.delegateRole || "");
        if (!isRole(delegateRole) || delegateRole === "public") throw new HttpError(422, "Delegation requires a valid signed-in delegate role.");
        const evidenceVersionId = String(body.evidenceVersionId || "");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, evidenceVersionId ? [evidenceVersionId] : []);
        if (evidenceIssues.length) throw new HttpError(422, "Delegation evidence is unresolved.", evidenceIssues);
        if (!delegatedAuthority.length) throw new HttpError(422, "Delegation requires at least one bounded authority code.");
        if (delegatedAuthority.some((authority) => !sourceAppointment.authority.includes(authority))) throw new HttpError(422, "Delegation authority cannot exceed the delegator's appointment authority.");
        if (String(body.startDate) < sourceAppointment.startDate || String(body.endDate) > (sourceAppointment.endDate || "9999-12-31") || String(body.startDate) > String(body.endDate)) throw new HttpError(422, "Delegation dates must be bounded by the source appointment.");
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          revokedAt: undefined,
          revokedBy: undefined
        };
      }
      if (collection === "memberships") {
        const committee = operations.committees.find((item) => item.id === String(body.committeeId || ""));
        const person = operations.people.find((item) => item.id === String(body.personId || ""));
        if (!committee || !person || !scopeAllows(context, committee) || !scopeAllows(context, person)) throw new HttpError(404, "Committee and person must exist in the active assignment.");
        if (String(body.startDate) > String(body.endDate || "9999-12-31")) throw new HttpError(422, "Membership dates must form a valid effective period.");
        const overlap = operations.memberships.find((membership) => membership.committeeId === String(body.committeeId) && membership.personId === String(body.personId)
          && ["Draft", "Active"].includes(membership.status) && membership.startDate <= String(body.endDate || "9999-12-31") && String(body.startDate) <= (membership.endDate || "9999-12-31"));
        if (overlap) throw new HttpError(409, `Committee membership overlaps active term ${overlap.code}.`);
        const evidenceVersionId = String(body.evidenceVersionId || "");
        if (!evidenceVersionId) throw new HttpError(422, "Membership appointment evidence is required.");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, [evidenceVersionId]);
        if (evidenceIssues.length) throw new HttpError(422, "Membership evidence is unresolved.", evidenceIssues);
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          expertise: Array.isArray(body.expertise) ? body.expertise.map(String) : [],
          functions: Array.isArray(body.functions) ? body.functions.map(String) : []
        };
      }
      if (collection === "corrections") {
        const targetCollection = String(body.targetCollection || "") as CorrectionRequest["targetCollection"];
        const targetId = String(body.targetId || "");
        const targetVersion = Number(body.targetVersion);
        const fieldName = String(body.fieldName || "");
        const target = targetCollection === "workflowRecords"
          ? state.records.find((item) => item.id === targetId)
          : targetCollection && targetCollection !== "auditEvents"
            ? operationRecords(operations, targetCollection as MutableOperationalCollection).find((item) => item.id === targetId)
            : undefined;
        if (!target || !scopeAllows(context, target)) throw new HttpError(404, "Correction target not found in the active assignment.");
        if (target.version !== targetVersion) throw new HttpError(409, `Correction target is stale. Expected version ${targetVersion}; current version is ${target.version}.`);
        const targetValue = targetCollection === "workflowRecords"
          ? (target as WorkflowRecord).values[fieldName]
          : (target as unknown as Record<string, unknown>)[fieldName];
        const recordedOriginal = String(body.originalValue ?? "");
        const currentOriginal = typeof targetValue === "string" ? targetValue : JSON.stringify(targetValue);
        if (recordedOriginal !== currentOriginal) throw new HttpError(409, "Correction original value no longer matches the frozen target version.");
        const policy = correctionFieldPolicy(targetCollection, fieldName);
        const severity = ["Low", "Medium", "High"].includes(String(body.severity)) ? String(body.severity) as CorrectionRequest["severity"] : "Medium";
        const evidenceVersionIds = Array.isArray(body.evidenceVersionIds) ? body.evidenceVersionIds.map(String).filter(Boolean) : [];
        if (!evidenceVersionIds.length) throw new HttpError(422, "At least one governed evidence version is required to create a correction.");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, evidenceVersionIds);
        if (evidenceIssues.length) throw new HttpError(422, "Correction evidence is unresolved.", evidenceIssues);
        const impact = Array.isArray(body.impact) ? body.impact.map(String).filter(Boolean) : [];
        if (!impact.length) throw new HttpError(422, "At least one downstream impact must be recorded.");
        const sla = correctionSla(severity, timestamp);
        const ownerAppointment = operations.appointments.find((appointment) => (
          appointment.status === "Active" && appointment.approved
          && (!scope.programmeId || appointment.scope.programmeId === scope.programmeId || appointment.scope.recordIds?.includes(targetId))
          && (appointment.roleCode === "CPMT" || appointment.authority.includes("correction.triage"))
        ));
        const escalationRecipientAppointmentIds = operations.appointments.filter((appointment) => (
          appointment.status === "Active" && appointment.approved
          && (!scope.programmeId || appointment.scope.programmeId === scope.programmeId || appointment.scope.recordIds?.includes(targetId))
          && appointment.roleCode === "CPMT"
        )).map((appointment) => appointment.id);
        const ownerAppointmentId = ownerAppointment?.id || context.appointmentIds[0];
        governedBody = {
          ...body,
          status: governedOperationalCreateStatus(roleValue, collection),
          severity,
          evidenceVersionIds,
          impact,
          requester: context.personId || context.userId,
          requesterAppointmentId: context.appointmentIds[0],
          workflowClass: correctionWorkflowClass(
            targetCollection,
            fieldName,
            "status" in target ? String(target.status) : target.section === "proposals" && target.stageIndex === 0 ? "Draft" : "Submitted",
            (target as { source?: { system?: string } }).source?.system
          ),
          policyCode: policy.code,
          minimumApprovals: policy.minimumApprovals,
          recalculationRequired: policy.recalculationRequired,
          owner: ownerAppointmentId || context.userId,
          ownerAppointmentId,
          dueAt: sla.dueAt,
          escalationAt: sla.escalationAt,
          escalationRecipientAppointmentIds,
          notificationEvents: ownerAppointmentId ? [{ type: "Assigned", at: timestamp, recipientAppointmentIds: [ownerAppointmentId], deduplicationKey: `${targetId}:${fieldName}:assigned:${ownerAppointmentId}` }] : [],
          approvals: [],
          reconciliation: []
        };
      }
      if (collection === "documents") {
        governedBody = {
          ...body,
          status: "Active",
          rightsStatus: "Review required",
          publicationStatus: "Not reviewed",
          apiExposure: "Not reviewed",
          aiEligibility: "Not reviewed",
          retentionState: "Active",
          versions: []
        };
      }
      if (collection === "templates") {
        governedBody = { ...body, status: governedOperationalCreateStatus(roleValue, collection) };
      }
      const id = uid(operationalPrefix(collection));
      const code = typeof governedBody.code === "string" && governedBody.code.trim() ? governedBody.code.trim() : id;
      if (collection === "programmes") scope = { ...scope, programmeId: id };
      const initialStatus = governedOperationalCreateStatus(roleValue, collection) || String(governedBody.status || "Draft");
      const record = {
        ...governedBody, id, code, scope, status: initialStatus, version: 1,
        createdAt: timestamp, createdBy: context.userId, updatedAt: timestamp, updatedBy: context.userId,
        source: { system: "SGP KLP temporary backend", recordId: id, observedAt: timestamp, authority: "working-copy" as const }
      } as MutableOperationalRecord;
      (operations[collection] as MutableOperationalRecord[]) = [record, ...operationRecords(operations, collection)];
      operations.auditEvents.push(operationalAudit(roleValue, collection, undefined, record, "Record created", `${collection}.create`, correlationId, context));
      state.operations = operations;
      return record;
    });
  }

  async generateCountryReportOutputs(roleValue: Role, id: string, payload: unknown, correlationIdValue?: string) {
    if (roleValue !== "cpmt") {
      throw new HttpError(403, "The active appointment cannot generate annual-report outputs.");
    }
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const reason = String(body.reason || "").trim();
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1 || !reason) {
      throw new HttpError(422, "Expected version and action reason are required.");
    }
    const correlationId = String(correlationIdValue || uid("CORR"));
    const sourceState = this.database.state();
    const sourceOperations = migrateOperationalState(sourceState.operations);
    const sourceReport = sourceOperations.countryReports.find((item) => item.id === id);
    const sourceContext = authorizationContextForState(sourceOperations, roleValue);
    if (!sourceReport || !scopeAllows(sourceContext, sourceReport)) throw new HttpError(404, "Country report not found in the active assignment.");
    const idempotencyKey = String(body.idempotencyKey || `outputs:${sourceReport.snapshot?.id || "unfrozen"}`);
    const prior = sourceOperations.idempotency[idempotencyKey];
    if (prior) {
      const outputs = sourceReport.outputVersions.filter((item) => item.snapshotId === sourceReport.snapshot?.id);
      if (prior.resultId !== id || !outputs.length) throw new HttpError(409, "The idempotency key is already bound to another operation.");
      if (outputs.every((output) => countryReportOutputBytesAreAvailable(this.database, id, output))) {
        return {
          result: { report: sourceReport, manifest: countryReportOutputManifest(sourceReport, outputs, true) },
          ...this.database.revision()
        };
      }
      // Older builds persisted only output metadata. Treat that incomplete set
      // as repairable and replace it atomically with materialized artifacts.
    }
    if (sourceReport.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${sourceReport.version}.`);
    if (sourceReport.status !== "Locked" || !sourceReport.snapshot) throw new HttpError(422, "Outputs can be generated only from a locked aggregation snapshot.");
    const sourceCycle = sourceOperations.reportingCycles.find((cycle) => cycle.id === sourceReport.cycleId);
    if (!sourceCycle) throw new HttpError(422, "The reporting-cycle configuration for this output is unavailable.");

    const generatedAt = now();
    const outputIds = Object.fromEntries(
      (["docx", "xlsx", "pdf", "json"] as AmrOutputFormat[]).map((format) => [format, uid(`AMR-${format}`)])
    ) as Record<AmrOutputFormat, string>;
    const artifacts = await generateAmrOutputArtifacts(sourceReport, sourceCycle, generatedAt, outputIds);

    this.database.db.exec("BEGIN IMMEDIATE");
    try {
      const state = this.database.state();
      const operations = migrateOperationalState(state.operations);
      const current = operations.countryReports.find((item) => item.id === id);
      const context = authorizationContextForState(operations, roleValue);
      if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Country report not found in the active assignment.");
      const concurrentPrior = operations.idempotency[idempotencyKey];
      if (concurrentPrior) {
        const outputs = current.outputVersions.filter((item) => item.snapshotId === current.snapshot?.id);
        if (concurrentPrior.resultId !== id || !outputs.length) throw new HttpError(409, "The idempotency key is already bound to another operation.");
        if (outputs.every((output) => countryReportOutputBytesAreAvailable(this.database, id, output))) {
          this.database.db.exec("COMMIT");
          return {
            result: { report: current, manifest: countryReportOutputManifest(current, outputs, true) },
            ...this.database.revision()
          };
        }
      }
      if (current.version !== sourceReport.version || current.version !== expectedVersion) {
        throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
      }
      if (current.status !== "Locked" || !current.snapshot || current.snapshot.id !== sourceReport.snapshot.id) {
        throw new HttpError(409, "The locked report snapshot changed while outputs were being generated.");
      }
      const currentCycle = operations.reportingCycles.find((cycle) => cycle.id === current.cycleId);
      if (!currentCycle || currentCycle.version !== sourceCycle.version || currentCycle.templateSetVersion !== sourceCycle.templateSetVersion) {
        throw new HttpError(409, "The reporting-cycle configuration changed while outputs were being generated.");
      }
      const generated = artifacts.map((artifact) => artifact.metadata);
      const updated: CountryReport = {
        ...current,
        outputVersions: [
          ...current.outputVersions.filter((output) => output.snapshotId !== current.snapshot?.id),
          ...generated
        ],
        version: current.version + 1,
        updatedAt: generatedAt,
        updatedBy: context.userId
      };
      operations.countryReports = operations.countryReports.map((item) => item.id === id ? updated : item);
      operations.idempotency[idempotencyKey] = { resultId: id, at: generatedAt };
      operations.auditEvents.push(operationalAudit(roleValue, "countryReports", current, updated, reason, "countryReports.outputs.generate", correlationId, context));
      state.operations = operations;
      const revision = this.database.writeState(state);
      for (const artifact of artifacts) {
        this.database.putReportOutput({
          id: artifact.metadata.id,
          reportId: current.id,
          name: artifact.fileName,
          type: artifact.mimeType,
          size: artifact.bytes.length,
          checksum: artifact.metadata.checksum,
          content: artifact.bytes,
          generatedAt
        });
      }
      this.database.audit(roleValue, "operations.countryReports.outputs", id, reason);
      this.database.db.exec("COMMIT");
      return {
        result: { report: updated, manifest: countryReportOutputManifest(updated, generated) },
        ...revision
      };
    } catch (error) {
      this.database.db.exec("ROLLBACK");
      throw error;
    }
  }

  performOperationalAction(roleValue: Role, collection: MutableOperationalCollection, id: string, action: string, payload: unknown, correlationIdValue?: string) {
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const reason = String(body.reason || "").trim();
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1 || !reason) throw new HttpError(422, "Expected version and action reason are required.");
    const correlationId = String(correlationIdValue || uid("CORR"));

    if (collection === "organizations" && action === "eligibility") {
      if (!canMutateCollection(roleValue, collection, "update")) throw new HttpError(403, "The active appointment cannot assess organization eligibility.");
      return this.mutate(roleValue as MutableActorRole, "operations.organizations.eligibility", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.organizations.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Organization not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        const status = String(body.status || "");
        const ruleVersion = String(body.ruleVersion || "");
        const evidenceVersionIds = Array.isArray(body.evidenceVersionIds) ? body.evidenceVersionIds.map(String) : [];
        if (!["Eligible", "Ineligible", "Needs support", "Expired"].includes(status) || !ruleVersion || !evidenceVersionIds.length) throw new HttpError(422, "Eligibility status, rule version and at least one evidence version are required.");
        const eligibilityEvidenceIssues = governedEvidenceIssues(operations, roleValue, evidenceVersionIds);
        if (eligibilityEvidenceIssues.length) throw new HttpError(422, "Eligibility evidence is unresolved.", eligibilityEvidenceIssues);
        const eligibilityReasons = Array.isArray(body.reasons) ? body.reasons.map(String).filter((item) => item.trim()) : [reason];
        if (!eligibilityReasons.length) throw new HttpError(422, "At least one eligibility rationale is required.");
        const updated: Organization = {
          ...current,
          eligibility: [...current.eligibility, {
            id: uid("ELG"), status: status as Organization["eligibility"][number]["status"], assessedAt: now(),
            assessedBy: context.userId, ruleVersion, reasons: eligibilityReasons,
            expiresAt: typeof body.expiresAt === "string" ? body.expiresAt : undefined, evidenceVersionIds
          }],
          version: current.version + 1, updatedAt: now(), updatedBy: context.userId
        };
        operations.organizations = operations.organizations.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "organizations", current, updated, reason, "organizations.eligibility", correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "calls" && ["open", "close", "cancel"].includes(action)) {
      if (!["national-coordinator", "platform-admin"].includes(roleValue)) throw new HttpError(403, "Country or platform authority is required to change a call state.");
      return this.mutate(roleValue as MutableActorRole, `operations.calls.${action}`, id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.calls.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Call not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (action === "open") {
          if (current.status !== "Draft") throw new HttpError(409, "Only a Draft call can be opened.");
          const readiness = callReadiness(operations, current.id);
          if (!readiness.ready) throw new HttpError(422, "The call cannot open until programme, governance and template prerequisites resolve.", readiness.blockers);
        } else if (action === "close" && current.status !== "Open") throw new HttpError(409, "Only an Open call can be closed.");
        else if (action === "cancel" && !["Draft", "Open"].includes(current.status)) throw new HttpError(409, "Only a Draft or Open call can be cancelled.");
        const timestamp = now();
        const updated: ProgrammeCall = {
          ...current, status: action === "open" ? "Open" : action === "close" ? "Closed" : "Cancelled",
          openedAt: action === "open" ? timestamp : current.openedAt,
          closedAt: action === "close" || action === "cancel" ? timestamp : current.closedAt,
          version: current.version + 1, updatedAt: timestamp, updatedBy: context.userId
        };
        operations.calls = operations.calls.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "calls", current, updated, reason, `calls.${action}`, correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "reportingCycles" && action === "approve-configuration") {
      if (roleValue !== "platform-admin") throw new HttpError(403, "Only platform administration can record reporting-cycle configuration approval.");
      const approverId = String(body.approverId || "").trim();
      if (!approverId) throw new HttpError(422, "An approving account identifier is required.");
      return this.mutate(roleValue, "operations.reportingCycles.approve-configuration", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.reportingCycles.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Reporting cycle not found.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (!["Draft", "Scheduled"].includes(current.status)) throw new HttpError(409, "Only a Draft or Scheduled reporting cycle can receive configuration approval.");
        if (current.approvals.some((item) => item.actor === approverId)) throw new HttpError(409, "This approving account has already approved the current configuration.");
        const timestamp = now();
        const updated: ReportingCycle = {
          ...current,
          approvals: [...current.approvals, { actor: approverId, at: timestamp, action: "Configuration approved" }],
          version: current.version + 1,
          updatedAt: timestamp,
          updatedBy: context.userId
        };
        operations.reportingCycles = operations.reportingCycles.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "reportingCycles", current, updated, reason, "reportingCycles.approve-configuration", correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "reportingCycles" && action === "clone-amendment") {
      if (roleValue !== "platform-admin") throw new HttpError(403, "Only platform administration can create a material reporting-cycle amendment.");
      const secondApprover = String(body.secondApprover || "").trim();
      const decision = String(body.decision || "Supersede configuration") as NonNullable<ReportingCycle["materialChangeImpact"]>["decision"];
      if (!secondApprover || secondApprover === `demo-${roleValue}` || !["No impact", "Supersede configuration", "Migrate drafts"].includes(decision)) throw new HttpError(422, "A distinct second approver and explicit submission-impact decision are required.");
      return this.mutate(roleValue as MutableActorRole, "operations.reportingCycles.clone-amendment", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.reportingCycles.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Reporting cycle not found.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (!["Open", "Review", "Locked"].includes(current.status)) throw new HttpError(409, "Material amendments are cloned only after a cycle has opened.");
        const timestamp = now();
        const amendmentId = uid("CYC");
        const affectedReports = operations.countryReports.filter((report) => report.cycleId === current.id);
        const amendment: ReportingCycle = {
          ...current,
          id: amendmentId,
          code: `${current.code}-CFG-${current.configurationVersion + 1}`,
          title: `${current.title} amendment`,
          status: "Draft",
          configurationVersion: current.configurationVersion + 1,
          predecessorCycleId: current.id,
          successorCycleId: undefined,
          approvals: [{ actor: context.userId, at: timestamp, action: "Material change proposed" }, { actor: secondApprover, at: timestamp, action: "Impact preview approved" }],
          materialChangeImpact: { assessedAt: timestamp, countries: [...current.scopeCountries], reportIds: affectedReports.map((report) => report.id), templateIds: operations.templates.filter((template) => template.status === "Active").map((template) => template.id), decision, decidedBy: secondApprover, reason },
          version: 1,
          createdAt: timestamp,
          createdBy: context.userId,
          updatedAt: timestamp,
          updatedBy: context.userId,
          source: { system: "SGP KLP reporting-cycle amendment", recordId: amendmentId, observedAt: timestamp, authority: "working-copy" }
        };
        const linkedCurrent: ReportingCycle = { ...current, successorCycleId: amendmentId, version: current.version + 1, updatedAt: timestamp, updatedBy: context.userId };
        operations.reportingCycles = [amendment, ...operations.reportingCycles.map((item) => item.id === current.id ? linkedCurrent : item)];
        operations.countryReports = operations.countryReports.map((report) => {
          if (report.cycleId !== current.id || ["Locked", "Superseded"].includes(report.status)) return report;
          const recipients = countryReportNotificationRecipients(operations, report, "country", timestamp);
          const deduplicationKey = `${report.id}:configuration:${amendmentId}`;
          return { ...report, events: [...report.events, { id: uid("EVT"), type: "Configuration changed", at: timestamp, recipientAppointmentIds: recipients.appointmentIds, recipientDelegationIds: recipients.delegationIds, recipientPersonIds: recipients.personIds, deduplicationKey }] };
        });
        operations.auditEvents.push(
          operationalAudit(roleValue, "reportingCycles", current, linkedCurrent, reason, "reportingCycles.amendment.linked", correlationId, context),
          operationalAudit(roleValue, "reportingCycles", undefined, amendment, reason, "reportingCycles.amendment.created", correlationId, context)
        );
        state.operations = operations;
        return amendment;
      });
    }

    if (collection === "organizations" && action === "merge") {
      if (!canMutateCollection(roleValue, collection, "merge")) throw new HttpError(403, "Only platform administration can merge canonical organizations.");
      const duplicateId = String(body.duplicateId || "");
      if (!duplicateId || duplicateId === id) throw new HttpError(422, "A different duplicate organization is required.");
      return this.mutate(roleValue as MutableActorRole, "operations.organizations.merge", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const survivor = operations.organizations.find((item) => item.id === id);
        const duplicate = operations.organizations.find((item) => item.id === duplicateId);
        if (!survivor || !duplicate) throw new HttpError(404, "Both organization records must exist.");
        if (survivor.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${survivor.version}.`);
        const context = authorizationContextForState(operations, roleValue);
        if (!scopeAllows(context, survivor) || !scopeAllows(context, duplicate)) throw new HttpError(404, "Both organizations must be inside the active administrative scope.");
        const timestamp = now();
        const affectedPeople = operations.people.filter((person) => person.affiliations.some((affiliation) => affiliation.organizationId === duplicateId)).length;
        const affectedLinks = operations.recordLinks.filter((link) => link.hostCollection === "organizations" && link.hostId === duplicateId).length;
        const affectedRelationships = operations.organizationRelationships.filter((relationship) => relationship.organizationId === duplicateId || relationship.relatedOrganizationId === duplicateId).length;
        const manifest: OrganizationMergeManifest = {
          id: uid("MRG"), survivorId: id, duplicateId, status: "Rollback available", performedAt: timestamp, performedBy: context.userId,
          correlationId, affectedPeople, affectedLinks, affectedRelationships,
          before: {
            survivor: structuredClone(survivor), duplicate: structuredClone(duplicate),
            people: structuredClone(operations.people.filter((person) => person.affiliations.some((affiliation) => affiliation.organizationId === duplicateId))),
            recordLinks: structuredClone(operations.recordLinks.filter((link) => link.hostCollection === "organizations" && link.hostId === duplicateId)),
            organizationRelationships: structuredClone(operations.organizationRelationships.filter((relationship) => relationship.organizationId === duplicateId || relationship.relatedOrganizationId === duplicateId))
          }
        };
        const mergedSurvivor: Organization = {
          ...survivor,
          aliases: [...new Set([...survivor.aliases, duplicate.legalName, duplicate.displayName, ...duplicate.aliases])],
          localNames: [...new Set([...survivor.localNames, ...duplicate.localNames])],
          legacyIds: [...new Set([...survivor.legacyIds, duplicate.id, duplicate.code, ...duplicate.legacyIds])],
          eligibility: [...survivor.eligibility, ...duplicate.eligibility],
          version: survivor.version + 1, updatedAt: timestamp, updatedBy: context.userId
        };
        const retired: Organization = { ...duplicate, status: "Merged", version: duplicate.version + 1, updatedAt: timestamp, updatedBy: context.userId };
        operations.organizations = operations.organizations.map((item) => item.id === id ? mergedSurvivor : item.id === duplicateId ? retired : item);
        operations.people = operations.people.map((person) => person.affiliations.some((affiliation) => affiliation.organizationId === duplicateId)
          ? { ...person, affiliations: person.affiliations.map((affiliation) => affiliation.organizationId === duplicateId ? { ...affiliation, organizationId: id } : affiliation), version: person.version + 1, updatedAt: timestamp, updatedBy: context.userId }
          : person);
        operations.recordLinks = operations.recordLinks.map((link) => link.hostCollection === "organizations" && link.hostId === duplicateId
          ? { ...link, hostId: id, version: link.version + 1, updatedAt: timestamp, updatedBy: context.userId }
          : link);
        operations.organizationRelationships = repointOrganizationRelationships(operations.organizationRelationships, id, duplicateId, timestamp, context.userId);
        operations.organizationMergeManifests.push(manifest);
        operations.auditEvents.push(
          operationalAudit(roleValue, "organizations", survivor, mergedSurvivor, reason, "organizations.merge.survivor", correlationId, context),
          operationalAudit(roleValue, "organizations", duplicate, retired, reason, "organizations.merge.retired", correlationId, context)
        );
        state.operations = operations;
        return { survivor: mergedSurvivor, retired, manifest };
      });
    }

    if (collection === "organizations" && action === "rollback-merge") {
      if (roleValue !== "platform-admin") throw new HttpError(403, "Only platform administration can approve a canonical merge rollback.");
      const manifestId = String(body.manifestId || "");
      if (!manifestId) throw new HttpError(422, "A merge manifest is required for rollback.");
      return this.mutate(roleValue as MutableActorRole, "operations.organizations.rollback-merge", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const manifest = operations.organizationMergeManifests.find((item) => item.id === manifestId && item.survivorId === id);
        if (!manifest) throw new HttpError(404, "The merge manifest is not available in the active administrative scope.");
        if (manifest.status !== "Rollback available") throw new HttpError(409, `This merge is ${manifest.status.toLowerCase()} and cannot be rolled back.`);
        const currentSurvivor = operations.organizations.find((item) => item.id === manifest.survivorId);
        const currentDuplicate = operations.organizations.find((item) => item.id === manifest.duplicateId);
        if (!currentSurvivor || !currentDuplicate) throw new HttpError(409, "The canonical organization pair is no longer complete.");
        if (currentSurvivor.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${currentSurvivor.version}.`);
        const downstreamChange = operations.auditEvents.some((event) => (
          [manifest.survivorId, manifest.duplicateId].includes(event.targetId)
          && event.at > manifest.performedAt
          && !event.action.startsWith("organizations.merge")
        ));
        if (downstreamChange) throw new HttpError(409, "This merge has downstream governed changes and is locked against rollback; create a correction instead.");
        const timestamp = now();
        const context = authorizationContextForState(operations, roleValue);
        const restoredSurvivor: Organization = { ...structuredClone(manifest.before.survivor), version: currentSurvivor.version + 1, updatedAt: timestamp, updatedBy: context.userId };
        const restoredDuplicate: Organization = { ...structuredClone(manifest.before.duplicate), version: currentDuplicate.version + 1, updatedAt: timestamp, updatedBy: context.userId };
        operations.organizations = operations.organizations.map((item) => item.id === restoredSurvivor.id ? restoredSurvivor : item.id === restoredDuplicate.id ? restoredDuplicate : item);
        const priorPeople = new Map(manifest.before.people.map((item) => [item.id, item]));
        operations.people = operations.people.map((item) => {
          const prior = priorPeople.get(item.id);
          return prior ? { ...structuredClone(prior), version: item.version + 1, updatedAt: timestamp, updatedBy: context.userId } : item;
        });
        const priorLinks = new Map(manifest.before.recordLinks.map((item) => [item.id, item]));
        operations.recordLinks = operations.recordLinks.map((item) => {
          const prior = priorLinks.get(item.id);
          return prior ? { ...structuredClone(prior), version: item.version + 1, updatedAt: timestamp, updatedBy: context.userId } : item;
        });
        const priorRelationshipIds = new Set(manifest.before.organizationRelationships.map((item) => item.id));
        operations.organizationRelationships = [
          ...operations.organizationRelationships.filter((item) => !priorRelationshipIds.has(item.id)),
          ...manifest.before.organizationRelationships.map((prior) => {
            const current = operations.organizationRelationships.find((item) => item.id === prior.id);
            return { ...structuredClone(prior), version: (current?.version || prior.version) + 1, updatedAt: timestamp, updatedBy: context.userId };
          })
        ];
        operations.organizationMergeManifests = operations.organizationMergeManifests.map((item) => item.id === manifest.id
          ? { ...item, status: "Rolled back", rolledBackAt: timestamp, rolledBackBy: context.userId, rollbackReason: reason }
          : item);
        operations.auditEvents.push(
          operationalAudit(roleValue, "organizations", currentSurvivor, restoredSurvivor, reason, "organizations.merge.rollback.survivor", correlationId, context),
          operationalAudit(roleValue, "organizations", currentDuplicate, restoredDuplicate, reason, "organizations.merge.rollback.duplicate", correlationId, context)
        );
        state.operations = operations;
        return { survivor: restoredSurvivor, restoredDuplicate, manifest: operations.organizationMergeManifests.find((item) => item.id === manifest.id) };
      });
    }

    if (collection === "appointments" && ["approve", "revoke"].includes(action)) {
      if (roleValue !== "platform-admin") throw new HttpError(403, "Platform administration must approve appointment authority.");
      return this.mutate(roleValue as MutableActorRole, `operations.appointments.${action}`, id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.appointments.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Appointment not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (action === "approve" && current.createdBy === context.userId) throw new HttpError(403, "An appointment creator cannot approve their own authority record.");
        if (action === "approve" && (current.status !== "Pending approval" || current.approved)) throw new HttpError(409, "Only a pending, unapproved appointment can be approved.");
        if (action === "revoke" && !["Pending approval", "Active"].includes(current.status)) throw new HttpError(409, "Only a pending or active appointment can be revoked.");
        if (action === "approve") {
          if (!current.authority.length || !current.appointingBody.trim() || !current.evidenceVersionId) {
            throw new HttpError(422, "Appointment authority, appointing body and governed evidence are required before approval.");
          }
          if (current.endDate && current.startDate > current.endDate) {
            throw new HttpError(422, "Appointment dates must form a valid effective period.");
          }
          const evidenceIssues = governedEvidenceIssues(operations, roleValue, [current.evidenceVersionId]);
          if (evidenceIssues.length) throw new HttpError(422, "Appointment evidence is unresolved.", evidenceIssues);
          const overlap = operations.appointments.find((appointment) => appointment.id !== current.id
            && appointment.personId === current.personId && appointment.roleCode === current.roleCode
            && appointment.status === "Active" && appointment.approved
            && appointment.scope.programmeId === current.scope.programmeId
            && appointment.startDate <= (current.endDate || "9999-12-31")
            && current.startDate <= (appointment.endDate || "9999-12-31"));
          if (overlap) throw new HttpError(409, `The appointment overlaps active term ${overlap.code}. End or revoke the existing term first.`);
        }
        const updated: Appointment = { ...current, approved: action === "approve", status: action === "approve" ? "Active" : "Revoked", endDate: action === "revoke" ? String(body.effectiveAt || now()).slice(0, 10) : current.endDate, version: current.version + 1, updatedAt: now(), updatedBy: context.userId };
        operations.appointments = operations.appointments.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "appointments", current, updated, reason, `appointments.${action}`, correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "memberships" && ["activate", "revoke"].includes(action)) {
      const membershipAction = action as "activate" | "revoke";
      return this.mutate(roleValue as MutableActorRole, `operations.memberships.${action}`, id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.memberships.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Committee membership not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (!canPerformMembershipAction(roleValue, current.status, membershipAction)) throw new HttpError(403, "The active appointment cannot perform this membership action from the current state.");
        if (membershipAction === "activate") {
          if (!current.evidenceVersionId) throw new HttpError(422, "Membership appointment evidence is required before activation.");
          const evidenceIssues = governedEvidenceIssues(operations, roleValue, [current.evidenceVersionId]);
          if (evidenceIssues.length) throw new HttpError(422, "Membership evidence is unresolved.", evidenceIssues);
          const overlap = operations.memberships.find((membership) => membership.id !== current.id
            && membership.committeeId === current.committeeId && membership.personId === current.personId && membership.status === "Active"
            && membership.startDate <= (current.endDate || "9999-12-31") && current.startDate <= (membership.endDate || "9999-12-31"));
          if (overlap) throw new HttpError(409, `Committee membership overlaps active term ${overlap.code}.`);
        }
        const timestamp = now();
        const updated: CommitteeMembership = {
          ...current,
          status: membershipAction === "activate" ? "Active" : "Revoked",
          endDate: membershipAction === "revoke" ? String(body.effectiveAt || timestamp).slice(0, 10) : current.endDate,
          version: current.version + 1,
          updatedAt: timestamp,
          updatedBy: context.userId
        };
        operations.memberships = operations.memberships.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "memberships", current, updated, reason, `memberships.${action}`, correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "delegations" && action === "revoke") {
      if (roleValue !== "platform-admin") throw new HttpError(403, "Platform administration must revoke delegated authority.");
      return this.mutate(roleValue as MutableActorRole, "operations.delegations.revoke", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const context = authorizationContextForState(operations, roleValue);
        const current = operations.delegations.find((item) => item.id === id);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Delegation not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (current.status !== "Active") throw new HttpError(409, "Only an active delegation can be revoked.");
        const timestamp = now();
        const updated: Delegation = { ...current, status: "Revoked", revokedAt: timestamp, revokedBy: context.userId, endDate: timestamp.slice(0, 10), version: current.version + 1, updatedAt: timestamp, updatedBy: context.userId };
        operations.delegations = operations.delegations.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "delegations", current, updated, reason, "delegations.revoke", correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "committees" && action === "members") {
      if (!canMutateCollection(roleValue, "memberships", "create")) throw new HttpError(403, "The active appointment cannot manage committee membership.");
      return this.mutate(roleValue as MutableActorRole, "operations.committees.members.create", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const committee = operations.committees.find((item) => item.id === id);
        const personId = String(body.personId || "");
        const person = operations.people.find((item) => item.id === personId);
        const context = authorizationContextForState(operations, roleValue);
        if (!committee || !person || !scopeAllows(context, committee) || !scopeAllows(context, person)) throw new HttpError(404, "Committee and person must exist in the active assignment.");
        if (committee.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${committee.version}.`);
        const timestamp = now();
        const startDate = String(body.startDate || timestamp.slice(0, 10));
        const endDate = typeof body.endDate === "string" ? body.endDate : undefined;
        if (startDate > (endDate || "9999-12-31")) throw new HttpError(422, "Membership dates must form a valid effective period.");
        const overlap = operations.memberships.find((membership) => membership.committeeId === id && membership.personId === personId && ["Draft", "Active"].includes(membership.status)
          && membership.startDate <= (endDate || "9999-12-31") && startDate <= (membership.endDate || "9999-12-31"));
        if (overlap) throw new HttpError(409, `Committee membership overlaps active term ${overlap.code}.`);
        const evidenceVersionId = typeof body.evidenceVersionId === "string" ? body.evidenceVersionId : undefined;
        if (!evidenceVersionId) throw new HttpError(422, "Membership appointment evidence is required.");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, [evidenceVersionId]);
        if (evidenceIssues.length) throw new HttpError(422, "Membership evidence is unresolved.", evidenceIssues);
        const membershipId = uid("MEM");
        const membership: CommitteeMembership = {
          id: membershipId, code: membershipId, status: governedOperationalCreateStatus(roleValue, "memberships") || "Draft", version: 1, createdAt: timestamp, createdBy: context.userId,
          updatedAt: timestamp, updatedBy: context.userId, source: { system: "SGP KLP temporary backend", observedAt: timestamp, authority: "working-copy" },
          scope: committee.scope, committeeId: id, personId, seat: String(body.seat || "Member"), representation: String(body.representation || "Not recorded"),
          expertise: Array.isArray(body.expertise) ? body.expertise.map(String) : [], voting: body.voting !== false,
          functions: Array.isArray(body.functions) ? body.functions.map(String) : [], startDate,
          endDate, evidenceVersionId
        };
        operations.memberships = [membership, ...operations.memberships];
        operations.auditEvents.push(operationalAudit(roleValue, "memberships", undefined, membership, reason, "committees.members.create", correlationId, context));
        state.operations = operations;
        return membership;
      });
    }

    if (collection === "programmes" && action === "strategy-versions") {
      return this.mutate(roleValue as MutableActorRole, "operations.programmes.strategy-version", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.programmes.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Country programme not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        const strategy = body.strategy && typeof body.strategy === "object" ? body.strategy as Partial<CountryProgramme["strategy"]> : {};
        const nextStatus = String(strategy.status || "Draft") as CountryProgramme["strategy"]["status"];
        if (!["Draft", "In review", "Approved", "Superseded"].includes(nextStatus)) throw new HttpError(422, "A valid strategy state is required.");
        if (!canPublishProgrammeStrategy(roleValue, nextStatus)) throw new HttpError(403, "The active role cannot publish this country-strategy state.");
        const timestamp = now();
        const nextStrategy = { ...current.strategy, ...strategy, version: current.strategy.version + 1, status: nextStatus, approvedAt: nextStatus === "Approved" ? timestamp : undefined };
        const priorVersions = nextStatus === "Approved"
          ? current.strategyVersions.map((item) => item.status === "Approved" ? { ...item, status: "Superseded" as const } : item)
          : current.strategyVersions;
        const updated: CountryProgramme = {
          ...current,
          strategy: nextStrategy,
          strategyVersions: [...priorVersions, { ...nextStrategy, createdAt: timestamp, createdBy: context.userId }],
          version: current.version + 1,
          updatedAt: timestamp,
          updatedBy: context.userId
        };
        operations.programmes = operations.programmes.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "programmes", current, updated, reason, "programmes.strategy-version", correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "documents" && action === "versions") {
      if (!canMutateCollection(roleValue, "documents", "update")) throw new HttpError(403, "The active appointment cannot add a document version.");
      return this.mutate(roleValue as MutableActorRole, "operations.documents.version", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.documents.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Document not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        const fileName = String(body.fileName || "");
        const checksum = String(body.checksum || "");
        const storageLocator = String(body.storageLocator || "");
        if (!fileName || !checksum || !storageLocator) throw new HttpError(422, "File name, checksum and controlled storage locator are required.");
        if (current.versions.some((version) => version.checksum === checksum)) {
          throw new HttpError(409, "A document version with this checksum already exists.");
        }
        const versionId = uid("DV");
        const updated: DocumentRecord = { ...current, versions: [...current.versions, { id: versionId, versionLabel: String(body.versionLabel || `v${current.versions.length + 1}.0`), fileName, mimeType: String(body.mimeType || "application/octet-stream"), size: Number(body.size || 0), checksum, storageLocator, createdAt: now(), createdBy: context.userId, supersedesId: current.versions.at(-1)?.id }], version: current.version + 1, updatedAt: now(), updatedBy: context.userId };
        operations.documents = operations.documents.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "documents", current, updated, reason, "documents.version", correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "countryReports" && action === "adjustments") {
      return this.mutate(roleValue as MutableActorRole, "operations.countryReports.adjustment", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.countryReports.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Country report not found in the active assignment.");
        if (!canAdjustCountryReport(roleValue, current.status, context)) throw new HttpError(403, "Only the active National Coordinator appointment may adjust the eligible project basket before endorsement or after return.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        const projectId = String(body.projectId || "");
        if (!current.sourceProjects.some((item) => item.projectId === projectId)) throw new HttpError(422, "The adjusted project is not in the resolved candidate basket.");
        if (typeof body.include !== "boolean") throw new HttpError(422, "The adjustment must explicitly include or exclude the project.");
        const category = String(body.category || "").trim();
        const evidenceVersionIds = Array.isArray(body.evidenceVersionIds) ? body.evidenceVersionIds.map(String).filter(Boolean) : [];
        if (!category || !evidenceVersionIds.length) throw new HttpError(422, "A controlled adjustment category and at least one evidence version are required.");
        if (evidenceVersionIds.some((versionId) => !operations.documents.some((document) => document.versions.some((version) => version.id === versionId)))) throw new HttpError(422, "Every adjustment evidence version must resolve to governed document content.");
        const timestamp = now();
        const updated: CountryReport = {
          ...current,
          status: "Projects selected",
          adjustments: [...current.adjustments, { projectId, include: body.include, category, reason, evidenceVersionIds, actor: context.userId, at: timestamp }],
          snapshotHistory: current.snapshot ? [...(current.snapshotHistory || []), current.snapshot] : current.snapshotHistory || [],
          snapshot: undefined,
          endorsement: undefined,
          validation: undefined,
          version: current.version + 1,
          updatedAt: timestamp,
          updatedBy: context.userId
        };
        operations.countryReports = operations.countryReports.map((item) => item.id === id ? updated : item);
        operations.auditEvents.push(operationalAudit(roleValue, "countryReports", current, updated, reason, "countryReports.adjustment", correlationId, context));
        state.operations = operations;
        return updated;
      });
    }

    if (collection === "countryReports" && action === "reopen") {
      if (roleValue !== "platform-admin") throw new HttpError(403, "Only reporting-cycle administration may reopen a locked country report.");
      return this.mutate(roleValue, "operations.countryReports.reopen", id, reason, (state) => {
        const operations = migrateOperationalState(state.operations);
        const current = operations.countryReports.find((item) => item.id === id);
        const context = authorizationContextForState(operations, roleValue);
        if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Country report not found in the active assignment.");
        if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
        if (current.status !== "Locked" || !current.snapshot) throw new HttpError(409, "Only a locked country report with a frozen snapshot can be reopened.");
        const timestamp = now();
        const successorId = uid("AMR");
        const successor: CountryReport = {
          ...current, id: successorId, code: `${current.code}-R${current.version + 1}`, status: "Returned", version: 1,
          createdAt: timestamp, createdBy: context.userId, updatedAt: timestamp, updatedBy: context.userId,
          source: { system: "SGP KLP temporary backend", recordId: successorId, observedAt: timestamp, authority: "working-copy" },
          supersedesId: current.id, snapshot: undefined, snapshotHistory: [...(current.snapshotHistory || []), current.snapshot],
          endorsement: undefined, validation: undefined, outputVersions: [],
          reopenImpact: { assessedAt: timestamp, reason, decidedBy: context.userId, sourceReportId: current.id, sourceSnapshotId: current.snapshot.id, retainedOutputIds: current.outputVersions.map((item) => item.id), affectedRecordIds: [current.id, successorId] },
          reviewHistory: [...current.reviewHistory, { type: "Reopened", at: timestamp, actor: context.userId, appointmentId: context.appointmentIds[0], snapshotId: current.snapshot.id, reason }],
          events: [...current.events, { id: uid("EVT"), type: "Reopened", at: timestamp, recipientAppointmentIds: operations.appointments.filter((appointment) => appointment.scope.programmeId === current.programmeId && appointment.status === "Active").map((appointment) => appointment.id), deduplicationKey: `${current.id}:reopened:${current.version}` }]
        };
        const superseded: CountryReport = { ...current, status: "Superseded", supersededById: successorId, version: current.version + 1, updatedAt: timestamp, updatedBy: context.userId };
        operations.countryReports = [successor, ...operations.countryReports.map((item) => item.id === current.id ? superseded : item)];
        operations.auditEvents.push(operationalAudit(roleValue, "countryReports", current, superseded, reason, "countryReports.superseded", correlationId, context));
        operations.auditEvents.push(operationalAudit(roleValue, "countryReports", undefined, successor, reason, "countryReports.reopen.successor", correlationId, context));
        state.operations = operations;
        return successor;
      });
    }

    throw new HttpError(404, "This operational action is not defined for the requested record type.");
  }

  updateOperationalRecord(roleValue: Role, collection: MutableOperationalCollection, id: string, payload: unknown, correlationIdValue?: string) {
    if (!canMutateCollection(roleValue, collection, "update")) throw new HttpError(403, "The active appointment cannot update this record type.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const patch = body.patch && typeof body.patch === "object" ? body.patch as Record<string, unknown> : {};
    const reason = String(body.reason || "").trim();
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1 || !reason) throw new HttpError(422, "Expected version and change reason are required.");
    const correlationId = String(correlationIdValue || uid("CORR"));
    return this.mutate(roleValue as MutableActorRole, `operations.${collection}.update`, id, reason, (state) => {
      const operations = migrateOperationalState(state.operations);
      const context = authorizationContextForState(operations, roleValue);
      const current = operationRecords(operations, collection).find((item) => item.id === id);
      if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Record not found in the active assignment.");
      if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
      if (collection === "programmes") {
        const authorizationIssues = programmeMaintenanceIssues(roleValue, patch);
        if (authorizationIssues.length) throw new HttpError(403, authorizationIssues[0], authorizationIssues);
        const statusIssues = programmeStatusTransitionIssues(current.status, patch.status);
        if (statusIssues.length) throw new HttpError(409, statusIssues[0], statusIssues);
        if (patch.status === "Active" && current.status !== "Active") {
          const prospective = {
            ...operations,
            programmes: operations.programmes.map((item) => item.id === current.id ? { ...item, status: "Active" } : item)
          };
          const readiness = programmeReadiness(prospective, current.id);
          if (!readiness.ready) throw new HttpError(422, "Country programme activation prerequisites are unresolved.", readiness.blockers);
        }
      }
      if (collection === "committees") {
        const authorizationIssues = committeeMaintenanceIssues(roleValue, current.status, patch);
        if (authorizationIssues.length) throw new HttpError(403, authorizationIssues[0], authorizationIssues);
      }
      if (collection === "countryReports") {
        const preparationIssues = countryReportPreparationMutationIssues(roleValue, current as CountryReport, patch, context);
        if (preparationIssues.length) throw new HttpError(403, preparationIssues[0], preparationIssues);
      }
      const validationErrors = validateOperationalPatch(collection, current, patch);
      if (validationErrors.length) throw new HttpError(422, validationErrors[0], validationErrors);
      if (["organizations", "organizationRelationships", "people", "conflictDeclarations"].includes(collection)) {
        const structureIssues = structuredOperationalPatchIssues(
          operations,
          roleValue,
          collection as "organizations" | "organizationRelationships" | "people" | "conflictDeclarations",
          current,
          patch
        );
        if (structureIssues.length) throw new HttpError(422, structureIssues[0], structureIssues);
      }
      if (collection === "countryReports" && Array.isArray(patch.representativeExampleDetails)) {
        const report = current as CountryReport;
        const exampleIssues = representativeExampleIssues(
          operations,
          roleValue,
          report,
          patch.representativeExampleDetails,
          Object.prototype.hasOwnProperty.call(patch, "representativeExamples") ? patch.representativeExamples : undefined
        );
        if (exampleIssues.length) throw new HttpError(422, exampleIssues[0], exampleIssues);
      }
      if (collection === "people" && ["Inactive", "Restricted"].includes(String(patch.status || ""))) {
        const activeAppointments = operations.appointments.filter((appointment) => appointment.personId === current.id && appointment.status === "Active");
        if (activeAppointments.length) throw new HttpError(409, `End or revoke ${activeAppointments.length} active appointment(s) before deactivating this person.`);
      }
      if (collection === "committees" && ["Inactive", "Superseded"].includes(String(patch.status || ""))) {
        const activeMemberships = operations.memberships.filter((membership) => membership.committeeId === current.id && membership.status === "Active");
        if (activeMemberships.length) throw new HttpError(409, `End ${activeMemberships.length} active membership(s) before deactivating this committee.`);
      }
      const timestamp = now();
      let updated = { ...current, ...patch, version: current.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableOperationalRecord;
      if (collection === "countryReports" && Array.isArray(patch.representativeExampleDetails)) {
        updated = {
          ...updated,
          representativeExamples: patch.representativeExampleDetails.map((value) => String(value && typeof value === "object" ? (value as Record<string, unknown>).projectId || "" : "")).filter(Boolean)
        } as MutableOperationalRecord;
      }
      if (collection === "countryReports" && (current as CountryReport).snapshot && Object.keys(patch).some((field) => ["narratives", "representativeExamples", "representativeExampleDetails"].includes(field))) {
        const report = updated as CountryReport;
        const previous = current as CountryReport;
        updated = {
          ...report,
          status: previous.status === "Aggregated" ? "Projects selected" : previous.status,
          snapshotHistory: [...(previous.snapshotHistory || []), previous.snapshot!],
          snapshot: undefined,
          endorsement: undefined,
          validation: undefined,
          outputVersions: []
        };
      }
      if (collection === "conflictDeclarations" && ["Resolved", "Withdrawn"].includes(String(patch.status || ""))) {
        updated = { ...updated, resolvedAt: timestamp, resolvedBy: context.userId } as MutableOperationalRecord;
      }
      if (collection === "organizations" && typeof patch.status === "string" && patch.status !== current.status) {
        const organization = current as Organization;
        updated = { ...updated, statusHistory: [...organization.statusHistory, { status: patch.status as Organization["statusHistory"][number]["status"], effectiveAt: timestamp, reason, actor: context.userId }] } as MutableOperationalRecord;
      }
      if (collection === "reportingCycles" && Object.keys(patch).length) {
        updated = { ...updated, approvals: [] } as MutableOperationalRecord;
      }
      (operations[collection] as MutableOperationalRecord[]) = operationRecords(operations, collection).map((item) => item.id === id ? updated : item);
      operations.auditEvents.push(operationalAudit(roleValue, collection, current, updated, reason, `${collection}.update`, correlationId, context));
      state.operations = operations;
      return updated;
    });
  }

  transitionOperationalRecord(roleValue: Role, collection: "reportingCycles" | "countryReports" | "corrections", id: string, payload: unknown, correlationIdValue?: string, idempotencyKeyValue?: string) {
    if (!canMutateCollection(roleValue, collection, "transition")) throw new HttpError(403, "The active appointment cannot perform this transition.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const status = String(body.status || "");
    const reason = String(body.reason || "").trim();
    if (!Number.isInteger(expectedVersion) || !status || !reason) throw new HttpError(422, "Expected version, target state and reason are required.");
    const correlationId = String(correlationIdValue || uid("CORR"));
    return this.mutate(roleValue as MutableActorRole, `operations.${collection}.transition`, id, reason, (state) => {
      const operations = migrateOperationalState(state.operations);
      const context = authorizationContextForState(operations, roleValue);
      const idempotencyKey = String(idempotencyKeyValue || body.idempotencyKey || "").trim();
      if (idempotencyKey) {
        const replay = operations.idempotency[idempotencyKey];
        if (replay && replay.resultId !== id) throw new HttpError(409, "The idempotency key is already bound to a different record.");
        if (replay) {
          const existing = operationRecords(operations, collection).find((item) => item.id === id);
          if (existing) return existing;
        }
      }
      const current = operationRecords(operations, collection).find((item) => item.id === id);
      if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Record not found in the active assignment.");
      if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
      if (!allowedTransition(collection, current.status, status)) throw new HttpError(409, `${current.status} cannot transition to ${status}.`);
      if (!canTransitionOperationalRecord(roleValue, collection, current.status, status, collection === "corrections" ? (current as CorrectionRequest).requester : undefined, context)) {
        throw new HttpError(403, "The active appointment is not the authorized owner of this state transition.");
      }
      if (collection === "corrections" && status === "Authorized") {
        const correction = current as CorrectionRequest;
        if (correction.requester === context.personId || correction.requester === context.userId) throw new HttpError(403, "A requester cannot authorize their own protected-field correction.");
        const evidenceIssues = governedEvidenceIssues(operations, roleValue, correction.evidenceVersionIds);
        if (evidenceIssues.length) throw new HttpError(422, "Verified evidence is required before authorization.", evidenceIssues);
      }
      if (collection === "countryReports" && status === "Locked" && !(current as CountryReport).snapshot) throw new HttpError(422, "Freeze an aggregation snapshot before locking the report.");
      if (collection === "reportingCycles" && status === "Open") {
        const cycle = current as ReportingCycle;
        if (!cycle.eligibilityRuleVersion || !cycle.indicatorSetVersion || !cycle.templateSetVersion || !cycle.narrativeTemplateVersion || !cycle.validationRuleVersion || !cycle.assignmentRuleVersion) throw new HttpError(422, "Eligibility, indicator, narrative, template, assignment and validation rule versions must resolve before opening.");
        if (!(cycle.periodStart <= cycle.periodEnd && cycle.opensAt <= cycle.draftDueAt && cycle.draftDueAt <= cycle.endorsementDueAt && cycle.endorsementDueAt <= cycle.countryDueAt && cycle.countryDueAt <= cycle.validationDueAt && cycle.validationDueAt <= cycle.locksAt && cycle.locksAt <= cycle.closesAt)) throw new HttpError(422, "Open, draft, endorsement, country due, validation, lock and close dates must be chronological before opening.");
        if (!cycle.eligibilityContract.predicates.length || !cycle.sectionConfiguration.length || !cycle.validationRules.length) throw new HttpError(422, "Executable eligibility, section/guidance and validation-rule contracts must resolve before opening.");
        if (new Set(cycle.approvals.map((item) => item.actor)).size < 2) throw new HttpError(422, "Two distinct approvals are required before opening.");
        const assignmentReadiness = reportingCycleAssignmentReadiness(operations, cycle);
        if (!assignmentReadiness.ready) throw new HttpError(422, `Reporting assignments are unresolved for: ${assignmentReadiness.countries.filter((item) => item.missing.length).map((item) => `${item.countryCode} (${item.missing.join(", ")})`).join("; ")}.`);
        const blockedCountries = cycle.scopeCountries.filter((countryCode) => {
          const programme = operations.programmes.find((item) => item.countryCode === countryCode && item.status === "Active");
          return !programme || !programmeReadiness(operations, programme.id).ready;
        });
        if (blockedCountries.length) throw new HttpError(422, `Country programme readiness is unresolved for: ${blockedCountries.join(", ")}.`);
      }
      const timestamp = now();
      let auditAction = `${collection}.transition.${status}`;
      let updated = { ...current, status, version: current.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableOperationalRecord;
      if (collection === "countryReports" && status === "Country endorsed") {
        const report = current as CountryReport;
        const delegation = operations.delegations.find((item) => context.delegationIds?.includes(item.id) && item.authority.includes("report.endorse"));
        const authorityAppointmentId = delegation?.delegatingAppointmentId || context.appointmentIds[0];
        if (!report.snapshot || !context.personId || !authorityAppointmentId) throw new HttpError(422, "A frozen snapshot and effective country appointment or delegation are required for endorsement.");
        const snapshotId = report.snapshot.id;
        updated = { ...report, status, endorsement: { personId: context.personId, appointmentId: authorityAppointmentId, delegationId: delegation?.id, at: timestamp, evidenceVersionId: String(body.evidenceVersionId || snapshotId), snapshotId, attestation: String(body.attestation || reason), reservations: typeof body.reservations === "string" ? body.reservations : undefined }, version: report.version + 1, updatedAt: timestamp, updatedBy: context.userId };
      }
      if (collection === "countryReports" && status === "CPMT validated") {
        const report = current as CountryReport;
        if (!report.snapshot || !context.appointmentIds[0]) throw new HttpError(422, "A frozen snapshot and effective CPMT appointment are required for validation.");
        const findings = Array.isArray(body.findings) ? body.findings.map(String).filter(Boolean) : [String(body.findings || reason)];
        updated = { ...report, status, validation: { appointmentId: context.appointmentIds[0], at: timestamp, note: findings.join(" · "), findings, resolution: typeof body.resolution === "string" ? body.resolution : undefined, snapshotId: report.snapshot.id }, version: report.version + 1, updatedAt: timestamp, updatedBy: context.userId };
      }
      if (collection === "countryReports" && ["Country endorsed", "CPMT validated", "Returned", "Locked"].includes(status)) {
        const report = updated as CountryReport;
        const eventType = status === "Country endorsed" ? "Endorsed" : status === "CPMT validated" ? "Validated" : status as "Returned" | "Locked";
        const recipients = countryReportNotificationRecipients(operations, report, eventType === "Endorsed" ? "validation" : "country", timestamp);
        const deduplicationKey = `${report.id}:${eventType}:${report.snapshot?.id || report.version}`;
        if (!report.events.some((item) => item.deduplicationKey === deduplicationKey)) {
          updated = { ...report, events: [...report.events, { id: uid("EVT"), type: eventType, at: timestamp, recipientAppointmentIds: recipients.appointmentIds, recipientDelegationIds: recipients.delegationIds, recipientPersonIds: recipients.personIds, deduplicationKey }] };
        }
        const withEvent = updated as CountryReport;
        const historyType = eventType === "Endorsed" ? "Endorsed" : eventType === "Validated" ? "Validated" : eventType;
        updated = { ...withEvent, reviewHistory: [...withEvent.reviewHistory, { type: historyType, at: timestamp, actor: context.userId, appointmentId: context.appointmentIds[0], snapshotId: withEvent.snapshot?.id, reason }] };
      }
      if (collection === "corrections") {
        const correction = current as CorrectionRequest;
        let appliedTargetVersion = correction.appliedTargetVersion;
        if (status === "Applied") {
          if (correction.targetCollection === "workflowRecords") {
            const target = state.records.find((item) => item.id === correction.targetId);
            if (!target) throw new HttpError(404, "The correction target record no longer exists.");
            if (target.version !== correction.targetVersion) throw new HttpError(409, `Correction target version conflict. Expected ${correction.targetVersion}; current version is ${target.version}.`);
            const nextValue = correctionValue(target.values[correction.fieldName], correction.proposedValue);
            const changed: WorkflowRecord = { ...target, values: { ...target.values, [correction.fieldName]: nextValue }, version: target.version + 1, updatedAt: timestamp };
            state.records = state.records.map((item) => item.id === target.id ? changed : item);
            appliedTargetVersion = changed.version;
          } else {
            if (correction.targetCollection === "auditEvents") throw new HttpError(422, "Append-only audit records cannot be correction targets.");
            const targetCollection = correction.targetCollection as MutableOperationalCollection;
            const target = operationRecords(operations, targetCollection).find((item) => item.id === correction.targetId);
            if (!target) throw new HttpError(404, "The correction target record no longer exists.");
            if (target.version !== correction.targetVersion) throw new HttpError(409, `Correction target version conflict. Expected ${correction.targetVersion}; current version is ${target.version}.`);
            if (targetCollection === "countryReports" && target.status === "Locked") {
              const locked = target as CountryReport;
              const successorId = uid("AMR");
              const successor = {
                ...locked, id: successorId, code: `${locked.code}-COR-${correction.code}`, status: "Returned", version: 1,
                [correction.fieldName]: correctionValue((locked as unknown as Record<string, unknown>)[correction.fieldName], correction.proposedValue),
                supersedesId: locked.id, snapshot: undefined, snapshotHistory: [...(locked.snapshotHistory || []), ...(locked.snapshot ? [locked.snapshot] : [])],
                endorsement: undefined, validation: undefined, outputVersions: [], createdAt: timestamp, createdBy: context.userId, updatedAt: timestamp, updatedBy: context.userId,
                source: { system: "SGP KLP correction workflow", recordId: successorId, batchId: correlationId, observedAt: timestamp, authority: "working-copy" as const },
                events: [...locked.events, { id: uid("EVT"), type: "Reopened" as const, at: timestamp, recipientAppointmentIds: operations.appointments.filter((appointment) => appointment.scope.programmeId === locked.programmeId && appointment.status === "Active").map((appointment) => appointment.id), deduplicationKey: `${locked.id}:correction:${correction.id}` }]
              } satisfies CountryReport;
              const superseded = { ...locked, status: "Superseded", version: locked.version + 1, updatedAt: timestamp, updatedBy: context.userId } satisfies CountryReport;
              operations.countryReports = [successor, ...operations.countryReports.map((item) => item.id === locked.id ? superseded : item)];
              operations.auditEvents.push(operationalAudit(roleValue, "countryReports", locked, superseded, reason, "corrections.apply.locked-report.superseded", correlationId, context));
              operations.auditEvents.push(operationalAudit(roleValue, "countryReports", undefined, successor, reason, "corrections.apply.locked-report.successor", correlationId, context));
              appliedTargetVersion = successor.version;
            } else {
              const changed = { ...target, [correction.fieldName]: correctionValue((target as unknown as Record<string, unknown>)[correction.fieldName], correction.proposedValue), version: target.version + 1, updatedAt: timestamp, updatedBy: context.userId } as MutableOperationalRecord;
              (operations[targetCollection] as MutableOperationalRecord[]) = operationRecords(operations, targetCollection).map((item) => item.id === target.id ? changed : item);
              operations.auditEvents.push(operationalAudit(roleValue, targetCollection, target, changed, reason, "corrections.apply.target", correlationId, context));
              appliedTargetVersion = changed.version;
            }
          }
        }
        let nextStatus = status;
        let approvals = correction.approvals;
        if (status === "Authorized") {
          if (approvals.some((item) => item.actor === context.userId && item.decision === "Approved")) throw new HttpError(409, "This actor has already approved the correction.");
          approvals = [...approvals, { actor: context.userId, role: roleValue, at: timestamp, decision: "Approved" as const, reason }];
          const approvalCount = new Set(approvals.filter((item) => item.decision === "Approved").map((item) => item.actor)).size;
          if (approvalCount < (correction.minimumApprovals || correctionFieldPolicy(correction.targetCollection, correction.fieldName).minimumApprovals)) {
            nextStatus = correction.status;
            auditAction = "corrections.approval.recorded";
          }
        }
        let reconciliation = correction.reconciliation;
        if (status === "Reconciled") {
          const waivedSystems = new Set(Array.isArray(body.waivedSystems) ? body.waivedSystems.map(String) : []);
          const unresolved = reconciliation.filter((item) => item.status !== "Acknowledged" && !waivedSystems.has(item.system));
          if (unresolved.length) throw new HttpError(422, `Material reconciliation failures remain unresolved: ${unresolved.map((item) => item.system).join(", ")}.`);
          reconciliation = reconciliation.map((item) => item.status === "Acknowledged" ? item : ({ ...item, status: "Acknowledged" as const, at: timestamp, detail: `Authorized waiver: ${reason}` }));
        }
        const impactManifest = status === "Applied" ? {
          correlationId,
          affectedRecordIds: [correction.targetId, ...operations.countryReports.filter((report) => correction.impact.some((impact) => /AMR|report/i.test(impact)) && report.scope.programmeId === correction.scope.programmeId).map((report) => report.id)],
          affectedCounts: {
            targetRecords: 1,
            countryReports: operations.countryReports.filter((report) => report.scope.programmeId === correction.scope.programmeId).length,
            exports: correction.impact.filter((impact) => /export/i.test(impact)).length
          },
          recalculationResults: correction.impact.map((impact) => ({ target: impact, status: correction.recalculationRequired ? "Pending" as const : "Completed" as const, detail: correction.recalculationRequired ? "Queued after atomic source update" : "No derived recalculation required" })),
          unresolvedExceptions: reconciliation.filter((item) => item.status !== "Acknowledged").map((item) => `${item.system}: ${item.status}`)
        } : correction.impactManifest;
        const terminal = ["Reconciled", "Rejected", "Withdrawn"].includes(nextStatus);
        const stopKey = `${correction.id}:notifications-stopped`;
        const notificationEvents = terminal && !correction.notificationEvents.some((item) => item.deduplicationKey === stopKey)
          ? [...correction.notificationEvents, { type: "Stopped" as const, at: timestamp, recipientAppointmentIds: [...new Set([correction.ownerAppointmentId, ...correction.escalationRecipientAppointmentIds].filter((item): item is string => Boolean(item)))], deduplicationKey: stopKey }]
          : correction.notificationEvents;
        updated = { ...correction, status: nextStatus, approvals, reconciliation, impactManifest, notificationEvents, appliedTargetVersion, appliedAt: status === "Applied" ? timestamp : correction.appliedAt, version: correction.version + 1, updatedAt: timestamp, updatedBy: context.userId };
      }
      (operations[collection] as MutableOperationalRecord[]) = operationRecords(operations, collection).map((item) => item.id === id ? updated : item);
      if (idempotencyKey) operations.idempotency[idempotencyKey] = { resultId: id, at: timestamp };
      operations.auditEvents.push(operationalAudit(roleValue, collection, current, updated, reason, auditAction, correlationId, context));
      state.operations = operations;
      return updated;
    });
  }

  syncCountryReportSources(roleValue: Role, id: string, payload: unknown, correlationIdValue?: string, idempotencyKeyValue?: string) {
    if (!canMutateCollection(roleValue, "countryReports", "update")) throw new HttpError(403, "The active appointment cannot add results to annual reporting.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const resultVersionIds = Array.isArray(body.resultVersionIds) ? body.resultVersionIds.map(String).map((item) => item.trim()).filter(Boolean) : [];
    const reason = String(body.reason || "").trim();
    const idempotencyKey = String(idempotencyKeyValue || body.idempotencyKey || "").trim();
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1 || !resultVersionIds.length || !reason || !idempotencyKey) {
      throw new HttpError(422, "Expected version, at least one frozen result version, change reason and idempotency key are required.");
    }
    const correlationId = String(correlationIdValue || idempotencyKey);
    return this.mutate(roleValue as MutableActorRole, "operations.countryReports.sources", id, reason, (state) => {
      const operations = migrateOperationalState(state.operations);
      const context = authorizationContextForState(operations, roleValue);
      const prior = operations.idempotency[idempotencyKey];
      if (prior) {
        const existing = operations.countryReports.find((item) => item.id === prior.resultId);
        if (existing) return existing;
      }
      const current = operations.countryReports.find((item) => item.id === id);
      if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Country report not found in the active assignment.");
      if (!canAdjustCountryReport(roleValue, current.status, context)) throw new HttpError(403, "Only the active National Coordinator appointment may add governed results while the basket is adjustable.");
      if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
      const cycle = operations.reportingCycles.find((item) => item.id === current.cycleId);
      if (!cycle) throw new HttpError(422, "The reporting-cycle configuration cannot be resolved.");
      const resolved = resolveAmrResultSources(current, cycle, operations, state.records, resultVersionIds);
      if (!resolved.ok) throw new HttpError(422, "The selected result versions do not satisfy annual-report lineage rules.", resolved.errors);
      const timestamp = now();
      const merged = mergeAmrResultSources(current, resolved.values.map((item) => item.source));
      const updated: CountryReport = {
        ...current,
        ...merged,
        candidateEvaluation: { ...merged.candidateEvaluation, evaluatedAt: timestamp },
        status: "Projects selected",
        snapshotHistory: current.snapshot ? [...(current.snapshotHistory || []), current.snapshot] : current.snapshotHistory || [],
        snapshot: undefined,
        endorsement: undefined,
        validation: undefined,
        outputVersions: [],
        version: current.version + 1,
        updatedAt: timestamp,
        updatedBy: context.userId
      };
      operations.countryReports = operations.countryReports.map((item) => item.id === id ? updated : item);
      operations.idempotency[idempotencyKey] = { resultId: id, at: timestamp };
      operations.auditEvents.push(operationalAudit(roleValue, "countryReports", current, updated, reason, "countryReports.sources", correlationId, context));
      state.operations = operations;
      return updated;
    });
  }

  freezeCountryReport(roleValue: Role, id: string, payload: unknown, idempotencyKeyValue?: string) {
    if (!canMutateCollection(roleValue, "countryReports", "transition")) throw new HttpError(403, "The active appointment cannot freeze reporting data.");
    const body = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
    const expectedVersion = Number(body.expectedVersion);
    const idempotencyKey = String(idempotencyKeyValue || body.idempotencyKey || "").trim();
    if (!Number.isInteger(expectedVersion) || !idempotencyKey) throw new HttpError(422, "Expected version and idempotency key are required.");
    return this.mutate(roleValue as MutableActorRole, "operations.countryReports.snapshot", id, "Eligible project basket frozen", (state) => {
      const operations = migrateOperationalState(state.operations);
      const context = authorizationContextForState(operations, roleValue);
      const prior = operations.idempotency[idempotencyKey];
      if (prior) {
        const existing = operations.countryReports.find((item) => item.id === prior.resultId);
        if (existing) return existing;
      }
      const current = operations.countryReports.find((item) => item.id === id);
      if (!current || !scopeAllows(context, current)) throw new HttpError(404, "Country report not found in the active assignment.");
      if (!canFreezeCountryReport(roleValue, current.status, context)) throw new HttpError(403, "The active appointment cannot freeze reporting data at this state.");
      if (current.version !== expectedVersion) throw new HttpError(409, `Record version conflict. Expected ${expectedVersion}; current version is ${current.version}.`);
      const cycle = operations.reportingCycles.find((item) => item.id === current.cycleId);
      if (!cycle) throw new HttpError(422, "The reporting-cycle configuration cannot be resolved.");
      const lineageIssues = amrResultSourceLineageIssues(current, cycle, operations, state.records);
      if (lineageIssues.length) throw new HttpError(422, "The annual-report basket contains result-version lineage errors.", lineageIssues);
      const snapshot = calculateAmrSnapshot(current, now(), cycle);
      if (!snapshot.projectCount) throw new HttpError(422, "No eligible, validated project results are available for the snapshot.");
      const updated = {
        ...current,
        snapshot,
        snapshotHistory: current.snapshot ? [...(current.snapshotHistory || []), current.snapshot] : current.snapshotHistory || [],
        status: "Aggregated",
        version: current.version + 1,
        updatedAt: now(),
        updatedBy: context.userId
      };
      operations.countryReports = operations.countryReports.map((item) => item.id === id ? updated : item);
      operations.idempotency[idempotencyKey] = { resultId: id, at: now() };
      operations.auditEvents.push(operationalAudit(roleValue, "countryReports", current, updated, "Eligible project basket frozen", "countryReports.snapshot", idempotencyKey, context));
      state.operations = operations;
      return updated;
    });
  }

  createRecord(roleValue: Role, sectionValue: unknown, programmeIdValue?: unknown) {
    const role = operationalRole(roleValue);
    const context = authorizationContextForState(migrateOperationalState(this.database.state().operations), roleValue);
    if (!hasEffectiveAppointment(context)) throw new HttpError(403, "No active approved appointment authorizes this lifecycle action.");
    const section = String(sectionValue) as WorkflowSection;
    if (!WORKFLOW_SECTIONS.includes(section)) throw new HttpError(400, "Unknown workflow section.");
    if (!isGenericWorkflowSection(section) || !WORKFLOW_DEFINITIONS[section].roles.includes(role) || !canCreateWorkflowRecord(section, role)) {
      throw new HttpError(403, "This account cannot create records in that workflow.");
    }
    return this.mutate(role, "workflow.create", section, `${section} record created`, (state) => {
      const definition = WORKFLOW_DEFINITIONS[section];
      const operations = migrateOperationalState(state.operations);
      const currentContext = authorizationContextForState(operations, roleValue);
      const programme = workflowCreationProgramme(operations.programmes, [...currentContext.programmeIds, ...currentContext.recordIds], String(programmeIdValue || ""));
      if (!programme) throw new HttpError(422, "Select one active country programme within the current appointment before creating this record.");
      const timestamp = now();
      const id = uid(section.slice(0, 3));
      const record: WorkflowRecord = {
        id, section, title: `New ${definition.singular}`,
        summary: "Complete the required fields and save this record.", stageIndex: 0,
        assignedRoles: [...definition.roles], version: 1, scope: workflowCreationScope(programme),
        links: workflowCreationLinks(programme), frozenVersions: [], values: workflowCreationValues(emptyWorkflowValues(definition), section, programme), notes: [], attachments: [],
        history: [event(role, "created", `${definition.singular} created`)], createdAt: timestamp, updatedAt: timestamp
      };
      state.records = [record, ...state.records];
      return record;
    });
  }

  createGrantFromDecision(roleValue: Role, decisionId: string, idempotencyKey: string) {
    const role = operationalRole(roleValue);
    if (role !== "national-coordinator") throw new HttpError(403, "Only an effective National Coordinator appointment can convert an attested decision to a grant.");
    if (!idempotencyKey.trim()) throw new HttpError(422, "An idempotency key is required for decision-to-grant conversion.");
    return this.mutate(role, "workflow.decision.convert-to-grant", decisionId, "Attested decision converted to grant", (state) => {
      const operations = migrateOperationalState(state.operations);
      const context = authorizationContextForState(operations, roleValue);
      if (!hasEffectiveAppointment(context) || !context.authority?.includes("grant.manage")) throw new HttpError(403, "The active appointment does not include grant creation authority.");
      const replay = operations.idempotency[idempotencyKey];
      if (replay) {
        const existing = state.records.find((item) => item.id === replay.resultId && item.section === "grants");
        if (!existing) throw new HttpError(409, "The idempotent grant result is no longer available.");
        return existing;
      }
      const decision = recordForRole(state, decisionId, role);
      if (decision.section !== "decisions") throw new HttpError(422, "Only a decision record can create a grant.");
      const definition = WORKFLOW_DEFINITIONS.decisions;
      if (decision.stageIndex !== definition.stages.length - 1 || !decision.frozenVersions.length) throw new HttpError(409, "The decision outcome must be attested and frozen before grant creation.");
      if (!["Approved", "Approved with conditions"].includes(String(decision.values.outcome || ""))) throw new HttpError(409, "Only an approved or conditionally approved decision can create a grant.");
      const priorGrant = state.records.find((item) => item.section === "grants" && item.links.some((link) => link.collection === "workflowRecords" && link.id === decision.id && link.relationship === "authorizing decision"));
      if (priorGrant) throw new HttpError(409, `Decision ${decision.id} was already converted to grant ${priorGrant.id}.`);
      const applicationId = decision.links.find((link) => link.collection === "workflowRecords" && link.relationship === "application decided")?.id;
      const application = state.records.find((item) => item.id === applicationId && item.section === "proposals");
      const applicationVersion = application?.frozenVersions.at(-1);
      if (!application || !applicationVersion) throw new HttpError(422, "The decision must cite an immutable submitted application version.");
      const timestamp = now();
      const id = uid("GRT");
      const amount = Number(applicationVersion.values.requestedAmount || 0);
      const grant: WorkflowRecord = {
        id, section: "grants", title: application.title, summary: `Created from ${decision.id} and ${applicationVersion.id}.`,
        stageIndex: 0, assignedRoles: [...WORKFLOW_DEFINITIONS.grants.roles], version: 1, scope: application.scope,
        links: [
          { collection: "workflowRecords", id: decision.id, relationship: "authorizing decision" },
          { collection: "workflowRecords", id: application.id, relationship: "approved application baseline" },
          ...applicationVersion.links.filter((link) => ["programmes", "calls", "organizations", "people"].includes(link.collection))
        ],
        frozenVersions: [],
        values: {
          ...emptyWorkflowValues(WORKFLOW_DEFINITIONS.grants), grantCode: `SGP-${application.scope.countryCode || "COUNTRY"}-${id}`,
          decisionReference: decision.id, amount, startDate: timestamp.slice(0, 10), milestone: "Prepare agreement package from the approved baseline.",
          agreementSignatureStatus: "Draft", activationConditionsConfirmed: false, suspensionReason: "", closureChecklist: "", closureEvidenceComplete: false,
          decisionBaselineVersion: decision.frozenVersions.at(-1)?.id || "", decisionBaselineChecksum: decision.frozenVersions.at(-1)?.checksum || "",
          applicationBaselineVersion: applicationVersion.id, applicationBaselineChecksum: applicationVersion.checksum
        },
        notes: [], attachments: [], history: [event(role, "created", `Grant created transactionally from ${decision.id} using ${applicationVersion.id}`)], createdAt: timestamp, updatedAt: timestamp
      };
      state.records = [grant, ...state.records];
      operations.idempotency[idempotencyKey] = { resultId: grant.id, at: timestamp };
      state.operations = operations;
      return grant;
    });
  }

  createApplicationFromIntake(roleValue: Role, intakeId: string, idempotencyKey: string) {
    const role = operationalRole(roleValue);
    if (role !== "national-coordinator") throw new HttpError(403, "Only an effective National Coordinator appointment can start an application from an accepted intake.");
    if (!idempotencyKey.trim()) throw new HttpError(422, "An idempotency key is required for intake-to-application conversion.");
    return this.mutate(role, "workflow.intake.convert-to-application", intakeId, "Accepted intake converted to application", (state) => {
      const operations = migrateOperationalState(state.operations);
      const context = authorizationContextForState(operations, roleValue);
      if (!hasEffectiveAppointment(context) || !context.authority?.some((authority) => ["grant.prepare", "grant.manage"].includes(authority))) {
        throw new HttpError(403, "The active appointment does not include application preparation authority.");
      }
      const replay = operations.idempotency[idempotencyKey];
      if (replay) {
        const replayed = state.records.find((item) => item.id === replay.resultId && item.section === "proposals");
        if (!replayed) throw new HttpError(409, "The idempotent application result is no longer available.");
        return replayed;
      }
      const intake = recordForRole(state, intakeId, role);
      if (intake.section !== "intake") throw new HttpError(422, "Only an accepted intake can start an application.");
      const existing = state.records.find((item) => item.section === "proposals" && item.values.intakeRecordId === intake.id);
      if (existing) {
        operations.idempotency[idempotencyKey] = { resultId: existing.id, at: now() };
        state.operations = operations;
        return existing;
      }
      if (intake.stageIndex !== WORKFLOW_DEFINITIONS.intake.stages.length - 1 || intake.values.completenessDecision !== "Complete" || !intake.frozenVersions.length) {
        throw new HttpError(409, "The intake must be accepted, complete and frozen before an application can start.");
      }
      const timestamp = now();
      const id = uid("PRP");
      const callId = String(intake.values.callId || intake.links.find((link) => link.collection === "calls")?.id || "");
      const values: Record<string, WorkflowValue> = {
        ...emptyWorkflowValues(WORKFLOW_DEFINITIONS.proposals),
        intakeRecordId: intake.id,
        intakeSourceChannel: String(intake.values.sourceChannel || ""),
        intakeSourceReference: String(intake.values.sourceReference || ""),
        proposalCode: `${intake.scope.countryCode || "COUNTRY"}-${id}`,
        programmeId: String(intake.values.programmeId || intake.scope.programmeId || ""),
        callId,
        organizationId: String(intake.values.organizationId || ""),
        summary: intake.summary
      };
      const source: WorkflowRecord = {
        ...intake, id, section: "proposals", assignedRoles: [...WORKFLOW_DEFINITIONS.proposals.roles], stageIndex: 0, values
      };
      const application: WorkflowRecord = {
        id, section: "proposals", title: intake.title, summary: `Application started from accepted intake ${intake.id}.`,
        stageIndex: 0, assignedRoles: [...WORKFLOW_DEFINITIONS.proposals.roles], version: 1, scope: intake.scope,
        links: canonicalWorkflowLinks(source, values), frozenVersions: [], values, notes: [], attachments: [],
        history: [event(role, "created", `Application created idempotently from accepted intake ${intake.id}`)], createdAt: timestamp, updatedAt: timestamp
      };
      state.records = [application, ...state.records.map((item) => item.id === intake.id ? {
        ...item, version: item.version + 1, updatedAt: timestamp,
        links: [...item.links.filter((link) => !(link.collection === "workflowRecords" && link.relationship === "application created")), { collection: "workflowRecords", id: application.id, relationship: "application created" } as const],
        history: [...item.history, event(role, "updated", `Accepted intake converted to application ${application.id}`)]
      } : item)];
      operations.idempotency[idempotencyKey] = { resultId: application.id, at: timestamp };
      state.operations = operations;
      return application;
    });
  }

  updateRecord(roleValue: Role, id: string, payload: unknown) {
    const role = operationalRole(roleValue);
    const body = payload as { title?: unknown; summary?: unknown; values?: unknown; expectedVersion?: unknown };
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const summary = typeof body?.summary === "string" ? body.summary.trim() : "";
    const values = body?.values;
    if (!title || !summary || !validValues(values)) throw new HttpError(422, "Record title, summary and typed values are required.");
    return this.mutate(role, "workflow.update", id, "Record fields saved", (state) => {
      const current = editableRecord(state, id, role);
      if (workflowContentLocked(current.section, current.stageIndex)) throw new HttpError(409, "This submitted or terminal source version is immutable. Return or supersede it through a governed action.");
      if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== current.version) throw new HttpError(409, `Record version conflict. Expected ${body.expectedVersion}; current version is ${current.version}.`);
      const independenceIssues = reviewIndependenceIssues(current, role, values);
      if (independenceIssues.length) throw new HttpError(403, "Reviewer-owned recommendation fields cannot be changed by this role.", independenceIssues);
      const monitoringIssues = monitoringEvidenceMutationIssues(current, values);
      if (monitoringIssues.length) throw new HttpError(409, "Attested monitoring evidence cannot be overwritten.", monitoringIssues);
      const ownershipIssues = workflowRecordMutationIssues(current, role, { title, summary, values });
      if (ownershipIssues.length) throw new HttpError(403, "One or more fields are owned by another governed step.", ownershipIssues);
      const operations = migrateOperationalState(state.operations);
      const nextValues = current.section === "agreements"
        ? agreementGovernanceValues(current, values, state.records, operations)
        : values;
      const record = { ...current, title, summary, values: nextValues, links: canonicalWorkflowLinks(current, nextValues), version: current.version + 1, updatedAt: now(), history: [...current.history, event(role, "updated", "Record fields saved")] };
      replaceRecord(state, record);
      return record;
    });
  }

  advanceRecord(roleValue: Role, id: string) {
    const role = operationalRole(roleValue);
    return this.mutate(role, "workflow.advance", id, "Record advanced", (state) => {
      const current = editableRecord(state, id, role);
      const definition = WORKFLOW_DEFINITIONS[current.section];
      if (!canAdvanceWorkflowRecord(current.section, current.stageIndex, role)) {
        throw new HttpError(403, "This role may prepare fields in the current stage but cannot perform its governed handoff.");
      }
      if (current.section === "decisions" && current.stageIndex === 2) {
        throw new HttpError(409, "Use the governed decision attestation action; a generic advance cannot attest or rewrite the NSC outcome.");
      }
      const operations = migrateOperationalState(state.operations);
      const errors = [...new Set([
        ...validateWorkflowAdvance(definition, current.values, current.stageIndex),
        ...validateWorkflowReconciliation(current, state.records, operations, current.stageIndex)
      ])];
      if (errors.length) throw new HttpError(422, "Complete required fields before advancing.", errors);
      if (current.stageIndex >= definition.stages.length - 1) throw new HttpError(409, "This workflow is already complete.");
      const next = current.stageIndex + 1;
      if (current.section === "proposals" && next === 2) {
        const applicationIssues = validateGrantApplication(current.values, current.title, current.summary);
        if (applicationIssues.length) throw new HttpError(422, "The structured application package is incomplete.", applicationIssues.map((item) => item.message));
        const readiness = applicationSubmissionReadiness(operations, current.values);
        if (!readiness.ready) throw new HttpError(422, "Application submission prerequisites are unresolved.", readiness.issues.map((item) => item.message));
      }
      if (current.section === "grants") {
        const fromState = definition.stages[current.stageIndex];
        const toState = definition.stages[next];
        if (!allowedGrantTransition(fromState, toState)) throw new HttpError(409, `${fromState} cannot transition to ${toState}.`);
        const deliveryIssues = grantDeliveryValidation(current.values, toState as Parameters<typeof grantDeliveryValidation>[1], {
          operations, workflowRecords: state.records, grantId: current.id, scope: current.scope
        });
        if (deliveryIssues.length) throw new HttpError(422, "Grant delivery prerequisites are unresolved.", deliveryIssues);
      }
      if (current.section === "monitoring" || (current.section === "results" && current.stageIndex >= 1)) {
        const evidenceIssues = workflowEvidenceAuthorityIssues(current, role, operations);
        if (evidenceIssues.length) throw new HttpError(422, "Governed workflow evidence is unresolved.", evidenceIssues);
      }
      if (current.section === "monitoring" && next === definition.stages.length - 1) {
        const closureIssues = [
          !String(current.values.closureEvidenceVersionId || "").trim() ? "Closure evidence version is required before closing the visit." : "",
          !String(current.values.closureVerifiedByAppointmentId || "").trim() ? "An independent closure verifier appointment is required before closing the visit." : "",
          current.values.closureVerifiedByAppointmentId === current.values.attestedByAppointmentId ? "The closure verifier must be independent from the visit attestor." : ""
        ].filter(Boolean);
        if (closureIssues.length) throw new HttpError(422, "Monitoring closure evidence is incomplete.", closureIssues);
      }
      const timestamp = now();
      const frozen = workflowAdvanceCreatesFrozenVersion(current.section, next);
      const nextValues = current.section === "decisions" && next === 1
        ? decisionGovernanceValues(current, operations, state.records)
        : current.section === "agreements"
          ? agreementGovernanceValues(current, current.values, state.records, operations)
          : current.values;
      const reconciledCurrent = { ...current, values: nextValues, links: canonicalWorkflowLinks(current, nextValues) };
      const record = {
        ...reconciledCurrent, stageIndex: next, version: current.version + 1, updatedAt: timestamp,
        frozenVersions: frozen ? [...current.frozenVersions, freezeWorkflowVersion(reconciledCurrent, role, `${definition.stages[next]} source version`, timestamp, (() => {
          const context = authorizationContextForState(operations, roleValue);
          return { userId: context.userId, personId: context.personId, appointmentIds: context.appointmentIds, delegationIds: context.delegationIds || [] };
        })(), ["proposals", "agreements"].includes(current.section) ? workflowDocumentManifest(reconciledCurrent, operations) : { documentVersionIds: [], documentLinkIds: [] })] : current.frozenVersions,
        history: [...current.history, ...(frozen ? [event(role, "version-frozen", `${definition.singular} source version frozen`)] : []), event(role, "advanced", `Advanced to ${definition.stages[next]}`, { fromStage: current.stageIndex, toStage: next })]
      };
      replaceRecord(state, record);
      if (record.section === "agreements" && next === definition.stages.length - 1) {
        const grant = state.records.find((item) => item.id === String(record.values.grantRecordId || "") && item.section === "grants");
        if (!grant) throw new HttpError(422, "The activated agreement assurance has no governed grant.");
        const projection = grantAgreementAssuranceProjection(grant, record);
        replaceRecord(state, {
          ...grant,
          values: projection.values,
          links: projection.links,
          version: grant.version + 1,
          updatedAt: timestamp,
          history: [...grant.history, event(role, "updated", `Activated agreement assurance ${record.id} linked to grant delivery`)]
        });
      }
      return record;
    });
  }

  attestDecision(roleValue: Role, id: string, payload: unknown) {
    const role = operationalRole(roleValue);
    const body = payload as { attestation?: unknown; expectedVersion?: unknown };
    const attestation = typeof body?.attestation === "string" ? body.attestation.trim() : "";
    if (!attestation) throw new HttpError(422, "An attestation statement is required.");
    return this.mutate(role, "workflow.decision.attest", id, "Decision outcome attested", (state) => {
      const current = recordForRole(state, id, role);
      if (current.section !== "decisions" || current.stageIndex !== 2) throw new HttpError(409, "Only a recorded NSC outcome can be attested.");
      if (body.expectedVersion !== undefined && Number(body.expectedVersion) !== current.version) {
        throw new HttpError(409, `This decision changed from version ${body.expectedVersion} to ${current.version}. Reload before attesting.`);
      }
      const operations = migrateOperationalState(state.operations);
      const authority = decisionAttestationAuthority(current, role, operations);
      const errors = [...new Set([
        ...authority.issues,
        ...validateWorkflowAdvance(WORKFLOW_DEFINITIONS.decisions, current.values, current.stageIndex),
        ...validateWorkflowReconciliation(current, state.records, operations, current.stageIndex)
      ])];
      if (errors.length) throw new HttpError(422, "The governed decision package cannot be attested.", errors);
      const timestamp = now();
      const context = authorizationContextForState(operations, roleValue);
      const values: Record<string, WorkflowValue> = {
        ...current.values,
        attestation,
        attestedByPersonId: authority.personId || "",
        attestedByAppointmentId: authority.appointmentId || "",
        attestedAt: timestamp
      };
      const attested = { ...current, values, links: canonicalWorkflowLinks(current, values) };
      const terminalStage = WORKFLOW_DEFINITIONS.decisions.stages.length - 1;
      const record: WorkflowRecord = {
        ...attested,
        stageIndex: terminalStage,
        version: current.version + 1,
        updatedAt: timestamp,
        frozenVersions: [...current.frozenVersions, freezeWorkflowVersion(attested, role, "Outcome-attested decision package", timestamp, {
          userId: context.userId,
          personId: authority.personId,
          appointmentIds: authority.appointmentId ? [authority.appointmentId] : [],
          delegationIds: context.delegationIds || []
        })],
        history: [
          ...current.history,
          event(role, "version-frozen", "Outcome-attested decision package frozen"),
          event(role, "attested", "Decision outcome attested without changing the recorded NSC outcome", { fromStage: current.stageIndex, toStage: terminalStage })
        ]
      };
      replaceRecord(state, record);
      return record;
    });
  }

  transitionGrantRecord(roleValue: Role, id: string, statusValue: unknown, reasonValue: unknown) {
    const role = operationalRole(roleValue);
    const status = String(statusValue || "");
    const reason = String(reasonValue || "").trim();
    if (!reason) throw new HttpError(422, "A grant-state transition reason is required.");
    return this.mutate(role, "workflow.grant.transition", id, `Grant moved to ${status}`, (state) => {
      const current = editableRecord(state, id, role);
      if (current.section !== "grants") throw new HttpError(422, "Only a grant record supports grant-state transitions.");
      const definition = WORKFLOW_DEFINITIONS.grants;
      const from = definition.stages[current.stageIndex];
      if (!allowedGrantTransition(from, status)) throw new HttpError(409, `${from} cannot transition to ${status}.`);
      const operations = migrateOperationalState(state.operations);
      const deliveryIssues = grantDeliveryValidation(current.values, status as Parameters<typeof grantDeliveryValidation>[1], {
        operations, workflowRecords: state.records, grantId: current.id, scope: current.scope
      });
      if (deliveryIssues.length) throw new HttpError(422, "Grant delivery prerequisites are unresolved.", deliveryIssues);
      if (status === "Suspended" && !String(current.values.suspensionReason || reason).trim()) throw new HttpError(422, "A suspension reason is required.");
      const timestamp = now();
      const toIndex = definition.stages.indexOf(status);
      const context = authorizationContextForState(operations, roleValue);
      const freeze = from === "Approved" && status === "Agreement preparation";
      const record: WorkflowRecord = {
        ...current, stageIndex: toIndex, version: current.version + 1, updatedAt: timestamp,
        values: status === "Suspended" ? { ...current.values, suspensionReason: String(current.values.suspensionReason || reason) } : current.values,
        frozenVersions: freeze ? [...current.frozenVersions, freezeWorkflowVersion(current, role, "Approved grant baseline", timestamp, { userId: context.userId, personId: context.personId, appointmentIds: context.appointmentIds, delegationIds: context.delegationIds || [] })] : current.frozenVersions,
        history: [...current.history, ...(freeze ? [event(role, "version-frozen", "Approved grant baseline frozen")] : []), event(role, "advanced", `Grant state changed from ${from} to ${status}: ${reason}`, { fromStage: current.stageIndex, toStage: toIndex })]
      };
      replaceRecord(state, record);
      return record;
    });
  }

  returnRecord(roleValue: Role, id: string, reasonValue: unknown) {
    const role = operationalRole(roleValue);
    const reason = typeof reasonValue === "string" ? reasonValue.trim() : "";
    if (!reason) throw new HttpError(422, "A return reason is required.");
    return this.mutate(role, "workflow.return", id, "Record returned", (state) => {
      const current = editableRecord(state, id, role);
      if (current.stageIndex === 0) throw new HttpError(409, "This record is already at its first stage.");
      if (current.section === "decisions" && current.stageIndex === WORKFLOW_DEFINITIONS.decisions.stages.length - 1) {
        throw new HttpError(409, "An attested decision is immutable; use a governed correction or superseding decision package.");
      }
      const previous = current.stageIndex - 1;
      if (current.section === "grants" && !allowedGrantTransition(WORKFLOW_DEFINITIONS[current.section].stages[current.stageIndex], WORKFLOW_DEFINITIONS[current.section].stages[previous])) throw new HttpError(409, `${WORKFLOW_DEFINITIONS[current.section].stages[current.stageIndex]} cannot return to ${WORKFLOW_DEFINITIONS[current.section].stages[previous]}.`);
      const timestamp = now();
      const record = {
        ...current, stageIndex: previous, version: current.version + 1, updatedAt: timestamp,
        notes: [...current.notes, { id: uid("NOTE"), body: reason, createdAt: timestamp, createdBy: role }],
        history: [...current.history, event(role, "returned", `Returned to ${WORKFLOW_DEFINITIONS[current.section].stages[previous]}: ${reason}`, { fromStage: current.stageIndex, toStage: previous })]
      };
      replaceRecord(state, record);
      return record;
    });
  }

  addNote(roleValue: Role, id: string, bodyValue: unknown) {
    const role = operationalRole(roleValue);
    const body = typeof bodyValue === "string" ? bodyValue.trim() : "";
    if (!body) throw new HttpError(422, "Enter a note before adding it.");
    return this.mutate(role, "workflow.note", id, "Record note added", (state) => {
      const current = editableRecord(state, id, role);
      const timestamp = now();
      const record = {
        ...current, version: current.version + 1, updatedAt: timestamp,
        notes: [...current.notes, { id: uid("NOTE"), body, createdAt: timestamp, createdBy: role }],
        history: [...current.history, event(role, "noted", "Record note added")]
      };
      replaceRecord(state, record);
      return record;
    });
  }

  addAttachment(roleValue: Role, recordId: string, attachment: WorkflowAttachment) {
    const role = operationalRole(roleValue);
    return this.mutate(role, "workflow.file.add", recordId, `Evidence file added: ${attachment.name}`, (state) => {
      const current = editableRecord(state, recordId, role);
      if (current.attachments.some((item) => item.id === attachment.id)) return current;
      const record = {
        ...current, version: current.version + 1, updatedAt: now(), attachments: [...current.attachments, attachment],
        history: [...current.history, event(role, "file-added", `Evidence file added: ${attachment.name}`)]
      };
      replaceRecord(state, record);
      return record;
    });
  }

  removeAttachment(roleValue: Role, recordId: string, attachmentId: string) {
    const role = operationalRole(roleValue);
    return this.mutate(role, "workflow.file.remove", recordId, "Evidence file removed", (state) => {
      const current = editableRecord(state, recordId, role);
      const attachment = current.attachments.find((item) => item.id === attachmentId);
      if (!attachment) throw new HttpError(404, "Evidence file not found.");
      const record = {
        ...current, version: current.version + 1, updatedAt: now(), attachments: current.attachments.filter((item) => item.id !== attachmentId),
        history: [...current.history, event(role, "file-removed", `Evidence file removed: ${attachment.name}`)]
      };
      replaceRecord(state, record);
      return attachment;
    });
  }

  assertFileRead(roleValue: Role, recordId: string, attachmentId?: string) {
    const role = operationalRole(roleValue);
    const state = this.database.state();
    const record = recordForRole(state, recordId, role);
    const operations = migrateOperationalState(state.operations);
    const context = authorizationContextForState(operations, roleValue);
    const assignedVersionId = role === "reviewer"
      ? reviewerAssignedApplicationVersionId(state.records, record.id, context.personId, operations)
      : undefined;
    if (attachmentId && record.section === "proposals" && role === "reviewer"
      && !workflowRecordForRoleView(record, role, assignedVersionId).attachments.some((attachment) => attachment.id === attachmentId)) {
      throw new HttpError(404, "Evidence file is not part of the assigned frozen submission.");
    }
  }

  assertFileWrite(roleValue: Role, recordId: string) {
    editableRecord(this.database.state(), recordId, operationalRole(roleValue));
  }

  assertDocumentVersionRead(roleValue: Role, documentId: string, versionId: string) {
    const operations = this.operationsSnapshot(roleValue);
    const document = operations.documents.find((item) => item.id === documentId && item.versions.some((version) => version.id === versionId));
    if (!document) throw new HttpError(404, "Document version not found in the active assignment.");
    return document;
  }

  createSupport(roleValue: Role, payload: unknown) {
    const role = operationalRole(roleValue);
    const body = payload as { category?: unknown; subject?: unknown; description?: unknown };
    const category = typeof body?.category === "string" ? body.category.trim() : "";
    const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    if (!category || !subject || !description) throw new HttpError(422, "Category, subject and description are required.");
    return this.mutate(role, "support.create", role, "Support case opened", (state) => {
      const timestamp = now();
      const item: SupportCase = {
        id: uid("SUP"), requesterRole: role, category, subject, description, status: "Open", createdAt: timestamp, updatedAt: timestamp,
        history: [{ id: uid("EVT"), actor: role, summary: "Support case opened", at: timestamp }]
      };
      state.supportCases = [item, ...state.supportCases];
      return item;
    });
  }

  updateSupport(roleValue: Role, id: string, payload: unknown) {
    const role = operationalRole(roleValue);
    const body = payload as { status?: unknown; note?: unknown };
    const status = String(body?.status || "") as SupportCase["status"];
    const note = typeof body?.note === "string" ? body.note.trim() : "";
    if (!["Open", "In progress", "Resolved"].includes(status) || !note) throw new HttpError(422, "A valid status and update note are required.");
    return this.mutate(role, "support.update", id, `Support case changed to ${status}`, (state) => {
      const current = state.supportCases.find((item) => item.id === id && item.requesterRole === role);
      if (!current) throw new HttpError(404, "Support case not found in this account.");
      const timestamp = now();
      const item = { ...current, status, updatedAt: timestamp, history: [...current.history, { id: uid("EVT"), actor: role, summary: `${status}: ${note}`, at: timestamp }] };
      state.supportCases = state.supportCases.map((candidate) => candidate.id === id ? item : candidate);
      return item;
    });
  }

  private persistPreferences(
    actor: MutableActorRole,
    accountRole: Exclude<Role, "public">,
    payload: unknown,
    action: string,
    target: string,
    summary: string
  ) {
    const value = validatedPreferences(payload);
    return this.mutate(actor, action, target, summary, (state) => storePreferenceForAccount(state, accountRole, value));
  }

  savePreferences(roleValue: Role, payload: unknown) {
    const role = operationalRole(roleValue);
    return this.persistPreferences(role, accountRoleForOperationalRole(role), payload, "preferences.update", role, "Workspace preferences saved");
  }

  accountPreferences(roleValue: Role) {
    if (roleValue === "public") throw new HttpError(401, "Sign in to manage account preferences.");
    return preferenceForAccount(this.database.state(), roleValue);
  }

  saveAccountPreferences(roleValue: Role, payload: unknown) {
    if (roleValue === "public") throw new HttpError(401, "Sign in to manage account preferences.");
    return this.persistPreferences(roleValue, roleValue, payload, "account.preferences.update", roleValue, "Account preferences saved");
  }

  savedItems(roleValue: Role) {
    if (roleValue === "public") throw new HttpError(401, "Sign in to use saved items.");
    const role = roleValue;
    return this.database.state().savedItems[role] || [];
  }

  toggleSaved(roleValue: Role, itemIdValue: unknown) {
    if (roleValue === "public") throw new HttpError(401, "Sign in to use saved items.");
    const role = roleValue;
    const itemId = typeof itemIdValue === "string" ? itemIdValue.trim() : "";
    if (!itemId) throw new HttpError(422, "A saved item identifier is required.");
    return this.mutate(role, "saved.toggle", itemId, "Saved collection updated", (state) => {
      const current = state.savedItems[role] || [];
      state.savedItems[role] = current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId];
      return state.savedItems[role] || [];
    });
  }

  assistantSnapshot(roleValue: Role, scope: string): AssistantSnapshot {
    if (roleValue === "public") throw new HttpError(401, "Sign in to save assistant history.");
    return parseAssistantSnapshot(this.database.state().assistantSnapshots[assistantKey(roleValue, scope)] || emptyAssistantSnapshot());
  }

  saveAssistantSnapshot(roleValue: Role, scope: string, value: unknown) {
    if (roleValue === "public") throw new HttpError(401, "Sign in to save assistant history.");
    const role = roleValue;
    const snapshot = parseAssistantSnapshot(value);
    const key = assistantKey(role, scope);
    return this.mutate(role, "assistant.history", key, "Assistant history saved", (state) => {
      state.assistantSnapshots[key] = snapshot;
      return snapshot;
    });
  }
}
