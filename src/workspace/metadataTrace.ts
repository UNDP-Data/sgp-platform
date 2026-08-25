import traceRegistryJson from "./metadata-traces.json";
import type { WorkflowCode } from "./lifecycleMetadata";

type ParentCodes = {
  phases: string[];
  documents: string[];
  stakeholders: string[];
};

type ChildCodes = {
  phaseActivities: string[];
  documentComponents: string[];
  stakeholderRoles: string[];
  workflowSubprocesses: string[];
};

type RuntimeTrace = {
  parentCodes: ParentCodes;
  childCodes: ChildCodes;
  evidenceGate: string;
};

type RuntimeTraceRegistry = {
  schemaVersion: string;
  labels: Record<string, string>;
  workflows: Partial<Record<WorkflowCode, RuntimeTrace>>;
};

const TRACE_REGISTRY = traceRegistryJson as RuntimeTraceRegistry;

export function workflowMetadataTrace(workflowId: WorkflowCode) {
  const trace = TRACE_REGISTRY.workflows[workflowId];
  if (!trace) return undefined;
  return { workflowId, parentCodes: trace.parentCodes, childCodes: trace.childCodes };
}

export function workflowMetadataDisplay(workflowId: WorkflowCode) {
  const trace = TRACE_REGISTRY.workflows[workflowId];
  if (!trace) return undefined;
  const labelled = (codes: string[]) => codes.map((code) => ({ code, label: TRACE_REGISTRY.labels[code] || code }));
  return {
    workflowId,
    evidenceGate: trace.evidenceGate,
    phaseActivities: labelled(trace.childCodes.phaseActivities),
    documentComponents: labelled(trace.childCodes.documentComponents),
    stakeholderRoles: labelled(trace.childCodes.stakeholderRoles),
    workflowSubprocesses: labelled(trace.childCodes.workflowSubprocesses)
  };
}

export const RUNTIME_METADATA_TRACE_SCHEMA_VERSION = TRACE_REGISTRY.schemaVersion;
