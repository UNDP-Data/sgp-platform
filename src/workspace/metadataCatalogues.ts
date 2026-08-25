import {
  DOCUMENT_COMPONENT_METADATA, METADATA_CODING_STANDARD, METADATA_COMPATIBILITY_RULE, METADATA_MATERIALITY_STANDARD,
  PHASE_ACTIVITY_METADATA, STAKEHOLDER_ROLE_METADATA, WORKFLOW_SUBPROCESS_METADATA
} from "./metadataDisaggregation";
import { workflowMetadataTrace } from "./metadataTrace";
import type { WorkflowCode } from "./lifecycleMetadata";

export const METADATA_DISAGGREGATION_CATALOGUES = {
  phaseActivities: PHASE_ACTIVITY_METADATA,
  documentComponents: DOCUMENT_COMPONENT_METADATA,
  stakeholderRoles: STAKEHOLDER_ROLE_METADATA,
  workflowSubprocesses: WORKFLOW_SUBPROCESS_METADATA
};

/** Full authenticated catalogue payload. Kept server-side so browser workspaces
 * use the small generated trace registry instead of importing every catalogue. */
export function metadataDisaggregationPayload(workflowId?: WorkflowCode) {
  return {
    schemaVersion: "sgp-klp-metadata-disaggregation-v2",
    codingStandard: METADATA_CODING_STANDARD,
    compatibilityRule: METADATA_COMPATIBILITY_RULE,
    materialityRule: METADATA_MATERIALITY_STANDARD,
    catalogues: METADATA_DISAGGREGATION_CATALOGUES,
    workflowTrace: workflowId ? workflowMetadataTrace(workflowId) : undefined
  };
}
