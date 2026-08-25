import type { OperationalState } from "../operations/operationalData";
import { WORKFLOW_DEFINITIONS, WORKFLOW_SEEDS } from "./workflowDefinitions";
import {
  freezeWorkflowVersion,
  workflowDocumentManifest,
  workflowRecordLinks,
  workflowRecordScope,
  type WorkflowRecord
} from "./workflowModel";

export const WORKFLOW_FIXTURE_TIME = "2026-08-03T09:00:00.000Z";

/** Shared browser/backend fixtures, including the exact WF-007 country-validation freeze. */
export function seededWorkflowRecords(operations: OperationalState): WorkflowRecord[] {
  return WORKFLOW_SEEDS.map((seed) => {
    const record: WorkflowRecord = {
      ...seed,
      assignedRoles: [...WORKFLOW_DEFINITIONS[seed.section].roles],
      version: 1,
      scope: workflowRecordScope(seed.id),
      links: workflowRecordLinks(seed.id, seed.section),
      frozenVersions: [],
      notes: [],
      attachments: [],
      history: [{
        id: `EVT-${seed.id}`,
        actor: WORKFLOW_DEFINITIONS[seed.section].roles[0],
        action: "created",
        summary: "Operational record created",
        at: WORKFLOW_FIXTURE_TIME
      }],
      createdAt: WORKFLOW_FIXTURE_TIME,
      updatedAt: WORKFLOW_FIXTURE_TIME
    };
    if (record.id === "KEN-RES-014" && record.section === "results") {
      record.frozenVersions = [freezeWorkflowVersion(
        record,
        "national-coordinator",
        "Country validated source version",
        WORKFLOW_FIXTURE_TIME,
        { userId: "demo-national-coordinator", personId: "PER-KEN-001", appointmentIds: ["APT-KEN-NC-001"], delegationIds: [] },
        workflowDocumentManifest(record, operations)
      )];
    }
    return record;
  });
}
