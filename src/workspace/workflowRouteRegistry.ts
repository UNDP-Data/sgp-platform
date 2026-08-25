import type { WorkflowCode } from "./lifecycleMetadata";

/**
 * Compact runtime index for route-to-workflow resolution.
 *
 * Rich workflow definitions stay in endToEndWorkflows.ts for documentation,
 * validation and test generation. Keeping this small index separate prevents
 * those descriptions, diagrams and evidence records from entering the browser
 * bundle merely to resolve a WF code.
 */
export const WORKFLOW_ROUTE_BINDINGS: ReadonlyArray<{
  workflowId: WorkflowCode;
  prefixes: readonly string[];
}> = [
  { workflowId: "WF-001", prefixes: ["/workspace/intake"] },
  { workflowId: "WF-002", prefixes: ["/workspace/proposals"] },
  { workflowId: "WF-003", prefixes: ["/workspace/reviews"] },
  { workflowId: "WF-004", prefixes: ["/workspace/decisions"] },
  { workflowId: "WF-005", prefixes: ["/workspace/grants"] },
  { workflowId: "WF-006", prefixes: ["/workspace/monitoring"] },
  { workflowId: "WF-007", prefixes: ["/workspace/results"] },
  { workflowId: "WF-008", prefixes: ["/workspace/amr"] },
  { workflowId: "WF-009", prefixes: ["/workspace/knowledge"] },
  { workflowId: "WF-010", prefixes: ["/workspace/analytics"] },
  { workflowId: "WF-011", prefixes: ["/workspace/programmes"] },
  { workflowId: "WF-012", prefixes: ["/workspace/corrections", "/platform-admin/data/corrections"] },
  { workflowId: "WF-013", prefixes: ["/workspace/agreements"] },
  { workflowId: "WF-014", prefixes: ["/workspace/finance"] },
  { workflowId: "WF-015", prefixes: ["/workspace/safeguards"] },
  { workflowId: "WF-016", prefixes: ["/workspace/data-exchange"] },
  { workflowId: "WF-017", prefixes: ["/workspace/organizations", "/platform-admin/data/organizations"] },
  { workflowId: "WF-018", prefixes: ["/workspace/people", "/workspace/committees"] },
  { workflowId: "WF-019", prefixes: ["/platform-admin/reporting-cycles"] },
  { workflowId: "WF-020", prefixes: ["/workspace/support"] },
  { workflowId: "WF-021", prefixes: ["/workspace/learning"] },
  { workflowId: "WF-022", prefixes: ["/workspace/saved"] },
  { workflowId: "WF-023", prefixes: ["/workspace/profile"] },
  { workflowId: "WF-024", prefixes: ["/platform-admin"] },
  { workflowId: "WF-025", prefixes: ["/workspace"] },
  { workflowId: "WF-026", prefixes: ["/workspace/allocations"] },
  { workflowId: "WF-027", prefixes: ["/workspace/imports"] },
  { workflowId: "WF-028", prefixes: ["/workspace/budgets"] },
  { workflowId: "WF-029", prefixes: ["/workspace/qa"] },
  { workflowId: "WF-030", prefixes: ["/workspace/transitions"] },
  { workflowId: "WF-031", prefixes: ["/workspace/reporting"] }
] as const;

const matchesPrefix = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function workflowCodesForRoute(path: string): WorkflowCode[] {
  return WORKFLOW_ROUTE_BINDINGS
    .filter((binding) => binding.prefixes.some((prefix) => matchesPrefix(path, prefix)))
    .map((binding) => binding.workflowId);
}

export function workflowCodeForRoute(path: string): WorkflowCode {
  const ranked = WORKFLOW_ROUTE_BINDINGS.flatMap((binding) => binding.prefixes
    .filter((prefix) => matchesPrefix(path, prefix))
    .map((prefix) => ({ workflowId: binding.workflowId, specificity: prefix.length, exact: path === prefix }))
  ).sort((left, right) => Number(right.exact) - Number(left.exact) || right.specificity - left.specificity);
  return ranked[0]?.workflowId || "WF-024";
}

export function routePrefixesForWorkflow(workflowId: WorkflowCode): readonly string[] {
  return WORKFLOW_ROUTE_BINDINGS.find((binding) => binding.workflowId === workflowId)?.prefixes || [];
}
