import type { PrivilegedRole } from "../auth/roles";

export type AdminKind = "platform";

export type AdminSection = {
  id: "overview" | "reporting-cycles" | "data" | "access" | "operations";
  label: string;
  description: string;
  completion: string;
  path?: string;
  includesDescendants?: boolean;
};

export type AdminOverviewPanel = { title: string; body: string; section: AdminSection["id"]; action: string };

export type AdminConfig = {
  kind: AdminKind;
  role: PrivilegedRole;
  basePath: string;
  label: string;
  eyebrow: string;
  description: string;
  boundaryTitle: string;
  boundaryBody: string;
  overviewPanels: AdminOverviewPanel[];
  sections: AdminSection[];
};

const platformConfig: AdminConfig = {
  kind: "platform",
  role: "platform-admin",
  basePath: "/platform-admin",
  label: "Platform Admin",
  eyebrow: "UNDP ADMIN",
  description: "UNDP-wide administration for reporting cycles, governed data, access evidence, audit and essential local system diagnostics.",
  boundaryTitle: "Controlled UNDP administration",
  boundaryBody: "Business changes are completed in their canonical governed workspaces. This area adds cross-system visibility without creating a second approval or configuration layer.",
  overviewPanels: [
    { title: "Reporting readiness", body: "Review active periods, validation status and publication readiness in the governed reporting-cycle workspace.", section: "reporting-cycles", action: "Open reporting cycles" },
    { title: "Data and document quality", body: "Open the canonical programme, organization, people, committee and correction workbenches.", section: "data", action: "Open governed data" },
    { title: "Access and audit", body: "Review appointment and membership authority alongside the retained administrative trail.", section: "access", action: "Open access and audit" },
    { title: "System operations", body: "Inspect actual local service, storage, content and session diagnostics.", section: "operations", action: "Open system diagnostics" }
  ],
  sections: [
    {
      id: "overview",
      label: "Overview",
      description: "Monitor real reporting, data, access and local service signals from one place.",
      completion: "Live counts and the retained audit trail are visible without creating a duplicate administrative action."
    },
    {
      id: "reporting-cycles",
      label: "Reporting Cycles",
      description: "Configure annual-report scope, schedules, indicators, templates, validation rules, approvals and publication.",
      completion: "The governed reporting-cycle or country-report transition is persisted with version and audit evidence.",
      includesDescendants: true
    },
    {
      id: "data",
      label: "Data & Documents",
      description: "Reach canonical programme, organization, document, people, committee and correction workbenches without duplicate queues.",
      completion: "The change is completed and audited in the canonical governed record workspace.",
      includesDescendants: true
    },
    {
      id: "access",
      label: "Access & Audit",
      description: "Review effective appointments, committee memberships, temporary local sessions and the retained audit trail.",
      completion: "Authority changes are completed in the people or committee workspace; audit review itself remains read-only."
    },
    {
      id: "operations",
      label: "System Operations",
      description: "Inspect actual local database, file, prepared-content, retrieval and session diagnostics.",
      completion: "A fresh diagnostic snapshot and retained audit events are available for review."
    }
  ]
};

export const ADMIN_CONFIGS: AdminConfig[] = [platformConfig];

export function adminConfigForRole(_role: PrivilegedRole) {
  return platformConfig;
}

export function resolveAdminRoute(path: string, _role?: PrivilegedRole) {
  if (path !== platformConfig.basePath && !path.startsWith(`${platformConfig.basePath}/`)) return null;
  const section = platformConfig.sections.find((item) => {
    const href = adminSectionHref(platformConfig, item.id);
    return href === path || (item.includesDescendants === true && path.startsWith(`${href}/`));
  }) || null;
  return { config: platformConfig, section };
}

export function adminSectionHref(config: AdminConfig, sectionId: string) {
  const section = config.sections.find((item) => item.id === sectionId);
  if (section?.path) return section.path;
  return sectionId === "overview" ? config.basePath : `${config.basePath}/${sectionId}`;
}
