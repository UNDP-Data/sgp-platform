import { isGmsWorkspaceSection } from "../gms/gmsRegistry";
import { WORKFLOW_SECTIONS } from "../workspace/workflowDefinitions";

export const BACKEND_CAPABILITY_REGISTRY = {
  "workspace-overview": { domain: "Assignment overview and work queue", contracts: ["GET /api/workspace/snapshot", "GET /api/operations/snapshot"] },
  learning: { domain: "Role-aware learning", contracts: ["GET|PUT /api/learning/progress"] },
  saved: { domain: "Saved items and assistant history", contracts: ["GET|POST /api/saved", "GET|PUT /api/assistant/history"] },
  recovery: { domain: "Account preferences and read-only lifecycle evidence export", contracts: ["GET|PUT /api/account/preferences", "PUT /api/preferences"] },
  support: { domain: "Support case management", contracts: ["POST|PATCH /api/support/cases"] },
  "indicator-audit": { domain: "Assignment-scoped indicator completeness audit", contracts: ["GET /api/workspace/indicator-audit"] },
  gms: { domain: "Integrated allocations, finance, budget, QA, transition and reporting records", contracts: ["GET /api/gms/snapshot", "POST /api/gms/:collection/:id/transition", "GET /api/gms/:collection/export"] },
  operations: { domain: "Canonical operational records", contracts: ["GET|POST|PATCH /api/operations/:collection", "POST /api/operations/:collection/:id/:action"] },
  workflow: { domain: "Grant-lifecycle workflow records", contracts: ["POST|PATCH /api/workflows", "POST /api/workflows/:id/:action", "GET|POST|DELETE /api/workflows/:id/files"] },
  "reporting-cycles": { domain: "Canonical operational records", contracts: ["GET|POST|PATCH /api/operations/reportingCycles", "POST /api/operations/reportingCycles/:id/:action"] },
  organizations: { domain: "Canonical operational records", contracts: ["GET|POST|PATCH /api/operations/organizations", "POST /api/operations/organizations/:id/:action"] },
  corrections: { domain: "Canonical operational records", contracts: ["GET|POST|PATCH /api/operations/corrections", "POST /api/operations/corrections/:id/:action"] },
  administration: { domain: "Platform diagnostics and retained audit", contracts: ["GET /api/admin/overview", "GET /api/admin/diagnostics", "GET /api/admin/audit"] }
} as const;

export type BackendCapabilityId = keyof typeof BACKEND_CAPABILITY_REGISTRY;

const operationalSections = new Set(["organizations", "people", "committees", "programmes", "amr", "corrections"]);

export function backendCapabilityForPath(path: string): BackendCapabilityId {
  if (path === "/workspace") return "workspace-overview";
  if (path === "/workspace/learning") return "learning";
  if (path === "/workspace/saved") return "saved";
  if (path === "/workspace/profile") return "recovery";
  if (path.startsWith("/workspace/support")) return "support";
  if (path === "/workspace/results/audit") return "indicator-audit";
  const section = path.startsWith("/workspace/") ? path.split("/")[2] || "overview" : "";
  if (isGmsWorkspaceSection(section)) return "gms";
  if (operationalSections.has(section)) return "operations";
  if (WORKFLOW_SECTIONS.includes(section as (typeof WORKFLOW_SECTIONS)[number])) return "workflow";
  if (path.includes("/reporting-cycles")) return "reporting-cycles";
  if (path.includes("/organizations")) return "organizations";
  if (path.includes("/corrections")) return "corrections";
  return "administration";
}
