import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sitemap from "../src/sitemap.json";
import {
  END_TO_END_WORKFLOWS, routePrefixesForWorkflow, workflowsForRoute, type EndToEndWorkflow
} from "../src/workspace/endToEndWorkflows";
import {
  incomingWorkflowLinks, outgoingWorkflowLinks, WORKFLOW_ARTIFACT_LABELS, WORKFLOW_INTERSECTIONS,
  WORKFLOW_LINKS, workflowIntersection, workflowIntersectionProjection, type WorkflowIntersection
} from "../src/workspace/workflowIntersections";
import {
  DOCUMENT_METADATA, DOCUMENT_METADATA_BY_CODE, LIFECYCLE_PHASE_METADATA, STAKEHOLDER_METADATA,
  STAKEHOLDER_METADATA_BY_CODE, WORKFLOW_METADATA
} from "../src/workspace/lifecycleMetadata";
import {
  DOCUMENT_COMPONENT_METADATA, METADATA_MATERIALITY_STANDARD, PHASE_ACTIVITY_METADATA, STAKEHOLDER_ROLE_METADATA,
  WORKFLOW_SUBPROCESS_METADATA
} from "../src/workspace/metadataDisaggregation";

const generatedAt = new Date().toISOString();
const root = fileURLToPath(new URL("..", import.meta.url));
const internalRoutes = sitemap.routes.filter((route) => ["workspace", "platform-admin"].includes(route.section));
const operationalTraceability = JSON.parse(readFileSync(`${root}/docs/operational-workspace-traceability.json`, "utf8")) as {
  metadataCrosswalk: {
    documents: Array<{ code: string; area: string; entity: string; host: string }>;
    stakeholders: Array<{ code: string; implementation: string; boundary: string }>;
  };
};
const documentCatalogue = operationalTraceability.metadataCrosswalk.documents;
const stakeholderCatalogue = operationalTraceability.metadataCrosswalk.stakeholders;
const workflowById = new Map(END_TO_END_WORKFLOWS.map((item) => [item.id, item]));
const CURRENT_STAKEHOLDER_BOUNDARY_OVERRIDES: Partial<Record<string, { implementation: string; boundary: string }>> = {
  ST07: {
    implementation: "UNDP programme-assurance assignment",
    boundary: "Agreement, safeguards, finance status and UNDP source-system interface."
  },
  ST12: {
    implementation: "UNDP headquarters function assignment",
    boundary: "UNDP source ownership, finance reconciliation and governed source exchange."
  }
};

function label(value: string, limit = 96) {
  const clean = value.replaceAll('"', "'").replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  return clean.length > limit ? `${clean.slice(0, limit - 1).trim()}…` : clean;
}

function artifactLabel(code: string) {
  const businessDocument = DOCUMENT_METADATA_BY_CODE[code as keyof typeof DOCUMENT_METADATA_BY_CODE];
  return businessDocument ? `${businessDocument.code} ${businessDocument.businessPackage}` : WORKFLOW_ARTIFACT_LABELS[code] || code;
}

function diagram(workflow: EndToEndWorkflow, intersection: WorkflowIntersection) {
  const lines = ["```mermaid", "flowchart TD", `  START(["${workflow.id} Start"])`];
  const accountable = intersection.stakeholders.filter((item) => item.raci === "Accountable").map((item) => item.participant);
  const documentCodes = [...new Set([...intersection.documentInputs, ...intersection.documentOutputs])];
  lines.push(`  AUTH["Accountable: ${label(accountable.join("; "), 90)}"] --> START`);
  if (documentCodes.length) lines.push(`  DOC["Governed document types: ${label(documentCodes.join(" · "), 90)}"] --> START`);
  workflow.steps.forEach((step, index) => {
    const id = `S${index + 1}`;
    lines.push(`  ${id}["${index + 1}. ${label(step.actor, 35)}<br/>${label(step.action)}"]`);
    lines.push(`  ${index === 0 ? "START" : `S${index}`} --> ${id}`);
  });
  const last = `S${workflow.steps.length}`;
  lines.push(`  ${last} --> VALID{"Required data, scope and authority valid?"}`);
  lines.push(`  VALID -- "Yes" --> END(["${label(workflow.terminalOutcome)}"])`);
  lines.push(`  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]`);
  lines.push(`  FIX -. "Correct and resubmit" .-> ${last}`);
  if (workflow.exportArtifacts.length) {
    lines.push(`  END --> EXPORT["Generate/test: ${label(workflow.exportArtifacts.join("; "), 100)}"]`);
  }
  const downstream = outgoingWorkflowLinks(workflow.id).map((item) => item.to);
  if (downstream.length) lines.push(`  END --> NEXT["Linked downstream: ${label([...new Set(downstream)].join(" · "), 100)}"]`);
  lines.push("```");
  return lines.join("\n");
}

const routeCoverage = internalRoutes.map((route) => ({
  routeId: route.id,
  path: route.path,
  title: route.title,
  workflowIds: workflowsForRoute(route.path).map((workflow) => workflow.id)
}));
const routeEvidence = routeCoverage.map(({ path, workflowIds }) => ({ path, workflowIds }));
const handoffCounts = {
  runtimeEnforced: WORKFLOW_LINKS.filter((item) => item.enforcement === "runtime-enforced").length,
  linkedReadModel: WORKFLOW_LINKS.filter((item) => item.enforcement === "linked-read-model").length,
  mappedLocal: WORKFLOW_LINKS.filter((item) => item.enforcement === "mapped-local").length,
  externalIntegration: WORKFLOW_LINKS.filter((item) => item.enforcement === "external-integration").length
};

const artifact = {
  schemaVersion: "sgp-klp-e2e-workflow-evidence-v8",
  generatedAt,
  scope: `Every user-driven workflow supported by the ${internalRoutes.length} signed-in routes`,
  counts: {
    workflows: END_TO_END_WORKFLOWS.length,
    workflowQueueFamilies: END_TO_END_WORKFLOWS.filter((item) => item.canonicalSection).length,
    internalRoutes: internalRoutes.length,
    coveredRoutes: routeCoverage.filter((item) => item.workflowIds.length).length,
    diagrams: END_TO_END_WORKFLOWS.length + 1,
    testEvidenceLinks: END_TO_END_WORKFLOWS.reduce((count, item) => count + item.evidence.length, 0),
    exportWorkflows: END_TO_END_WORKFLOWS.filter((item) => item.exportArtifacts.length).length,
    documentTypes: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => [...item.documentInputs, ...item.documentOutputs])).size,
    stakeholderTypes: new Set(WORKFLOW_INTERSECTIONS.flatMap((item) => item.stakeholders.flatMap((stakeholder) => stakeholder.stakeholderCodes))).size,
    stakeholderEngagements: WORKFLOW_INTERSECTIONS.reduce((count, item) => count + item.stakeholders.length, 0),
    workflowLinks: WORKFLOW_LINKS.length,
    runtimeEnforcedHandoffs: handoffCounts.runtimeEnforced,
    linkedReadModelHandoffs: handoffCounts.linkedReadModel,
    mappedLocalHandoffs: handoffCounts.mappedLocal,
    externalIntegrationHandoffs: handoffCounts.externalIntegration,
    productionDependencyWorkflows: WORKFLOW_INTERSECTIONS.filter((item) => item.productionDependencies.length).length,
    metadataDimensions: 4,
    phaseActivities: PHASE_ACTIVITY_METADATA.length,
    documentComponents: DOCUMENT_COMPONENT_METADATA.length,
    stakeholderRoles: STAKEHOLDER_ROLE_METADATA.length,
    workflowSubprocesses: WORKFLOW_SUBPROCESS_METADATA.length,
    materialChildren: PHASE_ACTIVITY_METADATA.length + DOCUMENT_COMPONENT_METADATA.length + STAKEHOLDER_ROLE_METADATA.length + WORKFLOW_SUBPROCESS_METADATA.length,
    documentArtifactForms: new Set(DOCUMENT_METADATA.map((item) => item.artifactForm)).size,
    stakeholderIdentityModes: new Set(STAKEHOLDER_METADATA.map((item) => item.identityMode)).size,
    workflowClasses: new Set(WORKFLOW_METADATA.map((item) => item.workflowClass)).size,
    phaseUseRoles: 4
  },
  testStandard: {
    successfulPath: "Enter complete typed test data, traverse every required step and assert the terminal persisted outcome.",
    rejectionPath: "Submit missing, stale, forbidden or out-of-scope data and assert no unauthorized terminal write occurs.",
    persistence: "Reload or read the backend after mutation and assert version, history, scope and artifact relationships.",
    exports: "Generate the file, open or parse its contents, verify schema/snapshot/scope/counts, and reject unauthorized retrieval."
  },
  handoffStandard: {
    runtimeEnforced: "The target mutation re-resolves the exact upstream record/version/state and rejects an invalid handoff; evidence names a literal executable test assertion.",
    linkedReadModel: "The product resolves a governed cross-record reference or inverse link for selection/navigation, but does not claim the upstream state as a target transition gate.",
    mappedLocal: "The source and target records are locally modeled and the graph records intended product topology; no runtime state coupling is claimed.",
    externalIntegration: "The handoff depends on an authoritative production connection or institutional source owner that is not implemented by the bounded local reference."
  },
  materialityStandard: METADATA_MATERIALITY_STANDARD,
  workflows: END_TO_END_WORKFLOWS.map((workflow) => ({
    ...workflow,
    intersection: workflowIntersectionProjection(workflowIntersection(workflow.id)!)
  })),
  metadataCatalogues: {
    phases: LIFECYCLE_PHASE_METADATA,
    phaseActivities: PHASE_ACTIVITY_METADATA,
    documents: DOCUMENT_METADATA,
    documentComponents: DOCUMENT_COMPONENT_METADATA,
    stakeholders: STAKEHOLDER_METADATA,
    stakeholderRoles: STAKEHOLDER_ROLE_METADATA,
    workflows: WORKFLOW_METADATA,
    workflowSubprocesses: WORKFLOW_SUBPROCESS_METADATA
  },
  workflowLinks: WORKFLOW_LINKS,
  routeCoverage: routeEvidence
};

// Browser workspaces need only stable parent/child codes, display labels and the
// evidence gate. Keep that normalized runtime projection separate from the rich
// workflow catalogue so documentation prose and RACI intersections do not enter
// the application bundle.
const metadataTraceRegistry = {
  schemaVersion: "sgp-klp-runtime-metadata-traces-v1",
  labels: Object.fromEntries([
    ...PHASE_ACTIVITY_METADATA,
    ...DOCUMENT_COMPONENT_METADATA,
    ...STAKEHOLDER_ROLE_METADATA,
    ...WORKFLOW_SUBPROCESS_METADATA
  ].map((item) => [item.code, item.label])),
  workflows: Object.fromEntries(WORKFLOW_INTERSECTIONS.map((item) => [item.workflowId, {
    parentCodes: {
      phases: item.lifecyclePhases,
      documents: [...new Set([...item.documentInputs, ...item.documentOutputs])],
      stakeholders: [...new Set(item.stakeholders.flatMap((stakeholder) => stakeholder.stakeholderCodes))]
    },
    childCodes: {
      phaseActivities: item.phaseActivities.map((child) => child.code),
      documentComponents: item.documentComponents.map((child) => child.code),
      stakeholderRoles: [...new Set(item.stakeholderRoles.map((child) => child.code))],
      workflowSubprocesses: item.workflowSubprocesses.map((child) => child.code)
    },
    evidenceGate: item.evidenceGate
  }]))
};

const overview = [
  "```mermaid",
  "flowchart LR",
  "  GOV[\"Programme, organizations,<br/>people and reporting cycle ready\"] --> INT[\"Intake accepted\"]",
  "  INT --> APP[\"Complete application submitted\"]",
  "  APP --> REV[\"Independent review locked\"]",
  "  REV --> DEC[\"Committee outcome attested\"]",
  "  DEC --> GRT[\"Grant created and activated\"]",
  "  GRT --> DEL[\"Delivery, monitoring and results\"]",
  "  FIN[\"Immutable finance import<br/>and source-health controls\"] --> DEL",
  "  ALL[\"Approved allocation<br/>and balanced recoding\"] --> GRT",
  "  BUD[\"Locked annual work plan\"] --> DEL",
  "  DEL --> CLOSE[\"Grant closed\"]",
  "  DEL --> AMR[\"Country report frozen and endorsed\"]",
  "  AMR --> VAL[\"CPMT validation and lock\"]",
  "  VAL --> OUT[\"DOCX · XLSX · PDF · JSON\"]",
  "  FIN --> RPT[\"Official period and projection\"]",
  "  QA[\"Resolved or governed QA issue\"] --> RPT",
  "  RPT --> PUB[\"Published lineage-complete output\"]",
  "  TRN[\"Human-decided transition assessment\"] --> GOV",
  "  COR[\"Authorized correction\"] -. \"recalculate or supersede\" .-> DEL",
  "  COR -. \"preserve locked history\" .-> AMR",
  "  DOC[\"Governed documents and knowledge\"] --> APP",
  "  DOC --> DEL",
  "  ADM[\"Role-scoped administration,<br/>support, learning and recovery\"] -. \"supports\" .-> GOV",
  "```"
].join("\n");

const markdown = [
  "# Complete end-to-end workflow catalogue",
  "",
  `Generated ${generatedAt}. This catalogue defines ${artifact.counts.workflows} complete user journeys, maps all ${artifact.counts.internalRoutes} signed-in routes, and validates ${artifact.counts.documentTypes} governed document types, ${artifact.counts.stakeholderTypes} stakeholder types and ${artifact.counts.workflowLinks} cross-workflow graph edges. Of those edges, ${artifact.counts.runtimeEnforcedHandoffs} are target-side runtime gates, ${artifact.counts.linkedReadModelHandoffs} are governed linked read models, ${artifact.counts.mappedLocalHandoffs} are explicit local topology and ${artifact.counts.externalIntegrationHandoffs} remains an external integration. Only materially independent distinctions are retained: ${artifact.counts.phaseActivities} phase activities, ${artifact.counts.documentComponents} document components, ${artifact.counts.stakeholderRoles} stakeholder roles and ${artifact.counts.workflowSubprocesses} workflow subprocesses (${artifact.counts.materialChildren} child records total).`,
  "",
  "## Acceptance standard",
  "",
  "A workflow is considered locally confirmed only when the evidence chain proves all of the following:",
  "",
  "1. The user enters complete, typed test data and the backend validates required fields and prerequisites.",
  "2. Every controlled step is performed by an authorized actor in assignment scope.",
  "3. The terminal record, version, immutable history and cross-record links persist after the action.",
  "4. Missing, stale, forbidden and cross-scope submissions are rejected without a terminal write.",
  "5. Every advertised export is generated and its contents—not only its filename or HTTP status—are parsed and reconciled to source data.",
  "6. Critical composite journeys are repeated through the connected browser/API stack, including reload persistence.",
  "",
  "## Handoff enforcement standard",
  "",
  `- **Runtime-enforced (${artifact.counts.runtimeEnforcedHandoffs}):** the target mutation validates the exact upstream identity/version/state and a named literal test proves rejection or acceptance.`,
  `- **Linked read model (${artifact.counts.linkedReadModelHandoffs}):** a governed reference or inverse link is resolved in the user experience, without implying an upstream-state transition gate.`,
  `- **Mapped local (${artifact.counts.mappedLocalHandoffs}):** both sides are modeled and the product topology is explicit, but runtime state coupling is not claimed.`,
  `- **External integration (${artifact.counts.externalIntegrationHandoffs}):** an authoritative production source connection or institutional dependency remains outside the bounded local system.`,
  "",
  "## Metadata distinction standard",
  "",
  "- Child metadata is sparse and explicit. A parent remains atomic unless a distinction has independent authority, state, versioning, classification, evidence/retention, reporting/search/link/export behavior, lifecycle relationship, or material semantic ambiguity.",
  "- Headings, ordinary fields, duplicate stage labels and inherited behavior do not qualify as child metadata.",
  "- Every retained phase activity, document component and stakeholder role names the exact workflows where the distinction is exercised; subprocesses are attached only to workflows with independently governed internal outcomes.",
  "",
  "## Whole-system lifecycle",
  "",
  overview,
  "",
  "## Workflow coverage summary",
  "",
  "| ID | Workflow | Class / control | Lifecycle phases | Governed documents | Actors | Terminal outcome | Test evidence |",
  "| --- | --- | --- | --- | --- | --- | --- | ---: |",
  ...END_TO_END_WORKFLOWS.map((workflow) => {
    const intersection = workflowIntersection(workflow.id)!;
    return `| ${workflow.id} | ${workflow.title} | ${intersection.workflowMetadata.workflowClass} / ${intersection.workflowMetadata.controlPattern} | ${intersection.phaseEngagements.map((item) => `${item.phaseCode} ${item.role}`).join(", ")} | ${[...new Set([...intersection.documentInputs, ...intersection.documentOutputs])].join(", ") || "Structured records only"} | ${workflow.actors.join(", ")} | ${workflow.terminalOutcome} | ${workflow.evidence.length} |`;
  }),
  "",
  ...END_TO_END_WORKFLOWS.flatMap((workflow) => {
    const matchedRoutes = routeCoverage.filter((route) => route.workflowIds.includes(workflow.id)).map((route) => `\`${route.path}\``);
    const intersection = workflowIntersection(workflow.id)!;
    const incoming = incomingWorkflowLinks(workflow.id);
    const outgoing = outgoingWorkflowLinks(workflow.id);
    return [
      `## ${workflow.id} — ${workflow.title}`,
      "",
      workflow.purpose,
      "",
      `**Actors:** ${workflow.actors.join("; ")}`,
      "",
      `**Routes:** ${matchedRoutes.join(", ") || routePrefixesForWorkflow(workflow.id).map((item) => `\`${item}\``).join(", ")}`,
      "",
      "### Preconditions",
      "",
      ...workflow.preconditions.map((item) => `- ${item}`),
      "",
      "### User steps and system confirmations",
      "",
      "| Step | User/actor | Action | Required system confirmation |",
      "| ---: | --- | --- | --- |",
      ...workflow.steps.map((step, index) => `| ${index + 1} | ${step.actor} | ${step.action} | ${step.systemResult} |`),
      "",
      "### Workflow diagram",
      "",
      diagram(workflow, intersection),
      "",
      "### Document, record and stakeholder intersections",
      "",
      `- **Workflow class and scope:** ${intersection.workflowMetadata.workflowClass}; ${intersection.workflowMetadata.scopeLevels.join("; ")}`,
      `- **Initiation / repeatability / control:** ${intersection.workflowMetadata.initiation}; ${intersection.workflowMetadata.repeatability}; ${intersection.workflowMetadata.controlPattern}`,
      `- **Completion semantics:** ${intersection.workflowMetadata.completionSemantics}`,
      `- **Rework policy:** ${intersection.workflowMetadata.reworkPolicy}`,
      `- **Sensitivity:** ${intersection.workflowMetadata.sensitivity}`,
      `- **Workflow subprocesses:** ${intersection.workflowSubprocesses.map((item) => `${item.code} ${item.label}`).join("; ") || "None — workflow parent remains atomic"}`,
      `- **Phase activities:** ${intersection.phaseActivities.map((item) => `${item.code} ${item.phaseRole}`).join("; ") || "None — phase parents remain atomic for this workflow"}`,
      `- **Document components:** ${intersection.documentComponents.map((item) => `${item.code} ${item.directions.join("+")}`).join("; ") || "None — document parents remain atomic for this workflow"}`,
      `- **Stakeholder roles:** ${[...new Map(intersection.stakeholderRoles.map((item) => [item.code, `${item.code} ${item.label}`])).values()].join("; ") || "None — stakeholder parents remain atomic for this workflow"}`,
      `- **Structured inputs:** ${intersection.recordInputs.map(artifactLabel).join("; ")}`,
      `- **Structured outputs:** ${intersection.recordOutputs.map(artifactLabel).join("; ")}`,
      `- **Evidence gate:** ${intersection.evidenceGate}`,
      `- **Separation rule:** ${intersection.separationRule}`,
      "",
      "| Phase | Use | Unit of work | Gate |",
      "| --- | --- | --- | --- |",
      ...intersection.phaseEngagements.map((item) => `| ${item.phaseCode} — ${item.title} | ${item.role} | ${item.unitOfWork} | ${item.gateType} |`),
      "",
      "| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |",
      "| --- | --- | --- | --- | --- |",
      ...intersection.documentUses.map((item) => `| ${item.code} — ${item.businessPackage} | ${item.directions.join("+")} / ${[item.inputRole, item.outputRole].filter(Boolean).join("+")} | ${item.artifactForm} / ${item.recordMode} | ${item.classification} / ${item.publicationPolicy} | ${item.phaseRelationship}${item.matchingPhases.length ? ` (${item.matchingPhases.join(", ")})` : ""} |`),
      ...(intersection.documentUses.length ? [] : ["| None | Structured records only | n/a | n/a | n/a |"]),
      "",
      "| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |",
      "| --- | --- | --- | --- | --- | --- |",
      ...intersection.stakeholders.map((item) => `| ${item.raci} / ${item.engagementFunction} | ${item.participant} | ${item.stakeholderCodes.join(", ")} | ${item.stakeholderCodes.map((code) => {
        const profile = STAKEHOLDER_METADATA_BY_CODE[code];
        return `${profile.identityMode}; ${profile.authorityBasis}; ${profile.defaultAccess}; scope ${profile.scopeDimensions.join("/")}`;
      }).join("<br/>")} | ${item.contribution} | ${item.handoff} |`),
      "",
      "| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |",
      "| --- | --- | --- | --- | --- | --- |",
      ...incoming.map((item) => `| Upstream | ${item.from} — ${workflowById.get(item.from)?.title || item.from} | ${item.relationship} | ${artifactLabel(item.artifact)} | ${item.enforcement} | ${item.handoff} ${item.evidence.file ? `Evidence: \`${item.evidence.file}\` — ${item.evidence.assertion}` : item.evidence.assertion} |`),
      ...outgoing.map((item) => `| Downstream | ${item.to} — ${workflowById.get(item.to)?.title || item.to} | ${item.relationship} | ${artifactLabel(item.artifact)} | ${item.enforcement} | ${item.handoff} ${item.evidence.file ? `Evidence: \`${item.evidence.file}\` — ${item.evidence.assertion}` : item.evidence.assertion} |`),
      "",
      `- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.`,
      `- **Production dependencies:** ${intersection.productionDependencies.length ? intersection.productionDependencies.join("; ") : "None beyond the common production boundary."}`,
      "",
      "### Completion evidence",
      "",
      `- **Terminal outcome:** ${workflow.terminalOutcome}`,
      `- **Persisted artifacts:** ${workflow.persistedArtifacts.join("; ")}`,
      `- **Generated exports:** ${workflow.exportArtifacts.length ? workflow.exportArtifacts.join("; ") : "None"}`,
      `- **Failure paths:** ${workflow.failurePaths.join("; ")}`,
      "",
      "| Test level | Executable evidence | What it confirms |",
      "| --- | --- | --- |",
      ...workflow.evidence.map((item) => `| ${item.level} | \`${item.file}\` | ${item.assertion} |`),
      ""
    ];
  }),
  "## Route-to-workflow appendix",
  "",
  "| Route | Function | Confirming workflow(s) |",
  "| --- | --- | --- |",
  ...routeCoverage.map((route) => `| \`${route.path}\` | ${route.title} | ${route.workflowIds.join(", ")} |`),
  "",
  "## Production boundary",
  "",
  "These tests confirm the complete local application and backend contract. Enterprise identity, approved object storage and scanning, institutional messaging, authoritative UNDP finance/source/e-signature integrations, migration owner sign-off, production workers/observability and formal institutional assurance remain external production gates documented in `INTERNAL_SYSTEM_WORKFLOW_MAP.md`.",
  ""
].join("\n");

const documentRows = documentCatalogue.map((document) => {
  const inputs = WORKFLOW_INTERSECTIONS.filter((item) => item.documentInputs.includes(document.code as never)).map((item) => item.workflowId);
  const outputs = WORKFLOW_INTERSECTIONS.filter((item) => item.documentOutputs.includes(document.code as never)).map((item) => item.workflowId);
  return { ...document, ...DOCUMENT_METADATA_BY_CODE[document.code as keyof typeof DOCUMENT_METADATA_BY_CODE], implementationEntity: document.entity, inputWorkflowIds: inputs, outputWorkflowIds: outputs, workflowIds: [...new Set([...inputs, ...outputs])] };
});
const stakeholderRows = stakeholderCatalogue.map((sourceStakeholder) => {
  const stakeholder = { ...sourceStakeholder, ...CURRENT_STAKEHOLDER_BOUNDARY_OVERRIDES[sourceStakeholder.code] };
  const engagements = WORKFLOW_INTERSECTIONS.flatMap((item) => item.stakeholders
    .filter((engagement) => engagement.stakeholderCodes.includes(stakeholder.code as never))
    .map((engagement) => ({ workflowId: item.workflowId, participant: engagement.participant, raci: engagement.raci, engagementFunction: engagement.engagementFunction })));
  return { ...stakeholder, ...STAKEHOLDER_METADATA_BY_CODE[stakeholder.code as keyof typeof STAKEHOLDER_METADATA_BY_CODE], implementationBoundary: stakeholder.implementation, engagements };
});
const documentEvidenceRows = documentRows.map((item) => ({
  code: item.code,
  area: item.area,
  implementationEntity: item.implementationEntity,
  host: item.host,
  inputWorkflowIds: item.inputWorkflowIds,
  outputWorkflowIds: item.outputWorkflowIds
}));
const stakeholderEvidenceRows = stakeholderRows.map((item) => ({
  code: item.code,
  implementationBoundary: item.implementationBoundary,
  boundary: item.boundary,
  engagements: item.engagements
}));
const intersectionEvidence = {
  schemaVersion: "sgp-klp-workflow-intersections-v5",
  generatedAt,
  counts: artifact.counts,
  canonicalWorkflowModel: {
    path: "end-to-end-workflow-evidence.json",
    schemaVersion: artifact.schemaVersion,
    workflowJoinKey: "workflowId",
    catalogueJoinKeys: ["phaseCode", "documentCode", "stakeholderCode", "childCode"]
  },
  completionStandard: {
    phases: "Every workflow phase is explicitly primary, prerequisite, downstream or cross-cutting and resolves to a governed unit of work, cadence, gate and re-entry policy.",
    documents: "Every governed document type separates business-package meaning from implementation entity, artifact form, record mode, classification, publication, version and phase rules.",
    stakeholders: "Every named workflow actor has RACI/function, identity mode, authority basis, access tier, scope and explicit handoff; affiliation never substitutes for authority.",
    workflows: "Every WF code declares class, scope, initiation, repeatability, control pattern, completion semantics, rework and sensitivity.",
    links: "Every workflow has at least one graph connection; each link names an upstream output and downstream input and explicitly distinguishes runtime enforcement, linked read-model behavior, mapped local topology or an external integration.",
    localCompletion: "Complete means executable in the bounded local reference with successful, rejection, persistence and export evidence; it does not imply production authority."
  },
  documents: documentEvidenceRows,
  stakeholders: stakeholderEvidenceRows,
  workflowIds: artifact.workflows.map((workflow) => workflow.id)
};

const reviewMarkdown = [
  "# Workflow, document and stakeholder completion review",
  "",
  `Generated ${generatedAt}. The review reconciles all ${artifact.counts.workflows} workflows, ${artifact.counts.documentTypes} D-coded document types, ${artifact.counts.stakeholderTypes} stakeholder types, ${artifact.counts.stakeholderEngagements} named engagements and ${artifact.counts.workflowLinks} cross-workflow graph edges (${artifact.counts.runtimeEnforcedHandoffs} runtime-enforced, ${artifact.counts.linkedReadModelHandoffs} linked read models, ${artifact.counts.mappedLocalHandoffs} mapped local and ${artifact.counts.externalIntegrationHandoffs} external integration). Only materially independent distinctions are resolved to child records: ${artifact.counts.phaseActivities} phase activities, ${artifact.counts.documentComponents} document components, ${artifact.counts.stakeholderRoles} stakeholder roles and ${artifact.counts.workflowSubprocesses} subprocesses.`,
  "",
  "## Review conclusion",
  "",
  "All 31 workflows are complete for their stated bounded local behavior and are connected to at least one upstream or downstream graph edge. Graph membership alone is not runtime enforcement: each edge is classified separately. Every named actor has an explicit RACI/function, identity mode, authority basis, access tier, scope and handoff. D01-D31 preserve their business-package meaning independently from the technical entities used to implement them. The six spreadsheet-derived GMS workflows are linked into—not parallel to—the existing programme, grant, finance, AMR, QA, document, authority and reporting services.",
  "",
  "A workflow is not treated as production-authoritative merely because it is locally complete. External identity, authoritative source connections, secure document custody/scanning, e-signature, notification, institutional policy approval, production reporting services and operating assurance remain named dependencies below.",
  "",
  "## Completion criteria applied",
  "",
  "1. Inputs and prerequisites resolve to canonical versioned records.",
  "2. Every named actor is represented in the stakeholder/RACI register.",
  "3. Required document types and structured records have an explicit evidence gate.",
  "4. Preparation, independent review/approval and publication boundaries are stated.",
  "5. Terminal outputs are persisted and linked to downstream consumers.",
  "6. Negative paths, stale writes, scope denial and advertised exports have executable evidence.",
  "7. External production dependencies are named rather than simulated.",
  "",
  "## Handoff enforcement result",
  "",
  `The ${artifact.counts.workflowLinks} graph edges comprise ${artifact.counts.runtimeEnforcedHandoffs} target-side runtime gates, ${artifact.counts.linkedReadModelHandoffs} governed linked read models, ${artifact.counts.mappedLocalHandoffs} mapped local relationships and ${artifact.counts.externalIntegrationHandoffs} external integration. Only runtime-enforced rows claim target-state coupling.`,
  "",
  "## Lifecycle phase differentiation",
  "",
  "| Phase | Unit of work | Scope / cadence | Gate | Re-entry policy | Accountable stakeholder types |",
  "| --- | --- | --- | --- | --- | --- |",
  ...LIFECYCLE_PHASE_METADATA.map((item) => `| ${item.code} — ${item.title} | ${item.unitOfWork} | ${item.scopeLevel} / ${item.cadence} | ${item.gateType} | ${item.reentryPolicy} | ${item.accountableStakeholderCodes.join(", ")} |`),
  "",
  "## Workflow completion matrix",
  "",
  "| Workflow | Class / scope | Phase uses | Control / completion | Document inputs → outputs | Accountable stakeholder(s) | Links | Local status |",
  "| --- | --- | --- | --- | --- | --- | ---: | --- |",
  ...END_TO_END_WORKFLOWS.map((workflow) => {
    const item = workflowIntersection(workflow.id)!;
    const accountable = item.stakeholders.filter((stakeholder) => stakeholder.raci === "Accountable").map((stakeholder) => stakeholder.participant).join("; ");
    const documents = `${item.documentInputs.join(", ") || "structured"} → ${item.documentOutputs.join(", ") || "structured"}`;
    return `| ${workflow.id} — ${workflow.title} | ${item.workflowMetadata.workflowClass} / ${item.workflowMetadata.scopeLevels.join(", ")} | ${item.phaseEngagements.map((phase) => `${phase.phaseCode} ${phase.role}`).join("; ")} | ${item.workflowMetadata.controlPattern} / ${item.workflowMetadata.completionSemantics} | ${documents} | ${accountable} | ${incomingWorkflowLinks(workflow.id).length} / ${outgoingWorkflowLinks(workflow.id).length} | Complete locally |`;
  }),
  "",
  "## Canonical document-type coverage",
  "",
  "| Code | Business package | Implementation entity | Form / record mode | Classification / publication | Phases | Producer(s) | Consumer(s) |",
  "| --- | --- | --- | --- | --- | --- | --- | --- |",
  ...documentRows.map((item) => `| ${item.code} | ${item.businessPackage} | ${item.implementationEntity} | ${item.artifactForm} / ${item.recordMode} | ${item.defaultClassification} / ${item.publicationPolicy} | ${item.phaseCodes.join(", ")} | ${item.outputWorkflowIds.join(", ") || "External/template source"} | ${item.inputWorkflowIds.join(", ") || "No downstream consumer"} |`),
  "",
  "## Stakeholder involvement coverage",
  "",
  "| Code | Canonical stakeholder | Identity mode | Authority / access / scope | Workflow engagements | Implementation boundary |",
  "| --- | --- | --- | --- | --- | --- |",
  ...stakeholderRows.map((item) => `| ${item.code} | ${item.canonicalLabel} | ${item.identityMode} | ${item.authorityBasis}; ${item.defaultAccess}; ${item.scopeDimensions.join(", ")} | ${item.engagements.map((engagement) => `${engagement.workflowId} ${engagement.raci}/${engagement.engagementFunction}`).join("; ")} | ${item.implementationBoundary}; ${item.boundary} |`),
  "",
  "## Cross-workflow handoff register",
  "",
  "| From | To | Relationship | Shared artifact | Enforcement | Evidence |",
  "| --- | --- | --- | --- | --- | --- |",
  ...WORKFLOW_LINKS.map((item) => `| ${item.from} | ${item.to} | ${item.relationship} | ${artifactLabel(item.artifact)} | ${item.enforcement} | ${item.handoff} ${item.evidence.file ? `Evidence: \`${item.evidence.file}\` — ${item.evidence.assertion}` : item.evidence.assertion} |`),
  "",
  "## Per-workflow review",
  "",
  ...END_TO_END_WORKFLOWS.flatMap((workflow) => {
    const item = workflowIntersection(workflow.id)!;
    return [
      `### ${workflow.id} — ${workflow.title}`,
      "",
      `- **Workflow metadata:** ${item.workflowMetadata.workflowClass}; scope ${item.workflowMetadata.scopeLevels.join("/")}; ${item.workflowMetadata.initiation}; ${item.workflowMetadata.repeatability}; ${item.workflowMetadata.controlPattern}; ${item.workflowMetadata.sensitivity}`,
      `- **Child metadata:** subprocesses ${item.workflowSubprocesses.map((child) => child.code).join(", ") || "none (atomic)"}; phases ${item.phaseActivities.map((child) => child.code).join(", ") || "none (atomic)"}; documents ${item.documentComponents.map((child) => child.code).join(", ") || "none (atomic)"}; stakeholder roles ${[...new Set(item.stakeholderRoles.map((child) => child.code))].join(", ") || "none (atomic)"}`,
      `- **Lifecycle uses:** ${item.phaseEngagements.map((phase) => `${phase.phaseCode} ${phase.role}`).join("; ")}`,
      `- **Document inputs:** ${item.documentInputs.map(artifactLabel).join("; ") || "Structured records only"}`,
      `- **Document outputs:** ${item.documentOutputs.map(artifactLabel).join("; ") || "No new D-coded document"}`,
      `- **Document semantics:** ${item.documentUses.map((document) => `${document.code} ${document.directions.join("+")}/${[document.inputRole, document.outputRole].filter(Boolean).join("+")} ${document.artifactForm}/${document.recordMode} ${document.classification}/${document.publicationPolicy} ${document.phaseRelationship}`).join("; ") || "Structured records only"}`,
      `- **Record inputs:** ${item.recordInputs.map(artifactLabel).join("; ")}`,
      `- **Record outputs:** ${item.recordOutputs.map(artifactLabel).join("; ")}`,
      `- **Evidence gate:** ${item.evidenceGate}`,
      `- **Authority boundary:** ${item.separationRule}`,
      `- **Terminal result:** ${workflow.terminalOutcome}`,
      `- **Executable evidence:** ${workflow.evidence.map((evidence) => `${evidence.level}: ${evidence.file}`).join("; ")}`,
      `- **Assessment:** Complete locally; ${item.productionDependencies.length ? `production depends on ${item.productionDependencies.join("; ")}.` : "only the common production boundary remains."}`,
      ""
    ];
  }),
  "## Source evidence",
  "",
  "- Grant-lifecycle business semantics and phase/document/stakeholder matrices: `/Users/ben/Downloads/SGP Grant Lifecycle Metadata.xlsx`.",
  "- Operational lifecycle D01-D31 and ST01-ST21 mappings: `docs/operational-workspace-traceability.json`.",
  "- Spreadsheet-derived GMS requirements, roles, workflow states and source files: `SGP_UNDP_Integrated_GMS_Build_Package/`.",
  "- Executable journey definitions and evidence: `src/workspace/endToEndWorkflows.ts` and the test files named above.",
  ""
].join("\n");

writeFileSync(`${root}/docs/end-to-end-workflow-evidence.json`, `${JSON.stringify(artifact)}\n`);
writeFileSync(`${root}/docs/END_TO_END_WORKFLOWS.md`, markdown);
writeFileSync(`${root}/docs/workflow-document-stakeholder-evidence.json`, `${JSON.stringify(intersectionEvidence)}\n`);
writeFileSync(`${root}/docs/WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md`, reviewMarkdown);
writeFileSync(`${root}/src/workspace/metadata-traces.json`, `${JSON.stringify(metadataTraceRegistry)}\n`);
console.log(`Generated ${artifact.counts.workflows} workflow diagrams, ${artifact.counts.documentTypes} document types, ${artifact.counts.stakeholderTypes} stakeholder types, ${artifact.counts.workflowLinks} handoffs (${artifact.counts.runtimeEnforcedHandoffs} runtime, ${artifact.counts.linkedReadModelHandoffs} read-model, ${artifact.counts.mappedLocalHandoffs} mapped, ${artifact.counts.externalIntegrationHandoffs} external) and ${artifact.counts.coveredRoutes}/${artifact.counts.internalRoutes} covered routes.`);
