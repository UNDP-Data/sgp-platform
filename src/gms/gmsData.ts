import type { Role } from "../auth/roles";
import type { OperationalState, RecordEnvelope, RecordScope } from "../operations/operationalData";
import { authorizationContextForState, hasEffectiveAppointment, scopeAllows } from "../operations/operationalData";
import { workflowMetadataTrace } from "../workspace/metadataTrace";
import { GMS_WORKFLOW_BY_COLLECTION, GMS_WORKSPACE_BY_SECTION } from "./gmsRegistry";

export const GMS_PACKAGE_VERSION = "1.1.0";
export const GMS_SCHEMA_VERSION = 2 as const;

export type GmsCollection =
  | "allocationEvents"
  | "importRuns"
  | "annualWorkPlans"
  | "qaIssues"
  | "transitionAssessments"
  | "reportingPeriods"
  | "projectionScenarios";

export type GmsDisposition = "ACCEPTED" | "QUARANTINED" | "DUPLICATE" | "IGNORED";
export type ExpenditureType = "GRANT_DELIVERY" | "MANAGEMENT_FEE" | "OTHER_IN_SCOPE" | "EXCLUDED" | "UNKNOWN";

export type SourceContract = {
  code: string;
  name: string;
  version: string;
  ownerRole: string;
  freshnessSlaHours: number;
  publicationCritical: boolean;
  requiredSnapshotMetadata: string[];
  requiredFields: string[];
};

export type ImportRow = {
  id: string;
  sourceTransactionId?: string;
  sourceLineId?: string;
  purchaseOrderNumber?: string;
  purchaseOrderLine?: string;
  invoiceReference?: string;
  supplierReference?: string;
  engagementReference?: string;
  reversalOfSourceLineId?: string;
  projectId?: string;
  postingDate?: string;
  currency?: string;
  amount: number;
  amountUsd?: number;
  expenditureType: ExpenditureType;
  outcome: GmsDisposition;
  fingerprint: string;
  evidence: string[];
};

export type ImportRun = RecordEnvelope & {
  sourceContractCode: string;
  contractVersion: string;
  snapshot: {
    checksumSha256: string;
    queryJobId: string;
    extractedAt: string;
    filtersAndParameters: string;
    schemaVersion: string;
    sourceRowCount: number;
    sourceAmount: number;
    minTransactionDate?: string;
    maxTransactionDate?: string;
    currencyBasis: string;
  };
  rows: ImportRow[];
  validationIssues: string[];
  submittedBy: string;
  approvedBy?: string;
  appliedAt?: string;
  reconciledAt?: string;
};

export type FundingEnvelope = RecordEnvelope & {
  programmeId?: string;
  operationalPhase: string;
  fundingSource: string;
  focalAreaEarmark?: string;
  currency: string;
  ceiling: number;
  unallocated: boolean;
};

export type AdjustmentEntry = { id: string; account: string; debit: number; credit: number; reason: string };

export type AllocationEvent = RecordEnvelope & {
  envelopeId: string;
  programmeId?: string;
  eventType: "TRANCHE" | "AMENDMENT" | "TRANSFER" | "REVERSAL" | "CLOSE_OUT";
  amount: number;
  currency: string;
  effectiveDate: string;
  decisionAuthority: string;
  evidenceVersionIds: string[];
  adjustmentEntries: AdjustmentEntry[];
  blockingQaIssueIds: string[];
  submittedBy?: string;
  approvedBy?: string;
};

export type BudgetCycle = RecordEnvelope & {
  reportingYear: number;
  opensAt: string;
  dueAt: string;
  requiresGmApproval: boolean;
  costCategoryVersion: string;
  policyVersion: string;
};

export type AnnualWorkPlanLine = {
  id: string;
  activity: string;
  costCategory: string;
  sgpAmount: number;
  cofinancingAmount: number;
  priorApprovedAmount: number;
  actualAmount: number;
  explanation: string;
};

export type AnnualWorkPlan = RecordEnvelope & {
  cycleId: string;
  programmeId: string;
  planType: "ANNUAL" | "CLOSE_DOWN";
  lines: AnnualWorkPlanLine[];
  eligibilityDecision?: "ELIGIBLE" | "CONDITIONAL" | "INELIGIBLE";
  eligibilityRationale?: string;
  submittedBy?: string;
  clearedBy?: string;
  approvedBy?: string;
  blockingQaIssueIds: string[];
};

export type QaRule = {
  id: string;
  version: string;
  name: string;
  domain: string;
  severity: "INFO" | "WARNING" | "ERROR" | "BLOCKER";
  blockingStage: string;
  evaluationEvent: string;
  provenance: "legacy-exact" | "legacy-reconstructed" | "new-control";
  confirmationRequired: boolean;
  active: boolean;
};

export type QaIssue = RecordEnvelope & {
  ruleId: string;
  ruleVersion: string;
  entityType: string;
  entityId: string;
  severity: QaRule["severity"];
  evidence: Record<string, unknown>;
  assignee?: string;
  dueAt?: string;
  resolutionNote?: string;
  resolutionProposedBy?: string;
  closedBy?: string;
  waiver?: { reason: string; approvedBy: string; reviewAt: string };
};

export type TransitionComponent = {
  code: "COMMITMENT_RATE" | "EXPENDITURE_RATE" | "ACTIVE_PROJECT_COUNT" | "LATEST_COMPLETION_DATE";
  value: number | string | null;
  score: number | null;
  sourceSnapshotId: string;
};

export type TransitionAssessment = RecordEnvelope & {
  programmeId: string;
  ruleSetVersion: string;
  components: TransitionComponent[];
  calculatedScore?: number;
  recommendation?: string;
  regionalReviewNote?: string;
  finalDecision?: string;
  effectiveDate?: string;
  overrideReason?: string;
  sourceFreshnessConfirmed: boolean;
  regionalReviewedBy?: string;
  cpmtReviewedBy?: string;
  decisionBy?: string;
  approvedBy?: string;
  publishedBy?: string;
};

export type ReportingCountryReportOutputReference = {
  outputId: string;
  format: "docx" | "xlsx" | "pdf" | "json";
  checksum: string;
  generatedAt: string;
  templateSetVersion: string;
  sourceReportVersion: number;
};

/**
 * Immutable WF-008 evidence copied into WF-031 when a locked country report is
 * selected. The live operational record is re-resolved at every sign-off and
 * publication gate, so this stored manifest cannot mask a reopened, superseded
 * or otherwise changed source report.
 */
export type ReportingCountryReportSource = {
  kind: "LOCKED_COUNTRY_REPORT";
  countryReportId: string;
  countryReportCode: string;
  countryReportVersion: number;
  programmeId: string;
  cycleId: string;
  reportingYear: number;
  snapshotId: string;
  snapshotChecksum: string;
  outputManifestVersion: "sgp-amr-output-manifest-v1";
  outputs: ReportingCountryReportOutputReference[];
};

export type ReportingPeriod = RecordEnvelope & {
  title: string;
  periodStart: string;
  periodEnd: string;
  sourceSnapshotIds: string[];
  countryReportSources: ReportingCountryReportSource[];
  ruleVersions: string[];
  parameterVersion: string;
  blockingQaIssueIds: string[];
  reconciliationSignedOff: boolean;
  reconciliationSignOffBy?: string;
  publicationProjectionApproved: boolean;
  publicationApprovalBy?: string;
  publishedBy?: string;
  publishedAt?: string;
};

export type ProjectionScenario = RecordEnvelope & {
  reportingPeriodId: string;
  name: string;
  assumptionsVersion: string;
  assumptions: Record<string, number | string>;
  yearlyOutputs: Array<{ year: number; commitments: number; expenditure: number }>;
};

export type SavedView = RecordEnvelope & {
  ownerRole: Role;
  viewType: string;
  name: string;
  filters: Record<string, string | string[]>;
  columns: string[];
  sharedWithRole?: Role;
};

export type GmsAuditEvent = {
  id: string;
  actor: string;
  actorRole: Role;
  collection: GmsCollection;
  recordId: string;
  fromStatus: string;
  toStatus: string;
  reason: string;
  correlationId: string;
  at: string;
};

export type GmsState = {
  schemaVersion: typeof GMS_SCHEMA_VERSION;
  packageVersion: string;
  sourceContracts: SourceContract[];
  fundingEnvelopes: FundingEnvelope[];
  allocationEvents: AllocationEvent[];
  importRuns: ImportRun[];
  budgetCycles: BudgetCycle[];
  annualWorkPlans: AnnualWorkPlan[];
  qaRules: QaRule[];
  qaIssues: QaIssue[];
  transitionAssessments: TransitionAssessment[];
  reportingPeriods: ReportingPeriod[];
  projectionScenarios: ProjectionScenario[];
  savedViews: SavedView[];
  auditEvents: GmsAuditEvent[];
  idempotency: Record<string, { recordId: string; status: string; at: string }>;
};

export type GmsRecord = GmsState[GmsCollection][number];

const FIXTURE_TIME = "2026-08-22T09:00:00.000Z";
const scope: RecordScope = { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" };

function envelope(id: string, code: string, status: string, recordScope: RecordScope = scope): RecordEnvelope {
  return {
    id, code, status, scope: recordScope, version: 1,
    createdAt: FIXTURE_TIME, createdBy: "gms-package-integration", updatedAt: FIXTURE_TIME, updatedBy: "gms-package-integration",
    source: { system: "SGP operational workbook requirements", recordId: code, observedAt: FIXTURE_TIME, authority: "verified-copy" }
  };
}

function financeRows(): ImportRow[] {
  return [
    { id: "RAW-001", sourceTransactionId: "VCH-1001", sourceLineId: "DIST-001", purchaseOrderNumber: "PO-2026-0014", purchaseOrderLine: "10", invoiceReference: "INV-KEN-1042", supplierReference: "SUP-CCN-001", engagementReference: "ENG-KEN-OP8-014", projectId: "KEN-GRT-014", postingDate: "2026-07-31", currency: "USD", amount: 24000, amountUsd: 24000, expenditureType: "GRANT_DELIVERY", outcome: "ACCEPTED", fingerprint: "sha256:raw-001", evidence: ["Exact project reference"] },
    { id: "RAW-002", sourceTransactionId: "VCH-1002", sourceLineId: "DIST-002", purchaseOrderNumber: "PO-2026-0014", purchaseOrderLine: "20", invoiceReference: "INV-KEN-1043", supplierReference: "SUP-UNDP-FEE", engagementReference: "ENG-KEN-OP8-014", postingDate: "2026-07-31", currency: "USD", amount: 1800, amountUsd: 1800, expenditureType: "MANAGEMENT_FEE", outcome: "ACCEPTED", fingerprint: "sha256:raw-002", evidence: ["Approved account mapping v1.1"] },
    { id: "RAW-003", sourceTransactionId: "VCH-1003", sourceLineId: "DIST-003", purchaseOrderNumber: "PO-2026-0014", purchaseOrderLine: "10", invoiceReference: "CR-KEN-1042", supplierReference: "SUP-CCN-001", engagementReference: "ENG-KEN-OP8-014", reversalOfSourceLineId: "DIST-001", postingDate: "2026-07-31", currency: "USD", amount: -500, amountUsd: -500, expenditureType: "GRANT_DELIVERY", outcome: "QUARANTINED", fingerprint: "sha256:raw-003", evidence: ["Credit requires original transaction linkage"] },
    { id: "RAW-004", sourceTransactionId: "VCH-1001", sourceLineId: "DIST-001", purchaseOrderNumber: "PO-2026-0014", purchaseOrderLine: "10", invoiceReference: "INV-KEN-1042", supplierReference: "SUP-CCN-001", engagementReference: "ENG-KEN-OP8-014", projectId: "KEN-GRT-014", postingDate: "2026-07-31", currency: "USD", amount: 24000, amountUsd: 24000, expenditureType: "GRANT_DELIVERY", outcome: "DUPLICATE", fingerprint: "sha256:raw-001", evidence: ["Exact duplicate retained for disposition"] },
    { id: "RAW-005", sourceTransactionId: "VCH-1004", sourceLineId: "DIST-004", invoiceReference: "INV-EXCLUDED-009", supplierReference: "SUP-ADMIN-001", postingDate: "2026-07-31", currency: "USD", amount: 700, amountUsd: 700, expenditureType: "EXCLUDED", outcome: "IGNORED", fingerprint: "sha256:raw-005", evidence: ["Approved exclusion mapping v1.1"] }
  ];
}

export function initialGmsState(): GmsState {
  const rows = financeRows();
  return {
    schemaVersion: GMS_SCHEMA_VERSION,
    packageVersion: GMS_PACKAGE_VERSION,
    sourceContracts: [{
      code: "ONEUNOPS_EXP", name: "oneUNOPS expenditure extract", version: "1.1.0", ownerRole: "Finance administrator",
      freshnessSlaHours: 30, publicationCritical: true,
      requiredSnapshotMetadata: ["queryJobId", "extractedAt", "filtersAndParameters", "schemaVersion", "sourceRowCount", "sourceAmount", "currencyBasis"],
      requiredFields: ["sourceTransactionId", "sourceLineId", "postingDate", "currency", "amount", "expenditureType"]
    }],
    fundingEnvelopes: [{
      ...envelope("ENV-KEN-OP8-CORE", "KEN-OP8-CORE", "ACTIVE"), programmeId: "PRG-KEN-OP8", operationalPhase: "OP8",
      fundingSource: "CORE", currency: "USD", ceiling: 500000, unallocated: false
    }, {
      ...envelope("ENV-OP8-GLOBAL", "OP8-GLOBAL-UNALLOCATED", "ACTIVE", { agencyId: "UNDP", recordIds: ["PRG-KEN-OP8"] }), operationalPhase: "OP8",
      fundingSource: "CORE", currency: "USD", ceiling: 250000, unallocated: true
    }],
    allocationEvents: [{
      ...envelope("ALL-KEN-2026-01", "KEN-OP8-TRANCHE-01", "DRAFT"), envelopeId: "ENV-KEN-OP8-CORE", programmeId: "PRG-KEN-OP8",
      eventType: "TRANCHE", amount: 125000, currency: "USD", effectiveDate: "2026-09-01", decisionAuthority: "CPMT allocation decision",
      evidenceVersionIds: ["DV-KEN-CPS-002"], adjustmentEntries: [], blockingQaIssueIds: [], submittedBy: "cpmt.preparer.local"
    }, {
      ...envelope("ALL-GLOBAL-REC-01", "GLOBAL-RECODING-01", "DRAFT", { agencyId: "UNDP", recordIds: ["PRG-KEN-OP8"] }), envelopeId: "ENV-OP8-GLOBAL",
      eventType: "TRANSFER", amount: 15000, currency: "USD", effectiveDate: "2026-09-01", decisionAuthority: "CPMT recoding register",
      evidenceVersionIds: ["DV-KEN-CPS-002"], blockingQaIssueIds: [], submittedBy: "cpmt.preparer.local", adjustmentEntries: [
        { id: "ADJ-01-D", account: "ENV-OP8-GLOBAL", debit: 15000, credit: 0, reason: "Transfer to country envelope" },
        { id: "ADJ-01-C", account: "ENV-KEN-OP8-CORE", debit: 0, credit: 15000, reason: "Transfer from global envelope" }
      ]
    }],
    importRuns: [{
      ...envelope("IMP-ONEUNOPS-2026-08", "ONEUNOPS-EXP-2026-08", "RECEIVED"), sourceContractCode: "ONEUNOPS_EXP", contractVersion: "1.1.0",
      snapshot: { checksumSha256: "sha256:synthetic-oneunops-2026-08", queryJobId: "JOB-SYNTHETIC-2026-08", extractedAt: FIXTURE_TIME, filtersAndParameters: "SGP operational scope; through 2026-07-31", schemaVersion: "1.1.0", sourceRowCount: rows.length, sourceAmount: rows.reduce((total, row) => total + row.amount, 0), minTransactionDate: "2026-07-31", maxTransactionDate: "2026-07-31", currencyBasis: "USD per row" },
      rows, validationIssues: [], submittedBy: "finance.preparer.local"
    }],
    budgetCycles: [{
      ...envelope("BUD-CYCLE-2027", "COB-AWP-2027", "OPEN", { agencyId: "UNDP" }), reportingYear: 2027,
      opensAt: "2026-08-01T00:00:00.000Z", dueAt: "2026-10-15T23:59:59.000Z", requiresGmApproval: true,
      costCategoryVersion: "SGP-COST-2027.1", policyVersion: "COB-POLICY-2027.1"
    }],
    annualWorkPlans: [{
      ...envelope("AWP-KEN-2027", "KEN-AWP-2027", "DRAFT"), cycleId: "BUD-CYCLE-2027", programmeId: "PRG-KEN-OP8", planType: "ANNUAL",
      lines: [
        { id: "AWPL-01", activity: "Country programme coordination", costCategory: "PERSONNEL", sgpAmount: 32000, cofinancingAmount: 8000, priorApprovedAmount: 30000, actualAmount: 29500, explanation: "OP8 coordination and safeguards support." },
        { id: "AWPL-02", activity: "Monitoring and learning visits", costCategory: "TRAVEL_ME", sgpAmount: 18000, cofinancingAmount: 5000, priorApprovedAmount: 15000, actualAmount: 14200, explanation: "Expanded evidence and learning coverage." }
      ], blockingQaIssueIds: []
    }],
    qaRules: [{ id: "QA-FIN-017", version: "1.1.0", name: "Stable financial line identity", domain: "Finance", severity: "BLOCKER", blockingStage: "IMPORT_APPLY", evaluationEvent: "import_validate", provenance: "new-control", confirmationRequired: false, active: true },
      { id: "QA-ALL-006", version: "1.1.0", name: "Balanced recoding", domain: "Allocation", severity: "BLOCKER", blockingStage: "ALLOCATION_APPROVAL", evaluationEvent: "transition", provenance: "new-control", confirmationRequired: false, active: true },
      { id: "QA-TRN-001", version: "1.1.0", name: "Transition inputs complete", domain: "Transition", severity: "BLOCKER", blockingStage: "ASSESSMENT_CALCULATION", evaluationEvent: "calculate", provenance: "legacy-reconstructed", confirmationRequired: true, active: false }],
    qaIssues: [{
      ...envelope("QAI-IMP-RAW-003", "QA-FIN-CREDIT-001", "OPEN"), ruleId: "QA-FIN-017", ruleVersion: "1.1.0", entityType: "import_row", entityId: "RAW-003", severity: "ERROR",
      evidence: { amount: -500, issue: "Credit/reversal lacks original transaction link" }, dueAt: "2026-08-29T17:00:00.000Z"
    }],
    transitionAssessments: [{
      ...envelope("TRN-KEN-2026", "KEN-TRANSITION-2026", "DRAFT"), programmeId: "PRG-KEN-OP8", ruleSetVersion: "LEGACY-CANDIDATE-1.1",
      sourceFreshnessConfirmed: true, components: [
        { code: "COMMITMENT_RATE", value: 0.82, score: 3, sourceSnapshotId: "IMP-ONEUNOPS-2026-08" },
        { code: "EXPENDITURE_RATE", value: 0.69, score: 2, sourceSnapshotId: "IMP-ONEUNOPS-2026-08" },
        { code: "ACTIVE_PROJECT_COUNT", value: 46, score: 2, sourceSnapshotId: "IMP-ONEUNOPS-2026-08" },
        { code: "LATEST_COMPLETION_DATE", value: "2028-12-31", score: 2, sourceSnapshotId: "IMP-ONEUNOPS-2026-08" }
      ]
    }],
    reportingPeriods: [{
      ...envelope("RPT-PERIOD-2026-Q3", "2026-Q3-WORKING", "WORKING", { agencyId: "UNDP", recordIds: ["PRG-KEN-OP8"] }), title: "2026 Q3 working portfolio period",
      periodStart: "2026-07-01", periodEnd: "2026-09-30", sourceSnapshotIds: ["IMP-ONEUNOPS-2026-08"], countryReportSources: [], ruleVersions: ["QA-FIN-017@1.1.0"],
      parameterVersion: "REPORT-PARAMS-2026.3", blockingQaIssueIds: ["QAI-IMP-RAW-003"], reconciliationSignedOff: true,
      reconciliationSignOffBy: "finance.reconciler.local", publicationProjectionApproved: true, publicationApprovalBy: "programme.publisher.local"
    }],
    projectionScenarios: [{
      ...envelope("SCN-2026-BASE", "2026-BASE", "DRAFT", { agencyId: "UNDP", recordIds: ["PRG-KEN-OP8"] }), reportingPeriodId: "RPT-PERIOD-2026-Q3", name: "Base scenario",
      assumptionsVersion: "PROJECTION-ASSUMPTIONS-1", assumptions: { commitmentGrowth: 0.08, expenditureConversion: 0.74 },
      yearlyOutputs: [{ year: 2026, commitments: 125000, expenditure: 92500 }, { year: 2027, commitments: 150000, expenditure: 118000 }]
    }],
    savedViews: [], auditEvents: [], idempotency: {}
  };
}

export function migrateGmsState(value: unknown): GmsState {
  const seeded = initialGmsState();
  if (!value || typeof value !== "object") return seeded;
  const candidate = value as Partial<GmsState>;
  const records = <K extends keyof GmsState>(key: K): GmsState[K] => Array.isArray(candidate[key]) ? candidate[key] as GmsState[K] : seeded[key];
  return {
    schemaVersion: GMS_SCHEMA_VERSION,
    packageVersion: typeof candidate.packageVersion === "string" ? candidate.packageVersion : seeded.packageVersion,
    sourceContracts: records("sourceContracts"), fundingEnvelopes: records("fundingEnvelopes"), allocationEvents: records("allocationEvents"),
    importRuns: records("importRuns"), budgetCycles: records("budgetCycles"), annualWorkPlans: records("annualWorkPlans"), qaRules: records("qaRules"),
    qaIssues: records("qaIssues"), transitionAssessments: records("transitionAssessments"), reportingPeriods: records("reportingPeriods").map((period) => ({
      ...period,
      countryReportSources: Array.isArray(period.countryReportSources) ? period.countryReportSources : []
    })),
    projectionScenarios: records("projectionScenarios"), savedViews: records("savedViews"), auditEvents: records("auditEvents"),
    idempotency: candidate.idempotency && typeof candidate.idempotency === "object" ? candidate.idempotency : {}
  };
}

export function importRunControls(run: ImportRun) {
  const rows = Object.fromEntries((["ACCEPTED", "QUARANTINED", "DUPLICATE", "IGNORED"] as const).map((outcome) => [outcome, run.rows.filter((row) => row.outcome === outcome).length])) as Record<GmsDisposition, number>;
  const amounts = Object.fromEntries((["ACCEPTED", "QUARANTINED", "DUPLICATE", "IGNORED"] as const).map((outcome) => [outcome, run.rows.filter((row) => row.outcome === outcome).reduce((total, row) => total + row.amount, 0)])) as Record<GmsDisposition, number>;
  return {
    sourceRows: run.snapshot.sourceRowCount, accountedRows: Object.values(rows).reduce((total, value) => total + value, 0), rows,
    sourceAmount: run.snapshot.sourceAmount, accountedAmount: Object.values(amounts).reduce((total, value) => total + value, 0), amounts
  };
}

export function importRunValidationIssues(run: ImportRun, contract?: SourceContract) {
  const issues: string[] = [];
  if (!contract || contract.code !== run.sourceContractCode || contract.version !== run.contractVersion) issues.push("The selected source contract and version are not active.");
  for (const field of contract?.requiredSnapshotMetadata || []) {
    if (!(run.snapshot as unknown as Record<string, unknown>)[field]) issues.push(`Query manifest field ${field} is required.`);
  }
  const controls = importRunControls(run);
  if (controls.sourceRows !== controls.accountedRows) issues.push("Source and disposition row counts do not reconcile.");
  if (Math.abs(controls.sourceAmount - controls.accountedAmount) > 0.005) issues.push("Source and disposition signed amounts do not reconcile.");
  const duplicateFingerprints = new Set(run.rows.filter((row, index, all) => all.findIndex((candidate) => candidate.fingerprint === row.fingerprint) !== index).map((row) => row.fingerprint));
  for (const row of run.rows) {
    if (!row.sourceTransactionId || !row.sourceLineId) issues.push(`${row.id} does not have a stable transaction and distribution-line identity.`);
    if (!row.postingDate || !row.currency) issues.push(`${row.id} does not have posting date and currency basis.`);
    if (row.expenditureType === "UNKNOWN" && row.outcome === "ACCEPTED") issues.push(`${row.id} has Unknown expenditure classification but is marked Accepted.`);
    if (duplicateFingerprints.has(row.fingerprint) && row.outcome === "ACCEPTED" && run.rows.filter((candidate) => candidate.fingerprint === row.fingerprint && candidate.outcome === "ACCEPTED").length > 1) issues.push(`${row.id} is an unresolved duplicate in Accepted rows.`);
  }
  return [...new Set(issues)];
}

export function balancedAdjustment(event: AllocationEvent) {
  if (!event.adjustmentEntries.length) return !["TRANSFER", "REVERSAL"].includes(event.eventType);
  const debit = event.adjustmentEntries.reduce((total, entry) => total + entry.debit, 0);
  const credit = event.adjustmentEntries.reduce((total, entry) => total + entry.credit, 0);
  return Math.abs(debit - credit) < 0.005;
}

export function annualWorkPlanTotals(plan: AnnualWorkPlan) {
  const sgp = plan.lines.reduce((total, line) => total + line.sgpAmount, 0);
  const cofinancing = plan.lines.reduce((total, line) => total + line.cofinancingAmount, 0);
  const prior = plan.lines.reduce((total, line) => total + line.priorApprovedAmount, 0);
  const actual = plan.lines.reduce((total, line) => total + line.actualAmount, 0);
  return { sgp, cofinancing, total: sgp + cofinancing, prior, actual, variance: sgp - actual };
}

export type GmsCreateInput = {
  collection: Exclude<GmsCollection, "projectionScenarios">;
  role: Role;
  actor: string;
  reason: string;
  correlationId: string;
  values: Record<string, unknown>;
};

export type GmsUpdateInput = {
  collection: Exclude<GmsCollection, "projectionScenarios">;
  id: string;
  expectedVersion: number;
  role: Role;
  actor: string;
  reason: string;
  correlationId: string;
  values: Record<string, unknown>;
};

const INITIAL_GMS_STATUS: Record<GmsCreateInput["collection"], string> = {
  allocationEvents: "DRAFT",
  importRuns: "RECEIVED",
  annualWorkPlans: "DRAFT",
  qaIssues: "OPEN",
  transitionAssessments: "DRAFT",
  reportingPeriods: "WORKING"
};

const GMS_ID_PREFIX: Record<GmsCreateInput["collection"], string> = {
  allocationEvents: "ALL",
  importRuns: "IMP",
  annualWorkPlans: "AWP",
  qaIssues: "QAI",
  transitionAssessments: "TRN",
  reportingPeriods: "RPT"
};

function objectValue(value: unknown, label: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} is required.`);
  return value as Record<string, unknown>;
}

function requiredString(value: unknown, label: string) {
  const result = typeof value === "string" ? value.trim() : "";
  if (!result) throw new Error(`${label} is required.`);
  return result;
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function finiteNumber(value: unknown, label: string) {
  const result = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(result)) throw new Error(`${label} must be a number.`);
  return result;
}

function stringList(value: unknown, label: string, required = false) {
  if (!Array.isArray(value)) throw new Error(`${label} must be supplied as a list.`);
  const result = [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
  if (required && !result.length) throw new Error(`${label} requires at least one value.`);
  return result;
}

function objectList(value: unknown, label: string) {
  if (!Array.isArray(value)) throw new Error(`${label} must be supplied as a list.`);
  return value.map((item, index) => objectValue(item, `${label} row ${index + 1}`));
}

function isoDate(value: unknown, label: string) {
  const result = requiredString(value, label);
  if (!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(result) || Number.isNaN(new Date(result).getTime())) throw new Error(`${label} must be a valid date.`);
  return result;
}

function explicitLocalIdentity(value: unknown, label: string, actor: string) {
  const result = requiredString(value, label);
  if (!/^[A-Za-z0-9][A-Za-z0-9._@-]{2,127}$/.test(result)) throw new Error(`${label} must be a stable account identifier.`);
  if (result === actor) throw new Error(`${label} must identify a person different from the current approving account.`);
  return result;
}

function documentVersionExists(operations: OperationalState, id: string) {
  return operations.documents.some((document) => document.versions.some((version) => version.id === id));
}

function gmsEntityExists(state: GmsState, operations: OperationalState, id: string) {
  const operationalCollections = [
    operations.programmes, operations.calls, operations.organizations, operations.organizationRelationships, operations.people,
    operations.appointments, operations.delegations, operations.committees, operations.memberships, operations.conflictDeclarations,
    operations.reportingCycles, operations.countryReports, operations.corrections, operations.documents, operations.templates, operations.recordLinks
  ];
  const gmsCollections = [state.fundingEnvelopes, state.allocationEvents, state.importRuns, state.budgetCycles, state.annualWorkPlans, state.qaIssues, state.transitionAssessments, state.reportingPeriods, state.projectionScenarios];
  return [...operationalCollections, ...gmsCollections].some((records) => records.some((record) => record.id === id));
}

function authorizedProgrammeScope(operations: OperationalState, role: Role, programmeIdValue: unknown): RecordScope {
  const programmeId = requiredString(programmeIdValue, "Country programme");
  const programme = operations.programmes.find((item) => item.id === programmeId);
  if (!programme) throw new Error("The selected country programme does not exist.");
  const context = authorizationContextForState(operations, role);
  const record = { id: programme.id, scope: { countryCode: programme.countryCode, programmeId: programme.id, agencyId: programme.agencyId } };
  if (!hasEffectiveAppointment(context) || !scopeAllows(context, record)) throw new Error("The selected country programme is outside the active appointment.");
  return record.scope;
}

const REQUIRED_AMR_OUTPUT_FORMATS = ["docx", "xlsx", "pdf", "json"] as const;

function reportingYears(periodStart: string, periodEnd: string) {
  const first = Number(periodStart.slice(0, 4));
  const last = Number(periodEnd.slice(0, 4));
  if (!Number.isInteger(first) || !Number.isInteger(last) || last < first) return [];
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

function reportingPeriodProgrammeIds(period: Pick<ReportingPeriod, "scope">, operations: OperationalState) {
  const known = new Set(operations.programmes.map((programme) => programme.id));
  return [...new Set([
    ...(period.scope.programmeId ? [period.scope.programmeId] : []),
    ...(period.scope.recordIds || []).filter((id) => known.has(id))
  ])];
}

function selectedCountryReportIds(value: unknown) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error("Locked country reports must be supplied as a list.");
  const ids = value.map((item, index) => {
    if (typeof item === "string") return requiredString(item, `Locked country report ${index + 1}`);
    const source = objectValue(item, `Locked country report ${index + 1}`);
    return requiredString(source.countryReportId, `Locked country report ${index + 1}`);
  });
  if (new Set(ids).size !== ids.length) throw new Error("A locked country report can be selected only once per official period.");
  return ids;
}

function countryReportSourceReference(
  operations: OperationalState,
  countryReportId: string,
  periodStart: string,
  periodEnd: string,
  programmeIds: string[]
): ReportingCountryReportSource {
  const report = operations.countryReports.find((item) => item.id === countryReportId);
  if (!report) throw new Error(`${countryReportId} is missing from the country-report register.`);
  if (!programmeIds.includes(report.programmeId)) throw new Error(`${report.code} is outside the official period programme scope.`);
  if (report.status !== "Locked") throw new Error(`${report.code} must be Locked before its AMR output manifest can enter official reporting.`);
  if (!report.snapshot?.id || !report.snapshot.sourceChecksum?.trim()) throw new Error(`${report.code} does not have a checksummed frozen AMR snapshot.`);
  const cycle = operations.reportingCycles.find((item) => item.id === report.cycleId);
  if (!cycle || cycle.periodStart > periodStart || cycle.periodEnd < periodEnd || report.reportingYear !== Number(periodEnd.slice(0, 4))) {
    throw new Error(`${report.code} does not cover ${periodStart} through ${periodEnd}.`);
  }
  const outputs = report.outputVersions.filter((output) => output.snapshotId === report.snapshot!.id);
  const outputFormats = new Set(outputs.map((output) => output.format));
  const missingFormats = REQUIRED_AMR_OUTPUT_FORMATS.filter((format) => !outputFormats.has(format));
  if (missingFormats.length) throw new Error(`${report.code} is missing checksummed ${missingFormats.join(", ").toUpperCase()} output manifest entries.`);
  if (outputs.some((output) => !output.id || !output.generatedAt || !output.templateSetVersion || !output.checksum?.startsWith("sha256:"))) {
    throw new Error(`${report.code} contains an AMR output without complete checksum, template and generation lineage.`);
  }
  return {
    kind: "LOCKED_COUNTRY_REPORT",
    countryReportId: report.id,
    countryReportCode: report.code,
    countryReportVersion: report.version,
    programmeId: report.programmeId,
    cycleId: report.cycleId,
    reportingYear: report.reportingYear,
    snapshotId: report.snapshot.id,
    snapshotChecksum: report.snapshot.sourceChecksum,
    outputManifestVersion: "sgp-amr-output-manifest-v1",
    outputs: outputs
      .map((output) => ({
        outputId: output.id,
        format: output.format,
        checksum: output.checksum,
        generatedAt: output.generatedAt,
        templateSetVersion: output.templateSetVersion,
        sourceReportVersion: output.sourceReportVersion || report.version
      }))
      .sort((left, right) => left.format.localeCompare(right.format))
  };
}

function buildCountryReportSources(
  operations: OperationalState,
  value: unknown,
  periodStart: string,
  periodEnd: string,
  programmeIds: string[]
) {
  return selectedCountryReportIds(value).map((id) => countryReportSourceReference(operations, id, periodStart, periodEnd, programmeIds));
}

/** Revalidates stored WF-008 lineage against the live operational register. */
export function reportingPeriodCountryReportSourceIssues(period: ReportingPeriod, operations: OperationalState) {
  const issues: string[] = [];
  const programmeIds = reportingPeriodProgrammeIds(period, operations);
  const years = reportingYears(period.periodStart, period.periodEnd);
  if (!programmeIds.length) issues.push("The official period has no country programme in scope.");
  if (!period.countryReportSources.length) issues.push("At least one locked, checksummed country AMR output manifest is required.");
  const coverage = new Map<string, number>();
  for (const source of period.countryReportSources) {
    try {
      const live = countryReportSourceReference(operations, source.countryReportId, period.periodStart, period.periodEnd, programmeIds);
      const storedSignature = JSON.stringify(source);
      const liveSignature = JSON.stringify(live);
      if (storedSignature !== liveSignature) issues.push(`${source.countryReportCode || source.countryReportId} lineage no longer matches the locked operational source.`);
      const key = `${live.programmeId}:${live.reportingYear}`;
      coverage.set(key, (coverage.get(key) || 0) + 1);
    } catch (error) {
      issues.push(error instanceof Error ? error.message : `${source.countryReportId} cannot be verified.`);
    }
  }
  for (const programmeId of programmeIds) {
    for (const year of years) {
      const count = coverage.get(`${programmeId}:${year}`) || 0;
      if (count === 0) issues.push(`${programmeId} has no locked AMR output manifest covering ${year}.`);
      if (count > 1) issues.push(`${programmeId} has more than one AMR output manifest covering ${year}.`);
    }
  }
  return [...new Set(issues)];
}

function assertMutationAuthority(operations: OperationalState, role: Role, collection: GmsCreateInput["collection"], action: "create" | "edit") {
  const context = authorizationContextForState(operations, role);
  if (!hasEffectiveAppointment(context)) throw new Error("A current approved appointment is required.");
  const allowed = action === "create" ? gmsRoleCanCreate(role, collection) : gmsRoleCanEdit(role, collection, "DRAFT");
  if (!allowed) throw new Error(`The active role cannot ${action} records in this workspace.`);
}

function buildImportRows(value: unknown): ImportRow[] {
  const rows = objectList(value, "Source rows").map((row, index): ImportRow => ({
    id: requiredString(row.id || `ROW-${index + 1}`, `Source row ${index + 1} ID`),
    sourceTransactionId: requiredString(row.sourceTransactionId, `Source row ${index + 1} transaction ID`),
    sourceLineId: requiredString(row.sourceLineId, `Source row ${index + 1} line ID`),
    purchaseOrderNumber: optionalString(row.purchaseOrderNumber), purchaseOrderLine: optionalString(row.purchaseOrderLine),
    invoiceReference: optionalString(row.invoiceReference), supplierReference: optionalString(row.supplierReference), engagementReference: optionalString(row.engagementReference),
    reversalOfSourceLineId: optionalString(row.reversalOfSourceLineId), projectId: optionalString(row.projectId),
    postingDate: isoDate(row.postingDate, `Source row ${index + 1} posting date`), currency: requiredString(row.currency, `Source row ${index + 1} currency`).toUpperCase(),
    amount: finiteNumber(row.amount, `Source row ${index + 1} amount`), amountUsd: row.amountUsd === undefined || row.amountUsd === "" ? undefined : finiteNumber(row.amountUsd, `Source row ${index + 1} USD amount`),
    expenditureType: requiredString(row.expenditureType, `Source row ${index + 1} expenditure type`) as ExpenditureType,
    outcome: requiredString(row.outcome, `Source row ${index + 1} disposition`) as GmsDisposition,
    fingerprint: requiredString(row.fingerprint, `Source row ${index + 1} fingerprint`), evidence: stringList(row.evidence || [], `Source row ${index + 1} evidence`)
  }));
  if (!rows.length) throw new Error("At least one immutable source row is required.");
  const expenditureTypes: ExpenditureType[] = ["GRANT_DELIVERY", "MANAGEMENT_FEE", "OTHER_IN_SCOPE", "EXCLUDED", "UNKNOWN"];
  const dispositions: GmsDisposition[] = ["ACCEPTED", "QUARANTINED", "DUPLICATE", "IGNORED"];
  if (rows.some((row) => !expenditureTypes.includes(row.expenditureType))) throw new Error("Every source row requires a valid expenditure classification.");
  if (rows.some((row) => !dispositions.includes(row.outcome))) throw new Error("Every source row requires a valid disposition.");
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new Error("Source row IDs must be unique within the import run.");
  return rows;
}

function buildPlanLines(value: unknown): AnnualWorkPlanLine[] {
  const lines = objectList(value, "Budget lines").map((line, index): AnnualWorkPlanLine => ({
    id: requiredString(line.id || `LINE-${index + 1}`, `Budget line ${index + 1} ID`),
    activity: requiredString(line.activity, `Budget line ${index + 1} activity`),
    costCategory: requiredString(line.costCategory, `Budget line ${index + 1} cost category`),
    sgpAmount: finiteNumber(line.sgpAmount, `Budget line ${index + 1} SGP amount`),
    cofinancingAmount: finiteNumber(line.cofinancingAmount, `Budget line ${index + 1} co-financing amount`),
    priorApprovedAmount: finiteNumber(line.priorApprovedAmount ?? 0, `Budget line ${index + 1} prior approved amount`),
    actualAmount: finiteNumber(line.actualAmount ?? 0, `Budget line ${index + 1} actual amount`),
    explanation: requiredString(line.explanation, `Budget line ${index + 1} explanation`)
  }));
  if (!lines.length) throw new Error("At least one complete budget line is required.");
  if (new Set(lines.map((line) => line.id)).size !== lines.length) throw new Error("Budget line IDs must be unique within the plan.");
  if (lines.some((line) => [line.sgpAmount, line.cofinancingAmount, line.priorApprovedAmount, line.actualAmount].some((amount) => amount < 0))) throw new Error("Budget amounts cannot be negative.");
  return lines;
}

function buildTransitionComponents(value: unknown): TransitionComponent[] {
  const components = objectList(value, "Assessment components").map((component, index): TransitionComponent => ({
    code: requiredString(component.code, `Assessment component ${index + 1} code`) as TransitionComponent["code"],
    value: component.value === null || component.value === "" ? null : typeof component.value === "number" ? component.value : String(component.value),
    score: component.score === null || component.score === "" || component.score === undefined ? null : finiteNumber(component.score, `Assessment component ${index + 1} score`),
    sourceSnapshotId: requiredString(component.sourceSnapshotId, `Assessment component ${index + 1} source snapshot`)
  }));
  const requiredCodes: TransitionComponent["code"][] = ["COMMITMENT_RATE", "EXPENDITURE_RATE", "ACTIVE_PROJECT_COUNT", "LATEST_COMPLETION_DATE"];
  if (components.length !== requiredCodes.length || requiredCodes.some((code) => components.filter((item) => item.code === code).length !== 1)) throw new Error("The assessment requires one component for each controlled readiness measure.");
  if (components.some((item) => item.score !== null && (item.score < 0 || item.score > 3))) throw new Error("Assessment component scores must be between zero and three.");
  return components;
}

function recordEnvelopeForCreate(collection: GmsCreateInput["collection"], code: string, scope: RecordScope, input: GmsCreateInput): RecordEnvelope {
  const timestamp = new Date().toISOString();
  return {
    id: `${GMS_ID_PREFIX[collection]}-${crypto.randomUUID()}`,
    code, status: INITIAL_GMS_STATUS[collection], scope, version: 1,
    createdAt: timestamp, createdBy: input.actor, updatedAt: timestamp, updatedBy: input.actor,
    source: { system: "SGP integrated GMS workspace", recordId: code, observedAt: timestamp, authority: "working-copy" }
  };
}

function buildGmsRecord(state: GmsState, operations: OperationalState, input: GmsCreateInput): GmsRecord {
  const values = input.values;
  const code = requiredString(values.code, "Record code");
  if ((state[input.collection] as GmsRecord[]).some((item) => item.code.toLocaleLowerCase() === code.toLocaleLowerCase())) throw new Error("Record code already exists in this workspace.");

  if (input.collection === "allocationEvents") {
    const envelopeId = requiredString(values.envelopeId, "Funding envelope");
    const fundingEnvelope = state.fundingEnvelopes.find((item) => item.id === envelopeId);
    if (!fundingEnvelope) throw new Error("The selected funding envelope does not exist.");
    const context = authorizationContextForState(operations, input.role);
    if (!scopeAllows(context, fundingEnvelope)) throw new Error("The selected funding envelope is outside the active appointment.");
    const programmeId = optionalString(values.programmeId || fundingEnvelope.programmeId);
    const recordScope = programmeId ? authorizedProgrammeScope(operations, input.role, programmeId) : fundingEnvelope.scope;
    const eventType = requiredString(values.eventType, "Allocation event type") as AllocationEvent["eventType"];
    if (!["TRANCHE", "AMENDMENT", "TRANSFER", "REVERSAL", "CLOSE_OUT"].includes(eventType)) throw new Error("Allocation event type is not valid.");
    const evidenceVersionIds = stringList(values.evidenceVersionIds, "Authority evidence", true);
    if (evidenceVersionIds.some((id) => !documentVersionExists(operations, id))) throw new Error("Every authority evidence version must exist in the document register.");
    const adjustmentEntries = objectList(values.adjustmentEntries || [], "Adjustment entries").map((entry, index): AdjustmentEntry => ({
      id: requiredString(entry.id || `ADJ-${index + 1}`, `Adjustment entry ${index + 1} ID`), account: requiredString(entry.account, `Adjustment entry ${index + 1} account`),
      debit: finiteNumber(entry.debit ?? 0, `Adjustment entry ${index + 1} debit`), credit: finiteNumber(entry.credit ?? 0, `Adjustment entry ${index + 1} credit`), reason: requiredString(entry.reason, `Adjustment entry ${index + 1} reason`)
    }));
    const record: AllocationEvent = {
      ...recordEnvelopeForCreate(input.collection, code, recordScope, input), envelopeId, programmeId, eventType,
      amount: finiteNumber(values.amount, "Allocation amount"), currency: requiredString(values.currency, "Currency").toUpperCase(), effectiveDate: isoDate(values.effectiveDate, "Effective date"),
      decisionAuthority: requiredString(values.decisionAuthority, "Decision authority"), evidenceVersionIds, adjustmentEntries,
      blockingQaIssueIds: stringList(values.blockingQaIssueIds || [], "Blocking QA issues"),
      submittedBy: explicitLocalIdentity(values.submittedBy, "Preparer account ID", input.actor)
    };
    if (!record.amount || Math.abs(record.amount) > fundingEnvelope.ceiling) throw new Error("Allocation amount must be non-zero and within the funding envelope ceiling.");
    if (record.currency !== fundingEnvelope.currency) throw new Error("Allocation currency must match the selected funding envelope.");
    if (!balancedAdjustment(record)) throw new Error("Transfer and recoding entries must contain balanced debit and credit entries.");
    return record;
  }

  const programmeScope = authorizedProgrammeScope(operations, input.role, values.programmeId);

  if (input.collection === "importRuns") {
    const sourceContractCode = requiredString(values.sourceContractCode, "Source contract");
    const contract = state.sourceContracts.find((item) => item.code === sourceContractCode);
    if (!contract) throw new Error("The selected source contract does not exist.");
    const contractVersion = requiredString(values.contractVersion, "Contract version");
    if (contract.version !== contractVersion) throw new Error("The selected source contract version is not active.");
    const snapshot = objectValue(values.snapshot, "Immutable query manifest");
    const rows = buildImportRows(values.rows);
    const record: ImportRun = {
      ...recordEnvelopeForCreate(input.collection, code, programmeScope, input), sourceContractCode, contractVersion,
      snapshot: {
        checksumSha256: requiredString(snapshot.checksumSha256, "Snapshot checksum"), queryJobId: requiredString(snapshot.queryJobId, "Query job ID"),
        extractedAt: isoDate(snapshot.extractedAt, "Extracted at"), filtersAndParameters: requiredString(snapshot.filtersAndParameters, "Filters and parameters"),
        schemaVersion: requiredString(snapshot.schemaVersion, "Source schema version"), sourceRowCount: finiteNumber(snapshot.sourceRowCount, "Source row count"),
        sourceAmount: finiteNumber(snapshot.sourceAmount, "Source amount"), minTransactionDate: optionalString(snapshot.minTransactionDate), maxTransactionDate: optionalString(snapshot.maxTransactionDate),
        currencyBasis: requiredString(snapshot.currencyBasis, "Currency basis")
      },
      rows, validationIssues: [], submittedBy: explicitLocalIdentity(values.submittedBy, "Source preparer account ID", input.actor)
    };
    const issues = importRunValidationIssues(record, contract);
    if (issues.length) throw new Error(`Import source validation failed: ${issues.join(" ")}`);
    return record;
  }

  if (input.collection === "annualWorkPlans") {
    const cycleId = requiredString(values.cycleId, "Budget cycle");
    const cycle = state.budgetCycles.find((item) => item.id === cycleId);
    if (!cycle || cycle.status !== "OPEN") throw new Error("The selected budget cycle is not open.");
    if (cycle.scope.agencyId && cycle.scope.agencyId !== programmeScope.agencyId) throw new Error("The selected budget cycle is outside the country programme agency.");
    const planType = requiredString(values.planType, "Plan type") as AnnualWorkPlan["planType"];
    if (!["ANNUAL", "CLOSE_DOWN"].includes(planType)) throw new Error("Plan type is not valid.");
    const record: AnnualWorkPlan = {
      ...recordEnvelopeForCreate(input.collection, code, programmeScope, input), cycleId, programmeId: programmeScope.programmeId!, planType,
      lines: buildPlanLines(values.lines), blockingQaIssueIds: stringList(values.blockingQaIssueIds || [], "Blocking QA issues")
    };
    if (annualWorkPlanTotals(record).total <= 0) throw new Error("The annual work plan must request a positive total amount.");
    return record;
  }

  if (input.collection === "qaIssues") {
    const ruleId = requiredString(values.ruleId, "QA rule");
    const rule = state.qaRules.find((item) => item.id === ruleId && item.active);
    if (!rule) throw new Error("The selected QA rule is not active.");
    const ruleVersion = requiredString(values.ruleVersion, "QA rule version");
    if (rule.version !== ruleVersion) throw new Error("The selected QA rule version is not active.");
    const entityId = requiredString(values.entityId, "Affected record ID");
    if (!gmsEntityExists(state, operations, entityId)) throw new Error("The affected record does not exist in the governed system.");
    const evidence = objectValue(values.evidence, "Issue evidence");
    if (!Object.keys(evidence).length) throw new Error("Issue evidence must include at least one structured fact.");
    return {
      ...recordEnvelopeForCreate(input.collection, code, programmeScope, input), ruleId, ruleVersion,
      entityType: requiredString(values.entityType, "Affected record type"), entityId,
      severity: (optionalString(values.severity) || rule.severity) as QaIssue["severity"], evidence, dueAt: optionalString(values.dueAt)
    } as QaIssue;
  }

  if (input.collection === "transitionAssessments") {
    const components = buildTransitionComponents(values.components);
    if (components.some((component) => !state.importRuns.some((run) => run.id === component.sourceSnapshotId))) throw new Error("Every assessment component must reference an existing import snapshot.");
    return {
      ...recordEnvelopeForCreate(input.collection, code, programmeScope, input), programmeId: programmeScope.programmeId!,
      ruleSetVersion: requiredString(values.ruleSetVersion, "Rule-set version"), components,
      sourceFreshnessConfirmed: values.sourceFreshnessConfirmed === true
    } as TransitionAssessment;
  }

  const sourceSnapshotIds = stringList(values.sourceSnapshotIds, "Source snapshots", true);
  if (sourceSnapshotIds.some((id) => !state.importRuns.some((run) => run.id === id))) throw new Error("Every reporting source snapshot must exist.");
  const periodStart = isoDate(values.periodStart, "Period start");
  const periodEnd = isoDate(values.periodEnd, "Period end");
  if (periodEnd < periodStart) throw new Error("Reporting period end must be on or after its start date.");
  if (periodStart.slice(0, 4) !== periodEnd.slice(0, 4)) throw new Error("An official reporting period must remain within one reporting year.");
  const countryReportSources = buildCountryReportSources(
    operations,
    values.countryReportSources || [],
    periodStart,
    periodEnd,
    [programmeScope.programmeId!]
  );
  const reconciliationSignedOff = values.reconciliationSignedOff === true;
  const publicationProjectionApproved = values.publicationProjectionApproved === true;
  const reconciliationSignOffBy = reconciliationSignedOff ? explicitLocalIdentity(values.reconciliationSignOffBy, "Reconciliation sign-off account ID", input.actor) : optionalString(values.reconciliationSignOffBy);
  const publicationApprovalBy = publicationProjectionApproved ? explicitLocalIdentity(values.publicationApprovalBy, "Publication approval account ID", input.actor) : optionalString(values.publicationApprovalBy);
  if (reconciliationSignOffBy && publicationApprovalBy && reconciliationSignOffBy === publicationApprovalBy) throw new Error("Reconciliation sign-off and publication approval require different accountable identities.");
  return {
    ...recordEnvelopeForCreate(input.collection, code, { ...programmeScope, recordIds: [programmeScope.programmeId!] }, input),
    title: requiredString(values.title, "Reporting period title"), periodStart, periodEnd, sourceSnapshotIds, countryReportSources,
    ruleVersions: stringList(values.ruleVersions, "Rule versions", true), parameterVersion: requiredString(values.parameterVersion, "Parameter version"),
    blockingQaIssueIds: stringList(values.blockingQaIssueIds || [], "Blocking QA issues"),
    reconciliationSignedOff, reconciliationSignOffBy, publicationProjectionApproved, publicationApprovalBy
  } as ReportingPeriod;
}

function validateUpdatedRecord(state: GmsState, operations: OperationalState, collection: GmsUpdateInput["collection"], record: GmsRecord, actor: string) {
  requiredString(record.code, "Record code");
  if (collection === "allocationEvents") {
    const allocation = record as AllocationEvent;
    const fundingEnvelope = state.fundingEnvelopes.find((item) => item.id === allocation.envelopeId);
    if (!fundingEnvelope) throw new Error("The selected funding envelope does not exist.");
    if (!allocation.amount || Math.abs(allocation.amount) > fundingEnvelope.ceiling) throw new Error("Allocation amount must be non-zero and within the funding envelope ceiling.");
    if (allocation.currency !== fundingEnvelope.currency || !balancedAdjustment(allocation)) throw new Error("Allocation currency and balanced adjustment controls must match the selected funding envelope.");
    allocation.submittedBy = explicitLocalIdentity(allocation.submittedBy, "Preparer account ID", actor);
    if (!allocation.evidenceVersionIds.length || allocation.evidenceVersionIds.some((id) => !documentVersionExists(operations, id))) throw new Error("Valid authority evidence is required.");
  }
  if (collection === "importRuns") {
    const run = record as ImportRun;
    const contract = state.sourceContracts.find((item) => item.code === run.sourceContractCode && item.version === run.contractVersion);
    run.submittedBy = explicitLocalIdentity(run.submittedBy, "Source preparer account ID", actor);
    const issues = importRunValidationIssues(run, contract);
    if (issues.length) throw new Error(`Import source validation failed: ${issues.join(" ")}`);
  }
  if (collection === "annualWorkPlans") {
    const plan = record as AnnualWorkPlan;
    plan.lines = buildPlanLines(plan.lines);
    if (!state.budgetCycles.some((cycle) => cycle.id === plan.cycleId && cycle.status === "OPEN") || annualWorkPlanTotals(plan).total <= 0) throw new Error("An open cycle and positive plan total are required.");
  }
  if (collection === "qaIssues") {
    const issue = record as QaIssue;
    if (!state.qaRules.some((rule) => rule.id === issue.ruleId && rule.version === issue.ruleVersion && rule.active)) throw new Error("The selected QA rule version is not active.");
    if (!gmsEntityExists(state, operations, issue.entityId) || !Object.keys(issue.evidence).length) throw new Error("An existing affected record and structured evidence are required.");
  }
  if (collection === "transitionAssessments") {
    const assessment = record as TransitionAssessment;
    assessment.components = buildTransitionComponents(assessment.components);
    if (assessment.components.some((component) => !state.importRuns.some((run) => run.id === component.sourceSnapshotId))) throw new Error("Every assessment component must reference an existing import snapshot.");
  }
  if (collection === "reportingPeriods") {
    const period = record as ReportingPeriod;
    if (!period.title.trim() || period.periodEnd < period.periodStart || !period.sourceSnapshotIds.length || period.sourceSnapshotIds.some((id) => !state.importRuns.some((run) => run.id === id)) || !period.ruleVersions.length || !period.parameterVersion.trim()) throw new Error("Reporting dates, source snapshots, rule versions and parameter version are required.");
    if (period.periodStart.slice(0, 4) !== period.periodEnd.slice(0, 4)) throw new Error("An official reporting period must remain within one reporting year.");
    if (period.reconciliationSignedOff && !period.reconciliationSignOffBy) throw new Error("Reconciliation sign-off requires an accountable sign-off identity.");
    if (period.publicationProjectionApproved && !period.publicationApprovalBy) throw new Error("Publication approval requires an accountable approval identity.");
    if (period.reconciliationSignOffBy && period.publicationApprovalBy && period.reconciliationSignOffBy === period.publicationApprovalBy) throw new Error("Reconciliation sign-off and publication approval require different accountable identities.");
  }
}

export function gmsRoleCanCreate(role: Role, collection: GmsCollection) {
  if (collection === "allocationEvents" || collection === "importRuns" || collection === "transitionAssessments" || collection === "reportingPeriods") return role === "cpmt";
  if (collection === "annualWorkPlans") return ["programme-assistant", "national-coordinator"].includes(role);
  if (collection === "qaIssues") return ["national-coordinator", "cpmt"].includes(role);
  return false;
}

export function gmsRoleCanEdit(role: Role, collection: GmsCollection, status: string) {
  if (!gmsRoleCanCreate(role, collection)) return false;
  if (collection === "allocationEvents") return ["DRAFT", "CHANGES_REQUESTED"].includes(status);
  if (collection === "importRuns") return ["RECEIVED", "FAILED", "QUARANTINED"].includes(status);
  if (collection === "annualWorkPlans") return ["DRAFT", "REVISION_REQUESTED"].includes(status);
  if (collection === "qaIssues") return status === "OPEN";
  if (collection === "transitionAssessments") return status === "DRAFT";
  if (collection === "reportingPeriods") return status === "WORKING";
  return false;
}

export function createGmsRecord(currentState: GmsState, operations: OperationalState, input: GmsCreateInput) {
  const state = migrateGmsState(currentState);
  if (!input.reason.trim()) throw new Error("A creation reason is required.");
  assertMutationAuthority(operations, input.role, input.collection, "create");
  const record = buildGmsRecord(state, operations, input);
  const context = authorizationContextForState(operations, input.role);
  if (!scopeAllows(context, record)) throw new Error("The new record is outside the active assignment.");
  const next = migrateGmsState(state);
  (next[input.collection] as GmsRecord[]) = [...next[input.collection] as GmsRecord[], record];
  next.auditEvents = [...next.auditEvents, {
    id: `GMS-AUD-${crypto.randomUUID()}`, actor: input.actor, actorRole: input.role, collection: input.collection, recordId: record.id,
    fromStatus: "", toStatus: record.status, reason: input.reason.trim(), correlationId: input.correlationId, at: record.createdAt
  }];
  return { state: next, record };
}

export function updateGmsRecord(currentState: GmsState, operations: OperationalState, input: GmsUpdateInput) {
  const state = migrateGmsState(currentState);
  if (!input.reason.trim()) throw new Error("An edit reason is required.");
  const current = gmsRecordForRole(state, operations, input.role, input.collection, input.id);
  if (!current) throw new Error("Record not found in the active assignment.");
  if (!gmsRoleCanEdit(input.role, input.collection, current.status)) throw new Error("The active role cannot edit this record at its current state.");
  if (current.version !== input.expectedVersion) throw new Error(`Expected version ${input.expectedVersion}; current version is ${current.version}.`);
  const editableFields: Record<GmsUpdateInput["collection"], string[]> = {
    allocationEvents: ["code", "envelopeId", "programmeId", "eventType", "amount", "currency", "effectiveDate", "decisionAuthority", "evidenceVersionIds", "adjustmentEntries", "blockingQaIssueIds", "submittedBy"],
    importRuns: ["rows", "submittedBy"],
    annualWorkPlans: ["code", "cycleId", "programmeId", "planType", "lines", "blockingQaIssueIds"],
    qaIssues: ["code", "ruleId", "ruleVersion", "entityType", "entityId", "severity", "evidence", "dueAt"],
    transitionAssessments: ["code", "programmeId", "ruleSetVersion", "components", "sourceFreshnessConfirmed"],
    reportingPeriods: ["code", "title", "periodStart", "periodEnd", "sourceSnapshotIds", "countryReportSources", "ruleVersions", "parameterVersion", "blockingQaIssueIds", "reconciliationSignedOff", "reconciliationSignOffBy", "publicationProjectionApproved", "publicationApprovalBy"]
  };
  const patch = Object.fromEntries(editableFields[input.collection].filter((key) => Object.hasOwn(input.values, key)).map((key) => [key, input.values[key]]));
  if (!Object.keys(patch).length) throw new Error("At least one editable field is required.");
  if (input.collection === "importRuns" && patch.rows) {
    const existing = (current as ImportRun).rows;
    const rows = buildImportRows(patch.rows);
    if (rows.length !== existing.length || rows.some((row, index) => row.id !== existing[index].id || row.sourceTransactionId !== existing[index].sourceTransactionId || row.sourceLineId !== existing[index].sourceLineId || row.amount !== existing[index].amount || row.postingDate !== existing[index].postingDate || row.currency !== existing[index].currency || row.fingerprint !== existing[index].fingerprint)) {
      throw new Error("Imported row identities, dates, currencies, amounts and fingerprints are immutable; only classifications, dispositions and evidence can be edited.");
    }
    patch.rows = rows;
  }
  if (input.collection === "reportingPeriods") {
    const period = current as ReportingPeriod;
    const periodStart = isoDate(patch.periodStart ?? period.periodStart, "Period start");
    const periodEnd = isoDate(patch.periodEnd ?? period.periodEnd, "Period end");
    patch.countryReportSources = buildCountryReportSources(
      operations,
      Object.hasOwn(input.values, "countryReportSources") ? input.values.countryReportSources : period.countryReportSources,
      periodStart,
      periodEnd,
      reportingPeriodProgrammeIds(period, operations)
    );
  }
  const timestamp = new Date().toISOString();
  const updated = { ...current, ...patch, version: current.version + 1, updatedAt: timestamp, updatedBy: input.actor } as GmsRecord;
  if (updated.code !== current.code && (state[input.collection] as GmsRecord[]).some((item) => item.id !== current.id && item.code.toLocaleLowerCase() === updated.code.toLocaleLowerCase())) throw new Error("Record code already exists in this workspace.");
  if (["annualWorkPlans", "transitionAssessments"].includes(input.collection)) {
    const programmeId = requiredString((updated as AnnualWorkPlan | TransitionAssessment).programmeId, "Country programme");
    updated.scope = authorizedProgrammeScope(operations, input.role, programmeId);
  }
  validateUpdatedRecord(state, operations, input.collection, updated, input.actor);
  const next = migrateGmsState(state);
  (next[input.collection] as GmsRecord[]) = (next[input.collection] as GmsRecord[]).map((item) => item.id === updated.id ? updated : item);
  next.auditEvents = [...next.auditEvents, {
    id: `GMS-AUD-${crypto.randomUUID()}`, actor: input.actor, actorRole: input.role, collection: input.collection, recordId: updated.id,
    fromStatus: current.status, toStatus: current.status, reason: input.reason.trim(), correlationId: input.correlationId, at: timestamp
  }];
  return { state: next, record: updated };
}

export const GMS_TRANSITIONS: Record<GmsCollection, Record<string, string[]>> = {
  allocationEvents: { DRAFT: ["PENDING_REVIEW", "CANCELLED"], PENDING_REVIEW: ["CHANGES_REQUESTED", "APPROVED"], CHANGES_REQUESTED: ["PENDING_REVIEW"], APPROVED: ["SUPERSEDED"] },
  importRuns: { RECEIVED: ["VALIDATING", "REJECTED"], VALIDATING: ["FAILED", "QUARANTINED", "READY"], QUARANTINED: ["VALIDATING"], READY: ["APPLIED"], APPLIED: ["RECONCILED"] },
  annualWorkPlans: { DRAFT: ["SUBMITTED", "WITHDRAWN"], SUBMITTED: ["ELIGIBILITY_REVIEW"], ELIGIBILITY_REVIEW: ["REVISION_REQUESTED", "CPMT_CLEARED"], REVISION_REQUESTED: ["SUBMITTED"], CPMT_CLEARED: ["GM_APPROVED", "LOCKED"], GM_APPROVED: ["LOCKED"] },
  qaIssues: { OPEN: ["ASSIGNED", "WAIVED"], ASSIGNED: ["IN_PROGRESS", "WAIVED"], IN_PROGRESS: ["RESOLUTION_PROPOSED"], RESOLUTION_PROPOSED: ["CLOSED"], CLOSED: ["INVALIDATED"] },
  transitionAssessments: { DRAFT: ["CALCULATED"], CALCULATED: ["REGIONAL_REVIEW"], REGIONAL_REVIEW: ["CPMT_REVIEW"], CPMT_REVIEW: ["FINAL_DECISION"], FINAL_DECISION: ["PUBLISHED"], PUBLISHED: ["SUPERSEDED"] },
  reportingPeriods: { WORKING: ["READY_FOR_SIGN_OFF"], READY_FOR_SIGN_OFF: ["PUBLISHED", "WORKING"], PUBLISHED: ["SUPERSEDED"] },
  projectionScenarios: { DRAFT: ["IN_REVIEW"], IN_REVIEW: ["APPROVED", "DRAFT"], APPROVED: ["SUPERSEDED"] }
};

export function gmsRoleCanReadCollection(role: Role, collection: GmsCollection) {
  const config = collection === "projectionScenarios"
    ? GMS_WORKSPACE_BY_SECTION.reporting
    : Object.values(GMS_WORKSPACE_BY_SECTION).find((item) => item.collection === collection);
  return Boolean(config?.roles.some((authorizedRole) => authorizedRole === role));
}

export function gmsRecordForRole(state: GmsState, operations: OperationalState, role: Role, collection: GmsCollection, id: string) {
  if (!gmsRoleCanReadCollection(role, collection)) return undefined;
  const context = authorizationContextForState(operations, role);
  const record = state[collection].find((item) => item.id === id) as GmsRecord | undefined;
  return record && scopeAllows(context, record) ? record : undefined;
}

export function gmsSnapshotForRole(state: GmsState, operations: OperationalState, role: Role): GmsState {
  const context = authorizationContextForState(operations, role);
  const filter = <T extends { id: string; scope: RecordScope }>(values: T[]) => values.filter((record) => scopeAllows(context, record));
  const sharedAgencyConfiguration = <T extends { id: string; scope: RecordScope }>(values: T[]) => values.filter((record) => (
    scopeAllows(context, record)
    || (hasEffectiveAppointment(context) && Boolean(record.scope.agencyId && context.agencyIds.includes(record.scope.agencyId)))
  ));
  const canRead = (collection: GmsCollection) => gmsRoleCanReadCollection(role, collection);
  return {
    ...state,
    sourceContracts: canRead("importRuns") ? state.sourceContracts : [],
    fundingEnvelopes: canRead("allocationEvents") ? filter(state.fundingEnvelopes) : [],
    allocationEvents: canRead("allocationEvents") ? filter(state.allocationEvents) : [],
    importRuns: canRead("importRuns") ? filter(state.importRuns) : [],
    budgetCycles: canRead("annualWorkPlans") ? sharedAgencyConfiguration(state.budgetCycles) : [],
    annualWorkPlans: canRead("annualWorkPlans") ? filter(state.annualWorkPlans) : [],
    qaRules: canRead("qaIssues") ? state.qaRules : [],
    qaIssues: canRead("qaIssues") ? filter(state.qaIssues) : [],
    transitionAssessments: canRead("transitionAssessments") ? filter(state.transitionAssessments) : [],
    reportingPeriods: canRead("reportingPeriods") ? filter(state.reportingPeriods) : [],
    projectionScenarios: canRead("projectionScenarios") ? filter(state.projectionScenarios) : [],
    savedViews: filter(state.savedViews).filter((view) => gmsRoleCanReadCollection(role, view.viewType as GmsCollection)),
    auditEvents: state.auditEvents.filter((event) => canRead(event.collection) && Boolean(gmsRecordForRole(state, operations, role, event.collection, event.recordId))),
    // Command replay keys are server-side control state, not workspace data.
    // Never expose cross-record idempotency metadata in a role-scoped snapshot.
    idempotency: {}
  };
}

export function gmsRoleCanTransition(role: Role, collection: GmsCollection, toStatus: string) {
  if (collection === "importRuns") return role === "cpmt";
  if (collection === "allocationEvents") return role === "cpmt";
  if (collection === "annualWorkPlans") {
    if (["SUBMITTED", "WITHDRAWN"].includes(toStatus)) return ["programme-assistant", "national-coordinator"].includes(role);
    return role === "cpmt";
  }
  if (collection === "qaIssues") return ["national-coordinator", "cpmt"].includes(role);
  if (collection === "transitionAssessments") return role === "cpmt";
  if (collection === "reportingPeriods" || collection === "projectionScenarios") return role === "cpmt";
  return false;
}

export function allowedGmsTransitions(role: Role, collection: GmsCollection, fromStatus: string) {
  return (GMS_TRANSITIONS[collection][fromStatus] || []).filter((toStatus) => gmsRoleCanTransition(role, collection, toStatus));
}

export type GmsTransitionInput = {
  collection: GmsCollection;
  id: string;
  expectedVersion: number;
  toStatus: string;
  reason: string;
  role: Role;
  actor: string;
  correlationId: string;
  idempotencyKey?: string;
  values?: Record<string, unknown>;
};

export function transitionGmsRecord(currentState: GmsState, operations: OperationalState, input: GmsTransitionInput) {
  const state = migrateGmsState(currentState);
  if (!gmsRoleCanReadCollection(input.role, input.collection)) throw new Error("The active role cannot perform this transition.");
  const record = gmsRecordForRole(state, operations, input.role, input.collection, input.id);
  if (!record) throw new Error("Record not found in the active assignment.");
  if (input.idempotencyKey && state.idempotency[input.idempotencyKey]) {
    const prior = state.idempotency[input.idempotencyKey];
    if (prior.recordId !== input.id || prior.status !== input.toStatus) throw new Error("The idempotency key is already bound to another command.");
    return { state, record, replayed: true };
  }
  if (record.version !== input.expectedVersion) throw new Error(`Expected version ${input.expectedVersion}; current version is ${record.version}.`);
  if (!input.reason.trim()) throw new Error("A transition reason is required.");
  if (!GMS_TRANSITIONS[input.collection][record.status]?.includes(input.toStatus)) throw new Error(`${record.status} cannot transition to ${input.toStatus}.`);
  if (!gmsRoleCanTransition(input.role, input.collection, input.toStatus)) throw new Error("The active role cannot perform this transition.");

  const values = input.values || {};
  const timestamp = new Date().toISOString();
  let updated: GmsRecord = { ...record, status: input.toStatus, version: record.version + 1, updatedAt: timestamp, updatedBy: input.actor } as GmsRecord;

  if (input.collection === "importRuns") {
    const run = record as ImportRun;
    const issues = importRunValidationIssues(run, state.sourceContracts.find((contract) => contract.code === run.sourceContractCode));
    if (input.toStatus === "READY" && issues.length) throw new Error(`Import validation failed: ${issues.join(" ")}`);
    if (input.toStatus === "QUARANTINED" && !issues.length) throw new Error("A run without validation issues cannot be quarantined.");
    if (input.toStatus === "APPLIED") {
      if (input.actor === run.submittedBy) throw new Error("The source submitter cannot approve and apply the same import.");
      if (issues.length) throw new Error(`The import cannot apply: ${issues.join(" ")}`);
      updated = { ...run, status: input.toStatus, approvedBy: input.actor, appliedAt: timestamp, validationIssues: issues, version: run.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    } else if (input.toStatus === "RECONCILED") {
      updated = { ...run, status: input.toStatus, reconciledAt: timestamp, validationIssues: issues, version: run.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    } else updated = { ...run, status: input.toStatus, validationIssues: issues, version: run.version + 1, updatedAt: timestamp, updatedBy: input.actor };
  }

  if (input.collection === "allocationEvents") {
    const allocation = record as AllocationEvent;
    if (input.toStatus === "PENDING_REVIEW") {
      if (!allocation.decisionAuthority || !allocation.evidenceVersionIds.length || allocation.blockingQaIssueIds.length) throw new Error("Decision authority, evidence and clear blocking QA are required before submission.");
      if (!balancedAdjustment(allocation)) throw new Error("Transfer and recoding entries must balance to zero.");
      if (!allocation.submittedBy) throw new Error("A stable preparer account ID is required before submission.");
      updated = { ...allocation, status: input.toStatus, version: allocation.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "APPROVED") {
      if (!allocation.submittedBy || allocation.submittedBy === input.actor) throw new Error("Allocation approval requires a reviewer different from the submitter.");
      if (!balancedAdjustment(allocation) || allocation.blockingQaIssueIds.length) throw new Error("Balanced entries and clear blocking QA are required for approval.");
      updated = { ...allocation, status: input.toStatus, approvedBy: input.actor, version: allocation.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
  }

  if (input.collection === "annualWorkPlans") {
    const plan = record as AnnualWorkPlan;
    const totals = annualWorkPlanTotals(plan);
    if (input.toStatus === "SUBMITTED" && (!plan.lines.length || totals.total <= 0 || plan.lines.some((line) => !line.activity || !line.costCategory || line.sgpAmount + line.cofinancingAmount < 0) || plan.blockingQaIssueIds.length)) throw new Error("Complete, reconciled budget lines and clear blocking QA are required before submission.");
    if (input.toStatus === "SUBMITTED") updated = { ...plan, status: input.toStatus, submittedBy: input.actor, version: plan.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    if (input.toStatus === "CPMT_CLEARED") {
      const decision = String(values.eligibilityDecision || plan.eligibilityDecision || "");
      const rationale = String(values.eligibilityRationale || plan.eligibilityRationale || "").trim();
      if (!decision || !rationale || !plan.submittedBy || plan.submittedBy === input.actor) throw new Error("An independent eligibility decision and rationale are required.");
      updated = { ...plan, status: input.toStatus, eligibilityDecision: decision as AnnualWorkPlan["eligibilityDecision"], eligibilityRationale: rationale, clearedBy: input.actor, version: plan.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "GM_APPROVED") {
      const cycle = state.budgetCycles.find((item) => item.id === plan.cycleId);
      if (!cycle?.requiresGmApproval) throw new Error("This budget cycle does not require GM approval.");
      const gmApproverId = explicitLocalIdentity(values.gmApproverId, "GM approver account ID", input.actor);
      if ([plan.submittedBy, plan.clearedBy].filter(Boolean).includes(gmApproverId)) throw new Error("GM approval requires an identity different from the plan submitter and CPMT clearer.");
      updated = { ...plan, status: input.toStatus, approvedBy: gmApproverId, version: plan.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "LOCKED" && plan.blockingQaIssueIds.length) throw new Error("Blocking QA issues must be closed before the plan can lock.");
  }

  if (input.collection === "qaIssues") {
    const issue = record as QaIssue;
    if (input.toStatus === "ASSIGNED" && !String(values.assignee || "").trim()) throw new Error("An assignee is required.");
    if (input.toStatus === "ASSIGNED") updated = { ...issue, status: input.toStatus, assignee: String(values.assignee), version: issue.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    if (input.toStatus === "RESOLUTION_PROPOSED" && !String(values.resolutionNote || "").trim()) throw new Error("A resolution note is required.");
    if (input.toStatus === "RESOLUTION_PROPOSED") updated = { ...issue, status: input.toStatus, resolutionNote: String(values.resolutionNote), resolutionProposedBy: input.actor, version: issue.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    if (input.toStatus === "CLOSED") {
      if (!issue.resolutionNote || !issue.resolutionProposedBy) throw new Error("A verified resolution must exist before closure.");
      if (issue.resolutionProposedBy === input.actor) throw new Error("QA closure requires a verifier different from the person who proposed the resolution.");
      updated = { ...issue, status: input.toStatus, closedBy: input.actor, version: issue.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "WAIVED") {
      const reviewAt = String(values.reviewAt || "");
      if (!reviewAt) throw new Error("A waiver review or expiry date is required.");
      updated = { ...issue, status: input.toStatus, waiver: { reason: input.reason, approvedBy: input.actor, reviewAt }, version: issue.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
  }

  if (input.collection === "transitionAssessments") {
    const assessment = record as TransitionAssessment;
    if (input.toStatus === "CALCULATED") {
      if (!assessment.sourceFreshnessConfirmed || assessment.components.some((component) => component.value === null || component.score === null || !component.sourceSnapshotId)) throw new Error("Complete inputs, source snapshots and source freshness are required for calculation.");
      const calculatedScore = assessment.components.reduce((total, component) => total + Number(component.score), 0);
      updated = { ...assessment, status: input.toStatus, calculatedScore, recommendation: calculatedScore >= 9 ? "High transition readiness" : calculatedScore >= 7 ? "Moderate transition readiness" : "Continue standard support", version: assessment.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "REGIONAL_REVIEW") {
      const regionalReviewedBy = explicitLocalIdentity(values.regionalReviewerId, "Regional reviewer account ID", input.actor);
      updated = { ...assessment, status: input.toStatus, regionalReviewedBy, version: assessment.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "CPMT_REVIEW") {
      const regionalReviewNote = String(values.regionalReviewNote || assessment.regionalReviewNote || "").trim();
      if (!regionalReviewNote) throw new Error("A regional review note is required.");
      const cpmtReviewedBy = explicitLocalIdentity(values.cpmtReviewerId, "CPMT reviewer account ID", input.actor);
      if (!assessment.regionalReviewedBy || cpmtReviewedBy === assessment.regionalReviewedBy) throw new Error("CPMT review requires a reviewer different from the recorded regional reviewer.");
      updated = { ...assessment, status: input.toStatus, regionalReviewNote, cpmtReviewedBy, version: assessment.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "FINAL_DECISION") {
      const finalDecision = String(values.finalDecision || "").trim();
      const effectiveDate = String(values.effectiveDate || "").trim();
      const overrideReason = String(values.overrideReason || "").trim();
      if (!finalDecision || !effectiveDate) throw new Error("Final decision and effective date are required.");
      if (assessment.recommendation && finalDecision !== assessment.recommendation && !overrideReason) throw new Error("A decision that differs from the recommendation requires an override rationale.");
      const decisionBy = explicitLocalIdentity(values.decisionMakerId, "Decision maker account ID", input.actor);
      if ([assessment.regionalReviewedBy, assessment.cpmtReviewedBy].filter(Boolean).includes(decisionBy)) throw new Error("The final decision maker must differ from the regional and CPMT reviewers.");
      updated = { ...assessment, status: input.toStatus, finalDecision, effectiveDate, overrideReason: overrideReason || undefined, decisionBy, approvedBy: decisionBy, version: assessment.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
    if (input.toStatus === "PUBLISHED") {
      if (!assessment.finalDecision || !assessment.sourceFreshnessConfirmed || !assessment.approvedBy || !assessment.regionalReviewedBy || !assessment.cpmtReviewedBy) throw new Error("Fresh inputs and distinct regional, CPMT and decision identities are required before publication.");
      const publishedBy = explicitLocalIdentity(values.publisherId, "Publication account ID", input.actor);
      if ([assessment.regionalReviewedBy, assessment.cpmtReviewedBy, assessment.decisionBy].includes(publishedBy)) throw new Error("Publication requires an accountable identity different from the regional reviewer, CPMT reviewer and final decision maker.");
      updated = { ...assessment, status: input.toStatus, publishedBy, version: assessment.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
  }

  if (input.collection === "reportingPeriods") {
    const period = record as ReportingPeriod;
    const openBlockers = period.blockingQaIssueIds.filter((id) => !["CLOSED", "WAIVED", "INVALIDATED"].includes(state.qaIssues.find((issue) => issue.id === id)?.status || "OPEN"));
    const sourceIssues = period.sourceSnapshotIds.flatMap((id) => {
      const run = state.importRuns.find((item) => item.id === id);
      return !run || run.status !== "RECONCILED" || !run.snapshot.checksumSha256?.trim() ? [id] : [];
    });
    const countryReportIssues = reportingPeriodCountryReportSourceIssues(period, operations);
    if (input.toStatus === "READY_FOR_SIGN_OFF" && (openBlockers.length || sourceIssues.length || countryReportIssues.length)) {
      throw new Error(`Reconciled import sources, locked country AMR output manifests and resolved blocking QA issues are required for sign-off. ${countryReportIssues.join(" ")}`.trim());
    }
    if (input.toStatus === "PUBLISHED") {
      if (!period.reconciliationSignedOff || !period.reconciliationSignOffBy || !period.publicationProjectionApproved || !period.publicationApprovalBy || period.reconciliationSignOffBy === period.publicationApprovalBy || [period.reconciliationSignOffBy, period.publicationApprovalBy].includes(input.actor) || openBlockers.length || sourceIssues.length || countryReportIssues.length) {
        throw new Error(`Distinct accountable reconciliation and publication approvals, reconciled imports, locked country AMR output manifests with complete programme-period coverage, an independent publisher and clear blockers are required. ${countryReportIssues.join(" ")}`.trim());
      }
      updated = { ...period, status: input.toStatus, publishedBy: input.actor, publishedAt: timestamp, version: period.version + 1, updatedAt: timestamp, updatedBy: input.actor };
    }
  }

  const next = migrateGmsState(state);
  (next[input.collection] as GmsRecord[]) = (next[input.collection] as GmsRecord[]).map((item) => item.id === updated.id ? updated : item);
  next.auditEvents = [...next.auditEvents, { id: `GMS-AUD-${crypto.randomUUID()}`, actor: input.actor, actorRole: input.role, collection: input.collection, recordId: input.id, fromStatus: record.status, toStatus: input.toStatus, reason: input.reason, correlationId: input.correlationId, at: timestamp }];
  if (input.idempotencyKey) next.idempotency = { ...next.idempotency, [input.idempotencyKey]: { recordId: input.id, status: input.toStatus, at: timestamp } };
  return { state: next, record: updated, replayed: false };
}

export function gmsExportManifest(state: GmsState, collection: GmsCollection, records: GmsRecord[], filters: Record<string, string> = {}) {
  const reportingRecords = collection === "reportingPeriods" ? records as ReportingPeriod[] : [];
  return {
    schemaVersion: "sgp-gms-export-v2", generatedAt: new Date().toISOString(), packageVersion: state.packageVersion,
    collection, filters, recordCount: records.length, sourceSnapshotIds: [...new Set(records.flatMap((record) => record.source.recordId ? [record.source.recordId] : []))],
    reportingSourceLineage: collection === "reportingPeriods" ? {
      schemaVersion: "sgp-reporting-source-lineage-v1",
      workflowHandoff: "WF-008→WF-031",
      reconciledImportRunIds: [...new Set(reportingRecords.flatMap((period) => period.sourceSnapshotIds))],
      lockedCountryReportManifests: reportingRecords.flatMap((period) => period.countryReportSources.map((source) => ({
        reportingPeriodId: period.id,
        reportingPeriodCode: period.code,
        ...source
      })))
    } : undefined,
    ruleVersions: [...new Set(state.qaRules.map((rule) => `${rule.id}@${rule.version}`))],
    metadataTrace: workflowMetadataTrace(GMS_WORKFLOW_BY_COLLECTION[collection]), records
  };
}

export function filterGmsRecords(records: GmsRecord[], filters: Record<string, string> = {}) {
  const query = String(filters.q || "").trim().toLocaleLowerCase();
  const status = String(filters.status || "").trim();
  return records.filter((record) => {
    if (status && status !== "all" && record.status !== status) return false;
    if (!query) return true;
    return JSON.stringify(record).toLocaleLowerCase().includes(query);
  });
}
