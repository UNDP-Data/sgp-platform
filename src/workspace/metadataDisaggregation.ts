import type { DocumentCode, LifecyclePhase, StakeholderCode } from "../operations/operationalData";
import { STAKEHOLDER_METADATA_BY_CODE, type WorkflowCode } from "./lifecycleMetadata";

export type PhaseActivityCode = `${LifecyclePhase}-${string}`;
export type DocumentComponentCode = `${DocumentCode}-${string}`;
export type StakeholderRoleCode = `${StakeholderCode}-${string}`;
export type WorkflowSubprocessCode = `${WorkflowCode}-${string}`;
export type IndependenceCharacteristic =
  | "authority" | "state-transition" | "versioning" | "classification"
  | "evidence" | "retention" | "reporting-export" | "relationship" | "semantic-ambiguity";

type MaterialChild = {
  independentCharacteristics: IndependenceCharacteristic[];
};

export type PhaseActivityMetadata = MaterialChild & {
  code: PhaseActivityCode;
  parentCode: LifecyclePhase;
  label: string;
  activityKind: "setup" | "submission" | "review" | "decision" | "assurance" | "delivery" | "reporting" | "closure" | "control";
  workflowIds: WorkflowCode[];
};

export type DocumentComponentMetadata = MaterialChild & {
  code: DocumentComponentCode;
  parentCode: DocumentCode;
  label: string;
  componentKind: "form" | "narrative" | "dataset" | "evidence" | "decision" | "register" | "financial" | "control" | "publication";
  requiredness: "required" | "conditional";
  workflowIds: WorkflowCode[];
};

export type StakeholderRoleMetadata = MaterialChild & {
  code: StakeholderRoleCode;
  parentCode: StakeholderCode;
  label: string;
  roleKind: "operator" | "reviewer" | "decision-maker" | "assurance" | "administrator";
  authorityBoundary: string;
  phaseCodes: LifecyclePhase[];
  workflowIds: WorkflowCode[];
};

export type WorkflowSubprocessMetadata = MaterialChild & {
  code: WorkflowSubprocessCode;
  parentWorkflowId: WorkflowCode;
  label: string;
  sequence: number;
};

type PhaseRow = [string, string, PhaseActivityMetadata["activityKind"], WorkflowCode[], IndependenceCharacteristic[]];
type DocumentRow = [string, string, DocumentComponentMetadata["componentKind"], WorkflowCode[], IndependenceCharacteristic[], DocumentComponentMetadata["requiredness"]?];
type StakeholderRow = [string, string, StakeholderRoleMetadata["roleKind"], string, WorkflowCode[], IndependenceCharacteristic[], LifecyclePhase[]?];
type WorkflowRow = [string, string, IndependenceCharacteristic[]];

const phaseChildren = (parentCode: LifecyclePhase, rows: PhaseRow[]) => rows.map(([suffix, label, activityKind, workflowIds, independentCharacteristics]) => ({
  code: `${parentCode}-${suffix}` as PhaseActivityCode, parentCode, label, activityKind,
  workflowIds, independentCharacteristics
}));
const documentChildren = (parentCode: DocumentCode, rows: DocumentRow[]) => rows.map(([suffix, label, componentKind, workflowIds, independentCharacteristics, requiredness = "required"]) => ({
  code: `${parentCode}-${suffix}` as DocumentComponentCode, parentCode, label, componentKind, requiredness,
  workflowIds, independentCharacteristics
}));
const stakeholderChildren = (parentCode: StakeholderCode, rows: StakeholderRow[]) => rows.map(([suffix, label, roleKind, authorityBoundary, workflowIds, independentCharacteristics, phaseCodes]) => ({
  code: `${parentCode}-${suffix}` as StakeholderRoleCode, parentCode, label, roleKind, authorityBoundary,
  phaseCodes: phaseCodes || STAKEHOLDER_METADATA_BY_CODE[parentCode].phaseCodes, workflowIds,
  independentCharacteristics
}));
const workflowChildren = (parentWorkflowId: WorkflowCode, rows: WorkflowRow[]) => rows.map(([suffix, label, independentCharacteristics], index) => ({
  code: `${parentWorkflowId}-${suffix}` as WorkflowSubprocessCode, parentWorkflowId, label, sequence: index + 1,
  independentCharacteristics
}));

export const METADATA_MATERIALITY_STANDARD = {
  model: "sparse-explicit",
  inclusionCriteria: [
    "Different accountable authority or delegated role",
    "Independent state transition, approval or gate",
    "Independent version history",
    "Independent classification or access control",
    "Independent evidence or retention obligation",
    "Independent reporting, search, linking or export behavior",
    "Independent relationship requiring lifecycle control",
    "Material semantic ambiguity that a normal field or step cannot resolve"
  ],
  applicationRule: "Do not create a child for a heading, ordinary field, duplicate stage label or inherited behavior. Every retained child declares its criterion and exact workflow applicability."
} as const;

export const METADATA_CODING_STANDARD = {
  phaseActivity: "P##-CHILD",
  documentComponent: "D##-CHILD",
  stakeholderRole: "ST##-CHILD",
  workflowSubprocess: "WF-###-CHILD"
} as const;

export const METADATA_COMPATIBILITY_RULE = "Parent P, D, ST and WF codes remain stable; child codes refine rather than replace their parents.";

export const PHASE_ACTIVITY_METADATA: PhaseActivityMetadata[] = [
  ...phaseChildren("P00", [["STRATEGY", "Strategy version", "setup", ["WF-011"], ["versioning"]], ["GOV", "Governance setup", "setup", ["WF-018"], ["authority", "relationship"]]]),
  ...phaseChildren("P01", [["CALL", "Call configuration", "setup", ["WF-011"], ["versioning"]], ["LAUNCH", "Launch decision", "decision", ["WF-001", "WF-011"], ["authority", "state-transition"]]]),
  ...phaseChildren("P02", [["ORG", "Canonical organization", "setup", ["WF-017"], ["relationship"]], ["ELIG", "Eligibility decision", "decision", ["WF-002", "WF-017"], ["authority", "versioning"]]]),
  ...phaseChildren("P03", [["CONCEPT", "Concept version", "submission", ["WF-002"], ["versioning"]], ["PLAN", "Planning support decision", "decision", ["WF-002"], ["authority", "state-transition"]]]),
  ...phaseChildren("P04", [["SCREEN", "NC screening decision", "review", ["WF-002"], ["authority", "state-transition"]], ["PROPOSAL", "Full proposal version", "submission", ["WF-002"], ["versioning"]], ["SUBMIT", "Frozen proposal submission", "submission", ["WF-002"], ["state-transition", "versioning"]]]),
  ...phaseChildren("P05", [["TECH", "Independent technical appraisal", "review", ["WF-003"], ["authority", "evidence"]], ["GOV", "Country governance decision", "decision", ["WF-004"], ["authority", "state-transition"]], ["REVISE", "Governed proposal revision", "submission", ["WF-003", "WF-004"], ["versioning", "state-transition"]]]),
  ...phaseChildren("P06", [["SAFE", "Safeguards clearance", "assurance", ["WF-015"], ["authority", "classification"]], ["VERIFY", "Pre-award verification", "assurance", ["WF-013"], ["authority", "evidence"]], ["CONTRACT", "Agreement preparation", "decision", ["WF-005", "WF-013"], ["versioning", "state-transition"]]]),
  ...phaseChildren("P07", [["SIGN", "Agreement signature", "decision", ["WF-013"], ["authority", "evidence"]], ["ACTIVATE", "Grant activation", "decision", ["WF-005"], ["authority", "state-transition"]], ["DISBURSE", "First disbursement", "delivery", ["WF-005", "WF-014"], ["state-transition", "evidence"]]]),
  ...phaseChildren("P08", [["PROGRESS", "Progress report cycle", "reporting", ["WF-005"], ["versioning", "reporting-export"]], ["MONITOR", "Field monitoring visit", "assurance", ["WF-006"], ["evidence", "classification"]], ["TRANCHE", "Tranche decision", "decision", ["WF-005", "WF-014"], ["authority", "state-transition"]], ["CORRECT", "Corrective action", "control", ["WF-012", "WF-029"], ["state-transition", "evidence"]]]),
  ...phaseChildren("P09", [["TECH", "Final technical report", "reporting", ["WF-005"], ["versioning", "reporting-export"]], ["FINANCE", "Financial acquittal", "assurance", ["WF-005", "WF-014"], ["authority", "evidence"]], ["ASSET", "Asset handover", "closure", ["WF-005"], ["relationship", "evidence"]], ["CLOSE", "Grant closure decision", "closure", ["WF-005"], ["authority", "state-transition"]]]),
  ...phaseChildren("P10", [["RIGHTS", "Rights and consent clearance", "assurance", ["WF-009"], ["authority", "classification"]], ["PUBLISH", "Publication decision", "decision", ["WF-009"], ["authority", "state-transition"]], ["UPTAKE", "Replication and uptake evidence", "reporting", ["WF-009"], ["evidence", "reporting-export"]]]),
  ...phaseChildren("P11", [["PREPARE", "Country report preparation", "reporting", ["WF-008"], ["versioning", "reporting-export"]], ["QA", "Results and RMF QA", "assurance", ["WF-008", "WF-029"], ["authority", "evidence"]], ["ENDORSE", "Country endorsement", "decision", ["WF-008"], ["authority", "state-transition"]], ["LOCK", "Reporting-period lock", "control", ["WF-008", "WF-031"], ["authority", "versioning"]], ["AGGREGATE", "Global aggregation and publication", "reporting", ["WF-031"], ["reporting-export", "state-transition"]], ["EVAL", "Evaluation and audit", "assurance", ["WF-031"], ["authority", "evidence"]]])
];

export const DOCUMENT_COMPONENT_METADATA: DocumentComponentMetadata[] = [
  ...documentChildren("D04", [["IDENTITY", "Organization identity record", "register", ["WF-017"], ["relationship"]], ["ELIG", "Eligibility assessment", "decision", ["WF-002", "WF-017"], ["authority", "versioning"]], ["BANK", "Bank-readiness verification", "financial", ["WF-017"], ["classification", "evidence"], "conditional"]]),
  ...documentChildren("D06", [["CONSULT", "Consultation evidence", "evidence", ["WF-002", "WF-006"], ["evidence", "classification"]], ["CONSENT", "Consent decision", "control", ["WF-002", "WF-006", "WF-009"], ["authority", "classification"]]]),
  ...documentChildren("D07", [["BENEFICIARY", "Beneficiary evidence", "dataset", ["WF-006"], ["evidence", "classification"]], ["GRIEVANCE", "Grievance evidence", "evidence", ["WF-006"], ["classification", "state-transition"], "conditional"], ["CONSENT", "Implementation consent", "control", ["WF-006", "WF-009"], ["authority", "classification"], "conditional"]]),
  ...documentChildren("D12", [["WORKPLAN", "Workplan version", "dataset", ["WF-002", "WF-005"], ["versioning"]], ["RESULTS", "Results framework version", "dataset", ["WF-002", "WF-007"], ["versioning", "reporting-export"]], ["ME", "M&E plan version", "narrative", ["WF-002", "WF-007"], ["versioning", "evidence"]]]),
  ...documentChildren("D13", [["SCREEN", "Safeguards screening", "form", ["WF-002", "WF-015"], ["authority", "classification"]], ["CONDITION", "Safeguards condition register", "register", ["WF-015"], ["state-transition", "relationship"]], ["INCIDENT", "Safeguards incident", "evidence", ["WF-015"], ["classification", "evidence"], "conditional"]]),
  ...documentChildren("D16", [["QUORUM", "Quorum evidence", "control", ["WF-004"], ["authority", "evidence"]], ["CONFLICT", "Conflict disposition", "control", ["WF-004"], ["authority", "classification"], "conditional"], ["DECISION", "Governance decision", "decision", ["WF-004", "WF-013"], ["authority", "state-transition"]], ["MINUTES", "Attested minutes", "evidence", ["WF-004"], ["versioning", "evidence"]]]),
  ...documentChildren("D17", [["SIGN", "Signature package", "decision", ["WF-005", "WF-013"], ["authority", "evidence"]], ["CONDITION", "Activation conditions", "control", ["WF-005", "WF-013"], ["state-transition", "evidence"]]]),
  ...documentChildren("D18", [["PAYMENT", "Disbursement event", "financial", ["WF-005", "WF-014"], ["state-transition", "evidence"]], ["RECONCILE", "Payment reconciliation", "control", ["WF-014"], ["authority", "evidence"]]]),
  ...documentChildren("D19", [["TECH", "Technical progress report", "narrative", ["WF-005", "WF-008"], ["versioning", "reporting-export"]], ["FINANCE", "Financial progress report", "financial", ["WF-005", "WF-008"], ["authority", "reporting-export"]]]),
  ...documentChildren("D20", [["VISIT", "Monitoring visit evidence", "evidence", ["WF-006"], ["versioning", "classification"]], ["ACTION", "Corrective action register", "register", ["WF-006", "WF-012", "WF-029"], ["state-transition", "relationship"]], ["VERIFY", "Independent closure verification", "decision", ["WF-006", "WF-029"], ["authority", "evidence"], "conditional"]]),
  ...documentChildren("D21", [["COMMIT", "Co-financing commitment", "financial", ["WF-005", "WF-007", "WF-008"], ["versioning", "semantic-ambiguity"]], ["ACTUAL", "Co-financing actual", "financial", ["WF-005", "WF-007", "WF-008", "WF-014"], ["evidence", "reporting-export"], "conditional"]]),
  ...documentChildren("D22", [["TECH", "Final technical report", "narrative", ["WF-005"], ["versioning", "reporting-export"]], ["FINANCE", "Final financial report", "financial", ["WF-005"], ["authority", "reporting-export"]]]),
  ...documentChildren("D24", [["ASSET", "Asset handover register", "register", ["WF-005"], ["relationship", "evidence"]], ["ACTION", "Unresolved closure actions", "register", ["WF-005"], ["state-transition", "relationship"], "conditional"]]),
  ...documentChildren("D25", [["RIGHTS", "Rights clearance", "control", ["WF-009"], ["authority", "classification"]], ["PUBLISH", "Publication record", "decision", ["WF-009"], ["authority", "state-transition"]]]),
  ...documentChildren("D29", [["EVAL", "Evaluation evidence", "evidence", ["WF-031"], ["authority", "evidence"], "conditional"], ["AUDIT", "Audit evidence", "evidence", ["WF-031"], ["authority", "classification"], "conditional"], ["RESPONSE", "Management response", "control", ["WF-031"], ["state-transition", "evidence"], "conditional"]]),
  ...documentChildren("D31", [["PERSON", "Person identity", "register", ["WF-018"], ["relationship", "classification"]], ["APPOINT", "Appointment", "register", ["WF-003", "WF-018", "WF-019"], ["authority", "versioning"]], ["DELEGATE", "Delegation", "register", ["WF-018"], ["authority", "versioning"], "conditional"], ["COMMITTEE", "Committee", "register", ["WF-004", "WF-018"], ["authority", "relationship"]], ["MEMBER", "Committee membership", "register", ["WF-004", "WF-018"], ["authority", "versioning"], "conditional"], ["CONFLICT", "Conflict declaration", "control", ["WF-003", "WF-004", "WF-018"], ["authority", "classification"], "conditional"], ["RECUSE", "Recusal decision", "decision", ["WF-004", "WF-018"], ["authority", "state-transition"], "conditional"], ["ASSIGN", "Record assignment", "register", ["WF-003", "WF-018", "WF-019"], ["authority", "relationship"], "conditional"]])
];

export const STAKEHOLDER_ROLE_METADATA: StakeholderRoleMetadata[] = [
  ...stakeholderChildren("ST03", [["NC", "National Coordinator", "decision-maker", "Country appointment plus workflow assignment; independent review and committee authority remain separate.", ["WF-001", "WF-002", "WF-003", "WF-004", "WF-005", "WF-006", "WF-007", "WF-008", "WF-011", "WF-017", "WF-018", "WF-019", "WF-028"], ["authority", "semantic-ambiguity"]], ["NPMT", "National project management team member", "operator", "Performs only the functions in an effective appointment or delegation.", ["WF-002", "WF-005", "WF-006", "WF-007", "WF-008"], ["authority", "semantic-ambiguity"]]]),
  ...stakeholderChildren("ST05", [["BODY", "Country governance body", "decision-maker", "Acts only through a valid meeting and agenda item.", ["WF-004"], ["authority", "relationship"], ["P05"]], ["MEMBER", "Committee member", "decision-maker", "A vote requires effective membership and no active recusal.", ["WF-004"], ["authority", "state-transition"], ["P05"]], ["CHAIR", "Committee chair", "decision-maker", "Chair authority does not replace quorum or member decisions.", ["WF-004", "WF-018"], ["authority", "semantic-ambiguity"]], ["SECRETARY", "Committee secretariat", "operator", "Maintains agenda, attendance and minutes without inheriting a vote.", ["WF-004", "WF-018"], ["authority", "semantic-ambiguity"]]]),
  ...stakeholderChildren("ST07", [["PROGRAMME", "UNDP programme assurance user", "assurance", "Provides UNDP assurance without changing country governance decisions.", ["WF-005", "WF-008", "WF-011", "WF-013", "WF-016"], ["authority", "semantic-ambiguity"]], ["SAFE", "UNDP safeguards reviewer", "assurance", "Clears conditions only within delegated UNDP authority.", ["WF-015"], ["authority", "classification"]], ["FINANCE", "UNDP finance liaison", "assurance", "Confirms authoritative UNDP finance references without changing source transactions.", ["WF-005", "WF-014", "WF-016"], ["authority", "evidence"]]]),
  ...stakeholderChildren("ST09", [["ORG", "Organization signatory", "decision-maker", "Signs only for the linked organization and effective mandate.", ["WF-005", "WF-013"], ["authority", "relationship"]], ["UNDP", "UNDP signatory", "decision-maker", "Signs only within an effective UNDP delegation.", ["WF-013"], ["authority", "relationship"]], ["DELEGATE", "Delegated signatory", "decision-maker", "Delegation scope and dates are frozen with the signature.", ["WF-005", "WF-013"], ["authority", "versioning"]]]),
  ...stakeholderChildren("ST10", [["REGIONAL", "Regional adviser", "reviewer", "Regional review cannot substitute for country or global approval.", ["WF-011", "WF-030"], ["authority", "semantic-ambiguity"]], ["PORTFOLIO", "Portfolio manager", "decision-maker", "Authority is limited to the assigned portfolio and control gate.", ["WF-005", "WF-026", "WF-028", "WF-029", "WF-030"], ["authority", "relationship"], ["P06", "P07", "P08", "P09", "P11"]], ["LEAD", "Programme lead", "decision-maker", "Programme authority is explicit and effective-dated.", ["WF-011"], ["authority", "versioning"]]]),
  ...stakeholderChildren("ST11", [["ME", "M&E specialist", "reviewer", "Validates results without editing country-owned evidence.", ["WF-007", "WF-008"], ["authority", "evidence"], ["P08", "P09", "P11"]], ["QA", "Quality assurance specialist", "assurance", "Verifies rules and dispositions independently.", ["WF-008", "WF-010", "WF-019", "WF-029", "WF-031"], ["authority", "evidence"], ["P08", "P09", "P11"]], ["REPORT", "Reporting specialist", "operator", "Prepares or validates only the assigned reporting stage.", ["WF-008", "WF-031"], ["authority", "reporting-export"], ["P11"]], ["KM", "Knowledge management specialist", "operator", "Manages rights-cleared knowledge use.", ["WF-009"], ["authority", "classification"], ["P10", "P11"]], ["PUBLISH", "Publication owner", "decision-maker", "Publication approval remains distinct from storage access.", ["WF-009", "WF-031"], ["authority", "state-transition"], ["P10", "P11"]]]),
  ...stakeholderChildren("ST12", [["FINADMIN", "UNDP finance source owner", "administrator", "Owns UNDP source and reconciliation controls without changing project evidence.", ["WF-014", "WF-026", "WF-027", "WF-028", "WF-031"], ["authority", "evidence"]], ["INTEGRATE", "UNDP source-system owner", "administrator", "Maintains UNDP source contracts without business approval or platform-administration authority.", ["WF-016", "WF-027"], ["authority", "semantic-ambiguity"]]]),
  ...stakeholderChildren("ST13", [["RMF", "RMF owner", "decision-maker", "Owns indicator definitions and rule versions, not country values.", ["WF-028", "WF-030"], ["authority", "versioning"], ["P11"]], ["STEWARD", "Results data steward", "assurance", "Controls data definitions and quality lineage.", ["WF-028", "WF-030"], ["authority", "evidence"], ["P09", "P11"]]]),
  ...stakeholderChildren("ST17", [["EVALUATOR", "Independent evaluator", "reviewer", "Time-bound evaluation assignment cannot edit source records.", ["WF-010"], ["authority", "evidence"]], ["AUDITOR", "Independent auditor", "assurance", "Audit access is time-bound, read-oriented and evidence scoped.", ["WF-024"], ["authority", "classification"]], ["MONITOR", "Independent monitor", "assurance", "May verify assigned evidence but cannot self-approve remediation.", ["WF-006"], ["authority", "evidence"], ["P08"]]]),
  ...stakeholderChildren("ST21", [["OPERATOR", "Platform operator", "administrator", "Reviews actual local service diagnostics without assuming programme authority.", ["WF-023", "WF-024"], ["authority", "semantic-ambiguity"]], ["IAM", "Platform appointment administrator", "administrator", "Maintains governed appointment links without claiming an enterprise identity service.", ["WF-018"], ["authority", "relationship"]], ["META", "Metadata steward", "administrator", "Publishes controlled reporting catalogue versions without changing business records.", ["WF-019"], ["authority", "versioning"]], ["PRODUCT", "Platform product owner", "decision-maker", "Owns product boundaries, not country or grant decisions.", ["WF-011", "WF-025"], ["authority", "semantic-ambiguity"]]])
];

export const WORKFLOW_SUBPROCESS_METADATA: WorkflowSubprocessMetadata[] = [
  ...workflowChildren("WF-002", [["CONCEPT", "Concept version", ["versioning"]], ["SCREEN", "NC screening decision", ["authority", "state-transition"]], ["PROPOSAL", "Frozen full proposal", ["versioning", "state-transition"]]]),
  ...workflowChildren("WF-005", [["ACTIVATE", "Grant activation", ["authority", "state-transition"]], ["TRANCHE", "Tranche authorization", ["authority", "evidence"]], ["PROGRESS", "Progress reporting cycle", ["versioning", "reporting-export"]], ["CLOSE", "Grant closure", ["authority", "state-transition"]]]),
  ...workflowChildren("WF-006", [["VISIT", "Attested monitoring visit", ["versioning", "evidence"]], ["REMEDIATE", "Corrective action", ["state-transition", "relationship"]], ["VERIFY", "Independent closure verification", ["authority", "evidence"]]]),
  ...workflowChildren("WF-008", [["PREPARE", "Country report preparation", ["versioning", "reporting-export"]], ["ENDORSE", "Country endorsement", ["authority", "state-transition"]], ["VALIDATE", "Independent validation", ["authority", "evidence"]], ["LOCK", "Snapshot lock and output", ["versioning", "reporting-export"]]]),
  ...workflowChildren("WF-009", [["RIGHTS", "Rights clearance", ["authority", "classification"]], ["PUBLISH", "Publication decision", ["authority", "state-transition"]], ["ACCESS", "API and AI eligibility", ["classification", "reporting-export"]], ["UPTAKE", "Knowledge uptake", ["evidence", "reporting-export"]]]),
  ...workflowChildren("WF-011", [["PROGRAMME", "Country programme approval", ["authority", "versioning"]], ["CALL", "Call configuration and launch", ["authority", "state-transition"]]]),
  ...workflowChildren("WF-012", [["REQUEST", "Correction request", ["versioning", "evidence"]], ["APPROVE", "Independent correction approval", ["authority", "state-transition"]], ["APPLY", "Atomic correction application", ["state-transition", "relationship"]], ["RECONCILE", "Downstream reconciliation", ["evidence", "reporting-export"]]]),
  ...workflowChildren("WF-013", [["ASSURE", "Agreement assurance", ["authority", "evidence"]], ["SIGN", "Agreement signature", ["authority", "state-transition"]]]),
  ...workflowChildren("WF-014", [["IMPORT", "Authoritative finance import", ["versioning", "evidence"]], ["RECONCILE", "Transaction reconciliation", ["authority", "evidence"]], ["SIGNOFF", "Finance sign-off", ["authority", "state-transition"]]]),
  ...workflowChildren("WF-015", [["SCREEN", "Safeguards screening", ["authority", "classification"]], ["CONDITION", "Condition lifecycle", ["state-transition", "relationship"]], ["INCIDENT", "Incident lifecycle", ["classification", "evidence"]]]),
  ...workflowChildren("WF-016", [["VALIDATE", "Source exchange validation", ["versioning", "evidence"]], ["ACK", "UNDP source acknowledgement", ["authority", "state-transition"]]]),
  ...workflowChildren("WF-017", [["IDENTITY", "Canonical organization identity", ["relationship", "versioning"]], ["ELIG", "Eligibility decision", ["authority", "state-transition"]], ["MERGE", "Governed merge or separation", ["authority", "relationship"]]]),
  ...workflowChildren("WF-018", [["APPOINT", "Appointment authority", ["authority", "versioning"]], ["DELEGATE", "Delegated authority", ["authority", "versioning"]], ["COMMITTEE", "Committee membership authority", ["authority", "relationship"]], ["CONFLICT", "Conflict and recusal decision", ["authority", "classification"]]]),
  ...workflowChildren("WF-019", [["CONFIG", "Reporting-cycle configuration", ["versioning"]], ["APPROVE", "Independent configuration approval", ["authority", "state-transition"]], ["ACTIVATE", "Cycle activation", ["authority", "state-transition"]], ["AMEND", "Governed cycle amendment", ["versioning", "reporting-export"]]]),
  ...workflowChildren("WF-026", [["ALLOCATE", "Allocation event", ["authority", "evidence"]], ["RECODE", "Balanced recoding", ["state-transition", "relationship"]], ["REVERSE", "Governed reversal", ["authority", "versioning"]]]),
  ...workflowChildren("WF-027", [["VALIDATE", "Row-complete validation", ["evidence", "versioning"]], ["QUARANTINE", "Exception quarantine", ["classification", "state-transition"]], ["APPLY", "Atomic ledger apply", ["authority", "state-transition"]], ["RECONCILE", "Control-total reconciliation", ["evidence", "reporting-export"]]]),
  ...workflowChildren("WF-028", [["PLAN", "Annual work plan version", ["versioning", "reporting-export"]], ["REVIEW", "Independent budget review", ["authority", "evidence"]], ["LOCK", "Approved plan lock", ["authority", "state-transition"]]]),
  ...workflowChildren("WF-029", [["REMEDIATE", "Issue remediation", ["state-transition", "evidence"]], ["VERIFY", "Independent verification", ["authority", "evidence"]], ["WAIVE", "Time-bound waiver", ["authority", "versioning"]]]),
  ...workflowChildren("WF-030", [["CALCULATE", "Versioned readiness calculation", ["versioning", "reporting-export"]], ["DECIDE", "Independent human decision", ["authority", "state-transition"]], ["PUBLISH", "Transition assessment publication", ["authority", "reporting-export"]]]),
  ...workflowChildren("WF-031", [["REPORT", "Official reporting publication", ["authority", "reporting-export"]], ["PROJECT", "Governed projection scenario", ["versioning", "semantic-ambiguity"]]])
];

function groupByParent<T extends { parentCode: string }>(items: T[]) {
  return items.reduce<Record<string, T[]>>((groups, item) => { (groups[item.parentCode] ||= []).push(item); return groups; }, {});
}
export const PHASE_ACTIVITIES_BY_PARENT = groupByParent(PHASE_ACTIVITY_METADATA) as Partial<Record<LifecyclePhase, PhaseActivityMetadata[]>>;
export const DOCUMENT_COMPONENTS_BY_PARENT = groupByParent(DOCUMENT_COMPONENT_METADATA) as Partial<Record<DocumentCode, DocumentComponentMetadata[]>>;
export const STAKEHOLDER_ROLES_BY_PARENT = groupByParent(STAKEHOLDER_ROLE_METADATA) as Partial<Record<StakeholderCode, StakeholderRoleMetadata[]>>;
export const WORKFLOW_SUBPROCESSES_BY_PARENT = WORKFLOW_SUBPROCESS_METADATA.reduce<Record<string, WorkflowSubprocessMetadata[]>>((groups, item) => { (groups[item.parentWorkflowId] ||= []).push(item); return groups; }, {}) as Partial<Record<WorkflowCode, WorkflowSubprocessMetadata[]>>;
