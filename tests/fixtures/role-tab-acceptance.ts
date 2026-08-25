import type { WorkspaceDestinationId } from "../../src/workspace/workspaceConfig";

export type SurfaceAcceptance = {
  selector: string;
  label: string;
};

/**
 * Browser-visible implementation markers for every canonical workspace
 * destination. These selectors deliberately identify a purpose-built surface,
 * not only the shared page shell or navigation rail.
 */
export const WORKSPACE_SURFACE_ACCEPTANCE: Readonly<Record<WorkspaceDestinationId, SurfaceAcceptance>> = {
  overview: { selector: ".workspace-scope-grid", label: "assignment overview" },
  programmes: { selector: '[data-operations-page="programmes"]', label: "country-programme directory" },
  organizations: { selector: '[data-operations-page="organizations"]', label: "organization directory" },
  people: { selector: '[data-operations-page="people"]', label: "people directory" },
  committees: { selector: '[data-operations-page="committees"]', label: "committee directory" },
  intake: { selector: '[data-workflow-section="intake"]', label: "intake queue" },
  proposals: { selector: '[data-workflow-section="proposals"]', label: "application queue" },
  reviews: { selector: '[data-workflow-section="reviews"]', label: "review queue" },
  decisions: { selector: '[data-workflow-section="decisions"]', label: "decision queue" },
  grants: { selector: '[data-workflow-section="grants"]', label: "grant queue" },
  monitoring: { selector: '[data-workflow-section="monitoring"]', label: "monitoring queue" },
  results: { selector: '[data-workflow-section="results"]', label: "results queue" },
  amr: { selector: '[data-operations-page="amr"]', label: "annual-report directory" },
  corrections: { selector: '[data-operations-page="corrections"]', label: "correction queue" },
  allocations: { selector: '.gms-workspace [data-gms-workflow-contract="WF-026"]', label: "allocation workbench" },
  imports: { selector: '.gms-workspace [data-gms-workflow-contract="WF-027"]', label: "source-health workbench" },
  budgets: { selector: '.gms-workspace [data-gms-workflow-contract="WF-028"]', label: "annual-work-plan workbench" },
  qa: { selector: '.gms-workspace [data-gms-workflow-contract="WF-029"]', label: "quality-assurance workbench" },
  transitions: { selector: '.gms-workspace [data-gms-workflow-contract="WF-030"]', label: "transition-assessment workbench" },
  reporting: { selector: '.gms-workspace [data-gms-workflow-contract="WF-031"]', label: "official-reporting workbench" },
  agreements: { selector: '[data-workflow-section="agreements"]', label: "agreement-assurance queue" },
  finance: { selector: '[data-workflow-section="finance"]', label: "finance-reconciliation queue" },
  safeguards: { selector: '[data-workflow-section="safeguards"]', label: "safeguards queue" },
  "data-exchange": { selector: '[data-workflow-section="data-exchange"]', label: "data-exchange queue" },
  knowledge: { selector: '[data-workflow-section="knowledge"]', label: "document-and-knowledge queue" },
  analytics: { selector: '[data-workflow-section="analytics"]', label: "analytics-and-export queue" },
  support: { selector: ".operational-workflow .workflow-detail-grid", label: "support-case workbench" },
  learning: { selector: ".learning-workspace", label: "role-aware learning workspace" },
  saved: { selector: '[role="tablist"][aria-label="Saved and AI History views"]', label: "saved-items and AI-history workspace" },
  profile: { selector: ".profile-settings", label: "account profile workspace" }
};

/** Purpose-built surfaces for the five visible Platform Admin destinations. */
export const ADMIN_SURFACE_ACCEPTANCE: Readonly<Record<string, SurfaceAcceptance>> = {
  "access-overview": { selector: ".admin-dashboard-grid", label: "administration overview" },
  "access-reporting-cycles": { selector: '[data-operations-page="reporting-cycles"]', label: "reporting-cycle administration" },
  "access-data": { selector: '[data-operations-page="governed-admin-hub"]', label: "governed data administration" },
  "access-access": { selector: '.admin-diagnostics[aria-labelledby="access-diagnostics-heading"]', label: "access-and-audit controls" },
  "access-operations": { selector: '.admin-diagnostics[aria-labelledby="service-diagnostics-heading"]', label: "system-operations controls" }
};

export const PLATFORM_ADMIN_DEEP_LINK_ACCEPTANCE = [
  { id: "programmes", href: "/workspace/programmes", entryLabel: "Country programmes and documents" },
  { id: "people", href: "/workspace/people", entryLabel: "People and appointments" },
  { id: "committees", href: "/workspace/committees", entryLabel: "Committees and memberships" }
] as const satisfies ReadonlyArray<{
  id: WorkspaceDestinationId;
  href: string;
  entryLabel: string;
}>;
