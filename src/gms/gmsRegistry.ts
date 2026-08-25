import type { Role } from "../auth/roles";
import type { WorkflowCode } from "../workspace/lifecycleMetadata";
import type { GmsCollection } from "./gmsData";

export const GMS_WORKSPACE_REGISTRY = [
  {
    section: "allocations", collection: "allocationEvents", workflowId: "WF-026", title: "Allocations and Recodings",
    intro: "Govern tranches, amendments, transfers and reversals as evidence-backed events.", recordLabel: "allocation",
    roles: ["cpmt"], requiredFields: ["envelopeId", "amount", "effectiveDate", "decisionAuthority", "evidenceVersionIds"],
    upstreamHandoff: "Approved programme decision, funding envelope and immutable authority evidence.",
    downstreamHandoff: "Approved event updates the finance and grant-delivery control chain.",
    validationSummary: "Authority and evidence are required; recodings balance and blocking QA must be clear.",
    completionEvidence: "Approved allocation event, independent approver, audit event and lineage export.",
    terminalStates: ["APPROVED", "CANCELLED", "SUPERSEDED"]
  },
  {
    section: "imports", collection: "importRuns", workflowId: "WF-027", title: "Financial Imports and Source Health",
    intro: "Validate immutable source snapshots, explicit row dispositions and signed control totals before atomic apply.", recordLabel: "import run",
    roles: ["cpmt"], requiredFields: ["sourceContractCode", "contractVersion", "snapshot", "rows"],
    upstreamHandoff: "Versioned UNDP source contract and checksum-bound source snapshot.",
    downstreamHandoff: "Reconciled import becomes an eligible source for QA and official reporting.",
    validationSummary: "Snapshot metadata, line identity, dispositions and signed row/amount controls must reconcile.",
    completionEvidence: "Reconciled import, source checksum, disposition controls, audit trail and lineage export.",
    terminalStates: ["RECONCILED", "REJECTED", "FAILED"]
  },
  {
    section: "budgets", collection: "annualWorkPlans", workflowId: "WF-028", title: "COB and Annual Work Plans",
    intro: "Prepare normalized annual plans, compare prior budgets and actuals, and complete governed approval.", recordLabel: "work plan",
    roles: ["programme-assistant", "national-coordinator", "cpmt"], requiredFields: ["cycleId", "programmeId", "lines"],
    upstreamHandoff: "Open budget cycle, country work plan, prior approved budget and reconciled actuals.",
    downstreamHandoff: "Locked plan informs controlled allocations, programme delivery and reporting.",
    validationSummary: "Lines must be complete, totals positive, QA clear and CPMT eligibility independently recorded.",
    completionEvidence: "Locked plan, submitter, CPMT clearance, required GM approval, audit trail and export.",
    terminalStates: ["LOCKED", "WITHDRAWN"]
  },
  {
    section: "qa", collection: "qaIssues", workflowId: "WF-029", title: "QA Issue Lifecycle",
    intro: "Assign, resolve, verify or explicitly waive versioned quality issues without hiding source records.", recordLabel: "QA issue",
    roles: ["national-coordinator", "cpmt"], requiredFields: ["ruleId", "ruleVersion", "entityId", "severity", "evidence"],
    upstreamHandoff: "Versioned rule evaluation identifies an issue against a source record.",
    downstreamHandoff: "Verified closure or time-bound waiver releases the dependent workflow gate.",
    validationSummary: "Assignment, resolution evidence and waiver expiry are required at their governed states.",
    completionEvidence: "Closed, waived or invalidated issue with rule version, evidence, decision and audit trail.",
    terminalStates: ["CLOSED", "WAIVED", "INVALIDATED"]
  },
  {
    section: "transitions", collection: "transitionAssessments", workflowId: "WF-030", title: "Transition Assessments",
    intro: "Calculate versioned readiness evidence and retain the independent human decision.", recordLabel: "assessment",
    roles: ["cpmt"], requiredFields: ["ruleSetVersion", "sourceFreshnessConfirmed", "components"],
    upstreamHandoff: "Fresh reconciled source snapshots and complete versioned readiness components.",
    downstreamHandoff: "Published human decision informs programme modality and future planning.",
    validationSummary: "Inputs, source lineage, freshness, regional review and override rationale are governed.",
    completionEvidence: "Published human decision, recommendation comparison, effective date, audit trail and export.",
    terminalStates: ["PUBLISHED", "SUPERSEDED"]
  },
  {
    section: "reporting", collection: "reportingPeriods", workflowId: "WF-031", title: "Official Reporting and Projections",
    intro: "Publish immutable periods only after source, QA, reconciliation and publication gates pass.", recordLabel: "reporting period",
    roles: ["cpmt"], requiredFields: ["periodStart", "periodEnd", "sourceSnapshotIds", "countryReportSources", "ruleVersions", "parameterVersion"],
    upstreamHandoff: "Reconciled imports, locked checksummed country AMR output manifests, resolved blockers, rule versions and signed publication controls.",
    downstreamHandoff: "Immutable published period and projections feed authorized reporting exports.",
    validationSummary: "Imports must reconcile; locked AMR manifests must cover every programme-period; blockers, sign-off and publication approval must pass.",
    completionEvidence: "Published period, publisher and timestamp, WF-008 AMR/output and import/rule lineage, audit trail and export.",
    terminalStates: ["PUBLISHED", "SUPERSEDED"]
  }
] as const satisfies ReadonlyArray<{
  section: string;
  collection: GmsCollection;
  workflowId: WorkflowCode;
  title: string;
  intro: string;
  recordLabel: string;
  roles: readonly Role[];
  requiredFields: readonly string[];
  upstreamHandoff: string;
  downstreamHandoff: string;
  validationSummary: string;
  completionEvidence: string;
  terminalStates: readonly string[];
}>;

export type GmsWorkspaceSection = (typeof GMS_WORKSPACE_REGISTRY)[number]["section"];

export const GMS_WORKSPACE_BY_SECTION = Object.fromEntries(
  GMS_WORKSPACE_REGISTRY.map((item) => [item.section, item])
) as { [K in GmsWorkspaceSection]: Extract<(typeof GMS_WORKSPACE_REGISTRY)[number], { section: K }> };

export const GMS_WORKFLOW_BY_COLLECTION: Record<GmsCollection, WorkflowCode> = {
  allocationEvents: GMS_WORKSPACE_BY_SECTION.allocations.workflowId,
  importRuns: GMS_WORKSPACE_BY_SECTION.imports.workflowId,
  annualWorkPlans: GMS_WORKSPACE_BY_SECTION.budgets.workflowId,
  qaIssues: GMS_WORKSPACE_BY_SECTION.qa.workflowId,
  transitionAssessments: GMS_WORKSPACE_BY_SECTION.transitions.workflowId,
  reportingPeriods: GMS_WORKSPACE_BY_SECTION.reporting.workflowId,
  projectionScenarios: "WF-031"
};

export function isGmsWorkspaceSection(value: string): value is GmsWorkspaceSection {
  return Object.hasOwn(GMS_WORKSPACE_BY_SECTION, value);
}
