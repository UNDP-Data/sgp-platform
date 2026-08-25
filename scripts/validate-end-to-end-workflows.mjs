import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const artifact = JSON.parse(readFileSync(new URL("docs/end-to-end-workflow-evidence.json", root), "utf8"));
const markdown = readFileSync(new URL("docs/END_TO_END_WORKFLOWS.md", root), "utf8");
const intersectionArtifact = JSON.parse(readFileSync(new URL("docs/workflow-document-stakeholder-evidence.json", root), "utf8"));
const intersectionReview = readFileSync(new URL("docs/WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md", root), "utf8");
const sitemap = JSON.parse(readFileSync(new URL("src/sitemap.json", root), "utf8"));
const errors = [];
const internal = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
const workflowIds = artifact.workflows.map((item) => item.id);
const catalogues = artifact.metadataCatalogues;
const phaseByCode = new Map((catalogues?.phases || []).map((item) => [item.code, item]));
const documentByCode = new Map((catalogues?.documents || []).map((item) => [item.code, item]));
const stakeholderByCode = new Map((catalogues?.stakeholders || []).map((item) => [item.code, item]));
const workflowMetadataById = new Map((catalogues?.workflows || []).map((item) => [item.id, item]));
const phaseActivityByCode = new Map((catalogues?.phaseActivities || []).map((item) => [item.code, item]));
const documentComponentByCode = new Map((catalogues?.documentComponents || []).map((item) => [item.code, item]));
const stakeholderRoleByCode = new Map((catalogues?.stakeholderRoles || []).map((item) => [item.code, item]));
const workflowSubprocessByCode = new Map((catalogues?.workflowSubprocesses || []).map((item) => [item.code, item]));
const canonicalSections = new Set(artifact.workflows.flatMap((item) => item.canonicalSection ? [item.canonicalSection] : []));
const expectedSections = new Set(["intake", "proposals", "reviews", "decisions", "grants", "monitoring", "results", "amr", "knowledge", "analytics", "programmes", "corrections", "agreements", "finance", "safeguards", "data-exchange", "allocations", "imports", "budgets", "qa", "transitions", "reporting"]);

if (artifact.schemaVersion !== "sgp-klp-e2e-workflow-evidence-v8") errors.push("Unexpected workflow evidence schema.");
if (intersectionArtifact.schemaVersion !== "sgp-klp-workflow-intersections-v5") errors.push("Unexpected workflow-intersection evidence schema.");
if (artifact.materialityStandard?.model !== "sparse-explicit" || artifact.materialityStandard?.inclusionCriteria?.length !== 8) errors.push("The child-metadata materiality standard is missing or incomplete.");
if (artifact.workflows.length !== 31 || new Set(workflowIds).size !== 31) errors.push("Expected 31 unique end-to-end workflows.");
if (canonicalSections.size !== expectedSections.size || [...expectedSections].some((section) => !canonicalSections.has(section))) errors.push("The 22 canonical workflow queue families are not all represented.");
if (artifact.routeCoverage.length !== internal.length) errors.push(`Route evidence count ${artifact.routeCoverage.length} does not match ${internal.length}.`);
if (artifact.routeCoverage.some((route) => Object.keys(route).some((key) => !["path", "workflowIds"].includes(key)))) errors.push("Route evidence repeats sitemap fields instead of using the normalized path/workflow index.");
if (artifact.workflows.some((workflow) => "incomingLinks" in workflow || "outgoingLinks" in workflow)) errors.push("Workflow evidence repeats graph links instead of using the canonical workflowLinks register.");
for (const route of internal) {
  const mapped = artifact.routeCoverage.find((item) => item.path === route.path);
  if (!mapped?.workflowIds?.length) errors.push(`Internal route lacks an end-to-end workflow: ${route.path}`);
}
for (const workflow of artifact.workflows) {
  if (!workflow.title || !workflow.purpose || workflow.steps.length < 3 || !workflow.terminalOutcome) errors.push(`${workflow.id} lacks a complete journey definition.`);
  if (!workflow.preconditions.length || !workflow.persistedArtifacts.length || workflow.failurePaths.length < 2) errors.push(`${workflow.id} lacks preconditions, persistence or at least two negative paths.`);
  if (!workflow.evidence.length) errors.push(`${workflow.id} lacks executable test evidence.`);
  const evidenceLevels = new Set(workflow.evidence.map((item) => item.level));
  if (!evidenceLevels.has("browser") || (!evidenceLevels.has("domain") && !evidenceLevels.has("contract"))) errors.push(`${workflow.id} requires both browser and domain/contract evidence.`);
  if (workflow.exportArtifacts.length && !workflow.evidence.some((item) => /(export|download|file|manifest|output|bytes)/i.test(item.assertion))) errors.push(`${workflow.id} advertises exports without named executable export evidence.`);
  if (!workflow.intersection) errors.push(`${workflow.id} lacks document/stakeholder intersection metadata.`);
  else {
    const intersection = workflow.intersection;
    if (!intersection.lifecyclePhases.length || !intersection.recordInputs.length || !intersection.recordOutputs.length) errors.push(`${workflow.id} lacks lifecycle or record intersections.`);
    const workflowMetadata = workflowMetadataById.get(workflow.id);
    if (!workflowMetadata?.workflowClass || !workflowMetadata.scopeLevels?.length || !workflowMetadata.initiation || !workflowMetadata.repeatability || !workflowMetadata.controlPattern || !workflowMetadata.completionSemantics || !workflowMetadata.reworkPolicy || !workflowMetadata.sensitivity) errors.push(`${workflow.id} lacks controlled workflow metadata.`);
    const phaseCodes = new Set(intersection.phaseEngagements?.map((item) => item.phaseCode) || []);
    if (phaseCodes.size !== intersection.lifecyclePhases.length || intersection.lifecyclePhases.some((code) => !phaseCodes.has(code))) errors.push(`${workflow.id} phase-use metadata does not reconcile to its lifecycle phases.`);
    if (intersection.phaseEngagements?.some((item) => {
      const phase = phaseByCode.get(item.phaseCode);
      return !["primary", "prerequisite", "downstream-use", "cross-cutting-control"].includes(item.role) || !phase?.title || !phase.gateType || !phase.unitOfWork;
    })) errors.push(`${workflow.id} has an incomplete phase-use distinction.`);
    if (!Array.isArray(intersection.workflowSubprocessCodes) || intersection.workflowSubprocessCodes.some((code, index) => {
      const item = workflowSubprocessByCode.get(code);
      return !item || item.parentWorkflowId !== workflow.id || item.sequence !== index + 1 || !item.independentCharacteristics?.length;
    })) errors.push(`${workflow.id} has incomplete, unjustified or unordered child subprocesses.`);
    if (!Array.isArray(intersection.phaseActivities) || intersection.phaseActivities.some((use) => {
      const item = phaseActivityByCode.get(use.code);
      return !item || !intersection.lifecyclePhases.includes(item.parentCode) || !item.workflowIds?.includes(workflow.id) || !use.phaseRole || !item.independentCharacteristics?.length;
    })) errors.push(`${workflow.id} has invalid or unjustified child phase activities.`);
    const documentedCodes = new Set(intersection.documentUses?.map((item) => item.code) || []);
    const expectedCodes = new Set([...intersection.documentInputs, ...intersection.documentOutputs]);
    if (documentedCodes.size !== expectedCodes.size || [...expectedCodes].some((code) => !documentedCodes.has(code))) errors.push(`${workflow.id} document-use metadata does not reconcile to its D-codes.`);
    if (!Array.isArray(intersection.documentComponents) || intersection.documentComponents.some((use) => {
      const item = documentComponentByCode.get(use.code);
      return !item || !expectedCodes.has(item.parentCode) || !item.workflowIds?.includes(workflow.id) || !use.directions?.length || !item.independentCharacteristics?.length;
    })) errors.push(`${workflow.id} has invalid or unjustified child document components.`);
    const stakeholderParents = new Set(intersection.stakeholders.flatMap((item) => item.stakeholderCodes));
    if (!Array.isArray(intersection.stakeholderRoles) || intersection.stakeholderRoles.some((use) => {
      const item = stakeholderRoleByCode.get(use.code);
      return !item || !stakeholderParents.has(item.parentCode) || !item.workflowIds?.includes(workflow.id) || !use.participant || !use.raci || !item.authorityBoundary || !item.independentCharacteristics?.length;
    })) errors.push(`${workflow.id} has invalid or unjustified child stakeholder roles.`);
    for (const use of intersection.documentUses || []) {
      const document = documentByCode.get(use.code);
      if (!document?.businessPackage || !document.artifactForm || !document.recordMode || !document.defaultClassification || !document.publicationPolicy || !document.versionPolicy) errors.push(`${workflow.id} ${use.code} lacks document semantic metadata.`);
      if (["unmatched", "future-phase-reference"].includes(use.phaseRelationship)) errors.push(`${workflow.id} ${use.code} has an unresolved ${use.phaseRelationship} phase relationship.`);
      if (use.directions.includes("input") && !use.inputRole) errors.push(`${workflow.id} ${use.code} lacks an input-use role.`);
      if (use.directions.includes("output") && !use.outputRole) errors.push(`${workflow.id} ${use.code} lacks an output-use role.`);
    }
    if (!intersection.evidenceGate || !intersection.separationRule) errors.push(`${workflow.id} lacks evidence or authority gates.`);
    if (!intersection.stakeholders.some((item) => item.raci === "Accountable")) errors.push(`${workflow.id} lacks an accountable stakeholder.`);
    for (const actor of workflow.actors) {
      if (!intersection.stakeholders.some((item) => item.participant === actor)) errors.push(`${workflow.id} actor ${actor} lacks a matching RACI engagement.`);
    }
    for (const stakeholder of intersection.stakeholders) {
      if (!stakeholder.stakeholderCodes.length || !stakeholder.contribution || !stakeholder.handoff) errors.push(`${workflow.id} has an incomplete stakeholder handoff for ${stakeholder.participant}.`);
      if (!stakeholder.engagementFunction || stakeholder.stakeholderCodes.some((code) => {
        const profile = stakeholderByCode.get(code);
        return !profile?.canonicalLabel || !profile.identityMode || !profile.authorityBasis || !profile.defaultAccess || !profile.scopeDimensions?.length || !profile.phaseCodes?.length;
      })) errors.push(`${workflow.id} has incomplete identity/authority metadata for ${stakeholder.participant}.`);
    }
  }
  if (!markdown.includes(`## ${workflow.id} —`)) errors.push(`${workflow.id} is missing from the rendered workflow document.`);
  if (!intersectionReview.includes(`### ${workflow.id} —`)) errors.push(`${workflow.id} is missing from the intersection review.`);
  for (const evidence of workflow.evidence) {
    const fileUrl = new URL(evidence.file, root);
    if (!existsSync(fileUrl)) errors.push(`${workflow.id} references missing test file ${evidence.file}.`);
    else if (!readFileSync(fileUrl, "utf8").includes(workflow.id)) errors.push(`${workflow.id} is not named by ${evidence.file}.`);
  }
}
const expectedDocumentCodes = new Set(Array.from({ length: 31 }, (_, index) => `D${String(index + 1).padStart(2, "0")}`));
const documentCodes = new Set(artifact.workflows.flatMap((item) => [...(item.intersection?.documentInputs || []), ...(item.intersection?.documentOutputs || [])]));
if (documentCodes.size !== expectedDocumentCodes.size || [...expectedDocumentCodes].some((code) => !documentCodes.has(code))) errors.push("D01-D31 are not all connected to workflows.");
const expectedStakeholderCodes = new Set(Array.from({ length: 21 }, (_, index) => `ST${String(index + 1).padStart(2, "0")}`));
const stakeholderCodes = new Set(artifact.workflows.flatMap((item) => (item.intersection?.stakeholders || []).flatMap((stakeholder) => stakeholder.stakeholderCodes)));
if (stakeholderCodes.size !== expectedStakeholderCodes.size || [...expectedStakeholderCodes].some((code) => !stakeholderCodes.has(code))) errors.push("ST01-ST21 are not all connected to workflows.");

const workflowById = new Map(artifact.workflows.map((item) => [item.id, item]));
const incidentCounts = new Map(artifact.workflows.map((item) => [item.id, 0]));
const enforcementKinds = {
  "runtime-enforced": "executable-test",
  "linked-read-model": "read-model-test",
  "mapped-local": "topology-contract",
  "external-integration": "external-dependency"
};
for (const link of artifact.workflowLinks || []) {
  const from = workflowById.get(link.from);
  const to = workflowById.get(link.to);
  if (!from || !to || link.from === link.to) {
    errors.push(`Invalid workflow link ${link.from} -> ${link.to}.`);
    continue;
  }
  incidentCounts.set(link.from, (incidentCounts.get(link.from) || 0) + 1);
  incidentCounts.set(link.to, (incidentCounts.get(link.to) || 0) + 1);
  if (!from.intersection.recordOutputs.includes(link.artifact)) errors.push(`${link.from} does not produce linked artifact ${link.artifact}.`);
  if (!to.intersection.recordInputs.includes(link.artifact)) errors.push(`${link.to} does not consume linked artifact ${link.artifact}.`);
  if (!link.handoff) errors.push(`${link.from} -> ${link.to} lacks a handoff contract.`);
  if (!Object.hasOwn(enforcementKinds, link.enforcement) || link.evidence?.kind !== enforcementKinds[link.enforcement] || !link.evidence?.assertion) {
    errors.push(`${link.from} -> ${link.to} lacks coherent handoff enforcement/evidence semantics.`);
  }
  if (["runtime-enforced", "linked-read-model"].includes(link.enforcement)) {
    const evidenceUrl = link.evidence?.file ? new URL(link.evidence.file, root) : null;
    if (!evidenceUrl || !existsSync(evidenceUrl)) errors.push(`${link.from} -> ${link.to} references missing handoff evidence ${link.evidence?.file || "(none)"}.`);
    else if (!readFileSync(evidenceUrl, "utf8").includes(link.evidence.assertion)) errors.push(`${link.from} -> ${link.to} handoff assertion is not literal executable evidence: ${link.evidence.assertion}`);
  }
}
for (const [id, count] of incidentCounts) if (!count) errors.push(`${id} is isolated from the workflow graph.`);
const enforcementCounts = {
  runtimeEnforcedHandoffs: artifact.workflowLinks.filter((item) => item.enforcement === "runtime-enforced").length,
  linkedReadModelHandoffs: artifact.workflowLinks.filter((item) => item.enforcement === "linked-read-model").length,
  mappedLocalHandoffs: artifact.workflowLinks.filter((item) => item.enforcement === "mapped-local").length,
  externalIntegrationHandoffs: artifact.workflowLinks.filter((item) => item.enforcement === "external-integration").length
};
if (Object.entries(enforcementCounts).some(([key, count]) => artifact.counts[key] !== count) || Object.values(enforcementCounts).reduce((sum, count) => sum + count, 0) !== artifact.counts.workflowLinks) errors.push("Handoff enforcement counts do not reconcile to the workflow graph.");
if (!artifact.handoffStandard || Object.keys(artifact.handoffStandard).length !== 4 || Object.values(enforcementCounts).some((count) => count < 1)) errors.push("The four-state handoff enforcement standard is incomplete.");
if (!markdown.includes("## Handoff enforcement standard") || !intersectionReview.includes("## Handoff enforcement result") || !["runtime-enforced", "linked-read-model", "mapped-local", "external-integration"].every((status) => markdown.includes(status) && intersectionReview.includes(status))) errors.push("Rendered workflow documentation omits handoff enforcement semantics.");

function hasPath(start, target) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift();
    if (current === target) return true;
    for (const link of artifact.workflowLinks.filter((item) => item.from === current)) {
      if (!seen.has(link.to)) { seen.add(link.to); queue.push(link.to); }
    }
  }
  return false;
}
if (!hasPath("WF-001", "WF-031")) errors.push("The grant lifecycle has no complete intake-to-official-report path.");
for (const id of ["WF-026", "WF-027", "WF-028", "WF-029", "WF-030", "WF-031"]) {
  const item = workflowById.get(id);
  if (!item || !artifact.workflowLinks.some((link) => link.to === id) || !artifact.workflowLinks.some((link) => link.from === id)) errors.push(`${id} is not integrated bidirectionally with the existing system graph.`);
}
if (intersectionArtifact.documents.length !== 31 || intersectionArtifact.documents.some((item) => !(item.inputWorkflowIds?.length || item.outputWorkflowIds?.length))) errors.push("Document review does not map every D-code to a workflow.");
if (intersectionArtifact.stakeholders.length !== 21 || intersectionArtifact.stakeholders.some((item) => !item.engagements.length)) errors.push("Stakeholder review does not map every ST-code to a workflow/RACI engagement.");
if (catalogues?.phases?.length !== 12 || catalogues?.documents?.length !== 31 || catalogues?.stakeholders?.length !== 21 || catalogues?.workflows?.length !== 31) errors.push("Controlled lifecycle metadata catalogues are incomplete.");
const childCatalogueRules = [
  ["phaseActivities", "phase activities", catalogues?.phaseActivities, catalogues?.phases, "parentCode", "code", /^P\d{2}-[A-Z0-9]+$/, true],
  ["documentComponents", "document components", catalogues?.documentComponents, catalogues?.documents, "parentCode", "code", /^D\d{2}-[A-Z0-9]+$/, true],
  ["stakeholderRoles", "stakeholder roles", catalogues?.stakeholderRoles, catalogues?.stakeholders, "parentCode", "code", /^ST\d{2}-[A-Z0-9]+$/, true],
  ["workflowSubprocesses", "workflow subprocesses", catalogues?.workflowSubprocesses, catalogues?.workflows, "parentWorkflowId", "id", /^WF-\d{3}-[A-Z0-9]+$/, false]
];
const allowedCharacteristics = new Set(["authority", "state-transition", "versioning", "classification", "evidence", "retention", "reporting-export", "relationship", "semantic-ambiguity"]);
for (const [catalogueKey, label, children, parents, parentField, parentCodeField, codePattern, requiresWorkflowIds] of childCatalogueRules) {
  const parentCodes = new Set((parents || []).map((item) => item[parentCodeField]));
  if (!children?.length || new Set(children.map((item) => item.code)).size !== children.length) errors.push(`Controlled ${label} are missing or duplicated.`);
  if (children?.some((item) => !codePattern.test(item.code) || !parentCodes.has(item[parentField]) || !item.code.startsWith(`${item[parentField]}-`))) errors.push(`Controlled ${label} contain an invalid parent-child code.`);
  if (children?.some((item) => !item.independentCharacteristics?.length || item.independentCharacteristics.some((characteristic) => !allowedCharacteristics.has(characteristic)))) errors.push(`Controlled ${label} contain a child without a valid independent characteristic.`);
  if (requiresWorkflowIds && children?.some((item) => !item.workflowIds?.length || item.workflowIds.some((workflowId) => !workflowById.has(workflowId)))) errors.push(`Controlled ${label} contain invalid explicit workflow applicability.`);
  for (const child of children || []) {
    const declaredWorkflowIds = requiresWorkflowIds ? child.workflowIds : [child.parentWorkflowId];
    for (const workflowId of declaredWorkflowIds) {
      const intersection = workflowById.get(workflowId)?.intersection;
      const utilized = catalogueKey === "workflowSubprocesses"
        ? intersection?.workflowSubprocessCodes?.includes(child.code)
        : intersection?.[catalogueKey]?.some((item) => item.code === child.code);
      if (!utilized) errors.push(`${child.code} declares ${workflowId} but is not utilized by that workflow intersection.`);
    }
  }
}
const usedChildCodes = {
  phaseActivities: new Set(artifact.workflows.flatMap((item) => item.intersection?.phaseActivities?.map((child) => child.code) || [])),
  documentComponents: new Set(artifact.workflows.flatMap((item) => item.intersection?.documentComponents?.map((child) => child.code) || [])),
  stakeholderRoles: new Set(artifact.workflows.flatMap((item) => item.intersection?.stakeholderRoles?.map((child) => child.code) || [])),
  workflowSubprocesses: new Set(artifact.workflows.flatMap((item) => item.intersection?.workflowSubprocessCodes || []))
};
for (const key of Object.keys(usedChildCodes)) if (catalogues?.[key]?.some((item) => !usedChildCodes[key].has(item.code))) errors.push(`Not every ${key} child is utilized by a workflow intersection.`);
if (new Set(catalogues?.phases?.map((item) => item.code)).size !== 12 || catalogues?.phases?.some((item) => !item.unitOfWork || !item.cadence || !item.gateType || !item.reentryPolicy || !item.accountableStakeholderCodes?.length)) errors.push("Lifecycle phase nuance is incomplete.");
if (new Set(catalogues?.documents?.map((item) => item.code)).size !== 31 || catalogues?.documents?.some((item) => !item.businessPackage || !item.artifactForm || !item.recordMode || !item.defaultClassification || !item.publicationPolicy || !item.phaseCodes?.length || !item.versionPolicy)) errors.push("Document semantic nuance is incomplete.");
if (new Set(catalogues?.stakeholders?.map((item) => item.code)).size !== 21 || catalogues?.stakeholders?.some((item) => !item.canonicalLabel || !item.stakeholderKind || !item.identityMode || !item.authorityBasis || !item.defaultAccess || !item.scopeDimensions?.length || !item.phaseCodes?.length)) errors.push("Stakeholder identity/authority nuance is incomplete.");
if (catalogues?.documents?.find((item) => item.code === "D25")?.artifactForm !== "knowledge-product" || catalogues?.documents?.find((item) => item.code === "D26")?.artifactForm !== "uptake-evidence" || catalogues?.documents?.find((item) => item.code === "D29")?.artifactForm !== "evaluation-audit-package") errors.push("D25/D26/D29 business meanings have regressed into generic technical records.");
if (!intersectionReview.includes("## Lifecycle phase differentiation") || !intersectionReview.includes("Business package") || !intersectionReview.includes("Identity mode")) errors.push("The rendered metadata review omits the new distinction registers.");
if (intersectionArtifact.canonicalWorkflowModel?.schemaVersion !== artifact.schemaVersion || intersectionArtifact.workflowIds?.length !== artifact.workflows.length) errors.push("Workflow intersection index does not reconcile to the canonical workflow model.");
const diagramCount = (markdown.match(/```mermaid/g) || []).length;
if (diagramCount !== artifact.workflows.length + 1) errors.push(`Expected ${artifact.workflows.length + 1} Mermaid diagrams, found ${diagramCount}.`);
if (artifact.counts.coveredRoutes !== internal.length || artifact.counts.internalRoutes !== internal.length) errors.push("Generated coverage counts do not reconcile.");
if (!artifact.workflows.some((item) => item.exportArtifacts.includes("DOCX annual report") && item.exportArtifacts.includes("XLSX reconciliation") && item.exportArtifacts.includes("PDF annual report") && item.exportArtifacts.includes("JSON manifest"))) errors.push("The reconciled AMR output set is not documented.");
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`End-to-end workflow evidence valid: ${artifact.workflows.length} workflows, ${diagramCount} diagrams, ${artifact.counts.documentTypes} documents, ${artifact.counts.stakeholderTypes} stakeholders, ${artifact.counts.workflowLinks} handoffs (${artifact.counts.runtimeEnforcedHandoffs} runtime, ${artifact.counts.linkedReadModelHandoffs} read-model, ${artifact.counts.mappedLocalHandoffs} mapped, ${artifact.counts.externalIntegrationHandoffs} external), ${internal.length}/${internal.length} routes and ${artifact.counts.testEvidenceLinks} test links.`);
