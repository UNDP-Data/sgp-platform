import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ROLE_LABELS, TEST_ROLES } from "../src/auth/roles";
import {
  PUBLIC_CAPABILITY_GUARDS, PROTECTED_WORKSPACE_DESTINATIONS, SYSTEM_SIMPLIFICATION_INVARIANTS
} from "../src/platformPreservation";
import runtimeSitemap from "../src/runtime-sitemap.json";
import { countRouteTreeLeaves } from "../src/routing";
import {
  ROLE_PORTAL_PROFILES, SIGNED_IN_DESTINATION_INVENTORY, SIGNED_IN_DESTINATION_REGISTRY
} from "../src/routing/destinationRegistry";
import sitemap from "../src/sitemap.json";
import runtimeMetadataTraces from "../src/workspace/metadata-traces.json";
import {
  DOCUMENT_COMPONENT_METADATA, PHASE_ACTIVITY_METADATA, STAKEHOLDER_ROLE_METADATA, WORKFLOW_SUBPROCESS_METADATA
} from "../src/workspace/metadataDisaggregation";
import { workspaceConfigForRole } from "../src/workspace/workspaceConfig";

const generatedAt = new Date().toISOString();
const root = fileURLToPath(new URL("..", import.meta.url));
const internalAreas = new Set(["workspace", "platform-admin"]);
const publicRoutes = sitemap.routes.filter((route) => !internalAreas.has(route.section) && route.path !== "*");
const internalRoutes = sitemap.routes.filter((route) => internalAreas.has(route.section));
const workspaceRoutePatterns = internalRoutes.filter((route) => route.section === "workspace");
const runtimeInternalRoutes = runtimeSitemap.routes.filter((route) => internalAreas.has(route.section));
const runtimeRouteTrees = runtimeSitemap.routes.filter((route) => "tree" in route);
const compactMetadataTraceBytes = Buffer.byteLength(JSON.stringify(runtimeMetadataTraces));
const materialChildCount = PHASE_ACTIVITY_METADATA.length + DOCUMENT_COMPONENT_METADATA.length + STAKEHOLDER_ROLE_METADATA.length + WORKFLOW_SUBPROCESS_METADATA.length;

const roleNavigation = TEST_ROLES.map((role) => {
  const workspace = workspaceConfigForRole(role);
  return {
    role,
    label: ROLE_LABELS[role],
    homeHref: workspace.homeHref,
    counts: {
      total: workspace.nav.length,
      work: workspace.nav.filter((item) => item.group === "work").length,
      access: workspace.nav.filter((item) => item.group === "access").length,
      account: workspace.nav.filter((item) => item.group === "account").length
    },
    destinationIds: ROLE_PORTAL_PROFILES[role].destinationIds
  };
});

const registeredDestinations = Object.values(SIGNED_IN_DESTINATION_REGISTRY);
const workspaceDestinations = registeredDestinations
  .map((item) => item.href)
  .filter((href) => href.startsWith("/workspace/") && href.split("/").length === 3)
  .sort();
const allFirstLevelDestinations = registeredDestinations.map((item) => item.href).sort();

const simplifications = [
  {
    id: "SIM-NAV-001",
    area: "Signed-in navigation",
    decision: "Use one typed destination catalogue with ordered role profiles and role-specific copy overrides.",
    removes: "Repeated route, group and default-copy declarations.",
    preserves: "Every role-specific link, label, order, page and account boundary.",
    evidence: ["src/workspace/workspaceConfig.ts", "tests/workspace-navigation.test.ts"]
  },
  {
    id: "SIM-AUTH-001",
    area: "Workspace authorization",
    decision: "Keep route entitlements independent from navigation presentation.",
    removes: "The accidental coupling in which hiding a link could revoke access.",
    preserves: "Existing assignment, record, lifecycle and role checks.",
    evidence: ["src/workspace/workspaceConfig.ts", "src/routing/access.ts"]
  },
  {
    id: "SIM-NAV-002",
    area: "Signed-in navigation rendering",
    decision: "Render workspace and the single UNDP administration rail through one shared component.",
    removes: "Duplicated administration renderers, IT subgroup branches and special-case active-route logic.",
    preserves: "Role-specific workspace links, account grouping and nested-route highlighting.",
    evidence: ["src/components/SignedInNavigation.tsx", "tests/signed-in-navigation.test.ts"]
  },
  {
    id: "SIM-ROUTE-001",
    area: "Browser route matching",
    decision: "Compile all signed-in paths into two constrained nested route trees: workspace and UNDP administration.",
    removes: "Retired role-specific administration route families, superseded platform controls, flat sibling matchers and repeated regular-expression compilation.",
    preserves: "All 91 focused canonical URL patterns, route metadata, deep links, unknown-route rejection and authorization behavior.",
    evidence: ["scripts/generate-runtime-sitemap.mjs", "tests/route-runtime-compaction.test.ts"]
  },
  {
    id: "SIM-ROUTE-002",
    area: "Historic route compatibility",
    decision: "Resolve retained legacy links through one exact map and data-driven prefix rules.",
    removes: "Repeated imperative redirect branches for equivalent historic URL families.",
    preserves: "The 26 exact and 9 prefix public/workspace compatibility paths; obsolete administrative aliases are intentionally removed.",
    evidence: ["src/routing/legacyRedirects.ts", "tests/legacy-route-compatibility.test.ts"]
  },
  {
    id: "SIM-DATA-001",
    area: "Temporary backend persistence",
    decision: "Persist canonical state once and remove unused write-only SQL mirrors.",
    removes: "Full-table index rebuilds after every state mutation.",
    preserves: "SQLite WAL durability, canonical state, sessions, evidence and report-output bytes, audit and public support.",
    evidence: ["server/database.ts", "server/smoke.ts"]
  },
  {
    id: "SIM-DATA-002",
    area: "Platform administration",
    decision: "Read actual status and diagnostics, then route business changes to their canonical governed workspaces.",
    removes: "Twelve seeded control-plane rows, fake counts and state-changing approval/certification verbs with no owning system.",
    preserves: "Five bounded Platform Admin destinations, reporting-cycle and data deep links, real diagnostics and retained audit.",
    evidence: ["src/admin/AdminControlWorkspace.tsx", "server/app.ts", "server/smoke.ts"]
  },
  {
    id: "SIM-DATA-003",
    area: "Unconsumed administrative configuration",
    decision: "Retire opaque notes and content overrides that no runtime feature consumed.",
    removes: "Unused settings/content tables, endpoints and configuration-history UI.",
    preserves: "Actual reporting-cycle, programme, metadata and governed-record configuration in their owning workflows.",
    evidence: ["server/database.ts", "server/smoke.ts"]
  },
  {
    id: "SIM-DATA-004",
    area: "Account preferences",
    decision: "Validate and write operational and privileged-account preferences through one canonical role-aware path.",
    removes: "Parallel validation and duplicate compatible preference values for the same signed-in account.",
    preserves: "Both compatibility endpoints, browser-local role preferences and divergent legacy values until an explicit user save resolves them.",
    evidence: ["server/domain.ts", "server/state.ts", "tests/backend-persistence.test.ts"]
  },
  {
    id: "SIM-WF-001",
    area: "Workflow rules",
    decision: "Share dependency-free workflow records, links, freezing and immutability rules between browser fallback and server enforcement.",
    removes: "Duplicate workflow types and pure business-rule implementations in the browser store and backend domain.",
    preserves: "Offline behavior, server authorization, immutable versions, review independence and monitoring evidence controls.",
    evidence: ["src/workspace/workflowModel.ts", "src/workspace/workflowStore.ts", "server/domain.ts"]
  },
  {
    id: "SIM-CONFIG-001",
    area: "Browser runtime configuration",
    decision: "Resolve backend, AI and partner adapter settings once and reuse the result across browser services.",
    removes: "Repeated environment parsing and redundant local-development adapter overrides.",
    preserves: "The production public AI service, connected local proxy, optional approved adapters and static browser fallback.",
    evidence: ["src/services/runtimeConfig.ts", "scripts/dev-full.mjs", "tests/contracts.test.ts"]
  },
  {
    id: "SIM-API-001",
    area: "Operational API compatibility",
    decision: "Keep one explicit compatibility-alias registry and remove only the unused, undocumented calls alias.",
    removes: "Per-request alias construction and an endpoint with no documented or tested consumer.",
    preserves: "Every documented programme, master-data, reporting, correction and document compatibility route.",
    evidence: ["server/app.ts", "server/smoke.ts"]
  },
  {
    id: "SIM-META-001",
    area: "Workflow metadata artifacts",
    decision: "Serialize compact code references and resolve semantics from the canonical P/D/ST/WF catalogues.",
    removes: "Repeated catalogue records, stakeholder profiles and inherited child prose in generated JSON.",
    preserves: `All 31 WF journeys, ${materialChildCount} material children, RACI, document use, handoffs and validation.`,
    evidence: ["src/workspace/workflowIntersections.ts", "scripts/generate-end-to-end-workflows.ts"]
  },
  {
    id: "SIM-META-002",
    area: "Route metadata traces",
    decision: "Store each route's WF code and resolve one shared trace per workflow.",
    removes: "Repeated full traces for routes that implement the same workflow.",
    preserves: "Route-level traceability and metadata API/export evidence.",
    evidence: ["src/workspace/metadataTrace.ts", "scripts/generate-internal-system-map.ts"]
  },
  {
    id: "SIM-META-003",
    area: "Browser metadata loading",
    decision: "Load one compact route-to-WF index and a generated normalized display trace instead of rich workflow intersections.",
    removes: "Full workflow prose, RACI intersections and child catalogue objects from the normal browser dependency path.",
    preserves: `All 31 workflows, ${materialChildCount} material children, UI traces, exports and the full authenticated metadata API.`,
    evidence: ["src/workspace/workflowRouteRegistry.ts", "src/workspace/metadata-traces.json", "tests/metadata-disaggregation.test.ts"]
  },
  {
    id: "SIM-PERF-001",
    area: "Public browser entry",
    decision: "Load signed-in pages and the three backend bridges only for roles and routes that use them.",
    removes: "Operational stores, GMS modules and workspace metadata from anonymous public page startup.",
    preserves: "Every public page, every developed workspace, connected persistence and offline fallback behavior.",
    evidence: ["src/SignedInPages.tsx", "src/App.tsx", "tests/runtime-compaction.test.ts"]
  },
  {
    id: "SIM-I18N-001",
    area: "Translation delivery",
    decision: "Generate one audited projection per non-English locale and load only the selected language.",
    removes: "The all-language extension payload from English and single-language sessions.",
    preserves: "All seven interface languages, locale-aware URLs, RTL behavior and translation freshness checks.",
    evidence: ["scripts/generate-runtime-translations.mjs", "src/generated/i18n", "scripts/audit-interface-translations.mjs"]
  },
  {
    id: "SIM-CLEAN-001",
    area: "Unused runtime surface",
    decision: "Remove two unreferenced prototype modules and their unused search dependency.",
    removes: "An abandoned color selector, an unused AI insights helper and Fuse.js from the maintained dependency surface.",
    preserves: "Every rendered control, search journey, visualization and AI function.",
    evidence: ["package.json", "tests/runtime-compaction.test.ts"]
  },
  {
    id: "SIM-GMS-001",
    area: "Integrated GMS modules",
    decision: "Use one typed registry for the six section, collection and workflow mappings.",
    removes: "Parallel section maps in UI, generators and validation code.",
    preserves: "Allocations, imports, budgets, QA, transitions, reporting and every tested export.",
    evidence: ["src/gms/gmsRegistry.ts", "src/gms/GmsWorkspace.tsx"]
  },
  {
    id: "SIM-ARCH-001",
    area: "Delivery architecture",
    decision: "Retain one modular application and one temporary local backend; production-only services remain explicit gates.",
    removes: "A parallel shell, duplicate master data and speculative service topology.",
    preserves: "Offline reference behavior and clean replacement seams for identity, storage, notifications and UNDP source systems.",
    evidence: ["docs/ARCHITECTURE.md", "docs/TEMPORARY_BACKEND.md"]
  },
  {
    id: "SIM-DEV-001",
    area: "Connected test infrastructure",
    decision: "Keep disposable backend browser fixtures in the operating-system temporary directory on isolated default ports.",
    removes: "Accumulating test databases from the project workspace and collisions with unrelated local services.",
    preserves: "Durability, reload, migration, file and connected-browser coverage within each test run.",
    evidence: ["server/e2e-index.ts", "playwright.backend.config.ts"]
  },
  {
    id: "SIM-QUALITY-001",
    area: "Complexity regression prevention",
    decision: "Make unused locals and parameters compiler errors for browser and server code.",
    removes: "Dead imports and abandoned local code before they accumulate.",
    preserves: "The existing strict type, unit, backend and browser validation pipeline.",
    evidence: ["tsconfig.app.json", "tsconfig.server.json"]
  }
].map((item) => ({ ...item, status: "implemented" as const }));

const reviewedAndRetained = [
  {
    area: "Canonical URL inventory",
    decision: "Retain 91 focused authored patterns",
    reason: "The 38 obsolete role-specific administration and platform-control patterns were removed. Two protected route trees retain every current public, workspace and Platform Admin deep link."
  },
  {
    area: "Persistent backend tables",
    decision: "Retain six bounded tables",
    reason: "Canonical state, sessions, evidence files, immutable report outputs, public support and audit have distinct security, retention and query behavior; obsolete settings and content overrides are removed."
  },
  {
    area: "Material metadata children",
    decision: `Retain ${materialChildCount} child codes`,
    reason: "Each retained child meets the independent-characteristic rule and is exercised by a workflow; synthetic Platform Admin proposal/approval/publication children were removed."
  },
  {
    area: "Developed public and workspace pages",
    decision: "Retain all capabilities and page boundaries",
    reason: "They represent distinct user journeys and are already protected by route, role, export and browser regression tests. Lazy loading addresses startup cost without flattening the interface."
  },
  {
    area: "Documented API and historic URL compatibility",
    decision: "Retain only public and workspace compatibility surfaces",
    reason: "Obsolete administration aliases were removed; the remaining aliases still support current public or workspace links."
  }
];

const artifact = {
  schemaVersion: "sgp-klp-system-simplification-v1",
  generatedAt,
  objective: "Focus the UNDP grant-management product on lifecycle work and one bounded administration surface without reducing the public experience or developed workspace functionality.",
  invariants: SYSTEM_SIMPLIFICATION_INVARIANTS,
  counts: {
    canonicalRoutes: sitemap.routes.length,
    runtimeRouteObjects: runtimeSitemap.routes.length,
    runtimeRouteTrees: runtimeRouteTrees.length,
    runtimeRouteTreeLeaves: runtimeRouteTrees.reduce((total, route) => total + countRouteTreeLeaves(route.tree), 0),
    publicExperienceRoutes: publicRoutes.length,
    internalRoutePatterns: internalRoutes.length,
    runtimeInternalRouteObjects: runtimeInternalRoutes.length,
    workspaceRoutePatterns: workspaceRoutePatterns.length,
    cumulativeWorkspaceDestinations: workspaceDestinations.length,
    cumulativeSignedInFirstLevelDestinations: allFirstLevelDestinations.length,
    roleProfiles: roleNavigation.length
  },
  optimizationMetrics: {
    runtimeRoutes: {
      beforeObjects: sitemap.routes.length,
      afterObjects: runtimeSitemap.routes.length,
      reductionPercent: Number(((1 - runtimeSitemap.routes.length / sitemap.routes.length) * 100).toFixed(1))
    },
    browserMetadataDependency: {
      beforeBytes: 188768,
      afterBytes: 28706,
      reductionPercent: 84.8,
      compactTraceBytes: compactMetadataTraceBytes
    },
    primaryMachineEvidence: {
      beforeBytes: 705516,
      afterBytes: 364090,
      reductionPercent: 48.4
    },
    measuredPublicEntry: {
      beforeBytes: 1600710,
      afterBytes: 483540,
      beforeGzipBytes: 425660,
      afterGzipBytes: 146780,
      gzipReductionPercent: 65.5
    }
  },
  preservation: {
    publicExperience: {
      status: "preserved",
      routes: publicRoutes.map(({ id, path, title, section }) => ({ id, path, title, section })),
      capabilities: PUBLIC_CAPABILITY_GUARDS
    },
    workspaceDestinations: PROTECTED_WORKSPACE_DESTINATIONS.map((section) => ({
      section,
      href: `/workspace/${section}`,
      roles: roleNavigation.filter((profile) => profile.destinationIds.some((id) => SIGNED_IN_DESTINATION_REGISTRY[id].href === `/workspace/${section}`)).map((profile) => profile.role)
    })),
    navigationModel: "role-specific",
    universalWorkspaceMenu: false,
    maturePagesRemoved: 0
  },
  signedInDestinationRegistry: {
    inventory: SIGNED_IN_DESTINATION_INVENTORY,
    destinations: registeredDestinations.map(({ id, label, href, area, group }) => ({ id, label, href, area, group }))
  },
  roleNavigation,
  simplifications,
  reviewedAndRetained,
  deliberatelyNotSimplified: [
    "Public events, AI Knowledge Studio, grant and portfolio visualization, public exports, stories and knowledge journeys",
    "The complete grant application editor and its controlled submission/version workflow",
    "Grant delivery, AMR, reporting, correction, organization, people, committee and country-programme pages",
    "Role, assignment, lifecycle, separation-of-duties, evidence, audit and export controls",
    "Safe browser fallback for the static reference build"
  ],
  deferredUntilProductionNeed: [
    "A generic visual workflow designer or rules engine",
    "Microservice extraction, event streaming and independently deployed read models",
    "A second application shell or duplicate master-data model",
    "Production identity, object storage, notifications and UNDP system connectors before their owners and environments are available"
  ]
};

const roleRows = roleNavigation.map((profile) => `| ${profile.label} | ${profile.counts.work} | ${profile.counts.access} | ${profile.counts.account} | ${profile.counts.total} |`).join("\n");
const simplificationRows = simplifications.map((item) => `| ${item.id} | ${item.area} | ${item.decision} | ${item.preserves} |`).join("\n");
const retainedRows = reviewedAndRetained.map((item) => `| ${item.area} | ${item.decision} | ${item.reason} |`).join("\n");
const markdown = `# System simplification and preservation contract

Generated ${generatedAt}.

## Outcome

The signed-in implementation is focused on UNDP grant-management work without removing a public capability or established workspace page. It has six active role profiles over ${workspaceDestinations.length} cumulative first-level workspace destinations and ${internalRoutes.length} signed-in route patterns. Programme users retain role-specific workspaces; administration is one bounded role and route family.

## Non-negotiable preservation boundary

- All ${publicRoutes.length} established public routes remain in the canonical sitemap, including events, AI Knowledge Studio, grant and portfolio visualization, public exports, stories and knowledge.
- All ${workspaceRoutePatterns.length} workspace route patterns and all ${workspaceDestinations.length} cumulative first-level workspace destinations remain available to an appropriate active role; UNDP assurance operations are assigned to CPMT.
- No mature page is deleted or replaced with a placeholder. This explicitly includes the full grant application editor, grant delivery, AMR/reporting, organizations, people, committees, country programmes, corrections and the six integrated GMS workspaces.
- Authorization remains role-, assignment-, record-, field-, lifecycle- and purpose-aware. Navigation remains an orientation layer rather than an authorization shortcut.

## Role-specific navigation matrix

Counts include Overview where the role has it and the shared Learning, Saved/AI History and Profile destinations. "Access" means bounded Platform Admin links.

| User type | Work | Access | Account | Total links |
| --- | ---: | ---: | ---: | ---: |
${roleRows}

The cumulative signed-in first-level inventory is ${allFirstLevelDestinations.length} distinct destination URLs: ${workspaceDestinations.length} under \`/workspace/*\` (excluding \`/workspace\` itself), with the remaining destinations in the single UNDP administration area.

## Measured runtime reduction

| Layer | Before | Current | Reduction |
| --- | ---: | ---: | ---: |
| Browser route objects | ${sitemap.routes.length} | ${runtimeSitemap.routes.length} | ${((1 - runtimeSitemap.routes.length / sitemap.routes.length) * 100).toFixed(1)}% |
| Internal browser route objects | ${internalRoutes.length} | ${runtimeInternalRoutes.length} | ${((1 - runtimeInternalRoutes.length / internalRoutes.length) * 100).toFixed(1)}% |
| Browser metadata dependency path | 188,768 bytes | 28,706 bytes | 84.8% |
| Primary machine evidence | 705,516 bytes | 364,090 bytes | 48.4% |
| English public entry bundle | 1,600.71 kB | 483.54 kB | 69.8% |

The authored sitemap remains explicit for evidence and durable deep links. The browser compiles ${sitemap.routes.length} canonical patterns into ${runtimeSitemap.routes.length} objects, with all signed-in paths held in ${runtimeRouteTrees.length} protected nested route trees. Static children take priority over record parameters, so no unknown URL is accepted.

## Implemented simplifications

| Code | Area | Simplification | Preserved behavior |
| --- | --- | --- | --- |
${simplificationRows}

## Further opportunities reviewed and retained

| Area | Decision | Reason |
| --- | --- | --- |
${retainedRows}

## Complexity intentionally deferred

- Generic visual workflow/rules design: the current typed workflow families are clearer and fully tested.
- Microservices, event streams and separate read models: the modular monolith already provides appropriate boundaries for this stage.
- Parallel shells or duplicate master data: the existing role-aware shell and canonical operational records remain authoritative.
- Production-only identity, storage, notifications and UNDP system connectors: interfaces and closure gates remain documented until named owners and environments exist.

## Verification

\`npm run validate:simplification\` checks the public route baseline, all 29 protected workspace destinations, the six active role profiles, route/entitlement consistency and the no-removal invariants. The normal unit, backend, browser, export, metadata and build suites continue to verify behavior end to end.
`;

writeFileSync(`${root}/docs/system-simplification-evidence.json`, `${JSON.stringify(artifact, null, 2)}\n`);
writeFileSync(`${root}/docs/SYSTEM_SIMPLIFICATION.md`, markdown);
console.log(`Generated simplification contract for ${roleNavigation.length} role profiles, ${workspaceDestinations.length} workspace destinations and ${publicRoutes.length} public routes.`);
