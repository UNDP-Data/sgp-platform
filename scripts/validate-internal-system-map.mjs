import { readFileSync } from "node:fs";

const sitemap = JSON.parse(readFileSync(new URL("../src/sitemap.json", import.meta.url), "utf8"));
const map = JSON.parse(readFileSync(new URL("../docs/internal-system-capability-map.json", import.meta.url), "utf8"));
const canonical = JSON.parse(readFileSync(new URL("../docs/end-to-end-workflow-evidence.json", import.meta.url), "utf8"));
const traceability = JSON.parse(readFileSync(new URL("../docs/operational-workspace-traceability.json", import.meta.url), "utf8"));
const internal = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
const canonicalInternalPaths = new Set(internal.map((route) => route.path));
const mapped = new Map(map.routes.map((route) => [route.path, route]));
const errors = [];
if (map.schemaVersion !== "sgp-klp-internal-system-map-v7") errors.push("Unexpected internal system map schema.");
if (map.materialityStandard?.model !== "sparse-explicit" || map.materialityStandard?.inclusionCriteria?.length !== 8) errors.push("The internal map lacks the child-metadata materiality standard.");
if (map.canonicalWorkflowModel?.schemaVersion !== canonical.schemaVersion || canonical.schemaVersion !== "sgp-klp-e2e-workflow-evidence-v8") errors.push("The internal map does not resolve to the canonical workflow model.");
for (const route of internal) {
  const entry = mapped.get(route.path);
  if (!entry) errors.push(`Missing internal route: ${route.path}`);
  else {
    const backendProfile = map.routeBackendProfiles?.[entry.backendProfile];
    if (map.routeContractDefaults?.localCoherence !== "complete") errors.push(`Incomplete local route default: ${route.path}`);
    if (!backendProfile?.domain || !Array.isArray(backendProfile.contracts) || !backendProfile.contracts.length) errors.push(`Missing backend profile/contract: ${route.path}`);
    if (!map.routeContractDefaults?.authorization || !map.routeContractDefaults?.audit || !map.routeContractDefaults?.persistence) errors.push(`Missing backend guarantee default: ${route.path}`);
    const trace = map.metadataTracesByWorkflow?.[entry.metadataWorkflowId];
    if (!/^WF-\d{3}$/.test(entry.metadataWorkflowId) || trace?.workflowId !== entry.metadataWorkflowId || !trace?.childCodes || !Array.isArray(trace.childCodes.workflowSubprocesses)) errors.push(`Missing route child-metadata trace: ${route.path}`);
  }
}
for (const route of map.routes) if (!internal.some((candidate) => candidate.path === route.path)) errors.push(`Stale mapped route: ${route.path}`);
if (map.routes.some((route) => ["authorization", "audit", "persistence", "localCoherence", "backendContracts", "title", "audiences", "declaredState"].some((key) => key in route))) errors.push("Route rows repeat canonical sitemap fields, guarantees or backend contracts instead of referencing normalized defaults/profiles.");
if (map.counts.internalRoutes !== internal.length || map.counts.locallyCoherentRoutes !== internal.length) errors.push("Internal route counts do not reconcile.");
if (map.counts.routePatterns !== internal.length) errors.push("Signed-in route-pattern count does not reconcile to the canonical sitemap.");
if (map.navigation?.universalWorkspaceMenu !== false || map.counts.cumulativeWorkspaceDestinations !== 29 || map.navigation?.cumulativeWorkspaceDestinations?.count !== 29) errors.push("The map must preserve 29 cumulative workspace destinations without treating them as a universal menu.");
if (map.counts.cumulativeSignedInDestinations !== 35 || map.navigation?.destinationInventory?.total !== 35 || map.navigation?.destinations?.length !== 35) errors.push("The canonical signed-in destination registry is incomplete.");
if (!map.navigation?.roles || Object.keys(map.navigation.roles).length !== 6 || Object.values(map.navigation.roles).some((item) => !item.homeHref || !item.destinationIds?.length)) errors.push("The role portal profile inventory is incomplete.");
const destinationIds = new Set((map.navigation?.destinations || []).map((item) => item.id));
if (Object.values(map.navigation?.roles || {}).some((profile) => profile.destinationIds?.some((id) => !destinationIds.has(id)))) errors.push("A role portal references an unknown destination.");
if (map.localBackendComplete !== true || map.productionReady !== false) errors.push("The map must distinguish local completion from production readiness.");
if (map.workflows.length !== 22) errors.push(`Expected 22 workflow families, found ${map.workflows.length}.`);
if (map.workflows.some((workflow) => !map.routeBackendProfiles?.[workflow.backendProfile]?.contracts?.length)) errors.push("A workflow family references a missing backend profile.");
if (map.workflows.some((workflow) => !workflow.name || /undefined/i.test(workflow.name))) errors.push("A workflow family has a missing or undefined title.");
if (map.workflows.some((workflow) => !workflow.workflowId || !workflow.routes?.length || workflow.routes.some((path) => !canonicalInternalPaths.has(path)))) errors.push("A workflow family has a missing, stale or non-canonical route.");
if (map.workflows.some((workflow) => workflow.routes.some((path) => mapped.get(path)?.metadataWorkflowId !== workflow.workflowId))) errors.push("A workflow-family route does not resolve back to the same canonical WF code.");
if (map.workflows.some((workflow) => workflow.stageOwners?.length !== workflow.stages?.length || workflow.createRoles?.some((role) => !workflow.participatingRoles?.includes(role)))) errors.push("A workflow family has incomplete or contradictory authority rows.");
const specializedSections = new Set(["amr", "programmes", "corrections"]);
if (map.workflows.some((workflow) => specializedSections.has(workflow.section) && workflow.model !== "specialized-operational")) errors.push("AMR, programmes or corrections leaked into the ghost generic runtime model.");
if (map.counts.genericWorkflowFamilies !== 13 || map.counts.specializedOperationalWorkflowFamilies !== 3 || map.counts.gmsWorkflowFamilies !== 6) errors.push("Workflow-family model counts do not reconcile to 13 generic, 3 specialized operational and 6 GMS families.");
const gmsWorkflows = map.workflows.filter((workflow) => workflow.model === "gms");
if (gmsWorkflows.length !== 6 || gmsWorkflows.some((workflow) => workflow.authorityPolicy !== "derived-runtime-policy:gmsRoleCanReadCollection,gmsRoleCanCreate,gmsRoleCanEdit,gmsRoleCanTransition")) errors.push("GMS authority rows are not identified as derived from runtime policy.");
if (gmsWorkflows.some((workflow) => !workflow.stages.length || workflow.stageOwners.length !== workflow.stages.length || workflow.stageOwners.some((owners) => owners.some((role) => !workflow.participatingRoles.includes(role))))) errors.push("A GMS family has invalid stage authority.");
const budget = gmsWorkflows.find((workflow) => workflow.section === "budgets");
if (!budget || budget.participatingRoles.join("|") === budget.createRoles.join("|") || budget.createRoles.includes("cpmt")) errors.push("GMS create authority appears copied from registry participants instead of runtime policy.");
if (map.administration?.some((area) => area.sections?.some((section) => !map.administrationBackendProfiles?.[section.backendProfile]?.length))) errors.push("An administration section references a missing backend profile.");
if (map.counts.endToEndWorkflows !== 31 || canonical.workflows.length !== 31) errors.push("Expected 31 canonical workflow intersection records.");
if (map.counts.workflowHandoffs < 60 || canonical.workflowLinks.length !== map.counts.workflowHandoffs) errors.push("Cross-workflow handoff register is incomplete.");
const handoffCounts = {
  runtimeEnforcedHandoffs: canonical.workflowLinks.filter((item) => item.enforcement === "runtime-enforced").length,
  linkedReadModelHandoffs: canonical.workflowLinks.filter((item) => item.enforcement === "linked-read-model").length,
  mappedLocalHandoffs: canonical.workflowLinks.filter((item) => item.enforcement === "mapped-local").length,
  externalIntegrationHandoffs: canonical.workflowLinks.filter((item) => item.enforcement === "external-integration").length
};
if (Object.entries(handoffCounts).some(([key, count]) => map.counts[key] !== count || canonical.counts[key] !== count) || Object.values(handoffCounts).reduce((sum, count) => sum + count, 0) !== map.counts.workflowHandoffs) errors.push("Handoff enforcement counts do not reconcile across generated maps.");
if (map.counts.documentTypes !== 31 || map.counts.stakeholderTypes !== 21) errors.push("Document or stakeholder coverage is incomplete.");
if (map.lifecycle.length !== 12) errors.push(`Expected 12 lifecycle phases, found ${map.lifecycle.length}.`);
const hostRoutePattern = /\/(?:workspace|platform-admin)(?:\/[A-Za-z0-9:_-]+)*/g;
const expectedHostRoutes = [
  ...traceability.metadataCrosswalk.phases.map((item) => ({ dimension: "phase", code: item.code, host: item.host })),
  ...traceability.metadataCrosswalk.documents.map((item) => ({ dimension: "document", code: item.code, host: item.host }))
].flatMap((item) => [...item.host.matchAll(hostRoutePattern)].map((match) => ({ ...item, path: match[0] })));
const hostKey = (item) => `${item.dimension}:${item.code}:${item.path}`;
const mappedHostKeys = new Set((map.metadataHostRoutes || []).map(hostKey));
if (!expectedHostRoutes.length || expectedHostRoutes.some((item) => !mappedHostKeys.has(hostKey(item))) || map.metadataHostRoutes?.length !== expectedHostRoutes.length || map.counts.metadataHostRoutes !== expectedHostRoutes.length) errors.push("Metadata host-route extraction does not reconcile to every phase/document host declaration.");
for (const host of expectedHostRoutes) if (!canonicalInternalPaths.has(host.path)) errors.push(`Stale metadata host route ${host.dimension} ${host.code}: ${host.path}`);
if (map.counts.metadataDimensions !== 4 || canonical.metadataCatalogues?.phases?.length !== 12 || canonical.metadataCatalogues?.documents?.length !== 31 || canonical.metadataCatalogues?.stakeholders?.length !== 21 || canonical.metadataCatalogues?.workflows?.length !== 31) errors.push("Controlled lifecycle metadata catalogues are incomplete in the canonical model.");
if (!canonical.metadataCatalogues?.phaseActivities?.length || !canonical.metadataCatalogues?.documentComponents?.length || !canonical.metadataCatalogues?.stakeholderRoles?.length || !canonical.metadataCatalogues?.workflowSubprocesses?.length) errors.push("Child metadata catalogues are incomplete in the canonical model.");
if (canonical.workflows.some((item) => !item.intersection?.phaseEngagements?.length || !Array.isArray(item.intersection.phaseActivities) || !Array.isArray(item.intersection.documentComponents) || !Array.isArray(item.intersection.stakeholderRoles) || !Array.isArray(item.intersection.workflowSubprocessCodes))) errors.push("Canonical workflow intersections lack normalized parent-child references.");
if (!map.remainingGaps.every((gap) => gap.status === "external-blocked" && gap.owner && gap.closure)) errors.push("Every remaining gap must have an external status, owner and closure requirement.");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Internal system map valid: ${internal.length}/${internal.length} routes have local backend contracts; ${map.remainingGaps.length} external production gates remain.`);
