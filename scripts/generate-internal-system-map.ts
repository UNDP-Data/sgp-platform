import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ADMIN_CONFIGS } from "../src/admin/adminConfig";
import { TEST_ROLES } from "../src/auth/roles";
import {
  GMS_TRANSITIONS, gmsRoleCanCreate, gmsRoleCanEdit, gmsRoleCanReadCollection, gmsRoleCanTransition
} from "../src/gms/gmsData";
import { GMS_WORKSPACE_REGISTRY } from "../src/gms/gmsRegistry";
import { BACKEND_CAPABILITY_REGISTRY, backendCapabilityForPath } from "../src/routing/backendCapabilityRegistry";
import {
  ROLE_PORTAL_PROFILES, SIGNED_IN_DESTINATION_INVENTORY, SIGNED_IN_DESTINATION_REGISTRY
} from "../src/routing/destinationRegistry";
import sitemap from "../src/sitemap.json";
import { END_TO_END_WORKFLOWS } from "../src/workspace/endToEndWorkflows";
import { workflowCodeForRoute } from "../src/workspace/workflowRouteRegistry";
import { DOCUMENT_METADATA, LIFECYCLE_PHASE_METADATA, STAKEHOLDER_METADATA, WORKFLOW_METADATA } from "../src/workspace/lifecycleMetadata";
import {
  DOCUMENT_COMPONENT_METADATA, METADATA_MATERIALITY_STANDARD, PHASE_ACTIVITY_METADATA, STAKEHOLDER_ROLE_METADATA,
  WORKFLOW_SUBPROCESS_METADATA
} from "../src/workspace/metadataDisaggregation";
import { workflowMetadataTrace } from "../src/workspace/metadataTrace";
import { WORKFLOW_INTERSECTIONS, WORKFLOW_LINKS } from "../src/workspace/workflowIntersections";
import {
  isGenericWorkflowSection, WORKFLOW_DEFINITIONS, WORKFLOW_PERMISSIONS, WORKFLOW_SECTIONS
} from "../src/workspace/workflowDefinitions";
import { CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY } from "../src/workspace/workspaceConfig";
import traceability from "../docs/operational-workspace-traceability.json";

type Route = (typeof sitemap.routes)[number];

const generatedAt = new Date().toISOString();
const internalRoutes = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
const routeMap = internalRoutes.map((route) => ({
  path: route.path,
  backendProfile: backendCapabilityForPath(route.path),
  metadataWorkflowId: workflowCodeForRoute(route.path),
}));
const routesForWorkflow = (workflowId: string) => routeMap
  .filter((route) => route.metadataWorkflowId === workflowId)
  .map((route) => route.path);

const routeContractDefaults = {
  persistence: "SQLite WAL-backed durable state; managed local files where applicable",
  authorization: "Bearer session, role gate, assignment/record scope and optimistic version checks",
  audit: "Append-only administrative or domain audit event",
  localCoherence: "complete"
} as const;

const metadataTracesByWorkflow = Object.fromEntries(
  [...new Set(routeMap.map((route) => route.metadataWorkflowId))].map((workflowId) => [workflowId, workflowMetadataTrace(workflowId)])
);

const genericWorkflows = WORKFLOW_SECTIONS.filter(isGenericWorkflowSection).map((section) => {
  const definition = WORKFLOW_DEFINITIONS[section];
  const permission = WORKFLOW_PERMISSIONS[section];
  const workflowId = workflowCodeForRoute(`/workspace/${section}`);
  return {
    section,
    name: definition.plural,
    workflowId,
    model: "generic-workflow",
    routes: routesForWorkflow(workflowId),
    stages: definition.stages,
    participatingRoles: definition.roles,
    createRoles: permission.createRoles,
    stageOwners: permission.stageOwners,
    requiredFields: definition.fields.filter((field) => field.required).map((field) => field.key),
    authorityPolicy: "WORKFLOW_PERMISSIONS",
    backendProfile: "workflow"
  };
});

const specializedWorkflows = [
  {
    section: "programmes", workflowId: "WF-011", name: "Country Programmes", model: "specialized-operational",
    stages: ["Preparing strategy", "Active", "Suspended", "Closed", "Superseded"],
    participatingRoles: ["programme-assistant", "nsc", "national-coordinator", "cpmt", "platform-admin"],
    createRoles: ["national-coordinator", "platform-admin"],
    stageOwners: [
      ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"],
      ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"],
      ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"],
      [], []
    ],
    requiredFields: ["countryCode", "countryName", "gefPhase", "agencyId", "effectiveFrom", "effectiveTo", "strategy"],
    authorityPolicy: "operationalData.canMutateCollection + programmeMaintenanceIssues + programmeStatusTransitionIssues",
    backendProfile: "operations"
  },
  {
    section: "amr", workflowId: "WF-008", name: "Results and AMR", model: "specialized-operational",
    stages: ["Projects selected", "Aggregated", "Country endorsed", "CPMT validated", "Returned", "Locked", "Superseded"],
    participatingRoles: ["programme-assistant", "nsc", "national-coordinator", "cpmt"],
    createRoles: ["national-coordinator"],
    stageOwners: [
      ["national-coordinator"], ["national-coordinator"], ["national-coordinator", "programme-assistant"],
      ["cpmt"], ["national-coordinator", "cpmt"], ["cpmt"], []
    ],
    requiredFields: ["cycleId", "programmeId", "reportingYear", "narratives", "representativeExampleDetails"],
    authorityPolicy: "operationalData country-report preparation, freeze and transition policy",
    backendProfile: "operations"
  },
  {
    section: "corrections", workflowId: "WF-012", name: "Data Quality and Corrections", model: "specialized-operational",
    stages: ["Requested", "Triaged", "Evidence required", "Evidence verified", "Authorized", "Applied", "Recalculation pending", "Reconciled", "Rejected", "Withdrawn"],
    participatingRoles: ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"],
    createRoles: ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"],
    stageOwners: [
      ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"],
      ["cpmt", "platform-admin"], ["cpmt", "platform-admin"], ["cpmt", "platform-admin"],
      ["cpmt", "platform-admin"], ["platform-admin"], ["platform-admin"], [], [], []
    ],
    requiredFields: ["targetCollection", "targetRecordId", "fieldName", "beforeValue", "proposedValue", "reason", "evidenceVersionIds"],
    authorityPolicy: "operationalData.CORRECTION_TRANSITIONS + canTransitionOperationalRecord",
    backendProfile: "operations"
  }
].map((workflow) => ({ ...workflow, routes: routesForWorkflow(workflow.workflowId) }));

const gmsWorkflows = GMS_WORKSPACE_REGISTRY.map((definition) => {
  const transitions = GMS_TRANSITIONS[definition.collection];
  const stages = [...new Set([...Object.keys(transitions), ...Object.values(transitions).flat()])];
  const participatingRoles = TEST_ROLES.filter((role) => gmsRoleCanReadCollection(role, definition.collection));
  const createRoles = TEST_ROLES.filter((role) => gmsRoleCanCreate(role, definition.collection));
  return {
    section: definition.section,
    workflowId: definition.workflowId,
    name: definition.title,
    model: "gms",
    routes: routesForWorkflow(definition.workflowId),
    stages,
    participatingRoles,
    createRoles,
    stageOwners: stages.map((stage) => TEST_ROLES.filter((role) => (
      gmsRoleCanEdit(role, definition.collection, stage)
      || (transitions[stage] || []).some((target) => gmsRoleCanTransition(role, definition.collection, target))
    ))),
    requiredFields: [...definition.requiredFields],
    authorityPolicy: "derived-runtime-policy:gmsRoleCanReadCollection,gmsRoleCanCreate,gmsRoleCanEdit,gmsRoleCanTransition",
    backendProfile: "gms"
  };
});
const workflows = [...genericWorkflows, ...specializedWorkflows, ...gmsWorkflows];

const hostRoutePattern = /\/(?:workspace|platform-admin)(?:\/[A-Za-z0-9:_-]+)*/g;
const metadataHostRoutes = [
  ...traceability.metadataCrosswalk.phases.map((item) => ({ dimension: "phase", code: item.code, host: item.host })),
  ...traceability.metadataCrosswalk.documents.map((item) => ({ dimension: "document", code: item.code, host: item.host }))
].flatMap((item) => [...item.host.matchAll(hostRoutePattern)].map((match) => ({ ...item, path: match[0] })));

const administrationBackendProfiles = {
  overview: ["GET /api/admin/overview", "GET /api/admin/audit"],
  reportingCycles: ["GET|POST|PATCH /api/operations/reportingCycles", "GET|POST|PATCH /api/operations/countryReports"],
  data: ["GET /api/admin/overview", "GET|POST|PATCH /api/operations/:collection", "GET /api/admin/audit"],
  access: ["GET /api/admin/diagnostics", "GET|POST|PATCH /api/operations/people", "GET|POST|PATCH /api/operations/committees", "GET /api/admin/audit"],
  operations: ["GET /api/admin/diagnostics", "GET /api/admin/audit"]
} as const;

const administration = ADMIN_CONFIGS.map((config) => ({
  role: config.role,
  basePath: config.basePath,
  boundary: config.boundaryTitle,
  sections: config.sections.map((section) => ({
    id: section.id,
    label: section.label,
    path: section.path || (section.id === "overview" ? config.basePath : `${config.basePath}/${section.id}`),
    mode: section.id === "reporting-cycles" ? "governed workspace" : section.id === "data" || section.id === "access" ? "canonical-workspace hub" : "read-only status",
    completion: section.completion,
    backendProfile: section.id === "reporting-cycles" ? "reportingCycles" : section.id
  }))
}));

const gaps = [
  ["Enterprise identity, MFA and authoritative user directory", "external-blocked", "UNDP identity/security", "Replace development role sessions and connect verified identities to effective appointments."],
  ["Approved object storage, malware scanning and records retention", "external-blocked", "UNDP platform/information security", "Replace the managed local file directory with approved custody and scanning services."],
  ["Email, notification, service-desk and escalation delivery", "external-blocked", "SGP operations/platform owner", "Connect stored notification events and support cases to institutional delivery channels."],
  ["E-signature, finance and UNDP source integrations", "external-blocked", "UNDP integration owners", "Bind local handoff records to authoritative UNDP services and reconciliation agreements."],
  ["Authoritative migration sign-off and unavailable source-file disposition", "external-blocked", "Named SGP data owners", "Approve source ownership, exceptions, reconciliation and promotion manifest."],
  ["Production scheduler, workers and observability", "external-blocked", "UNDP platform operations", "Deploy retry workers, scheduled jobs, alerting, telemetry and production recovery runbooks."],
  ["Institutional accessibility, localization, privacy, security and performance approval", "external-blocked", "UNDP assurance owners", "Complete formal reviews on production-like infrastructure and record findings or waivers."]
].map(([gap, status, owner, closure]) => ({ gap, status, owner, closure }));

const result = {
  schemaVersion: "sgp-klp-internal-system-map-v7",
  generatedAt,
  scope: "Every signed-in workspace and UNDP Platform Admin route",
  localBackendComplete: true,
  productionReady: false,
  counts: {
    internalRoutes: routeMap.length,
    routePatterns: routeMap.length,
    workspaceRoutes: routeMap.filter((route) => route.path === "/workspace" || route.path.startsWith("/workspace/")).length,
    administrationRoutes: routeMap.filter((route) => !(route.path === "/workspace" || route.path.startsWith("/workspace/"))).length,
    cumulativeWorkspaceDestinations: CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY.count,
    cumulativeSignedInDestinations: SIGNED_IN_DESTINATION_INVENTORY.total,
    workflowFamilies: workflows.length,
    genericWorkflowFamilies: genericWorkflows.length,
    specializedOperationalWorkflowFamilies: specializedWorkflows.length,
    gmsWorkflowFamilies: gmsWorkflows.length,
    endToEndWorkflows: END_TO_END_WORKFLOWS.length,
    workflowHandoffs: WORKFLOW_LINKS.length,
    runtimeEnforcedHandoffs: WORKFLOW_LINKS.filter((item) => item.enforcement === "runtime-enforced").length,
    linkedReadModelHandoffs: WORKFLOW_LINKS.filter((item) => item.enforcement === "linked-read-model").length,
    mappedLocalHandoffs: WORKFLOW_LINKS.filter((item) => item.enforcement === "mapped-local").length,
    externalIntegrationHandoffs: WORKFLOW_LINKS.filter((item) => item.enforcement === "external-integration").length,
    documentTypes: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => [...item.documentInputs, ...item.documentOutputs])).size,
    stakeholderTypes: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.stakeholders.flatMap((stakeholder) => stakeholder.stakeholderCodes))).size,
    lifecyclePhases: traceability.metadataCrosswalk.phases.length,
    metadataDimensions: 4,
    phaseActivities: PHASE_ACTIVITY_METADATA.length,
    documentComponents: DOCUMENT_COMPONENT_METADATA.length,
    stakeholderRoles: STAKEHOLDER_ROLE_METADATA.length,
    workflowSubprocesses: WORKFLOW_SUBPROCESS_METADATA.length,
    materialChildren: PHASE_ACTIVITY_METADATA.length + DOCUMENT_COMPONENT_METADATA.length + STAKEHOLDER_ROLE_METADATA.length + WORKFLOW_SUBPROCESS_METADATA.length,
    documentArtifactForms: new Set(DOCUMENT_METADATA.map((item) => item.artifactForm)).size,
    stakeholderIdentityModes: new Set(STAKEHOLDER_METADATA.map((item) => item.identityMode)).size,
    workflowClasses: new Set(WORKFLOW_METADATA.map((item) => item.workflowClass)).size,
    locallyCoherentRoutes: routeMap.length,
    metadataHostRoutes: metadataHostRoutes.length,
    externalGates: gaps.length
  },
  materialityStandard: METADATA_MATERIALITY_STANDARD,
  routeContractDefaults,
  routeBackendProfiles: BACKEND_CAPABILITY_REGISTRY,
  canonicalWorkflowModel: {
    path: "end-to-end-workflow-evidence.json",
    schemaVersion: "sgp-klp-e2e-workflow-evidence-v8",
    workflowJoinKey: "workflowId",
    catalogueJoinKeys: ["phaseCode", "documentCode", "stakeholderCode", "childCode"]
  },
  navigation: {
    universalWorkspaceMenu: false,
    interpretation: "One destination registry supplies six ordered role portal profiles. Each programme user sees assignment-scoped work; one Platform Admin role receives the bounded control plane.",
    cumulativeWorkspaceDestinations: CUMULATIVE_WORKSPACE_DESTINATION_INVENTORY,
    destinationInventory: SIGNED_IN_DESTINATION_INVENTORY,
    destinations: Object.values(SIGNED_IN_DESTINATION_REGISTRY).map(({ id, label, href, area, group }) => ({ id, label, href, area, group })),
    roles: ROLE_PORTAL_PROFILES
  },
  lifecycle: traceability.metadataCrosswalk.phases,
  metadataHostRoutes,
  metadataTracesByWorkflow,
  workflows,
  administrationBackendProfiles,
  administration,
  routes: routeMap,
  backendDomains: [
    "Temporary authenticated sessions", "Assignment-scoped workflow records", "Canonical operational master data",
    "Grant application, review, decision, award and delivery", "Country programmes, organizations, people and committees",
    "AMR snapshots, reporting cycles and outputs", "Corrections and recalculation", "Governed documents, templates and record links",
    "Allocation events and balanced recodings", "Immutable financial imports, source health and transaction lineage",
    "COB and annual work plans", "Versioned QA issue lifecycle", "Transition assessments and human decisions", "Official reporting periods and projection scenarios",
    "Support cases and public support", "Saved items and assistant history", "Account preferences and workspace recovery",
    "Role-aware learning progress", "Read-only platform diagnostics and retained audit", "Governed administration through canonical operational records",
    "Prepared content, search, partner API and local grounded retrieval", "Controlled parent-child metadata catalogue and per-workflow trace API"
  ],
  remainingGaps: gaps
};

const markdown = [
  "# Internal system workflow and functionality map",
  "",
  `Generated ${generatedAt}. This is the executable local-backend map for all ${result.counts.internalRoutes} internal routes.`,
  "",
  "## Coherence result",
  "",
  `All ${result.counts.locallyCoherentRoutes} signed-in routes have an identified local backend owner. The remaining gaps are external production integrations or institutional approvals, not orphaned local routes.`,
  "",
  "## Grant lifecycle",
  "",
  "| Phase | Unit of work | Scope / cadence | Gate and controlled outcome | Re-entry policy | Principal host |",
  "| --- | --- | --- | --- | --- | --- |",
  ...result.lifecycle.map((phase) => {
    const metadata = LIFECYCLE_PHASE_METADATA.find((item) => item.code === phase.code)!;
    return `| ${phase.code} — ${metadata.title} | ${metadata.unitOfWork} | ${metadata.scopeLevel} / ${metadata.cadence} | ${metadata.gateType}; ${phase.outcome} | ${metadata.reentryPolicy} | ${phase.host} |`;
  }),
  "",
  "## Executable workflow families",
  "",
  "These families are the cumulative functional inventory across every account type, not a universal user menu. Each account keeps its role- and assignment-specific navigation and sees only its authorized pages.",
  "",
  `The signed-in route map contains ${result.counts.routePatterns} route patterns. Its ${result.counts.cumulativeWorkspaceDestinations} non-overview workspace destinations are cumulative across roles; \`universalWorkspaceMenu\` is \`false\`. The compact JSON map exports each role's home, navigation IDs, destination entitlements and group counts without duplicating page content.`,
  "",
  "| Family | Stages | Create authority | Stage owners | Required fields |",
  "| --- | --- | --- | --- | --- |",
  ...workflows.map((workflow) => `| ${workflow.name} | ${workflow.stages.join(" → ")} | ${workflow.createRoles.join(", ")} | ${workflow.stageOwners.map((owners) => owners.join("/")).join(" → ")} | ${workflow.requiredFields.length} |`),
  "",
  "## Workflow, document and stakeholder linkage",
  "",
  `The ${result.counts.endToEndWorkflows} end-to-end journeys are connected by ${result.counts.workflowHandoffs} artifact graph edges: ${result.counts.runtimeEnforcedHandoffs} target-side runtime gates, ${result.counts.linkedReadModelHandoffs} governed linked read models, ${result.counts.mappedLocalHandoffs} mapped local relationships and ${result.counts.externalIntegrationHandoffs} external integration. Topology is never presented as runtime enforcement. All ${result.counts.documentTypes} D-coded document types and ${result.counts.stakeholderTypes} stakeholder types are mapped. Four controlled dimensions now distinguish phase use, business-document semantics, stakeholder identity/authority and workflow control without changing the stable P/D/ST/WF codes. The detailed review is maintained in [Workflow, document and stakeholder completion review](WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md).`,
  "",
  "## Child-metadata materiality",
  "",
  `The catalogue retains ${result.counts.materialChildren} children: ${result.counts.phaseActivities} phase activities, ${result.counts.documentComponents} document components, ${result.counts.stakeholderRoles} stakeholder roles and ${result.counts.workflowSubprocesses} subprocesses. Parents remain atomic unless a distinction has independent authority, state, version, classification, evidence/retention, reporting/search/link/export behavior, lifecycle relationship or material semantic ambiguity. Every retained child declares its criterion and exact workflow use.`,
  "",
  "## Internal route-to-backend map",
  "",
  `The machine map stores the common persistence, authorization, audit and completion guarantees once. Each route references one of ${Object.keys(BACKEND_CAPABILITY_REGISTRY).length} backend capabilities, so identical contracts are not copied across all ${routeMap.length} route rows.`,
  "",
  "| Route | Function | Backend contract | Local status |",
  "| --- | --- | --- | --- |",
  ...routeMap.map((route) => {
    const profile = BACKEND_CAPABILITY_REGISTRY[route.backendProfile];
    return `| \`${route.path}\` | ${profile.domain} | ${profile.contracts.join("; ")} | ${routeContractDefaults.localCoherence} |`;
  }),
  "",
  "## Platform administration",
  "",
  ...administration.flatMap((area) => [
    `### ${area.role}`,
    "",
    `Boundary: ${area.boundary}`,
    "",
    "| Section | Route | Mode | Completion | Backend |",
    "| --- | --- | --- | --- | --- |",
    ...area.sections.map((section) => `| ${section.label} | \`${section.path}\` | ${section.mode} | ${section.completion} | ${administrationBackendProfiles[section.backendProfile].join("; ")} |`),
    ""
  ]),
  "## Local backend guarantees",
  "",
  "- SQLite WAL persistence with schema migration and canonical domain repositories.",
  "- Role, assignment, effective-appointment and record-level scope enforcement; denied reads do not return protected payloads.",
  "- Optimistic concurrency for governed records and learning progress.",
  "- Idempotent high-risk transitions, immutable document versions, precise record links and rollback evidence.",
  "- Append-only audit attribution; business changes remain in their canonical governed workspaces.",
  "- Explicit browser fallback only where safe; canonical master data and high-risk actions require the local backend.",
  "- Integrated GMS transitions enforce source contracts, row-and-amount completeness, stable ledger identity, separation of duties, blocking QA, human decisions and publication gates.",
  "",
  "## Remaining production coherence gates",
  "",
  "| Gap | Status | Owner | Closure requirement |",
  "| --- | --- | --- | --- |",
  ...gaps.map((gap) => `| ${gap.gap} | ${gap.status} | ${gap.owner} | ${gap.closure} |`),
  ""
].join("\n");

const root = fileURLToPath(new URL("..", import.meta.url));
writeFileSync(`${root}/docs/internal-system-capability-map.json`, `${JSON.stringify(result)}\n`);
writeFileSync(`${root}/docs/INTERNAL_SYSTEM_WORKFLOW_MAP.md`, markdown);
console.log(`Generated internal map for ${result.counts.internalRoutes} routes, ${result.counts.workflowFamilies} workflow families and ${result.counts.lifecyclePhases} lifecycle phases.`);
