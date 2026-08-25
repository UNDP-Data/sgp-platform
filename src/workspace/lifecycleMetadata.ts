import type { DocumentCode, LifecyclePhase, StakeholderCode } from "../operations/operationalData";

export type AccessTier = "Public" | "Internal" | "Restricted" | "Confidential";
export type PhaseUseRole = "primary" | "prerequisite" | "downstream-use" | "cross-cutting-control";
export type PhaseCadence = "once-per-version" | "per-call" | "per-organization-assessment" | "per-application" | "per-grant" | "recurring" | "on-demand";
export type DocumentRecordMode = "configuration" | "versioned-package" | "living-record" | "immutable-record" | "event-ledger" | "snapshot" | "register";
export type PublicationPolicy = "public-by-design" | "after-clearance" | "metadata-only" | "aggregate-only" | "internal-only" | "restricted-only";
export type WorkflowClass = "transactional" | "governance" | "assurance" | "reporting" | "master-data" | "administrative" | "cross-cutting" | "composite";
export type WorkflowScopeLevel = "account" | "record" | "grant" | "country-programme" | "regional" | "global" | "platform";
export type WorkflowInitiation = "user" | "scheduled" | "event" | "request" | "source-import" | "system";
export type WorkflowRepeatability = "once-per-record" | "per-version" | "recurring" | "ad-hoc" | "idempotent-replay" | "composite";
export type WorkflowControlPattern = "single-owner" | "preparer-approver" | "independent-review" | "committee-quorum" | "four-eyes" | "multi-stage-approval" | "scope-and-policy";
export type WorkflowCode = `WF-${string}`;

export type LifecyclePhaseMetadata = {
  code: LifecyclePhase;
  title: string;
  unitOfWork: string;
  scopeLevel: "programme" | "call" | "organization" | "application" | "grant" | "portfolio";
  cadence: PhaseCadence;
  gateType: string;
  reentryPolicy: string;
  accountableStakeholderCodes: StakeholderCode[];
  sourceWorkbookRange: string;
};

export type DocumentMetadata = {
  code: DocumentCode;
  businessPackage: string;
  family: string;
  artifactForm: string;
  recordMode: DocumentRecordMode;
  defaultClassification: AccessTier;
  publicationPolicy: PublicationPolicy;
  phaseCodes: LifecyclePhase[];
  aliases: string[];
  sensitivityTags: string[];
  versionPolicy: string;
  sourceWorkbookRange: string;
};

export type StakeholderMetadata = {
  code: StakeholderCode;
  canonicalLabel: string;
  stakeholderKind: string;
  identityMode: string;
  authorityBasis: string;
  defaultAccess: AccessTier;
  scopeDimensions: string[];
  phaseCodes: LifecyclePhase[];
  aliases: string[];
  lifecycleLabels: Array<{ phases: LifecyclePhase[]; label: string }>;
  sourceWorkbookRange: string;
};

export type PhaseEngagement = { phaseCode: LifecyclePhase; role: PhaseUseRole };

export type WorkflowMetadata = {
  id: WorkflowCode;
  workflowClass: WorkflowClass;
  scopeLevels: WorkflowScopeLevel[];
  initiation: WorkflowInitiation;
  repeatability: WorkflowRepeatability;
  controlPattern: WorkflowControlPattern;
  completionSemantics: string;
  reworkPolicy: string;
  sensitivity: AccessTier | "Mixed";
  phaseUses: PhaseEngagement[];
};

const range = (start: number, end = start) => Array.from({ length: end - start + 1 }, (_, index) => `P${String(start + index).padStart(2, "0")}` as LifecyclePhase);
const allPhases = range(0, 11);

export const LIFECYCLE_PHASE_METADATA: LifecyclePhaseMetadata[] = [
  { code: "P00", title: "Country Programme Strategy & Portfolio Setup", unitOfWork: "Effective country-programme strategy and governance version", scopeLevel: "programme", cadence: "once-per-version", gateType: "programme-readiness approval", reentryPolicy: "Create a successor strategy version; never rewrite an approved predecessor.", accountableStakeholderCodes: ["ST05", "ST10", "ST21"], sourceWorkbookRange: "Grant Lifecycle!A2:H2" },
  { code: "P01", title: "Call for Proposals Design & Launch", unitOfWork: "Versioned call and applicant guidance set", scopeLevel: "call", cadence: "per-call", gateType: "launch clearance", reentryPolicy: "Amend through a new call/template version; preserve submissions against their original version.", accountableStakeholderCodes: ["ST03", "ST05"], sourceWorkbookRange: "Grant Lifecycle!A3:H3" },
  { code: "P02", title: "Project Proponent Profile & Eligibility", unitOfWork: "Canonical organization and dated eligibility assessment", scopeLevel: "organization", cadence: "per-organization-assessment", gateType: "eligibility decision", reentryPolicy: "Reassess on expiry or material change while retaining earlier outcomes.", accountableStakeholderCodes: ["ST03"], sourceWorkbookRange: "Grant Lifecycle!A4:H4" },
  { code: "P03", title: "Concept Paper, Community Problem & Planning Support", unitOfWork: "Concept and planning-support version", scopeLevel: "application", cadence: "per-application", gateType: "concept submission", reentryPolicy: "Revise until submitted; freeze each submitted version and link planning-support iterations.", accountableStakeholderCodes: ["ST03"], sourceWorkbookRange: "Grant Lifecycle!A5:H5" },
  { code: "P04", title: "NC Screening & Full Proposal Development", unitOfWork: "Screening decision plus full-proposal version", scopeLevel: "application", cadence: "per-application", gateType: "advance, return or decline", reentryPolicy: "Returned applications create a traceable revision; screened versions remain immutable.", accountableStakeholderCodes: ["ST03"], sourceWorkbookRange: "Grant Lifecycle!A6:H6" },
  { code: "P05", title: "Technical Review, Country Governance Decision & Revision", unitOfWork: "Independent review and agenda-item decision", scopeLevel: "application", cadence: "per-application", gateType: "committee decision with quorum and conflict controls", reentryPolicy: "Revisions create a new proposal/review package; attested decisions are corrected or superseded.", accountableStakeholderCodes: ["ST05", "ST06"], sourceWorkbookRange: "Grant Lifecycle!A7:H7" },
  { code: "P06", title: "Safeguards Review, Verification & MOA / Grant Agreement", unitOfWork: "Clearance and agreement package", scopeLevel: "grant", cadence: "per-grant", gateType: "assurance and signature readiness", reentryPolicy: "Unmet conditions return to their owner; signed versions are superseded, not overwritten.", accountableStakeholderCodes: ["ST07"], sourceWorkbookRange: "Grant Lifecycle!A8:H8" },
  { code: "P07", title: "MOA Signing & First Disbursement", unitOfWork: "Effective agreement and tranche event", scopeLevel: "grant", cadence: "per-grant", gateType: "signature and first-disbursement authorization", reentryPolicy: "Each tranche is an append-only event; failed conditions remain open until resolved.", accountableStakeholderCodes: ["ST07"], sourceWorkbookRange: "Grant Lifecycle!A9:H9" },
  { code: "P08", title: "Implementation, Progress Reporting & Field Monitoring", unitOfWork: "Reporting period, monitoring visit or tranche cycle", scopeLevel: "grant", cadence: "recurring", gateType: "continue, release, correct or escalate", reentryPolicy: "Recurring cycles append new reports, visits and corrective actions; attested evidence is immutable.", accountableStakeholderCodes: ["ST03", "ST05", "ST07"], sourceWorkbookRange: "Grant Lifecycle!A10:H10" },
  { code: "P09", title: "Final Results, Financial Closure & Acquittal", unitOfWork: "Technical, financial and asset closure package", scopeLevel: "grant", cadence: "per-grant", gateType: "closure or return for evidence/adjustment", reentryPolicy: "A locked closure is corrected by governed supersession with preserved before/after lineage.", accountableStakeholderCodes: ["ST03", "ST07"], sourceWorkbookRange: "Grant Lifecycle!A11:H11" },
  { code: "P10", title: "Knowledge Capture, Products & Replication", unitOfWork: "Rights-cleared knowledge or uptake product version", scopeLevel: "portfolio", cadence: "on-demand", gateType: "publish, restrict, revise or withhold", reentryPolicy: "Publication changes create a new cleared version; source evidence and earlier rights decisions remain retained.", accountableStakeholderCodes: ["ST03", "ST11"], sourceWorkbookRange: "Grant Lifecycle!A12:H12" },
  { code: "P11", title: "Global Reporting, PIR / AMR & RMF QA", unitOfWork: "Country reporting snapshot and official reporting period", scopeLevel: "portfolio", cadence: "recurring", gateType: "independent validation, lock and publication", reentryPolicy: "Locked periods are superseded or corrected through governed workflows; they are never edited in place.", accountableStakeholderCodes: ["ST11", "ST13"], sourceWorkbookRange: "Grant Lifecycle!A13:H13" }
];

const versionPolicy = (mode: DocumentRecordMode) => ({
  configuration: "Approved effective-dated versions; historical consumers retain the cited version.",
  "versioned-package": "Every material revision receives a version, checksum/status and immutable source relationship.",
  "living-record": "One current effective version with dated superseded versions and a reason for change.",
  "immutable-record": "Freeze on attestation, decision, signature or clearance; correct only by supersession.",
  "event-ledger": "Append-only event identity with source reference, actor, time and reconciliation status.",
  snapshot: "Freeze the evaluated population, rule/template versions and output manifest for the period.",
  register: "Effective-dated entries preserve predecessor/successor and historical authority."
} satisfies Record<DocumentRecordMode, string>)[mode];

function doc(
  code: DocumentCode, businessPackage: string, family: string, artifactForm: string, recordMode: DocumentRecordMode,
  defaultClassification: AccessTier, publicationPolicy: PublicationPolicy, phaseCodes: LifecyclePhase[],
  aliases: string[] = [], sensitivityTags: string[] = []
): DocumentMetadata {
  const row = Number(code.slice(1)) + 1;
  return { code, businessPackage, family, artifactForm, recordMode, defaultClassification, publicationPolicy, phaseCodes, aliases, sensitivityTags, versionPolicy: versionPolicy(recordMode), sourceWorkbookRange: `Documents and Records!A${row}:K${row}` };
}

export const DOCUMENT_METADATA: DocumentMetadata[] = [
  doc("D01", "Country Programme Strategy / Country Programme Record", "Strategy and Programme Frame", "strategy", "living-record", "Internal", "after-clearance", ["P00", "P01", "P11"], ["CPS", "country programme"], ["governance"]),
  doc("D02", "Call for Proposals Design Package", "Strategy and Call", "configuration", "configuration", "Internal", "after-clearance", ["P01"], ["call package"], ["selection-rules"]),
  doc("D03", "Applicant Guidance and Template Pack", "Strategy and Call", "guidance-template", "configuration", "Public", "public-by-design", range(1, 4), ["how-to-apply", "concept note template"], []),
  doc("D04", "Project Proponent / Grantee Partner Profile", "Applicant and Organization", "master-record", "living-record", "Confidential", "metadata-only", [...range(2, 6), "P09"], ["applicant profile", "grantee profile"], ["personal-data", "legal-identity", "financial-readiness"]),
  doc("D05", "Concept Paper Package", "Applicant and Context", "submission-package", "versioned-package", "Restricted", "after-clearance", range(3, 5), ["concept note"], ["applicant-confidentiality"]),
  doc("D06", "Community Consultation and Consent Record — Design", "Community Evidence and Consent", "consent-evidence", "versioned-package", "Confidential", "restricted-only", ["P03", "P04", "P06"], ["design consultation"], ["consent", "personal-data", "sensitive-location", "traditional-knowledge"]),
  doc("D07", "Community Feedback and Beneficiary Evidence Record — Implementation", "Community Evidence and Consent", "monitoring-evidence", "versioned-package", "Confidential", "after-clearance", range(8, 10), ["beneficiary feedback", "story consent"], ["consent", "grievance", "personal-data"]),
  doc("D08", "Site and Baseline Assessment", "Applicant and Context", "assessment", "living-record", "Restricted", "after-clearance", [...range(3, 5), ...range(7, 9)], ["baseline", "site record"], ["sensitive-location", "ecological-sensitivity"]),
  doc("D09", "NC Concept Paper Screening Record", "Review and Approval", "screening-decision", "immutable-record", "Restricted", "restricted-only", ["P04", "P05"], ["concept screening"], ["applicant-confidentiality", "decision-rationale"]),
  doc("D10", "Planning Grant Application and Support Record", "Grant Modality and Support", "support-case", "versioned-package", "Internal", "internal-only", ["P03", "P04"], ["planning grant"], ["financial"]),
  doc("D11", "Full Project Proposal Package", "Project Design", "design-package", "versioned-package", "Restricted", "after-clearance", range(4, 6), ["full proposal"], ["applicant-confidentiality", "financial"]),
  doc("D12", "Workplan, Results Framework and M&E Plan", "Project Design and Results", "living-plan", "living-record", "Internal", "internal-only", range(4, 11), ["logframe", "M&E plan", "annual work plan"], ["performance-data"]),
  doc("D13", "Safeguards Review / SES Screening Record", "Safeguards and Inclusion", "assurance-record", "living-record", "Confidential", "after-clearance", range(4, 9), ["SES screening", "safeguards review"], ["safeguards", "grievance", "sensitive-location"]),
  doc("D14", "Gender, Inclusion and Stakeholder Analysis Record", "Safeguards and Inclusion", "analysis-record", "living-record", "Restricted", "after-clearance", range(4, 9), ["gender analysis", "stakeholder analysis"], ["personal-data", "vulnerability"]),
  doc("D15", "Technical Review / TAG Appraisal Record", "Review and Approval", "review-record", "immutable-record", "Restricted", "restricted-only", ["P05"], ["TAG scorecard", "technical appraisal"], ["reviewer-confidentiality", "decision-rationale"]),
  doc("D16", "NSC / Country Governance Decision Record", "Review and Approval", "governance-decision", "immutable-record", "Restricted", "after-clearance", ["P05"], ["NSC decision", "country governance decision"], ["conflict-of-interest", "meeting-minutes", "decision-rationale"]),
  doc("D17", "MOA / Grant Agreement Package", "Contracting and Finance", "legal-instrument", "immutable-record", "Confidential", "metadata-only", ["P06", "P07"], ["MOA", "grant agreement"], ["legal", "signature", "financial"]),
  doc("D18", "First Disbursement and Tranche Release Record", "Contracting and Finance", "financial-event", "event-ledger", "Confidential", "aggregate-only", ["P07", "P08"], ["tranche release"], ["financial", "bank-reference"]),
  doc("D19", "Progress Report Package", "Implementation Monitoring", "periodic-report", "versioned-package", "Restricted", "after-clearance", ["P08"], ["midterm report", "progress report"], ["financial", "implementation-evidence"]),
  doc("D20", "Field Monitoring and Corrective Action Record", "Implementation Monitoring", "corrective-action", "living-record", "Restricted", "after-clearance", ["P08"], ["site visit", "monitoring visit"], ["grievance", "personal-data", "sensitive-location"]),
  doc("D21", "Co-financing Evidence and Actuals Record", "Finance and Partnership", "financial-evidence", "event-ledger", "Restricted", "aggregate-only", range(4, 11), ["co-financing commitment", "co-financing actual"], ["financial", "partner-confidentiality"]),
  doc("D22", "Final Technical and Financial Report Package", "Final Results and Closure", "closure-package", "versioned-package", "Confidential", "after-clearance", ["P09", "P10"], ["completion report", "final report"], ["financial", "lessons", "personal-data"]),
  doc("D23", "Final Results / Indicator Verification Table", "Final Results and Closure", "verified-dataset", "snapshot", "Internal", "aggregate-only", range(9, 11), ["final indicator table", "RMF verification"], ["beneficiary-disaggregation", "performance-data"]),
  doc("D24", "Closure, Sustainability and Asset Record", "Final Results and Closure", "asset-register", "living-record", "Restricted", "after-clearance", ["P09", "P10"], ["closure checklist", "asset handover"], ["assets", "unresolved-actions"]),
  doc("D25", "Knowledge Product / KM Product Package", "Knowledge and Learning", "knowledge-product", "versioned-package", "Public", "after-clearance", ["P10"], ["case study", "innovation note", "knowledge sharing and learning product"], ["publication-rights", "consent"]),
  doc("D26", "Policy Uptake and Replication Evidence Record", "Knowledge and Learning", "uptake-evidence", "living-record", "Internal", "after-clearance", ["P10", "P11"], ["replication", "scale-up", "policy uptake"], ["claim-evidence", "partner-attribution"]),
  doc("D27", "Country Programme Results Report", "Knowledge and Reporting", "portfolio-report", "snapshot", "Internal", "after-clearance", range(9, 11), ["country portfolio report"], ["aggregate-results"]),
  doc("D28", "AMR / PIR Country Reporting Submission", "Knowledge and Reporting", "statutory-report", "snapshot", "Internal", "after-clearance", ["P11"], ["AMR", "PIR", "country reporting submission"], ["official-reporting", "beneficiary-disaggregation"]),
  doc("D29", "Evaluation and Audit Evidence Package", "Evaluation and Assurance", "evaluation-audit-package", "versioned-package", "Restricted", "after-clearance", range(9, 11), ["MTR", "terminal evaluation", "audit evidence"], ["assurance", "findings", "restricted-evidence"]),
  doc("D30", "Grant Modality / SGP 2.0 Special Initiative Record", "Grant Modality and Support", "modality-record", "configuration", "Internal", "after-clearance", allPhases, ["Grantmaker+", "CSO Challenge Program", "Microfinance Initiative"], ["eligibility-rules"]),
  doc("D31", "Responsible Person / Role Assignment Record", "Workflow and Access Control", "authority-record", "register", "Confidential", "restricted-only", allPhases, ["role assignment", "responsible person"], ["personal-data", "access-control", "authority"])
];

function stakeholder(
  code: StakeholderCode, canonicalLabel: string, stakeholderKind: string, identityMode: string, authorityBasis: string,
  defaultAccess: AccessTier, scopeDimensions: string[], phaseCodes: LifecyclePhase[], aliases: string[] = [],
  lifecycleLabels: Array<{ phases: LifecyclePhase[]; label: string }> = []
): StakeholderMetadata {
  const row = Number(code.slice(2)) + 1;
  return { code, canonicalLabel, stakeholderKind, identityMode, authorityBasis, defaultAccess, scopeDimensions, phaseCodes, aliases, lifecycleLabels, sourceWorkbookRange: `Stakeholder Map!A${row}:M${row}` };
}

export const STAKEHOLDER_METADATA: StakeholderMetadata[] = [
  stakeholder("ST01", "Project Proponent / Grantee Partner", "organization-and-contributor", "external account or delegated country-team entry", "Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.", "Restricted", ["country", "programme", "application", "grant"], range(2, 10), ["applicant", "project proponent", "grantee", "grantee partner"], [{ phases: range(2, 5), label: "Project proponent" }, { phases: range(6, 10), label: "Grantee partner" }]),
  stakeholder("ST02", "Community Members / Beneficiaries", "evidence-subject-and-contributor", "consent-governed evidence link; no login by default", "Consent, purpose and evidence visibility—not affiliation—govern use.", "Confidential", ["community", "grant", "evidence"], ["P03", "P06", "P08", "P09", "P10"], ["beneficiary", "local knowledge holder"]),
  stakeholder("ST03", "National Coordinator / National Project Management Team", "operational-role", "effective appointment", "Country-scoped appointment and explicit workflow assignment.", "Confidential", ["country", "programme", "grant", "function"], allPhases, ["NC", "national project management team"]),
  stakeholder("ST04", "Programme Assistant / Country Data Support", "operational-role", "effective appointment or delegation", "Country-scoped appointment/delegation limited to preparation and data support.", "Restricted", ["country", "programme", "grant", "function"], range(1, 11), ["PA", "country data support"]),
  stakeholder("ST05", "National Steering Committee / Country-Level Governance Structure", "committee", "effective committee membership", "Voting membership, conflict disposition, recusal and quorum at the decision date.", "Restricted", ["country", "programme", "agenda-item"], ["P00", "P01", "P05", "P08", "P09"], ["NSC", "steering committee", "country governance body"]),
  stakeholder("ST06", "Technical Reviewers / TAG", "independent-reviewer", "time-bound record assignment", "Eligible reviewer appointment, record assignment and conflict declaration.", "Restricted", ["country", "application", "review"], ["P04", "P05"], ["TAG", "expert reviewer"]),
  stakeholder("ST07", "UNDP Country Office / SGP Country Assurance Team", "undp-country-office-role", "UNDP country-office and country assignment", "UNDP mandate plus effective programme/assurance assignment.", "Confidential", ["country", "programme", "grant", "function"], ["P03", "P05", ...range(6, 9), "P11"], ["UNDP Country Office", "UNDP country assurance team"]),
  stakeholder("ST08", "National Host Institution / Responsible Party", "partner-organization-role", "effective organization relationship and appointment", "Implementation-route relationship plus assigned obligations.", "Restricted", ["country", "programme", "grant"], ["P00", "P06", "P07", "P08"], ["NHI", "Responsible Party", "host institution"]),
  stakeholder("ST09", "National Host Institution Director", "institutional-signatory", "effective appointment", "Appointment, signature mandate and any decision-specific constraint or recusal.", "Restricted", ["country", "institution", "grant", "agenda-item"], ["P00", ...range(5, 8)], ["NHI Director"]),
  stakeholder("ST10", "CPMT Regional Focal Point", "regional-role", "effective function-scoped appointment", "Regional appointment constrained by geography and function.", "Internal", ["region", "country", "programme", "function"], ["P00", "P01", "P11"], ["regional focal point"]),
  stakeholder("ST11", "CPMT Global M&E / KM Team", "global-role", "effective function-scoped appointment", "Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.", "Internal", ["global", "region", "country", "function"], allPhases, ["CPMT M&E/KM", "global knowledge team"]),
  stakeholder("ST12", "UNDP Global / Headquarters Team", "undp-global-role", "UNDP headquarters assignment", "UNDP mandate and function-scoped programme/data responsibility.", "Internal", ["global", "country", "function"], allPhases, ["UNDP", "UNDP headquarters", "UNDP finance and source-system team"]),
  stakeholder("ST13", "SGP Global Steering Committee", "global-governance-body", "governance membership or curated recipient", "Approved committee membership and agenda scope; no grant-level authority is inferred.", "Internal", ["global", "programme", "agenda-item"], ["P00", "P11"], ["Global Steering Committee"]),
  stakeholder("ST14", "GEF Secretariat", "external-reporting-counterpart", "approved reporting recipient or integration", "Approved output contract and purpose; no operational edit authority by default.", "Internal", ["global", "reporting-period"], ["P00", "P11"], ["GEF Secretariat"]),
  stakeholder("ST15", "GEF Council", "external-governance-recipient", "curated aggregate recipient", "Publication/recipient classification only; no operational workflow authority.", "Internal", ["global", "reporting-period"], ["P11"], ["Council"]),
  stakeholder("ST16", "Government / GEF OFP / MEA Focal Points", "programme-stakeholder", "affiliation plus explicit configured engagement", "Affiliation supplies context only; an appointment, assignment or evidence-bound approval is required for authority.", "Internal", ["country", "programme", "policy"], ["P00", "P10", "P11"], ["Government focal point", "GEF Operational Focal Point", "MEA focal point"]),
  stakeholder("ST17", "Evaluators / Auditors", "independent-assurance-role", "time-bound purpose-limited assignment", "Approved evidence scope, purpose, expiry and export controls.", "Restricted", ["country", "grant", "reporting-period", "purpose"], range(9, 11), ["MTR evaluator", "terminal evaluator", "auditor", "independent monitor"]),
  stakeholder("ST18", "Grantmaker+ / Strategic Grantee Partner", "special-initiative-organization", "organization relationship and modality", "Approved D30 modality plus effective organization/grant relationship.", "Restricted", ["country", "programme", "grant", "modality"], range(2, 11), ["Grantmaker+", "strategic grantee"]),
  stakeholder("ST19", "Partners / Co-financiers / CSO Networks", "partner-organization", "record-linked contributor", "Evidence-bound partnership or co-financing relationship; no implied platform account or approval right.", "Restricted", ["country", "grant", "commitment", "knowledge-product"], ["P04", "P08", "P10", "P11"], ["co-financier", "technical partner", "CSO network"]),
  stakeholder("ST20", "Public / External Users", "public-audience", "anonymous public access", "Cleared public classification only.", "Public", ["public"], ["P01", "P10", "P11"], ["researcher", "practitioner", "external knowledge user"]),
  stakeholder("ST21", "Platform Administrators / KLP System Owner", "system-owner", "privileged platform role with high-risk approvals", "Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.", "Confidential", ["platform", "global", "configuration", "audit"], allPhases, ["platform administrator", "system owner"])
];

const phaseUses = (
  primary: LifecyclePhase[] = [], prerequisite: LifecyclePhase[] = [], downstream: LifecyclePhase[] = [], crossCutting: LifecyclePhase[] = []
): PhaseEngagement[] => [
  ...primary.map((phaseCode) => ({ phaseCode, role: "primary" as const })),
  ...prerequisite.map((phaseCode) => ({ phaseCode, role: "prerequisite" as const })),
  ...downstream.map((phaseCode) => ({ phaseCode, role: "downstream-use" as const })),
  ...crossCutting.map((phaseCode) => ({ phaseCode, role: "cross-cutting-control" as const }))
];

function wf(
  id: WorkflowCode, workflowClass: WorkflowClass, scopeLevels: WorkflowScopeLevel[], initiation: WorkflowInitiation,
  repeatability: WorkflowRepeatability, controlPattern: WorkflowControlPattern, completionSemantics: string,
  reworkPolicy: string, sensitivity: AccessTier | "Mixed", uses: PhaseEngagement[]
): WorkflowMetadata {
  return { id, workflowClass, scopeLevels, initiation, repeatability, controlPattern, completionSemantics, reworkPolicy, sensitivity, phaseUses: uses };
}

export const WORKFLOW_METADATA: WorkflowMetadata[] = [
  wf("WF-001", "transactional", ["record", "country-programme"], "user", "once-per-record", "preparer-approver", "Accepted intake with canonical applicant and call linkage", "Return incomplete intake before acceptance; correct accepted identity through governance.", "Restricted", phaseUses(["P02"], ["P01"])),
  wf("WF-002", "transactional", ["record", "country-programme"], "user", "per-version", "preparer-approver", "Frozen complete application version", "Revise before submission; after submission create a governed successor version.", "Confidential", phaseUses(["P03", "P04"], ["P02"])),
  wf("WF-003", "assurance", ["record", "country-programme"], "event", "per-version", "independent-review", "Locked independent review recommendation", "Clarifications remain linked; a new source version requires a new review.", "Restricted", phaseUses(["P05"], ["P04"])),
  wf("WF-004", "governance", ["record", "country-programme"], "scheduled", "once-per-record", "committee-quorum", "Attested agenda-item decision and idempotent grant creation", "Unattested decisions may be corrected; attested outcomes require governed correction/supersession.", "Restricted", phaseUses(["P05"])),
  wf("WF-005", "transactional", ["grant", "country-programme"], "event", "recurring", "multi-stage-approval", "Closed grant with reconciled delivery, result and closure ledgers", "Return unmet gates; correct protected states through supersession and impact reconciliation.", "Confidential", phaseUses(range(6, 9))),
  wf("WF-006", "assurance", ["grant", "country-programme"], "scheduled", "recurring", "four-eyes", "Attested monitoring visit and independently verified actions", "Append follow-ups; frozen observations are never overwritten.", "Confidential", phaseUses(["P08"])),
  wf("WF-007", "assurance", ["grant", "country-programme"], "event", "recurring", "preparer-approver", "Country-validated evidence-linked result", "Return evidence gaps; validated values change only through governed correction.", "Restricted", phaseUses(["P08", "P09"])),
  wf("WF-008", "reporting", ["country-programme", "regional", "global"], "scheduled", "recurring", "multi-stage-approval", "Locked AMR/PIR snapshot with reconciled DOCX/XLSX/PDF/JSON outputs", "Return before lock; after lock supersede or correct with retained prior outputs.", "Internal", phaseUses(["P11"])),
  wf("WF-009", "governance", ["record", "country-programme", "global"], "request", "per-version", "multi-stage-approval", "Explicit storage, publication and AI/API eligibility decisions", "Revise or withhold before publication; publish a new cleared version after material change.", "Mixed", phaseUses(["P10"], [], ["P11"])),
  wf("WF-010", "reporting", ["country-programme", "regional", "global"], "request", "ad-hoc", "scope-and-policy", "Authorized scoped export with lineage manifest", "Change filters or request authority; exported manifests remain immutable evidence.", "Mixed", phaseUses(["P11"])),
  wf("WF-011", "governance", ["country-programme", "platform"], "user", "per-version", "multi-stage-approval", "Effective programme/call configuration ready for operations", "Create successor programme/configuration versions; preserve prior effective periods.", "Internal", phaseUses(["P00", "P01"], [], ["P11"])),
  wf("WF-012", "governance", ["record", "grant", "country-programme", "platform"], "request", "ad-hoc", "four-eyes", "Authorized correction with complete downstream impact manifest", "Withdraw before apply; applied corrections are idempotent and reversed only by a new authorized correction.", "Confidential", phaseUses([], [], [], ["P04", "P08", "P09", "P11"])),
  wf("WF-013", "assurance", ["grant", "country-programme"], "event", "per-version", "four-eyes", "Assured fully signed agreement version", "Return signature/authority gaps; signed instruments are superseded rather than edited.", "Confidential", phaseUses(["P06", "P07"])),
  wf("WF-014", "assurance", ["grant", "global"], "source-import", "recurring", "preparer-approver", "Reconciled authoritative finance status", "Resolve variances or correct source references; never collect banking credentials.", "Confidential", phaseUses(["P07", "P08", "P09"], [], ["P11"])),
  wf("WF-015", "assurance", ["record", "grant", "country-programme"], "event", "recurring", "four-eyes", "Closed safeguards/risk case with verified evidence", "Return missing evidence; reopen only through a governed successor/follow-up case.", "Confidential", phaseUses(["P06", "P08"], ["P03"])),
  wf("WF-016", "assurance", ["global"], "source-import", "recurring", "preparer-approver", "Acknowledged versioned UNDP data exchange with complete exceptions", "Reject/quarantine invalid schemas; replay is idempotent against source identity.", "Confidential", phaseUses(["P07", "P11"])),
  wf("WF-017", "master-data", ["record", "country-programme"], "user", "per-version", "four-eyes", "Canonical organization with eligibility and continuity history", "Merge/rollback and protected changes use governed correction with retained aliases.", "Confidential", phaseUses(["P02"])),
  wf("WF-018", "master-data", ["record", "country-programme", "regional", "global"], "user", "recurring", "four-eyes", "Effective person, appointment, delegation and committee authority", "End-date/revoke authority; never rewrite historical attribution or infer authority from affiliation.", "Confidential", phaseUses(["P00", "P05"])),
  wf("WF-019", "administrative", ["country-programme", "regional", "global", "platform"], "scheduled", "recurring", "four-eyes", "Effective reporting-cycle configuration", "Amend before activation; active cycles change through approved successor configuration.", "Internal", phaseUses(["P11"])),
  wf("WF-020", "administrative", ["account", "record"], "request", "ad-hoc", "single-owner", "Durable scoped support case and resolution", "Reopen with a new event; support never bypasses business authorization.", "Restricted", phaseUses([], [], [], ["P00", "P11"])),
  wf("WF-021", "administrative", ["account", "platform"], "user", "recurring", "single-owner", "Durable role-aware learning progress", "Resume or reset account progress without changing operational authority.", "Internal", phaseUses([], [], [], ["P00", "P11"])),
  wf("WF-022", "administrative", ["account", "record"], "user", "recurring", "single-owner", "Durable assignment-scoped saved work and assistant history", "Remove or replace account artifacts; scope changes never widen underlying access.", "Restricted", phaseUses([], [], [], ["P00", "P11"])),
  wf("WF-023", "administrative", ["account", "platform"], "user", "ad-hoc", "scope-and-policy", "Read-only role-scoped lifecycle evidence export", "Exclude out-of-scope data and provide no authoritative import path.", "Confidential", phaseUses([], [], [], ["P00", "P11"])),
  wf("WF-024", "administrative", ["global", "platform"], "user", "recurring", "scope-and-policy", "Current platform status with governed-workspace routing and retained audit", "Refresh diagnostics or continue the required change in its owning workflow; the administration view creates no parallel state.", "Confidential", phaseUses([], [], [], ["P00", "P11"])),
  wf("WF-025", "composite", ["record", "grant", "country-programme", "regional", "global", "platform"], "system", "composite", "multi-stage-approval", "Reconciled provenance graph from programme setup to official reporting", "Failures remain at their owning workflow; correction links preserve every superseded state.", "Mixed", phaseUses(allPhases)),
  wf("WF-026", "governance", ["country-programme", "global"], "event", "per-version", "four-eyes", "Approved balanced allocation or recoding event", "Reject unbalanced/stale entries; reversal is a new balanced event.", "Confidential", phaseUses(["P06", "P07"], ["P01"], ["P11"])),
  wf("WF-027", "assurance", ["global"], "source-import", "idempotent-replay", "four-eyes", "Applied and reconciled row-complete financial import", "Quarantine exceptions; replay cannot duplicate applied ledger effects.", "Confidential", phaseUses(["P07", "P08", "P09"], [], ["P11"])),
  wf("WF-028", "governance", ["country-programme", "global"], "scheduled", "recurring", "multi-stage-approval", "Locked annual work plan and budget version", "Return incomplete plans; locked versions change only by an approved successor.", "Confidential", phaseUses(["P07", "P08"], ["P00"], ["P11"])),
  wf("WF-029", "assurance", ["record", "grant", "country-programme", "global"], "event", "recurring", "four-eyes", "Resolved, independently verified or governed-waived QA issue", "Reopen with new evidence; waivers expire and never erase the original issue.", "Confidential", phaseUses([], [], [], ["P02", "P04", "P08", "P09", "P11"])),
  wf("WF-030", "governance", ["country-programme", "regional", "global"], "scheduled", "per-version", "multi-stage-approval", "Published human-decided transition assessment", "Recalculate on a new source version; published decisions are superseded, not overwritten.", "Internal", phaseUses(["P11"], [], ["P00"])),
  wf("WF-031", "reporting", ["regional", "global"], "scheduled", "recurring", "multi-stage-approval", "Published reconciled official reporting period and lineage manifest", "Resolve gates before freeze; republish only through a successor/corrected period.", "Internal", phaseUses(["P11"]))
];

export const PHASE_METADATA_BY_CODE = Object.fromEntries(LIFECYCLE_PHASE_METADATA.map((item) => [item.code, item])) as Record<LifecyclePhase, LifecyclePhaseMetadata>;
export const DOCUMENT_METADATA_BY_CODE = Object.fromEntries(DOCUMENT_METADATA.map((item) => [item.code, item])) as Record<DocumentCode, DocumentMetadata>;
export const STAKEHOLDER_METADATA_BY_CODE = Object.fromEntries(STAKEHOLDER_METADATA.map((item) => [item.code, item])) as Record<StakeholderCode, StakeholderMetadata>;
export const WORKFLOW_METADATA_BY_ID = Object.fromEntries(WORKFLOW_METADATA.map((item) => [item.id, item])) as Record<WorkflowCode, WorkflowMetadata>;
