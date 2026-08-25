import { existsSync, readFileSync } from "node:fs";
import { csvParse } from "d3-dsv";

const root = new URL("../", import.meta.url);
const packageRoot = new URL("SGP_UNDP_Integrated_GMS_Build_Package/", root);
const source = csvParse(readFileSync(new URL("catalogues/requirements.csv", packageRoot), "utf8").replace(/^\uFEFF/, ""));
const sourceAcceptance = csvParse(readFileSync(new URL("tests/acceptance_traceability_matrix.csv", packageRoot), "utf8").replace(/^\uFEFF/, ""));
const artifact = JSON.parse(readFileSync(new URL("docs/gms-build-package-crosswalk.json", root), "utf8"));
const acceptanceOverlay = csvParse(readFileSync(new URL("docs/gms-local-acceptance-overlay.csv", root), "utf8").replace(/^\uFEFF/, ""));
const markdown = readFileSync(new URL("docs/GMS_BUILD_PACKAGE_INTEGRATION.md", root), "utf8");
const workflows = JSON.parse(readFileSync(new URL("docs/end-to-end-workflow-evidence.json", root), "utf8"));
const sitemap = JSON.parse(readFileSync(new URL("src/sitemap.json", root), "utf8"));
const errors = [];
const sourceIds = new Set(source.map((item) => item.requirement_id));
const mappedIds = new Set(artifact.requirements.map((item) => item.requirementId));
const allowedDispositions = new Set(["kept-existing", "refined-existing", "added-bounded-domain", "production-integration-gate"]);
const allowedStatuses = new Set(["verified-local-reference", "verified-with-owner-configuration", "external-production-gate"]);
const allowedAcceptanceOutcomes = new Set(["LOCAL_AUTOMATED_PASS", "LOCAL_PASS_OWNER_CONFIGURATION", "EXTERNAL_PRODUCTION_GATE"]);
if (artifact.schemaVersion !== "sgp-gms-package-crosswalk-v6") errors.push("Unexpected GMS crosswalk schema.");
if (artifact.metadataMaterialityStandard?.model !== "sparse-explicit") errors.push("The GMS crosswalk lacks the child-metadata materiality standard.");
if (source.length !== 95 || artifact.requirements.length !== 95 || mappedIds.size !== 95) errors.push("Expected 95 unique package requirements in the source and crosswalk.");
for (const id of sourceIds) if (!mappedIds.has(id)) errors.push(`Missing requirement ${id}.`);
for (const id of mappedIds) if (!sourceIds.has(id)) errors.push(`Unknown requirement ${id}.`);
const routePaths = new Set(sitemap.routes.map((route) => route.path));
const workflowIds = new Set(workflows.workflows.map((workflow) => workflow.id));
for (const item of artifact.requirements) {
  const fit = artifact.moduleFits?.[item.module];
  if (!allowedDispositions.has(item.disposition)) errors.push(`${item.requirementId} has an invalid disposition.`);
  if (!allowedStatuses.has(item.localStatus)) errors.push(`${item.requirementId} has an invalid local status.`);
  if (!fit?.files?.length || !fit.tests?.length || !item.workflowIds.length) errors.push(`${item.requirementId} lacks implementation or verification evidence.`);
  for (const file of [...(fit?.files || []), ...(fit?.tests || [])]) if (!existsSync(new URL(file, root))) errors.push(`${item.requirementId} references missing file ${file}.`);
  for (const route of fit?.routes || []) if (!routePaths.has(route)) errors.push(`${item.requirementId} references missing route ${route}.`);
  for (const workflow of item.workflowIds) if (!workflowIds.has(workflow)) errors.push(`${item.requirementId} references missing workflow ${workflow}.`);
  if (item.workflowIds.some((workflowId) => {
    const reference = artifact.workflowReferences?.[workflowId];
    return !reference?.metadata?.workflowClass || !reference.metadata.scopeLevels?.length || !reference.metadata.phaseUses?.length || !reference.metadata.controlPattern
      || !Array.isArray(reference.childCodes?.subprocesses) || !Array.isArray(reference.childCodes?.phaseActivities)
      || !Array.isArray(reference.childCodes?.documentComponents) || !Array.isArray(reference.childCodes?.stakeholderRoles);
  })) errors.push(`${item.requirementId} lacks a normalized workflow metadata reference.`);
  if (!markdown.includes(`| ${item.requirementId} |`)) errors.push(`${item.requirementId} is absent from the rendered crosswalk.`);
}
for (const path of ["/workspace/allocations", "/workspace/imports", "/workspace/budgets", "/workspace/qa", "/workspace/transitions", "/workspace/reporting"]) {
  if (!routePaths.has(path)) errors.push(`Integrated workspace route ${path} is missing.`);
}
if (artifact.ownerDecisions.length !== 17) errors.push(`Expected 17 retained owner decisions, found ${artifact.ownerDecisions.length}.`);
if ((artifact.counts.byLocalStatus["external-production-gate"] || 0) !== 10) errors.push("Expected 10 explicit external production gates from the package catalogue.");
const sourceAcceptanceIds = new Set(sourceAcceptance.map((item) => item.test_id));
const csvAcceptanceIds = new Set(acceptanceOverlay.map((item) => item.test_id));
if (sourceAcceptance.length !== 95 || acceptanceOverlay.length !== 95 || csvAcceptanceIds.size !== 95 || artifact.acceptanceOverlay?.path !== "gms-local-acceptance-overlay.csv") errors.push("Expected 95 unique acceptance rows in the source and canonical CSV overlay.");
for (const sourceRow of sourceAcceptance) {
  const csvRow = acceptanceOverlay.find((item) => item.test_id === sourceRow.test_id);
  if (!csvRow) { errors.push(`Missing acceptance overlay row ${sourceRow.test_id}.`); continue; }
  if (csvRow.requirement_id !== sourceRow.requirement_id) errors.push(`${sourceRow.test_id} does not retain its source requirement.`);
  if (csvRow.source_status !== sourceRow.status || csvRow.source_owner !== sourceRow.owner) errors.push(`${sourceRow.test_id} rewrites source UAT status or ownership.`);
  if (!allowedAcceptanceOutcomes.has(csvRow.local_outcome)) errors.push(`${sourceRow.test_id} has an invalid local outcome.`);
  if (!csvRow.local_evidence_files || !csvRow.workflow_ids || !csvRow.remaining_action) errors.push(`${sourceRow.test_id} lacks local evidence, workflow or remaining-action traceability.`);
}
for (const id of csvAcceptanceIds) if (!sourceAcceptanceIds.has(id)) errors.push(`Unknown acceptance overlay row ${id}.`);
if ((artifact.acceptanceOverlay?.counts?.EXTERNAL_PRODUCTION_GATE || 0) !== 10) errors.push("Acceptance overlay does not retain all 10 external production gates.");
if ((artifact.acceptanceOverlay?.counts?.LOCAL_PASS_OWNER_CONFIGURATION || 0) !== 8) errors.push("Acceptance overlay does not retain all 8 owner-configuration gates.");
if ((artifact.acceptanceOverlay?.counts?.LOCAL_AUTOMATED_PASS || 0) !== 77) errors.push("Acceptance overlay does not retain all 77 local automated outcomes.");
for (const id of ["WF-026", "WF-027", "WF-028", "WF-029", "WF-030", "WF-031"]) {
  const incoming = workflows.workflowLinks.filter((link) => link.to === id);
  const outgoing = workflows.workflowLinks.filter((link) => link.from === id);
  if (!incoming.length || !outgoing.length) errors.push(`${id} is not linked into the existing workflow graph in both directions.`);
}
if (!markdown.includes("WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md")) errors.push("The GMS crosswalk does not link to the workflow/document/stakeholder review.");
if (!markdown.includes("gms-local-acceptance-overlay.csv")) errors.push("The GMS crosswalk does not link to the local acceptance overlay.");
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`Integrated GMS package valid: ${artifact.requirements.length}/95 requirements, ${acceptanceOverlay.length}/95 acceptance rows, ${artifact.ownerDecisions.length} owner decisions, six workspace families, ${workflows.workflows.length} end-to-end workflows and ${workflows.workflowLinks.length} cross-workflow handoffs.`);
