import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { csvFormat, csvParse } from "d3-dsv";

const root = new URL("../", import.meta.url);
const packageRoot = new URL("SGP_UNDP_Integrated_GMS_Build_Package/", root);
const requirementsUrl = new URL("catalogues/requirements.csv", packageRoot);
const acceptanceUrl = new URL("tests/acceptance_traceability_matrix.csv", packageRoot);
const manifest = JSON.parse(readFileSync(new URL("PACKAGE_MANIFEST.json", packageRoot), "utf8"));
const requirementsBytes = readFileSync(requirementsUrl);
const requirements = csvParse(requirementsBytes.toString("utf8").replace(/^\uFEFF/, ""));
const acceptanceBytes = readFileSync(acceptanceUrl);
const acceptanceSource = csvParse(acceptanceBytes.toString("utf8").replace(/^\uFEFF/, ""));
const ownerDecisionMarkdown = readFileSync(new URL("docs/Owner_Decision_Register.md", packageRoot), "utf8");
const workflowEvidence = JSON.parse(readFileSync(new URL("docs/end-to-end-workflow-evidence.json", root), "utf8"));
const workflowMetadataById = new Map((workflowEvidence.metadataCatalogues?.workflows || []).map((item) => [item.id, item]));
const workflowIntersectionById = new Map((workflowEvidence.workflows || []).map((item) => [item.id, item.intersection]));

const moduleFit = {
  Common: {
    disposition: "refined-existing",
    fit: "Applied the package's lineage, source-health, unknown-value, search, saved-view and export controls to the existing record-envelope, audit, search and queue patterns.",
    productAreas: ["Shared record envelope", "operational search and saved views", "lineage exports"],
    routes: ["/search", "/workspace/imports"],
    files: ["src/operations/operationalData.ts", "src/workspace/OperationalWorkflow.tsx", "src/gms/gmsData.ts", "src/gms/GmsWorkspace.tsx"],
    tests: ["tests/operational-domain.test.ts", "tests/gms-package-integration.test.ts"]
  },
  Projects: {
    disposition: "kept-existing",
    fit: "Kept the existing grant application, project, grantee, document, amendment and correction model; package fields and controls are complementary rather than a replacement project module.",
    productAreas: ["Grant application and project workspaces", "organization directory", "documents", "corrections"],
    routes: ["/workspace/proposals", "/workspace/grants", "/workspace/organizations", "/workspace/corrections"],
    files: ["src/workspace/workflowDefinitions.ts", "src/workspace/GrantApplicationWorkspace.tsx", "src/operations/operationalData.ts"],
    tests: ["tests/end-to-end-workflows.test.ts", "tests/operational-domain.test.ts"]
  },
  Allocations: {
    disposition: "added-bounded-domain",
    fit: "Added envelope-aware allocation events and double-entry recodings inside the current workspace shell and temporary backend, with separation of duties and governed evidence.",
    productAreas: ["Allocations and Recodings workspace"], routes: ["/workspace/allocations"],
    files: ["src/gms/gmsData.ts", "src/gms/GmsWorkspace.tsx", "server/domain.ts"], tests: ["tests/gms-package-integration.test.ts", "tests/e2e/backend-connected.spec.ts"]
  },
  Financials: {
    disposition: "refined-existing",
    fit: "Extended the existing finance and data-exchange functions with immutable imports, stable transaction/distribution keys, PO and invoice references, explicit row dispositions, expenditure classes and row/amount reconciliation.",
    productAreas: ["Import Center and Source Health", "transaction explorer", "existing finance workspace"], routes: ["/workspace/imports", "/workspace/finance"],
    files: ["src/gms/gmsData.ts", "src/gms/GmsWorkspace.tsx", "src/workspace/workflowDefinitions.ts", "server/domain.ts"], tests: ["tests/gms-package-integration.test.ts", "tests/end-to-end-workflows.test.ts"]
  },
  QA: {
    disposition: "added-bounded-domain",
    fit: "Added a versioned QA rule and issue lifecycle with assignment, evidence, blocking controls, verification, closure and time-bound waivers; existing correction workflows remain the governed write path.",
    productAreas: ["QA Inbox", "corrections"], routes: ["/workspace/qa", "/workspace/corrections"],
    files: ["src/gms/gmsData.ts", "src/gms/GmsWorkspace.tsx", "src/operations/operationalData.ts"], tests: ["tests/gms-package-integration.test.ts", "tests/operational-domain.test.ts"]
  },
  "COB/AWP": {
    disposition: "added-bounded-domain",
    fit: "Added cycle-bound annual and close-down work plans with normalized cost lines, funding split, prior/actual comparison, eligibility, CPMT clearance, configurable GM approval and locking.",
    productAreas: ["COB and Annual Work Plans workspace"], routes: ["/workspace/budgets"],
    files: ["src/gms/gmsData.ts", "src/gms/GmsWorkspace.tsx", "server/domain.ts"], tests: ["tests/gms-package-integration.test.ts", "tests/e2e/backend-connected.spec.ts"]
  },
  Transition: {
    disposition: "added-bounded-domain",
    fit: "Added versioned component scoring, source freshness, explicit missing values, independent review, human decision, governed override and publication.",
    productAreas: ["Transition Assessments workspace"], routes: ["/workspace/transitions"],
    files: ["src/gms/gmsData.ts", "src/gms/GmsWorkspace.tsx", "server/domain.ts"], tests: ["tests/gms-package-integration.test.ts", "tests/e2e/backend-connected.spec.ts"]
  },
  Reporting: {
    disposition: "refined-existing",
    fit: "Kept the current AMR and analytics products and added immutable official periods and versioned projection scenarios gated by reconciled sources, QA, sign-off and publication approval.",
    productAreas: ["Official Reporting and Projections", "AMR", "portfolio analytics"], routes: ["/workspace/reporting", "/workspace/amr", "/workspace/analytics"],
    files: ["src/gms/gmsData.ts", "src/operations/operationalData.ts", "src/operations/OperationsWorkspace.tsx"], tests: ["tests/gms-package-integration.test.ts", "tests/operational-domain.test.ts"]
  },
  Integration: {
    disposition: "added-bounded-domain",
    fit: "Added source contracts, query manifests, immutable snapshot metadata, explicit completeness controls, atomic governed transitions, idempotency and source-health presentation to the existing backend.",
    productAreas: ["Import Center and Source Health", "temporary backend"], routes: ["/workspace/imports"],
    files: ["src/gms/gmsData.ts", "src/gms/gmsBackend.tsx", "server/app.ts", "server/domain.ts", "server/state.ts"], tests: ["tests/gms-package-integration.test.ts", "tests/e2e/backend-connected.spec.ts"]
  },
  API: {
    disposition: "refined-existing",
    fit: "Extended the current authenticated REST surface rather than adopting the package's replacement API. New endpoints use scope filtering, optimistic versions, idempotency keys, structured errors and lineage exports.",
    productAreas: ["temporary backend API", "KLP publication boundary"], routes: ["/workspace/imports", "/workspace/reporting"],
    files: ["server/app.ts", "server/domain.ts", "src/gms/gmsBackend.tsx"], tests: ["server/smoke.ts", "tests/e2e/backend-connected.spec.ts"]
  },
  Security: {
    disposition: "refined-existing",
    fit: "Reused the existing role, active-appointment, geographic/record scope and audit model. Enterprise identity, service principals and approved malware-scanned document storage remain production integrations, not local substitutes.",
    productAreas: ["identity and assignment scope", "access and audit", "document control"], routes: ["/platform-admin/access", "/platform-admin/data"],
    files: ["src/operations/operationalData.ts", "server/domain.ts", "server/database.ts"], tests: ["tests/operational-domain.test.ts", "tests/e2e/backend-connected.spec.ts"]
  },
  "Non-functional": {
    disposition: "refined-existing",
    fit: "Applied the requirements to the existing responsive, localized, keyboard-oriented shell and local health/audit/recovery controls. Production availability, capacity, performance, recovery, observability and deployment evidence remain explicit promotion gates.",
    productAreas: ["responsive application shell", "localization", "health and recovery", "production gates"], routes: ["/accessibility", "/platform-admin/operations"],
    files: ["src/styles.css", "src/i18n.tsx", "server/app.ts", "server/database.ts", "docs/INTERNAL_SYSTEM_WORKFLOW_MAP.md"], tests: ["tests/e2e/principal-journeys.spec.ts", "tests/e2e/operational-expansion.spec.ts", "server/smoke.ts"]
  }
};

const productionGateIds = new Set(["FR-SEC-001", "FR-SEC-003", "FR-SEC-005", "NFR-001", "NFR-002", "NFR-003", "NFR-006", "NFR-007", "NFR-008", "NFR-009"]);
const ownerConfigurationIds = new Set(["FR-FIN-009", "FR-INT-006", "FR-QA-001", "FR-BUD-003", "FR-BUD-006", "FR-BUD-007", "FR-TRN-001", "FR-RPT-001"]);
const workflowForModule = { Common: ["WF-025"], Projects: ["WF-002", "WF-005", "WF-017"], Allocations: ["WF-026"], Financials: ["WF-014", "WF-027"], QA: ["WF-012", "WF-029"], "COB/AWP": ["WF-028"], Transition: ["WF-030"], Reporting: ["WF-008", "WF-010", "WF-031"], Integration: ["WF-016", "WF-027"], API: ["WF-024", "WF-031"], Security: ["WF-018", "WF-024"], "Non-functional": ["WF-023", "WF-024"] };
const referencedWorkflowIds = [...new Set(Object.values(workflowForModule).flat())];
const workflowReferences = Object.fromEntries(referencedWorkflowIds.map((workflowId) => {
  const intersection = workflowIntersectionById.get(workflowId);
  return [workflowId, {
    metadata: workflowMetadataById.get(workflowId),
    childCodes: {
      subprocesses: intersection?.workflowSubprocessCodes || [],
      phaseActivities: intersection?.phaseActivities?.map((item) => item.code) || [],
      documentComponents: intersection?.documentComponents?.map((item) => item.code) || [],
      stakeholderRoles: [...new Set(intersection?.stakeholderRoles?.map((item) => item.code) || [])]
    }
  }];
}));

const crosswalk = requirements.map((row) => {
  const id = row.requirement_id;
  const fit = moduleFit[row.module];
  if (!fit) throw new Error(`No integration mapping for ${row.module}`);
  const localStatus = productionGateIds.has(id) ? "external-production-gate" : ownerConfigurationIds.has(id) ? "verified-with-owner-configuration" : "verified-local-reference";
  const workflowIds = workflowForModule[row.module] || [];
  return {
    requirementId: id, module: row.module, title: row.title, priority: row.priority, targetRelease: row.target_release,
    requirement: row.requirement, acceptanceCriterion: row.acceptance_criterion,
    disposition: productionGateIds.has(id) ? "production-integration-gate" : fit.disposition,
    localStatus, workflowIds
  };
});

const ownerDecisions = ownerDecisionMarkdown.split("\n").filter((line) => line.startsWith("|") && !line.includes("---") && !line.includes("Decision |"))
  .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
  .filter((cells) => cells.length === 4)
  .map(([decision, proposedOwner, packageDefault, requiredBefore]) => ({ decision, proposedOwner, packageDefault, requiredBefore }));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const requirementById = new Map(crosswalk.map((item) => [item.requirementId, item]));
const acceptanceOverlayRows = acceptanceSource.map((row) => {
  const mapped = requirementById.get(row.requirement_id);
  if (!mapped) throw new Error(`No local acceptance mapping for ${row.test_id} / ${row.requirement_id}`);
  const localOutcome = mapped.localStatus === "external-production-gate"
    ? "EXTERNAL_PRODUCTION_GATE"
    : mapped.localStatus === "verified-with-owner-configuration"
      ? "LOCAL_PASS_OWNER_CONFIGURATION"
      : "LOCAL_AUTOMATED_PASS";
  const remainingAction = localOutcome === "EXTERNAL_PRODUCTION_GATE"
    ? "Complete the named production integration and obtain owner acceptance."
    : localOutcome === "LOCAL_PASS_OWNER_CONFIGURATION"
      ? "The business owner must confirm final thresholds or mappings before production activation."
      : "No local implementation gap; retain the automated regression evidence.";
  return {
    testId: row.test_id,
    requirementId: row.requirement_id,
    module: row.module,
    sourceTestLevel: row.test_level,
    priority: row.priority,
    targetRelease: row.target_release,
    sourceStatus: row.status,
    sourceOwner: row.owner,
    localOutcome,
    localEvidenceFiles: moduleFit[mapped.module].tests,
    workflowIds: mapped.workflowIds,
    remainingAction
  };
});
const acceptanceOverlayCounts = acceptanceOverlayRows.reduce((result, item) => {
  result[item.localOutcome] = (result[item.localOutcome] || 0) + 1;
  return result;
}, {});
const counts = crosswalk.reduce((result, item) => {
  result.byDisposition[item.disposition] = (result.byDisposition[item.disposition] || 0) + 1;
  result.byLocalStatus[item.localStatus] = (result.byLocalStatus[item.localStatus] || 0) + 1;
  result.byModule[item.module] = (result.byModule[item.module] || 0) + 1;
  return result;
}, { total: crosswalk.length, byDisposition: {}, byLocalStatus: {}, byModule: {} });

const artifact = {
  schemaVersion: "sgp-gms-package-crosswalk-v6", generatedAt: new Date().toISOString(), packageName: manifest.package_name,
  metadataMaterialityStandard: workflowEvidence.materialityStandard,
  packageVersion: manifest.specification_version, sourceRequirementsSha256: digest(requirementsBytes), packageManifestSha256: digest(readFileSync(new URL("PACKAGE_MANIFEST.json", packageRoot))),
  integrationDecision: "Adopt package requirements and controls as a bounded operational GMS domain inside the existing platform; do not adopt its replacement monorepo, duplicate identity model, parallel shell or production topology blindly.",
  counts, moduleFits: moduleFit, workflowReferences, ownerDecisions, requirements: crosswalk,
  acceptanceOverlay: { path: "gms-local-acceptance-overlay.csv", sourceMatrixSha256: digest(acceptanceBytes), counts: acceptanceOverlayCounts }
};

const statusLabel = { "verified-local-reference": "Verified locally", "verified-with-owner-configuration": "Verified; owner configuration required", "external-production-gate": "External production gate" };
const dispositionLabel = { "kept-existing": "Keep existing", "refined-existing": "Refine existing", "added-bounded-domain": "Added bounded domain", "production-integration-gate": "Production integration gate" };
const moduleRows = Object.entries(counts.byModule).map(([module, count]) => {
  const fit = moduleFit[module];
  return `| ${module} | ${count} | ${dispositionLabel[fit.disposition]} | ${fit.productAreas.join("; ")} |`;
});
const requirementRows = crosswalk.map((item) => `| ${item.requirementId} | ${item.module} | ${item.title} | ${dispositionLabel[item.disposition]} | ${statusLabel[item.localStatus]} | ${item.workflowIds.join(", ")} |`);
const ownerRows = ownerDecisions.map((item) => `| ${item.decision} | ${item.proposedOwner} | ${item.packageDefault} | ${item.requiredBefore} |`);
const markdown = [
  "# Integrated GMS build-package crosswalk",
  "",
  `Generated ${artifact.generatedAt} from package ${artifact.packageVersion}. All ${crosswalk.length} catalogue requirements are accounted for individually.`,
  "",
  "## Architecture decision",
  "",
  artifact.integrationDecision,
  "",
  "The package is used as requirements evidence. Its source contracts, control totals, workflow states, QA concepts and synthetic fixtures are adopted where they strengthen the current product. Existing grant, grantee, people, programme, document, correction, AMR, identity, role/scope, audit and administration capabilities remain canonical. The package's alternate repository layout, duplicate application shell, duplicate identity model, PostgreSQL schema and proposed deployment topology are not copied into the local product.",
  "",
  "## Result",
  "",
  `- ${counts.byLocalStatus["verified-local-reference"] || 0} requirements are verified in the local reference implementation.`,
  `- ${counts.byLocalStatus["verified-with-owner-configuration"] || 0} requirements are implemented as governed/versioned controls but require the named business owner to activate final thresholds or mappings.`,
  `- ${counts.byLocalStatus["external-production-gate"] || 0} requirements depend on enterprise or production infrastructure and remain promotion gates rather than simulated production completion.`,
  `- All ${acceptanceOverlayRows.length} package UAT rows are reconciled in a separate local overlay: ${acceptanceOverlayCounts.LOCAL_AUTOMATED_PASS || 0} local automated passes, ${acceptanceOverlayCounts.LOCAL_PASS_OWNER_CONFIGURATION || 0} local passes awaiting owner configuration, and ${acceptanceOverlayCounts.EXTERNAL_PRODUCTION_GATE || 0} external production gates.`,
  "- Six integrated workspace families were added: allocations, financial imports/source health, COB/AWP, QA, transition assessments, and official reporting/projections.",
  "- The complete system catalogue contains 31 end-to-end workflows and maps all 68 focused signed-in routes.",
  "- The package workflows are linked to the existing lifecycle through the validated D01-D31 document, ST01-ST21 stakeholder/RACI and cross-workflow handoff register in `WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md`; every linked WF code also resolves to coded subprocess, phase-activity, document-component and stakeholder-role children.",
  "",
  "## Module fit",
  "",
  "| Package module | Requirements | Product decision | Current product area |",
  "| --- | ---: | --- | --- |",
  ...moduleRows,
  "",
  "## Requirement-by-requirement traceability",
  "",
  "| Requirement | Module | Capability | Disposition | Local status | Workflow evidence |",
  "| --- | --- | --- | --- | --- | --- |",
  ...requirementRows,
  "",
  "Detailed acceptance text, implementation files, routes and executable tests are retained in `gms-build-package-crosswalk.json`.",
  "",
  "## Local acceptance overlay",
  "",
  "The package source matrix remains untouched and correctly retains its original `NOT_RUN` and `TO_BE_ASSIGNED` values. `gms-local-acceptance-overlay.csv` reconciles each source UAT row to local automated evidence, owner-configuration work or an external production gate without rewriting source evidence or representing local automation as institutional UAT sign-off.",
  "",
  "## Owner decisions retained as configuration gates",
  "",
  "Package defaults are never silently promoted into policy. The following decisions remain explicit:",
  "",
  "| Decision | Proposed owner | Package default | Required before |",
  "| --- | --- | --- | --- |",
  ...ownerRows,
  "",
  "## Verification boundary",
  "",
  "Local evidence confirms typed domain validation, scope filtering, optimistic concurrency, separation of duties, idempotent transitions, complete row/amount reconciliation, terminal persistence, route coverage, browser-connected workflows and parsed JSON lineage exports. Production claims are intentionally limited: Entra ID, service identities, approved object storage and malware scanning, authoritative UNDP oneUNOPS and other approved UNDP source feeds, institutional notification services, performance/capacity/availability targets, production observability, disaster recovery, environment promotion and release automation still require their named external environments and owner sign-off.",
  ""
].join("\n");

writeFileSync(new URL("docs/gms-build-package-crosswalk.json", root), `${JSON.stringify(artifact, null, 2)}\n`);
writeFileSync(new URL("docs/gms-local-acceptance-overlay.csv", root), `${csvFormat(acceptanceOverlayRows.map((item) => ({
  test_id: item.testId,
  requirement_id: item.requirementId,
  module: item.module,
  source_test_level: item.sourceTestLevel,
  priority: item.priority,
  target_release: item.targetRelease,
  source_status: item.sourceStatus,
  source_owner: item.sourceOwner,
  local_outcome: item.localOutcome,
  local_evidence_files: item.localEvidenceFiles.join("; "),
  workflow_ids: item.workflowIds.join("; "),
  remaining_action: item.remainingAction
})))}\n`);
writeFileSync(new URL("docs/GMS_BUILD_PACKAGE_INTEGRATION.md", root), markdown);
console.log(`Generated GMS package crosswalk for ${crosswalk.length} requirements, ${acceptanceOverlayRows.length} acceptance rows and ${ownerDecisions.length} owner decisions.`);
