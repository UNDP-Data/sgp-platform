import {
  emptyWorkflowValues, isGenericWorkflowSection, WORKFLOW_DEFINITIONS, WORKFLOW_SEEDS, type OperationalRole
} from "../src/workspace/workflowDefinitions";
import { operationalRoleForAccount, parseOperationalRole } from "../src/workspace/operationalRoles";
import {
  workflowRecordLinks, workflowRecordScope, type SupportCase, type WorkflowRecord, type WorkspacePreferences
} from "../src/workspace/workflowModel";
import { seededWorkflowRecords } from "../src/workspace/workflowFixtures";
import type { AssistantSnapshot } from "../src/lib/ai/assistantPersistence";
import { parseRole, type Role } from "../src/auth/roles";
import { initialOperationalState, migrateOperationalState, type OperationalState } from "../src/operations/operationalData";
import { initialGmsState, migrateGmsState, type GmsState } from "../src/gms/gmsData";
import { migrateLearningProgress, type LearningProgressRecord } from "./internalInfrastructure";

export const BACKEND_SCHEMA_VERSION = 13 as const;
export const CANONICAL_GENERIC_WORKFLOW_SEEDS = WORKFLOW_SEEDS.filter((seed) => isGenericWorkflowSection(seed.section));

export type BackendState = {
  schemaVersion: typeof BACKEND_SCHEMA_VERSION;
  records: WorkflowRecord[];
  supportCases: SupportCase[];
  preferences: Partial<Record<OperationalRole, WorkspacePreferences>>;
  accountPreferences: Partial<Record<Exclude<Role, "public">, WorkspacePreferences>>;
  savedItems: Partial<Record<Exclude<Role, "public">, string[]>>;
  assistantSnapshots: Record<string, AssistantSnapshot>;
  learningProgress: Partial<Record<Exclude<Role, "public">, LearningProgressRecord>>;
  operations: OperationalState;
  gms: GmsState;
};

const FIXTURE_TIME = "2026-08-03T09:00:00.000Z";

function migrateSignedInRole(value: string) {
  const role = parseRole(value);
  return role === "public" ? null : role;
}

function samePreferences(left: WorkspacePreferences, right: WorkspacePreferences) {
  return left.language === right.language
    && left.deadlineEmails === right.deadlineEmails
    && left.serviceUpdates === right.serviceUpdates;
}

export function initialBackendState(): BackendState {
  const operations = initialOperationalState();
  return {
    schemaVersion: BACKEND_SCHEMA_VERSION,
    records: seededWorkflowRecords(operations),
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
    preferences: {},
    accountPreferences: {},
    savedItems: {},
    assistantSnapshots: {},
    learningProgress: {},
    operations,
    gms: initialGmsState()
  };
}

/**
 * Checks the canonical demo workflow fixtures without treating the database as
 * immutable. Additional governed generic records are valid, but every seed
 * must remain present exactly once in its declared family and specialized
 * operational families must stay in their canonical stores.
 */
export function workflowSeedIntegrityIssues(records: WorkflowRecord[]) {
  const issues: string[] = [];
  const recordsById = new Map<string, WorkflowRecord[]>();
  for (const record of records) {
    const matches = recordsById.get(record.id) || [];
    matches.push(record);
    recordsById.set(record.id, matches);
    if (!WORKFLOW_DEFINITIONS[record.section]) issues.push(`Workflow ${record.id} uses unknown family ${record.section}.`);
    else if (!isGenericWorkflowSection(record.section)) issues.push(`Workflow ${record.id} duplicates specialized ${record.section} runtime state.`);
  }
  for (const [id, matches] of recordsById) {
    if (matches.length > 1) issues.push(`Workflow ID ${id} occurs ${matches.length} times.`);
  }
  for (const seed of CANONICAL_GENERIC_WORKFLOW_SEEDS) {
    const matches = recordsById.get(seed.id) || [];
    if (!matches.length) issues.push(`Canonical workflow seed ${seed.id} is missing.`);
    else if (matches[0].section !== seed.section) issues.push(`Canonical workflow seed ${seed.id} must use ${seed.section}, found ${matches[0].section}.`);
  }
  return issues;
}

export function migrateBackendState(value: unknown): BackendState {
  if (!value || typeof value !== "object") return initialBackendState();
  // Obsolete controlPlaneItems/controlPlaneOverrides fields are intentionally
  // ignored. Loading an older database remains safe while synthetic queues are
  // retired from the active schema.
  const candidate = value as Partial<Omit<BackendState, "schemaVersion">> & { schemaVersion?: number };
  const legacyKnowledgeStages = Number(candidate.schemaVersion || 0) < 13;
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
        ...version,
        links: Array.isArray(version.links) ? version.links : (Array.isArray(record.links) ? record.links : workflowRecordLinks(record.id, record.section)),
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
  }) : initialBackendState().records;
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
  const preferences: BackendState["preferences"] = {};
  for (const [role, preference] of Object.entries(candidate.preferences || {})) {
    const nextRole = parseOperationalRole(role);
    if (nextRole && preference) preferences[nextRole] = preference;
  }
  const savedItems: BackendState["savedItems"] = {};
  for (const [role, items] of Object.entries(candidate.savedItems || {})) {
    const nextRole = migrateSignedInRole(role);
    if (!nextRole || !Array.isArray(items)) continue;
    savedItems[nextRole] = [...new Set([...(savedItems[nextRole] || []), ...items.filter((item): item is string => typeof item === "string")])];
  }
  const assistantSnapshots: Record<string, AssistantSnapshot> = {};
  for (const [key, snapshot] of Object.entries(candidate.assistantSnapshots || {})) {
    const separator = key.indexOf("::");
    if (separator < 0) continue;
    const role = migrateSignedInRole(key.slice(0, separator));
    if (role) assistantSnapshots[`${role}${key.slice(separator)}`] = snapshot;
  }
  const accountPreferences = Object.fromEntries(Object.entries(candidate.accountPreferences || {}).flatMap(([role, preference]) => {
    const nextRole = migrateSignedInRole(role);
    return nextRole && preference ? [[nextRole, preference]] : [];
  })) as BackendState["accountPreferences"];
  for (const accountRole of Object.keys(accountPreferences) as Array<Exclude<Role, "public">>) {
    const accountPreference = accountPreferences[accountRole];
    const workspaceRole = operationalRoleForAccount(accountRole);
    if (!accountPreference || !workspaceRole) continue;
    const workspacePreference = preferences[workspaceRole];
    if (!workspacePreference || samePreferences(workspacePreference, accountPreference)) {
      preferences[workspaceRole] = accountPreference;
      delete accountPreferences[accountRole];
    }
  }
  return {
    schemaVersion: BACKEND_SCHEMA_VERSION, records, supportCases, preferences,
    accountPreferences,
    savedItems, assistantSnapshots,
    learningProgress: migrateLearningProgress(candidate.learningProgress),
    operations: migrateOperationalState(candidate.operations),
    gms: migrateGmsState(candidate.gms)
  };
}

export function emptyAssistantSnapshot(): AssistantSnapshot {
  return { messages: [], sources: [], ideas: [] };
}
