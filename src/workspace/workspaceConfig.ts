import {
  ROLE_ACCESS_LEVELS, ROLE_ACCESS_SUMMARIES, TEST_ROLES, isPrivilegedRole, type PrivilegedRole, type Role, type StandardRole
} from "../auth/roles";
import { adminConfigForRole, adminSectionHref } from "../admin/adminConfig";

export type WorkspaceNavItem = {
  id: string;
  label: string;
  href: string;
  group: "work" | "access" | "account";
  cluster?: string;
  description: string;
};

export type WorkspaceScope = {
  label: string;
  value: string;
};

export type WorkspaceConfig = {
  label: string;
  homeHref: string;
  intro: string;
  nav: WorkspaceNavItem[];
  scope: WorkspaceScope[];
};

export const WORKSPACE_HERO_INTRO_WORD_LIMIT = 24;
export const WORKSPACE_HERO_SECTION_SUFFIX = "Records remain assignment scoped, lifecycle validated and fully auditable.";

export function workspaceHeroWordCount(value: string) {
  return value.trim().match(/\S+/gu)?.length || 0;
}

export function limitWorkspaceHeroIntro(value: string) {
  const words = value.trim().replace(/\s+/gu, " ").split(" ").filter(Boolean);
  return words.length <= WORKSPACE_HERO_INTRO_WORD_LIMIT
    ? words.join(" ")
    : `${words.slice(0, WORKSPACE_HERO_INTRO_WORD_LIMIT).join(" ").replace(/[,:;]$/u, "")}…`;
}

export function workspaceHeroIntro(overviewIntro: string, sectionDescription?: string) {
  return limitWorkspaceHeroIntro(sectionDescription
    ? `${sectionDescription} ${WORKSPACE_HERO_SECTION_SUFFIX}`
    : overviewIntro);
}

export const WORKSPACE_DESTINATION_IDS = [
  "overview", "programmes", "organizations", "people", "committees", "intake", "proposals", "reviews", "decisions",
  "grants", "monitoring", "results", "amr", "corrections", "allocations", "imports", "budgets", "qa", "transitions",
  "reporting", "agreements", "finance", "safeguards", "data-exchange", "knowledge", "analytics", "support",
  "learning", "saved", "profile"
] as const;

export type WorkspaceDestinationId = (typeof WORKSPACE_DESTINATION_IDS)[number];
type WorkspaceDestinationCopy = Pick<WorkspaceNavItem, "label" | "description">;
type WorkspaceNavigationCluster = { label: string; ids: readonly WorkspaceDestinationId[] };
type WorkspaceNavigationProfile = {
  clusters: readonly WorkspaceNavigationCluster[];
  copyOverrides?: Partial<Record<WorkspaceDestinationId, Partial<WorkspaceDestinationCopy>>>;
};

export const SIGNED_IN_WORKSPACE_DESTINATIONS: Readonly<Record<WorkspaceDestinationId, WorkspaceNavItem>> = {
  overview: { id: "overview", label: "Overview", href: "/workspace", group: "work", description: "See role scope, priorities and every page available to this account." },
  programmes: { id: "programmes", label: "Country Programme", href: "/workspace/programmes", group: "work", description: "Manage the canonical country programme strategy, governance, portfolio readiness, documents and quality signals." },
  organizations: { id: "organizations", label: "Organizations and Grantees", href: "/workspace/organizations", group: "work", description: "Manage canonical country-scoped applicants, grantees, eligibility, relationships and duplicate candidates." },
  people: { id: "people", label: "People and Appointments", href: "/workspace/people", group: "work", description: "Manage people, affiliations and effective country appointments separately from user accounts." },
  committees: { id: "committees", label: "Committees", href: "/workspace/committees", group: "work", description: "Manage country governance bodies, memberships, terms, conflict and quorum records." },
  intake: { id: "intake", label: "Grant Opportunities and Intake", href: "/workspace/intake", group: "work", description: "Manage country funding cycles, application windows, source channels and incoming application records." },
  proposals: { id: "proposals", label: "Grant Applications", href: "/workspace/proposals", group: "work", description: "Create, edit, validate, preview and submit complete grant applications with controlled versions and supporting materials." },
  reviews: { id: "reviews", label: "Application Review", href: "/workspace/reviews", group: "work", description: "Assign TAG reviewers, coordinate clarification and manage the review record without replacing their independent recommendation." },
  decisions: { id: "decisions", label: "NSC Decisions", href: "/workspace/decisions", group: "work", description: "Prepare meeting packs and attest the formal committee outcome without replacing NSC authority." },
  grants: { id: "grants", label: "Grants", href: "/workspace/grants", group: "work", description: "Prepare MoAs and manage approved awards through closure." },
  monitoring: { id: "monitoring", label: "Monitoring and Field Visits", href: "/workspace/monitoring", group: "work", description: "Plan visits, record evidence and resolve follow-up actions." },
  results: { id: "results", label: "Results", href: "/workspace/results", group: "work", description: "Validate project indicators, evidence and completion records." },
  amr: { id: "amr", label: "Results and AMR", href: "/workspace/amr", group: "work", description: "Prepare traceable country aggregation and reporting submissions." },
  corrections: { id: "corrections", label: "Data Quality and Corrections", href: "/workspace/corrections", group: "work", description: "Resolve only the record types and fields granted to this assignment." },
  allocations: { id: "allocations", label: "Allocations", href: "/workspace/allocations", group: "work", description: "Govern funding envelopes, tranches, amendments, transfers and balanced recodings." },
  imports: { id: "imports", label: "Import Center and Source Health", href: "/workspace/imports", group: "work", description: "Validate source manifests, row dispositions, duplicates and signed amount controls before atomic apply." },
  budgets: { id: "budgets", label: "COB and Annual Work Plans", href: "/workspace/budgets", group: "work", description: "Prepare normalized budget lines, funding splits, prior comparisons and eligibility evidence." },
  qa: { id: "qa", label: "QA Inbox", href: "/workspace/qa", group: "work", description: "Manage assigned rule failures, waivers, aging and publication blockers." },
  transitions: { id: "transitions", label: "Transition Assessments", href: "/workspace/transitions", group: "work", description: "Calculate, review and decide versioned country transition-readiness assessments." },
  reporting: { id: "reporting", label: "Official Reporting", href: "/workspace/reporting", group: "work", description: "Inspect governed reporting periods, lineage and approved country outputs." },
  agreements: { id: "agreements", label: "Agreements and Assurance", href: "/workspace/agreements", group: "work", description: "Review approved proposal and agreement packages without changing NSC decisions." },
  finance: { id: "finance", label: "Finance and Reconciliation", href: "/workspace/finance", group: "work", description: "Resolve assigned commitment, payment and linkage exceptions." },
  safeguards: { id: "safeguards", label: "Safeguards and Risk", href: "/workspace/safeguards", group: "work", description: "Review only safeguards evidence and cases explicitly assigned." },
  "data-exchange": { id: "data-exchange", label: "Reporting and Data Exchange", href: "/workspace/data-exchange", group: "work", description: "Monitor authoritative-source synchronization and reporting handoffs." },
  knowledge: { id: "knowledge", label: "Documents and Knowledge", href: "/workspace/knowledge", group: "work", description: "Classify documents and nominate suitable knowledge for clearance." },
  analytics: { id: "analytics", label: "Country Analytics and Exports", href: "/workspace/analytics", group: "work", description: "Review country coverage, quality and authorized exports." },
  support: { id: "support", label: "Support", href: "/workspace/support", group: "work", description: "Open country guidance and follow escalated support cases." },
  learning: { id: "learning", label: "Learning", href: "/workspace/learning", group: "account", description: "Follow role-aware courses that explain how to prepare materials, use evidence and complete assigned workflows." },
  saved: { id: "saved", label: "Saved and AI History", href: "/workspace/saved", group: "account", description: "Return to saved platform items and permitted Ask SGP conversations." },
  profile: { id: "profile", label: "Profile", href: "/workspace/profile", group: "account", description: "Review identity, language, assignments, delegation and access expiry." }
};

const SHARED_ACCOUNT_DESTINATION_IDS = ["learning", "saved", "profile"] as const satisfies readonly WorkspaceDestinationId[];
type OperationalWorkspaceRole = StandardRole;
type WorkspaceProfileRole = OperationalWorkspaceRole;

const WORKSPACE_NAVIGATION_PROFILES: Record<WorkspaceProfileRole, WorkspaceNavigationProfile> = {
  "programme-assistant": {
    clusters: [
      { label: "Programme setup", ids: ["programmes", "organizations", "people", "committees"] },
      { label: "Applications", ids: ["intake", "proposals"] },
      { label: "Delivery and reporting", ids: ["grants", "monitoring", "results", "amr", "budgets", "corrections", "knowledge"] },
      { label: "Help", ids: ["support"] }
    ],
    copyOverrides: {
      programmes: { description: "Maintain delegated programme profile, strategy evidence, governance links and readiness issues." },
      organizations: { label: "Organizations", description: "Create and match country-scoped applicant and grantee identities without storing banking credentials." },
      people: { label: "People", description: "Maintain authorized contacts, affiliations and delegated governance records." },
      committees: { description: "Prepare effective rosters and term evidence for country governance bodies." },
      intake: { label: "Intake", description: "Capture proposals received through the authorized country process." },
      proposals: { label: "Proposals", description: "Prepare proposal records, documents and completeness checks for NC review." },
      grants: { description: "Maintain delegated agreement, milestone and delivery records after approval." },
      monitoring: { label: "Monitoring", description: "Prepare visits, evidence and follow-up actions within delegated scope." },
      results: { label: "Results and Reports", description: "Enter evidence-linked results and prepare country reporting material." },
      amr: { label: "Country Reports", description: "Use an active report-endorsement delegation without gaining country preparation or CPMT validation authority." },
      budgets: { label: "COB and Work Plans", description: "Prepare standardized annual work-plan lines and supporting explanations for country review." },
      corrections: { label: "Corrections", description: "Submit evidence-backed correction requests for records in the active assignment." },
      knowledge: { description: "Classify documents and prepare knowledge nominations for review." },
      support: { description: "Use country guidance and follow record-linked support cases." }
    }
  },
  reviewer: {
    clusters: [
      { label: "Assignments", ids: ["reviews", "monitoring"] },
      { label: "Read-only context", ids: ["proposals", "organizations", "people"] },
      { label: "Help", ids: ["support"] }
    ],
    copyOverrides: {
      organizations: { label: "Assigned Organizations", description: "View only applicant organizations necessary for an active review assignment." },
      people: { label: "Assigned People", description: "View only contacts and reviewers necessary for the active review purpose." },
      proposals: { label: "Application Evidence", description: "Inspect the immutable application version and evidence attached to an active TAG review assignment." },
      reviews: { label: "Assigned Reviews", description: "Declare conflicts and complete evidence-linked technical appraisal assignments." },
      monitoring: { label: "Assigned Visits", description: "Open only monitoring visits explicitly assigned to this TAG account." },
      support: { description: "Use TAG guidance and follow assignment-linked support cases." }
    }
  },
  nsc: {
    clusters: [
      { label: "Governance", ids: ["programmes", "committees"] },
      { label: "Decisions", ids: ["decisions"] },
      { label: "Country oversight", ids: ["analytics", "amr"] },
      { label: "Help", ids: ["support"] }
    ],
    copyOverrides: {
      programmes: { description: "Review the strategy, governance and portfolio context for the appointed country programme." },
      committees: { label: "Committee and Roster", description: "Review the effective committee roster, conflict exclusions and quorum basis." },
      decisions: { label: "Meetings and Decisions", description: "Review meeting packs and record conflicts, quorum, conditions and decisions." },
      analytics: { label: "Country Portfolio", description: "Review authorized country portfolio and material exception summaries." },
      amr: { label: "Country Reports", description: "Review country reporting material requiring committee oversight." },
      reporting: { description: "Review the published country-period basis and approved portfolio outputs." },
      support: { description: "Open committee guidance and access support." }
    }
  },
  "national-coordinator": {
    clusters: [
      { label: "Programme setup", ids: ["programmes", "organizations", "people", "committees"] },
      { label: "Applications and selection", ids: ["intake", "proposals", "reviews", "decisions"] },
      { label: "Grant delivery", ids: ["grants", "monitoring", "results"] },
      { label: "Country reporting", ids: ["amr", "budgets", "qa", "corrections", "knowledge", "analytics"] },
      { label: "Help", ids: ["support"] }
    ]
  },
  cpmt: {
    clusters: [
      { label: "Programme oversight", ids: ["programmes", "proposals", "grants"] },
      { label: "Assurance and delivery", ids: ["agreements", "safeguards", "results"] },
      { label: "Reporting and data", ids: ["amr", "reporting", "data-exchange", "analytics"] },
      { label: "Finance and quality", ids: ["finance", "allocations", "budgets", "imports", "qa", "corrections", "transitions"] },
      { label: "Governance and knowledge", ids: ["organizations", "people", "committees", "knowledge"] },
      { label: "Help", ids: ["support"] }
    ],
    copyOverrides: {
      programmes: { label: "Country Programmes", description: "Monitor only the regions and country programmes in the active assignment." },
      proposals: { label: "Proposals and Decisions", description: "Review assignment-scoped lifecycle exceptions and country support needs." },
      grants: { label: "Grants and Delivery", description: "Review assigned portfolio delivery risks without replacing country ownership." },
      agreements: { description: "Complete UNDP agreement and assurance controls after approval without changing the NSC decision." },
      results: { description: "Review evidence and indicator quality enabled by the active function." },
      amr: { description: "Validate assigned country submissions and global reporting snapshots." },
      finance: { description: "Reconcile authorized finance records, expenditures and delivery exceptions." },
      safeguards: { description: "Manage safeguards, risk and assurance follow-up within the assigned programme scope." },
      budgets: { label: "COB and Work Plans", description: "Review country annual work plans against prior approvals and mapped actuals." },
      imports: { label: "Source Health", description: "Monitor versioned source contracts, freshness, row/amount controls and blocked runs." },
      reporting: { description: "Govern reporting-period readiness, projections and lineage-bearing exports." },
      "data-exchange": { description: "Manage governed imports, acknowledgements and handoffs with UNDP source systems." },
      organizations: { label: "Organizations", description: "Read assignment-scoped organization continuity, eligibility and quality signals." },
      people: { label: "People and Governance", description: "Read active and historical governance appointments in assigned programmes." },
      committees: { description: "Review assignment-scoped governance rosters, terms and quorum rule versions." },
      knowledge: { label: "Knowledge and Publication", description: "Review rights, publication and AI eligibility when editorial scope is active." },
      analytics: { label: "Analytics and Exports", description: "Compare authorized country, regional or global programme data." },
      support: { label: "Assignments and Support", description: "Review active scopes, country requests and escalations." }
    }
  }
};

function navigationIdsForProfile(profile: WorkspaceNavigationProfile) {
  return profile.clusters.flatMap((cluster) => cluster.ids);
}

function navigationForProfile(profile: WorkspaceNavigationProfile) {
  return profile.clusters.flatMap((cluster) => cluster.ids.map((id) => ({
    ...SIGNED_IN_WORKSPACE_DESTINATIONS[id],
    ...profile.copyOverrides?.[id],
    cluster: cluster.label
  })));
}

const sharedNav = SHARED_ACCOUNT_DESTINATION_IDS.map((id) => ({ ...SIGNED_IN_WORKSPACE_DESTINATIONS[id], cluster: "Account" }));

function navigationProfileForAccountRole(role: Exclude<Role, "public">) {
  if (role === "platform-admin") return null;
  return WORKSPACE_NAVIGATION_PROFILES[role];
}

export function workspaceEntitlementIdsForRole(role: Role): readonly WorkspaceDestinationId[] {
  if (role === "public") return [];
  // Platform administrators reach these governed master-data workbenches from
  // Data & Documents. They are entitlements, not additional rail destinations.
  if (role === "platform-admin") return ["overview", "programmes", "people", "committees", "profile"];
  const profile = navigationProfileForAccountRole(role);
  return ["overview", ...(profile ? navigationIdsForProfile(profile) : []), ...SHARED_ACCOUNT_DESTINATION_IDS];
}

const standardConfigs: Record<OperationalWorkspaceRole, Omit<WorkspaceConfig, "homeHref" | "intro" | "nav">> = {
  "programme-assistant": {
    label: "Programme Assistant workspace",
    scope: [
      { label: "Country programme", value: "Kenya · APT-KEN-PA-001 v1" },
      { label: "Delegated functions", value: "Proposal preparation and reporting support" },
      { label: "Access", value: "Active through 31 December 2026" }
    ]
  },
  reviewer: {
    label: "TAG Reviewer workspace",
    scope: [
      { label: "Assignment", value: "Technical and safeguards review · APT-KEN-TAG-004 v1" },
      { label: "Record", value: "SGP-KEN-2026-014" },
      { label: "Access", value: "Expires 30 September 2026" }
    ]
  },
  nsc: {
    label: "NSC workspace",
    scope: [
      { label: "Committee", value: "Kenya National Steering Committee" },
      { label: "Appointment", value: "Member and biodiversity specialist · APT-KEN-NSC-004 v1" },
      { label: "Term", value: "Active through June 2027" }
    ]
  },
  "national-coordinator": {
    label: "National Coordinator workspace",
    scope: [
      { label: "Country programme", value: "Kenya" },
      { label: "Role", value: "National Coordinator · APT-KEN-NC-001 v1" },
      { label: "Operating cycle", value: "OP8 country programme · access through 30 June 2027" }
    ]
  },
  cpmt: {
    label: "CPMT workspace",
    scope: [
      { label: "CPMT assignment", value: "Regional support · APT-CPMT-ECA-001 v1 · through 30 June 2027" },
      { label: "Geography", value: "Europe and Central Asia · 19 country programmes" },
      { label: "Excluded", value: "Banking detail, publication decisions and other regions" }
    ]
  }
};

function privilegedWorkspace(role: PrivilegedRole = "platform-admin"): WorkspaceConfig {
  const admin = adminConfigForRole(role);
  if (!admin) throw new Error(`No administration configuration for ${role}`);
  const accessNav = admin.sections.map((section) => ({
    id: `access-${section.id}`,
    label: section.id === "overview" ? "Overview" : section.label,
    href: adminSectionHref(admin, section.id),
    group: "access" as const,
    cluster: "Administration",
    description: section.description
  }));
  return {
    label: "Platform administration",
    homeHref: admin.basePath,
    intro: `${ROLE_ACCESS_SUMMARIES[role]}. One focused UNDP control plane covers reporting, data, access and essential system operations.`,
    nav: [...accessNav, { ...SIGNED_IN_WORKSPACE_DESTINATIONS.profile, cluster: "Account" }],
    scope: [
      { label: "Administrative assignment", value: `Platform administration · APT-PLATFORM-ADMIN-001 v1 · L${ROLE_ACCESS_LEVELS[role]}` },
      { label: "Scope", value: admin.description },
      { label: "Access boundary", value: `${admin.boundaryTitle} · subject to privileged-access review` }
    ]
  };
}

export function workspaceConfigForRole(role: Role): WorkspaceConfig {
  if (role === "public") throw new Error("Public visitors do not have a workspace");
  if (isPrivilegedRole(role)) return privilegedWorkspace(role);
  const config = standardConfigs[role];
  return {
    ...config,
    homeHref: "/workspace",
    intro: `${ROLE_ACCESS_SUMMARIES[role]}. This workspace shows only the tools and records enabled by the active assignment.`,
    nav: [
      { ...SIGNED_IN_WORKSPACE_DESTINATIONS.overview, cluster: "Current work" },
      ...navigationForProfile(WORKSPACE_NAVIGATION_PROFILES[role]),
      ...sharedNav
    ]
  };
}

export function workspacePathIsAvailable(role: Role, path: string) {
  if (role === "public") return false;
  const section = path === "/workspace" ? "overview" : path.split("/")[2];
  if (!WORKSPACE_DESTINATION_IDS.includes(section as WorkspaceDestinationId)) return false;
  return workspaceEntitlementIdsForRole(role).includes(section as WorkspaceDestinationId);
}

export type RoleNavigationInventoryEntry = {
  role: Exclude<Role, "public">;
  homeHref: string;
  navigationIds: readonly string[];
  navigationHrefs: readonly string[];
  workspaceEntitlementIds: readonly WorkspaceDestinationId[];
  counts: { total: number; work: number; access: number; account: number };
};

const cumulativeNonOverviewIds = WORKSPACE_DESTINATION_IDS.filter((id) => id !== "overview");

export const CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY = {
  count: cumulativeNonOverviewIds.length,
  destinationIds: cumulativeNonOverviewIds,
  hrefs: cumulativeNonOverviewIds.map((id) => SIGNED_IN_WORKSPACE_DESTINATIONS[id].href)
} as const;

function buildRoleNavigationInventory() {
  const inventory = {} as Record<Exclude<Role, "public">, RoleNavigationInventoryEntry>;
  for (const role of TEST_ROLES) {
    const workspace = workspaceConfigForRole(role);
    inventory[role] = {
      role,
      homeHref: workspace.homeHref,
      navigationIds: workspace.nav.map((item) => item.id),
      navigationHrefs: workspace.nav.map((item) => item.href),
      workspaceEntitlementIds: workspaceEntitlementIdsForRole(role),
      counts: {
        total: workspace.nav.length,
        work: workspace.nav.filter((item) => item.group === "work").length,
        access: workspace.nav.filter((item) => item.group === "access").length,
        account: workspace.nav.filter((item) => item.group === "account").length
      }
    };
  }
  return inventory;
}

export const ROLE_NAVIGATION_INVENTORY = buildRoleNavigationInventory();
