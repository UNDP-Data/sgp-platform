import type { Role } from "../auth/roles";
import { workflowMetadataTrace } from "../workspace/metadataTrace";
import {
  authorizationContextForState, documentVersionById, type CorrectionRequest, type OperationalState
} from "./operationalData";

export type CorrectionQueueFilters = {
  query: string;
  scope: string;
  severity: string;
  entity: string;
  field: string;
  age: string;
  source: string;
  approval: string;
  impact: string;
  status: string;
};

const TERMINAL_CORRECTION_STATES = new Set(["Reconciled", "Rejected", "Withdrawn"]);

function correctionEvidence(state: OperationalState, correction: CorrectionRequest) {
  return correction.evidenceVersionIds.map((versionId) => {
    const resolved = documentVersionById(state, versionId);
    return resolved ? {
      documentId: resolved.document.id,
      documentCode: resolved.document.documentCode,
      versionId: resolved.version.id,
      fileName: resolved.version.fileName,
      checksum: resolved.version.checksum,
      source: resolved.document.source,
      retentionState: resolved.document.retentionState
    } : { versionId, unresolved: true };
  });
}

export function correctionQueueExportManifest(
  state: OperationalState,
  role: Role,
  records: CorrectionRequest[],
  filters: CorrectionQueueFilters,
  exportedAt = new Date().toISOString()
) {
  return {
    schemaVersion: "sgp-correction-queue-export-v1",
    exportedAt,
    workflowId: "WF-012",
    metadataTrace: workflowMetadataTrace("WF-012"),
    requester: authorizationContextForState(state, role),
    filters,
    ruleVersion: "correction-scope-and-sla-v1",
    scopedCount: state.corrections.length,
    filteredCount: records.length,
    records
  };
}

export function correctionRecordExportManifest(
  state: OperationalState,
  role: Role,
  correction: CorrectionRequest,
  exportedAt = new Date().toISOString()
) {
  const reconciliationComplete = correction.reconciliation.length > 0
    && correction.reconciliation.every((item) => item.status === "Acknowledged");
  const impactComplete = Boolean(correction.impactManifest)
    && !correction.impactManifest?.unresolvedExceptions.length
    && correction.impactManifest?.recalculationResults.every((item) => item.status === "Completed");
  return {
    schemaVersion: "sgp-correction-record-export-v1",
    exportedAt,
    workflowId: "WF-012",
    metadataTrace: workflowMetadataTrace("WF-012"),
    requester: authorizationContextForState(state, role),
    record: correction,
    governedEvidence: correctionEvidence(state, correction),
    finalEvidence: {
      status: correction.status,
      terminal: TERMINAL_CORRECTION_STATES.has(correction.status),
      approvalCount: correction.approvals.filter((item) => item.decision === "Approved").length,
      minimumApprovals: correction.minimumApprovals || 1,
      appliedTargetVersion: correction.appliedTargetVersion,
      appliedAt: correction.appliedAt,
      impactComplete,
      reconciliationComplete
    },
    auditTrail: state.auditEvents.filter((event) => event.targetCollection === "corrections" && event.targetId === correction.id)
  };
}
