import type { DocumentCode, LifecyclePhase, StakeholderCode } from "../operations/operationalData";
import {
  DOCUMENT_METADATA_BY_CODE, PHASE_METADATA_BY_CODE, WORKFLOW_METADATA_BY_ID,
  type AccessTier, type DocumentRecordMode, type PhaseEngagement, type PublicationPolicy, type WorkflowMetadata
} from "./lifecycleMetadata";
import {
  DOCUMENT_COMPONENTS_BY_PARENT, PHASE_ACTIVITIES_BY_PARENT, STAKEHOLDER_ROLES_BY_PARENT, WORKFLOW_SUBPROCESSES_BY_PARENT,
  type DocumentComponentMetadata, type PhaseActivityMetadata, type StakeholderRoleMetadata, type WorkflowSubprocessMetadata
} from "./metadataDisaggregation";

export type WorkflowId = `WF-${string}`;
export type RaciRole = "Responsible" | "Accountable" | "Consulted" | "Informed";

export type WorkflowStakeholderEngagement = {
  participant: string;
  stakeholderCodes: StakeholderCode[];
  raci: RaciRole;
  engagementFunction: "performs" | "authorizes" | "contributes" | "receives";
  contribution: string;
  handoff: string;
};

export type WorkflowDocumentUse = {
  code: DocumentCode;
  directions: Array<"input" | "output">;
  inputRole?: "governing-source" | "decision-source" | "evidence-source";
  outputRole?: "created-record" | "updated-living-record" | "frozen-output" | "published-output";
  businessPackage: string;
  artifactForm: string;
  recordMode: DocumentRecordMode;
  classification: AccessTier;
  publicationPolicy: PublicationPolicy;
  versionPolicy: string;
  matchingPhases: LifecyclePhase[];
  phaseRelationship: "same-phase" | "prior-phase-source" | "future-phase-reference" | "cross-phase-reference" | "cross-cutting" | "unmatched";
};

export type WorkflowIntersection = {
  workflowId: WorkflowId;
  lifecyclePhases: LifecyclePhase[];
  documentInputs: DocumentCode[];
  documentOutputs: DocumentCode[];
  recordInputs: string[];
  recordOutputs: string[];
  stakeholders: WorkflowStakeholderEngagement[];
  workflowMetadata: WorkflowMetadata;
  phaseEngagements: Array<PhaseEngagement & { title: string; gateType: string; unitOfWork: string }>;
  phaseActivities: Array<PhaseActivityMetadata & { phaseRole: PhaseEngagement["role"] }>;
  documentUses: WorkflowDocumentUse[];
  documentComponents: Array<DocumentComponentMetadata & { directions: Array<"input" | "output">; parentBusinessPackage: string }>;
  stakeholderRoles: Array<StakeholderRoleMetadata & { participant: string; raci: RaciRole; engagementFunction: WorkflowStakeholderEngagement["engagementFunction"] }>;
  workflowSubprocesses: WorkflowSubprocessMetadata[];
  evidenceGate: string;
  separationRule: string;
  productionDependencies: string[];
};

export type WorkflowLink = {
  from: WorkflowId;
  to: WorkflowId;
  relationship: "precedes" | "supplies" | "governs" | "corrects" | "enables" | "publishes";
  artifact: string;
  handoff: string;
  enforcement: "runtime-enforced" | "linked-read-model" | "mapped-local" | "external-integration";
  evidence: {
    kind: "executable-test" | "read-model-test" | "topology-contract" | "external-dependency";
    assertion: string;
    file?: string;
  };
};

type WorkflowLinkTopology = Omit<WorkflowLink, "enforcement" | "evidence">;

const s = (
  participant: string,
  stakeholderCodes: StakeholderCode[],
  raci: RaciRole,
  contribution: string,
  handoff: string
): WorkflowStakeholderEngagement => ({
  participant,
  stakeholderCodes,
  raci,
  engagementFunction: ({ Responsible: "performs", Accountable: "authorizes", Consulted: "contributes", Informed: "receives" } as const)[raci],
  contribution,
  handoff
});

const phaseIndex = (code: LifecyclePhase) => Number(code.slice(1));
const governingForms = new Set(["strategy", "configuration", "guidance-template", "master-record", "modality-record", "authority-record"]);
const decisionForms = new Set(["screening-decision", "review-record", "governance-decision", "legal-instrument"]);
const publishableOutputForms = new Set(["knowledge-product", "uptake-evidence", "portfolio-report", "statutory-report"]);

function documentUse(code: DocumentCode, inputs: DocumentCode[], outputs: DocumentCode[], phases: LifecyclePhase[], workflowMetadata: WorkflowMetadata): WorkflowDocumentUse {
  const metadata = DOCUMENT_METADATA_BY_CODE[code];
  const directions: Array<"input" | "output"> = [...(inputs.includes(code) ? ["input" as const] : []), ...(outputs.includes(code) ? ["output" as const] : [])];
  const matchingPhases = phases.filter((phase) => metadata.phaseCodes.includes(phase));
  const crossCutting = metadata.phaseCodes.length === 12;
  const documentLatest = Math.max(...metadata.phaseCodes.map(phaseIndex));
  const primaryPhases = workflowMetadata.phaseUses.filter((item) => item.role === "primary").map((item) => item.phaseCode);
  const anchorPhases = primaryPhases.length ? primaryPhases : phases;
  const workflowEarliest = Math.min(...anchorPhases.map(phaseIndex));
  const documentEarliest = Math.min(...metadata.phaseCodes.map(phaseIndex));
  const workflowLatest = Math.max(...anchorPhases.map(phaseIndex));
  const phaseRelationship = crossCutting
    ? "cross-cutting"
    : matchingPhases.length
      ? "same-phase"
      : directions.length === 1 && directions[0] === "input" && documentLatest < workflowEarliest
        ? "prior-phase-source"
        : directions.length === 1 && directions[0] === "input" && documentEarliest > workflowLatest
          ? "future-phase-reference"
          : directions.length === 1 && directions[0] === "input"
            ? "cross-phase-reference"
          : "unmatched";
  const inputRole = directions.includes("input")
    ? governingForms.has(metadata.artifactForm) ? "governing-source" as const : decisionForms.has(metadata.artifactForm) ? "decision-source" as const : "evidence-source" as const
    : undefined;
  const outputRole = directions.includes("output")
    ? publishableOutputForms.has(metadata.artifactForm)
      ? "published-output" as const
      : metadata.recordMode === "living-record" || metadata.recordMode === "register"
        ? "updated-living-record" as const
        : metadata.recordMode === "immutable-record" || metadata.recordMode === "snapshot"
          ? "frozen-output" as const
          : "created-record" as const
    : undefined;
  return {
    code, directions, inputRole, outputRole, businessPackage: metadata.businessPackage, artifactForm: metadata.artifactForm,
    recordMode: metadata.recordMode, classification: metadata.defaultClassification, publicationPolicy: metadata.publicationPolicy,
    versionPolicy: metadata.versionPolicy, matchingPhases, phaseRelationship
  };
}

const integration = (
  workflowId: WorkflowId,
  documentInputs: DocumentCode[],
  documentOutputs: DocumentCode[],
  recordInputs: string[],
  recordOutputs: string[],
  stakeholders: WorkflowStakeholderEngagement[],
  evidenceGate: string,
  separationRule: string,
  productionDependencies: string[] = []
): WorkflowIntersection => {
  const workflowMetadata = WORKFLOW_METADATA_BY_ID[workflowId];
  const lifecyclePhases = [...new Set(workflowMetadata.phaseUses.map((item) => item.phaseCode))].sort();
  return {
  workflowId, lifecyclePhases, documentInputs, documentOutputs, recordInputs, recordOutputs, stakeholders, workflowMetadata,
  phaseEngagements: workflowMetadata.phaseUses.map((item) => ({ ...item, ...PHASE_METADATA_BY_CODE[item.phaseCode] })),
  phaseActivities: workflowMetadata.phaseUses.flatMap((phaseUse) =>
    (PHASE_ACTIVITIES_BY_PARENT[phaseUse.phaseCode] || [])
      .filter((activity) => activity.workflowIds.includes(workflowId))
      .map((activity) => ({ ...activity, phaseRole: phaseUse.role }))
  ),
  documentUses: [...new Set([...documentInputs, ...documentOutputs])].map((code) => documentUse(code, documentInputs, documentOutputs, lifecyclePhases, workflowMetadata)),
  documentComponents: [...new Set([...documentInputs, ...documentOutputs])].flatMap((code) =>
    (DOCUMENT_COMPONENTS_BY_PARENT[code] || []).filter((component) => component.workflowIds.includes(workflowId)).map((component) => ({
      ...component,
      directions: [...(documentInputs.includes(code) ? ["input" as const] : []), ...(documentOutputs.includes(code) ? ["output" as const] : [])],
      parentBusinessPackage: DOCUMENT_METADATA_BY_CODE[code].businessPackage
    }))
  ),
  stakeholderRoles: stakeholders.flatMap((engagement) => engagement.stakeholderCodes.flatMap((code) =>
    (STAKEHOLDER_ROLES_BY_PARENT[code] || [])
      .filter((role) => role.workflowIds.includes(workflowId) && role.phaseCodes.some((phase) => lifecyclePhases.includes(phase)))
      .map((role) => ({ ...role, participant: engagement.participant, raci: engagement.raci, engagementFunction: engagement.engagementFunction }))
  )),
  workflowSubprocesses: WORKFLOW_SUBPROCESSES_BY_PARENT[workflowId] || [],
  evidenceGate, separationRule, productionDependencies
  };
};

export const WORKFLOW_INTERSECTIONS: WorkflowIntersection[] = [
  integration("WF-001", ["D02", "D04"], [], ["REC-PROGRAMME", "REC-CALL", "REC-ORGANIZATION", "REC-AUTHORITY"], ["REC-INTAKE"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Records the source, proponent, classification and completeness evidence.", "Hands the versioned intake to the National Coordinator."),
    s("National Coordinator", ["ST03"], "Accountable", "Validates scope, completeness and acceptance into the country process.", "Supplies the accepted intake to application preparation."),
    s("Applicant or grantee", ["ST01"], "Consulted", "Provides the expression of interest and legal identity details.", "Receives any request for missing information.")
  ], "The call, assignment and canonical organization must resolve before acceptance.", "The preparer may capture the intake; accountable acceptance remains with the National Coordinator."),

  integration("WF-002", ["D03", "D04", "D05", "D06", "D08", "D09", "D10", "D12", "D13", "D14"], ["D05", "D06", "D08", "D09", "D10", "D11", "D12", "D13", "D14"], ["REC-INTAKE", "REC-PROGRAMME", "REC-ORGANIZATION", "REC-AUTHORITY", "REC-CORRECTION", "REC-QA"], ["REC-APPLICATION-SNAPSHOT"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Supports structured entry, document completeness and corrections.", "Hands complete sections and linked versions to the National Coordinator."),
    s("National Coordinator", ["ST03"], "Accountable", "Attests authority, resolves validation and submits the complete package.", "Hands an immutable application snapshot to the assigned reviewer."),
    s("Reviewer", ["ST06"], "Informed", "Receives only the frozen application version after assignment.", "Acknowledges the immutable review source."),
    s("Applicant or grantee", ["ST01"], "Consulted", "Provides the proposal, budget and organizational declarations.", "Responds to clarification without altering a frozen submission."),
    s("Community evidence contributors", ["ST02"], "Consulted", "Provide consent-governed consultation and baseline evidence.", "Evidence is linked by immutable version and visibility policy."),
    s("Co-financier", ["ST19"], "Consulted", "Provides commitment evidence and applicable conditions.", "Commitments flow to delivery and annual reporting checks.")
  ], "All required D03-D14 items, typed sections, authority confirmation and programme readiness must pass before D11 is frozen.", "The submitter cannot review or silently replace the submitted source version."),

  integration("WF-003", ["D09", "D11", "D31"], ["D15"], ["REC-APPLICATION-SNAPSHOT", "REC-AUTHORITY"], ["REC-REVIEW"], [
    s("National Coordinator", ["ST03"], "Accountable", "Assigns an eligible reviewer and freezes the criteria/source version.", "Hands the record-bound assignment to the reviewer."),
    s("Reviewer", ["ST06"], "Responsible", "Declares conflicts, assesses evidence and locks the recommendation.", "Hands D15 and its authority snapshot to committee decision-making."),
    s("Applicant or grantee", ["ST01"], "Informed", "Is notified of the governed recommendation outcome where policy allows.", "Receives clarification requests through the country process.")
  ], "A current appointment, explicit assignment, conflict declaration, criteria version and frozen application checksum are required.", "The reviewer owns scores and recommendations; the coordinator cannot edit reviewer-owned fields."),

  integration("WF-004", ["D11", "D15", "D31"], ["D16"], ["REC-APPLICATION-SNAPSHOT", "REC-REVIEW", "REC-AUTHORITY"], ["REC-DECISION", "REC-GRANT"], [
    s("National Coordinator", ["ST03"], "Responsible", "Prepares the agenda pack, cited evidence and formal outcome record.", "Hands the decision pack to eligible non-recused members and creates one grant after attestation."),
    s("NSC member", ["ST05"], "Accountable", "Confirms conflict status, quorum, conditions and the formal outcome.", "Attests D16 and its minutes version for grant creation."),
    s("Reviewer", ["ST06"], "Consulted", "Supplies the locked independent recommendation.", "The review remains immutable and separately attributable."),
    s("Applicant or grantee", ["ST01"], "Informed", "Receives the attested outcome and conditions.", "Approved outcomes proceed to agreement preparation.")
  ], "Quorum, effective membership, conflict dispositions, frozen application/review sources and minutes must reconcile.", "Recused members do not count toward the agenda-item decision; grant creation is idempotent and cannot precede attestation."),

  integration("WF-005", ["D12", "D16", "D17", "D18"], ["D12", "D18", "D19", "D21", "D22", "D23", "D24"], ["REC-GRANT", "REC-DECISION", "REC-AGREEMENT", "REC-ALLOCATION", "REC-AWP", "REC-CORRECTION", "REC-QA"], ["REC-GRANT", "REC-DELIVERY", "REC-CLOSED-GRANT"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Maintains agreement, tranche, progress and closure evidence under delegation.", "Hands verified records to the National Coordinator."),
    s("National Coordinator", ["ST03"], "Accountable", "Activates the award, governs delivery and attests closure completeness.", "Hands delivery facts to monitoring, results, finance and reporting."),
    s("CPMT", ["ST10", "ST11"], "Consulted", "Reviews exceptions, regional delivery signals and closure evidence.", "Receives escalations and confirms policy-dependent closure conditions."),
    s("Applicant or grantee", ["ST01"], "Responsible", "Signs the agreement and provides progress, results, expenditure and closure evidence.", "Supplies D19-D24 through the country programme."),
    s("Responsible party", ["ST08"], "Responsible", "Performs effective-dated delivery obligations.", "Hands milestone and tranche evidence to the grant owner."),
    s("Authorized signatory", ["ST09"], "Accountable", "Provides effective signature authority for D17.", "The fully signed version unlocks activation."),
    s("UNDP programme assurance user", ["ST07"], "Consulted", "Confirms assurance, agreement and finance-interface status.", "Hands authoritative UNDP references to reconciliation."),
    s("Co-financier", ["ST19"], "Consulted", "Confirms commitment and actual evidence.", "Hands D21 values to results and AMR.")
  ], "D17 signature authority, activation conditions, D19-D24 closure coverage, finance status and corrective actions must be complete.", "Decision, signature, delivery verification and final closure remain separately attributable.", ["Approved e-signature service", "Authoritative payment and finance integration"]),

  integration("WF-006", ["D06", "D07", "D08"], ["D20"], ["REC-GRANT", "REC-AUTHORITY"], ["REC-MONITORING"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Supports visit planning, participant records and evidence capture.", "Hands consent-cleared observations to the verifier."),
    s("Reviewer", ["ST06"], "Responsible", "Independently verifies corrective-action closure when assigned.", "Hands verified closure back to the grant owner."),
    s("National Coordinator", ["ST03"], "Accountable", "Owns the monitoring plan, attestation and follow-up assignment.", "Supplies immutable D20 evidence to results and safeguards."),
    s("Community evidence contributors", ["ST02"], "Consulted", "Provide consent-governed observations and feedback.", "Visibility and retention follow the evidence classification."),
    s("Applicant or grantee", ["ST01"], "Consulted", "Coordinates access and responds to findings.", "Supplies completion evidence for follow-up actions."),
    s("Independent evaluator or auditor", ["ST17"], "Consulted", "May perform a time-bound verification assignment.", "Cannot modify the attested observation source.")
  ], "Visit authority, participant consent, immutable observations and independent closure evidence are required.", "The attestor cannot self-verify closure and frozen field evidence cannot be overwritten."),

  integration("WF-007", ["D12", "D19", "D20", "D21"], ["D23"], ["REC-GRANT", "REC-DELIVERY", "REC-MONITORING", "REC-AUTHORITY"], ["REC-RESULT"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Enters typed values, disaggregation, narrative and evidence lineage.", "Hands the evidence-linked result to country validation."),
    s("National Coordinator", ["ST03"], "Accountable", "Confirms indicator, evidence and verifier authority.", "Hands the frozen validated result to the AMR basket."),
    s("CPMT", ["ST11"], "Consulted", "Reviews aggregate readiness and exceptions.", "Receives reporting-ready results without editing country validation."),
    s("Applicant or grantee", ["ST01"], "Consulted", "Provides result and co-financing evidence.", "Responds to evidence gaps before validation."),
    s("Community evidence contributors", ["ST02"], "Consulted", "Contribute consent-governed outcome evidence.", "Personal evidence remains restricted while aggregates may be reported.")
  ], "Indicator version, reporting period, typed value, unit, disaggregation, D20/D23 evidence and effective verifier must resolve.", "Entry, country validation and portfolio use remain distinct authorities."),

  integration("WF-008", ["D19", "D21", "D23", "D27", "D31"], ["D27", "D28", "D29"], ["REC-REPORTING-CYCLE", "REC-DELIVERY", "REC-CLOSED-GRANT", "REC-RESULT", "REC-FINANCE", "REC-AWP", "REC-CORRECTION", "REC-QA"], ["REC-AMR", "OUT-AMR-PACKAGE"], [
    s("National Coordinator", ["ST03"], "Accountable", "Selects eligible projects, freezes calculations, prepares narratives and owns country endorsement.", "Hands the endorsed immutable country snapshot to independent CPMT validation."),
    s("Delegated Programme Assistant", ["ST04"], "Responsible", "May record country endorsement only while an active report.endorse delegation resolves from the National Coordinator.", "Retains the delegation snapshot with the endorsed version."),
    s("NSC oversight", ["ST05"], "Informed", "Reads the endorsed submission for country-governance oversight without acquiring report.endorse authority.", "Provides oversight outside the protected endorsement mutation."),
    s("CPMT", ["ST11"], "Accountable", "Validates, locks and generates the reconciled output set.", "Publishes the locked source to official reporting and authorized recipients."),
    s("UNDP programme assurance user", ["ST07"], "Consulted", "Confirms UNDP-source and reconciliation exceptions.", "Provides authoritative finance/report references without editing the locked report."),
    s("Co-financier", ["ST19"], "Consulted", "Supplies commitment/actual evidence where required.", "Validated values enter the reconciled report."),
    s("External reporting recipient", ["ST14"], "Informed", "Receives only approved output versions.", "Uses the manifest to verify scope and lineage.")
  ], "Eligibility, evidence coverage, word limits, independent validation and locked-snapshot reconciliation must pass for all four outputs.", "NC endorsement (or a PA's active report.endorse delegation), read-only NSC oversight and independent CPMT validation remain distinct; every output is generated only from the same locked snapshot.", ["Institutionally approved report templates and terminology", "Production document conversion and distribution services"]),

  integration("WF-009", ["D01", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D13", "D14", "D15", "D16", "D17", "D18", "D19", "D20", "D21", "D22", "D23", "D24", "D25", "D26", "D27", "D28", "D29", "D30", "D31"], ["D25", "D26"], ["REC-REPORTING", "REC-AMR"], ["REC-KNOWLEDGE"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Nominates and classifies a versioned source.", "Hands the source and classification to rights review."),
    s("National Coordinator", ["ST03"], "Accountable", "Confirms country ownership, context and publication recommendation.", "Hands the rights-cleared record to the publication owner."),
    s("CPMT", ["ST11"], "Accountable", "Makes publication and knowledge-use decisions.", "Hands approved records to API/AI eligibility review."),
    s("UNDP programme assurance user", ["ST07"], "Consulted", "Confirms UNDP rights or restrictions.", "Supplies conditions without changing storage classification."),
    s("Public consumer", ["ST20"], "Informed", "Receives only public-safe cleared material.", "Has no access to restricted source versions."),
    s("External governance consumer", ["ST15"], "Informed", "Receives approved governance/reporting products.", "Uses published versions rather than working records.")
  ], "Classification, rights, publication, API and AI decisions must each be explicit against an immutable document version.", "Storage classification, publication authority and AI/API eligibility are independent decisions.", ["Approved secure object storage", "Malware scanning and institutional rights/retention policy"]),

  integration("WF-010", ["D27", "D28", "D29"], [], ["REC-REPORTING", "REC-AMR", "REC-FINANCE", "REC-QA"], ["REC-ANALYTICS", "OUT-LINEAGE-MANIFEST"], [
    s("National Coordinator", ["ST03"], "Responsible", "Defines the scoped view and records known data-quality limitations.", "Hands the filtered view to export authorization."),
    s("NSC", ["ST05"], "Consulted", "Reviews country-level governance interpretation.", "Receives approved summaries rather than restricted rows."),
    s("CPMT", ["ST11"], "Accountable", "Confirms dataset currency, quality and export authority.", "Hands the scope/filter/count manifest to the requester."),
    s("Independent evaluator or auditor", ["ST17"], "Informed", "Uses time-bound authorized exports for review.", "Cannot widen scope or modify the source dataset.")
  ], "Current source period, active assignment, field classification, filters and export authorization must reconcile.", "Scope is applied before export construction; hidden rows are never exported for later redaction."),

  integration("WF-011", ["D01", "D30", "D31"], ["D01", "D02", "D03", "D27", "D30"], ["REC-CONFIG", "REC-AUTHORITY", "REC-TRANSITION"], ["REC-PROGRAMME", "REC-CALL"], [
    s("National Coordinator", ["ST03"], "Responsible", "Prepares strategy, landscape rationale, lessons and readiness evidence.", "Hands the version to CPMT approval."),
    s("CPMT", ["ST10"], "Accountable", "Independently approves strategy and country readiness.", "Hands the effective programme to call and reporting administration."),
    s("CPMT assurance user", ["ST07"], "Consulted", "Records UNDP assurance status and exceptions.", "Hands resolved assurance to readiness validation."),
    s("Platform administrator", ["ST21"], "Accountable", "Maintains canonical configuration and controlled corrections.", "Publishes effective programme/template policy without editing business approvals."),
    s("Programme stakeholder", ["ST16"], "Consulted", "Provides programme context and governance evidence.", "Has no implicit operational edit role."),
    s("Special initiative partner", ["ST18"], "Consulted", "Provides modality and initiative-specific scope.", "Relationships are stored through D30, not new global roles.")
  ], "Effective country, phase, UNDP authority, approved D01 strategy, templates and assurance must resolve before calls open.", "Strategy preparation, independent approval, UNDP assurance and global configuration remain separate."),

  integration("WF-012", ["D20"], [], ["REC-QA", "REC-AUTHORITY"], ["REC-CORRECTION", "REC-AUDIT"], [
    s("Requester", ["ST03", "ST04", "ST07"], "Responsible", "Identifies the protected value, reason and governed evidence.", "Hands the immutable before/proposed comparison to approval."),
    s("Independent approver", ["ST10", "ST12", "ST21"], "Accountable", "Confirms policy, evidence and downstream impact.", "Authorizes or rejects the correction without editing source evidence."),
    s("Second approver for high risk", ["ST21"], "Accountable", "Provides the additional independent decision required by severity.", "Hands an authorized request to the operator."),
    s("Platform Admin operator", ["ST21"], "Responsible", "Applies the approved change and reconciles downstream systems.", "Hands recalculation and acknowledgement results to audit and affected workflows.")
  ], "Target version, permitted field policy, immutable evidence, required approvals and complete impact manifest must resolve.", "Requester, approver(s) and applying operator are separately attributable; frozen history is superseded, never rewritten."),

  integration("WF-013", ["D16", "D31"], ["D17"], ["REC-DECISION", "REC-GRANT", "REC-AUTHORITY"], ["REC-AGREEMENT"], [
    s("CPMT assurance user", ["ST07", "ST10"], "Accountable", "Assures the agreement package, signatures and activation conditions.", "Hands the fully signed D17 version to grant delivery."),
    s("Authorized signatory", ["ST09"], "Responsible", "Signs under an effective appointment.", "Signature authority is frozen with the agreement version."),
    s("National Coordinator", ["ST03"], "Consulted", "Confirms the agreement matches the attested decision baseline.", "Returns discrepancies before activation.")
  ], "Attested decision, approved amount, agreement version, all required signatures and assurance conditions must match.", "Agreement assurance cannot change the NSC outcome or approved baseline.", ["Approved e-signature service"]),

  integration("WF-014", ["D18", "D19", "D21", "D23"], [], ["REC-GRANT", "REC-IMPORT", "REC-ALLOCATION", "REC-CORRECTION"], ["REC-FINANCE"], [
    s("CPMT finance user", ["ST07", "ST10"], "Accountable", "Matches imported authoritative transactions, resolves local variances and records reconciliation sign-off.", "Hands reconciled local control totals to grant, AMR and official reporting."),
    s("UNDP finance source owner", ["ST12"], "Consulted", "Owns the authoritative external transaction source and supplies source-version and freshness evidence.", "Provides source evidence without receiving local programme or platform-administration authority."),
    s("CPMT reporting reviewer", ["ST10"], "Consulted", "Reviews country/programme exceptions and reporting impact.", "Receives reconciled values without changing source transactions.")
  ], "Stable source identities, project matching, currency/date basis, dispositions and control totals must reconcile.", "Source ingestion, matching approval and reconciliation sign-off are separately attributable.", ["Authoritative UNDP finance feed", "Approved reconciliation tolerances"]),

  integration("WF-015", ["D06", "D09", "D13", "D20"], ["D13", "D20"], ["REC-APPLICATION-SNAPSHOT", "REC-GRANT", "REC-MONITORING"], ["REC-SAFEGUARD"], [
    s("CPMT safeguards user", ["ST07", "ST10"], "Accountable", "Assesses risk, conditions, incidents and closure evidence.", "Hands unresolved conditions to grant and reporting blockers."),
    s("National Coordinator", ["ST03"], "Responsible", "Implements conditions and supplies country evidence.", "Hands completion evidence to independent assurance."),
    s("Community evidence contributors", ["ST02"], "Consulted", "Provide consent-governed impact and incident evidence.", "Sensitive evidence remains restricted.")
  ], "Screening, condition ownership, consent-governed evidence and independent closure confirmation must resolve.", "The condition owner cannot close their own unresolved safeguard without assurance."),

  integration("WF-016", [], [], ["SRC-EXCHANGE-FILE", "SRC-SCHEMA-CONTRACT"], ["REC-EXCHANGE", "SRC-FINANCIAL-SNAPSHOT"], [
    s("CPMT data-exchange user", ["ST07", "ST10"], "Accountable", "Validates the received source version, schema result, completeness and local processing acknowledgement.", "Hands validated canonical rows and exceptions to finance import."),
    s("UNDP source-system owner", ["ST12"], "Consulted", "Owns the external source contract and supplies the authorized source payload or snapshot.", "Provides source authorization and acknowledgement without receiving local platform-administration authority.")
  ], "Source identity, checksum, schema result, completeness, exceptions and acknowledgement must all be recorded.", "Technical validation cannot substitute for UNDP source acknowledgement or finance reconciliation.", ["Approved source-system connection and service identity"]),

  integration("WF-017", ["D04"], ["D04"], ["REC-CONFIG", "REC-CORRECTION"], ["REC-ORGANIZATION"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Captures legal identity, aliases, contacts and evidence.", "Hands the candidate record to eligibility assessment."),
    s("National Coordinator", ["ST03"], "Accountable", "Assesses country eligibility and relationships.", "Hands the canonical organization to intake and application."),
    s("Platform administrator", ["ST21"], "Accountable", "Confirms merges, rollback manifests and protected corrections.", "Publishes the surviving canonical identity without rewriting history."),
    s("Applicant or grantee", ["ST01"], "Consulted", "Provides legal identity and registration evidence.", "Receives requests for correction or eligibility evidence.")
  ], "Legal identity, registration evidence, scoped eligibility version and duplicate disposition must resolve.", "Matching suggests candidates only; a distinct administrator confirms merge and rollback evidence.", ["Business-owner decision on authoritative organization registry"]),

  integration("WF-018", ["D31"], ["D31"], ["REC-ORGANIZATION", "REC-CONFIG"], ["REC-AUTHORITY"], [
    s("Programme Assistant", ["ST04"], "Responsible", "Maintains person and affiliation details under delegation.", "Hands appointment evidence to country approval."),
    s("National Coordinator", ["ST03"], "Accountable", "Confirms country appointments, delegations and committee terms.", "Hands effective authority to workflows and quorum evaluation."),
    s("Committee secretariat", ["ST05"], "Responsible", "Maintains membership, seats, conflicts and meeting rosters.", "Hands the effective non-recused roster to decision-making."),
    s("Platform administrator", ["ST21"], "Accountable", "Approves/revokes governed appointments and access links.", "Propagates authority changes without rewriting historical attribution."),
    s("Programme stakeholder", ["ST16"], "Consulted", "Provides appointing-body or representation evidence.", "No system role is inferred from affiliation alone.")
  ], "Person identity, appointment evidence, effective dates, authority, membership, conflict and quorum records must resolve.", "People, user accounts, appointments, delegations and committee membership remain separate versioned concepts.", ["Enterprise identity and access recertification integration"]),

  integration("WF-019", ["D27", "D28", "D31"], [], ["REC-PROGRAMME", "REC-CONFIG", "REC-AUTHORITY"], ["REC-REPORTING-CYCLE"], [
    s("Platform administrator", ["ST21"], "Responsible", "Configures scope, schedule, templates, rules and recipient events.", "Hands the independently approved cycle to country reporting."),
    s("Independent second approver", ["ST12", "ST21"], "Accountable", "Reviews material impact and authorizes activation/amendment.", "Freezes the approved configuration version."),
    s("National Coordinator", ["ST03"], "Informed", "Receives country assignments, dates and reminders.", "Uses only the active configuration version."),
    s("CPMT", ["ST11"], "Consulted", "Confirms indicator, validation and escalation policy.", "Supplies rule versions without self-approving a material configuration change.")
  ], "Calendar, scope, templates, indicators, validation rules, assignments, impact preview and two-person approval must resolve.", "The configuration author cannot be the sole approver of a material activation or amendment.", ["Institutional notification delivery", "Business-owner approval of reporting calendar and templates"]),

  integration("WF-020", [], [], ["REC-AUTHORITY"], ["REC-SUPPORT"], [
    s("Signed-in user", ["ST03", "ST04", "ST05", "ST06", "ST07", "ST10", "ST11", "ST12"], "Accountable", "Creates the account-scoped case and confirms resolution.", "Hands reproducible context to the institutional service desk when escalation is required.")
  ], "Category, subject, description, account scope, status history and resolution note must persist.", "Support ownership does not grant access to unrelated business records.", ["Institutional service-desk and notification integration"]),

  integration("WF-021", ["D25"], [], ["REC-AUTHORITY", "REC-COURSE-CATALOGUE"], ["REC-LEARNING"], [
    s("Signed-in learner", ["ST03", "ST04", "ST05", "ST06", "ST07", "ST10", "ST11", "ST12"], "Accountable", "Completes lessons assigned to the active role.", "Hands completion status to the learner profile.")
  ], "Every recorded course and lesson must belong to the active role catalogue and current content version.", "Learning completion never grants business authority or broader record scope."),

  integration("WF-022", ["D25"], [], ["REC-AUTHORITY", "REC-WORKSPACE-RECORD"], ["REC-SAVED"], [
    s("Signed-in user", ["ST03", "ST04", "ST05", "ST06", "ST07", "ST10", "ST11", "ST12"], "Accountable", "Saves authorized items and role/scope assistant context.", "Restores only the same role-assignment collection and conversation.")
  ], "Saved IDs must resolve in current scope and assistant history must retain role/assignment isolation.", "Saving a link or conversation never bypasses current access checks."),

  integration("WF-023", [], [], ["REC-AUTHORITY", "REC-WORKSPACE-RECORD"], ["REC-EVIDENCE-EXPORT", "REC-AUDIT"], [
    s("Signed-in operational user", ["ST03", "ST04", "ST06", "ST07", "ST10", "ST11"], "Responsible", "Exports preferences, records and evidence within the active assignment.", "Retains the package as read-only evidence outside the governed write path."),
    s("Privileged user", ["ST12", "ST21"], "Accountable", "Maintains production backup and disaster-recovery controls outside user-importable workflow state.", "Receives no operational-record import authority from the Profile page.")
  ], "Schema version, embedded evidence bytes and assignment scope must reconcile.", "The export cannot be imported to replace records, stages, frozen versions or audit history.", ["Encrypted production backup custody and tested disaster recovery"]),

  integration("WF-024", ["D31"], [], ["REC-AUTHORITY"], ["REC-AUDIT"], [
    s("Platform administrator", ["ST21"], "Accountable", "Reviews live reporting, data, access, audit and essential local-service status.", "Routes each required business change to its canonical governed workspace."),
    s("Independent evaluator or auditor", ["ST17"], "Informed", "Reviews append-only administrative evidence.", "Cannot update or delete source audit events.")
  ], "Live counts and diagnostics must reconcile to current records, and displayed audit events must come from retained backend or domain actions.", "Platform administration is read-oriented and routes changes to their owning workflow; it neither replaces programme authority nor creates a parallel approval state.", ["Enterprise identity/MFA", "Immutable external audit retention and security monitoring"]),

  integration("WF-025", ["D01", "D02", "D03", "D04", "D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D13", "D14", "D15", "D16", "D17", "D18", "D19", "D20", "D21", "D22", "D23", "D24", "D25", "D26", "D27", "D28", "D29", "D30", "D31"], ["D28", "D29"], ["REC-PROGRAMME", "REC-ORGANIZATION", "REC-AUTHORITY", "REC-INTAKE", "REC-APPLICATION-SNAPSHOT", "REC-REVIEW", "REC-DECISION", "REC-GRANT", "REC-DELIVERY", "REC-RESULT", "REC-AMR", "REC-REPORTING", "REC-KNOWLEDGE", "REC-ANALYTICS", "REC-CORRECTION", "REC-SUPPORT", "REC-LEARNING", "REC-SAVED", "REC-EVIDENCE-EXPORT"], ["REC-LIFECYCLE-PROVENANCE", "OUT-AMR-PACKAGE", "OUT-LINEAGE-MANIFEST"], [
    s("Programme team", ["ST03", "ST04"], "Responsible", "Prepares programme, applicant, application, delivery and reporting records.", "Hands each frozen boundary to its independent owner."),
    s("Reviewer", ["ST06"], "Responsible", "Provides the independent application recommendation.", "Hands immutable D15 to the committee."),
    s("NSC", ["ST05"], "Accountable", "Records grant decisions and may separately attest only under eligible committee authority; country-report endorsement remains with the NC or an actively delegated Programme Assistant.", "Hands the approved decision to country delivery and reads endorsed reporting only for oversight."),
    s("CPMT programme user", ["ST07", "ST10"], "Responsible", "Assures agreement, safeguards, finance and UNDP data exchange.", "Hands authoritative source references to governed records."),
    s("CPMT", ["ST10", "ST11"], "Accountable", "Approves programme readiness, validates reporting and manages exceptions.", "Hands locked outputs to publication governance."),
    s("Platform administrator", ["ST21"], "Accountable", "Maintains global policy, high-risk corrections, publication and audit controls.", "Preserves provenance across the complete lifecycle."),
    s("Applicant, grantee and community", ["ST01", "ST02"], "Consulted", "Provide application, delivery, consultation and results evidence.", "Receive decisions and requests within consent and access rules."),
    s("External governance recipients", ["ST13", "ST14", "ST15", "ST20"], "Informed", "Receive approved reports or public-safe knowledge products.", "Have no operational edit authority by default.")
  ], "Every D01-D31 requirement, authority snapshot, frozen boundary, downstream relationship and reconciled output must remain traceable.", "No actor may prepare, independently approve and publish the same protected decision alone.", ["All production integrations and institutional sign-offs named by the component workflows"]),

  integration("WF-026", ["D16", "D31"], ["D18"], ["REC-PROGRAMME", "REC-CONFIG", "REC-AUTHORITY", "REC-QA"], ["REC-ALLOCATION"], [
    s("CPMT allocation preparer", ["ST10"], "Responsible", "Classifies the envelope, records a stable preparer ID and prepares dated allocation/recoding entries.", "Hands balanced entries and decision evidence to a different authenticated CPMT reviewer."),
    s("Independent CPMT allocation reviewer", ["ST10"], "Accountable", "Independently approves the allocation event within the CPMT workspace authority boundary.", "Hands the immutable approved event to grant, finance and reporting."),
    s("UNDP finance source owner", ["ST12"], "Consulted", "Confirms funding source and recoding interpretation.", "Receives the approved event for authoritative reconciliation."),
    s("Special initiative partner", ["ST18"], "Informed", "Receives only the allocation scope applicable to its modality.", "Has no global allocation authority by relationship alone.")
  ], "Envelope classification, effective date, decision authority/evidence, no blocking QA and balanced debit/credit entries are required.", "The submitter cannot approve their own allocation or recoding.", ["Authoritative allocation-source ownership and approved fund mappings"]),

  integration("WF-027", [], [], ["REC-EXCHANGE", "SRC-FINANCIAL-SNAPSHOT", "SRC-SCHEMA-CONTRACT", "REC-CONFIG", "REC-QA"], ["REC-IMPORT"], [
    s("UNDP finance source preparer", ["ST12"], "Responsible", "Registers immutable extract metadata and resolves row dispositions.", "Hands a complete ready-to-apply run to independent review."),
    s("CPMT import validator", ["ST10"], "Responsible", "Reviews classifications, duplicates, exceptions and control totals.", "Hands accepted controls to an independent CPMT apply authority."),
    s("Independent CPMT apply authority", ["ST10"], "Accountable", "Applies the import atomically under version, identity-separation and idempotency controls.", "Hands the applied run to UNDP finance reconciliation."),
    s("External source/integration owner", ["ST14"], "Consulted", "Supplies query/job identity, extract filters and source contract.", "Receives quarantine and freshness exceptions for source correction.")
  ], "Checksum, query manifest, stable source keys, row dispositions, amount identities, classifications and independent approval must all pass.", "A service can validate rows but cannot provide the human apply or reconciliation decision.", ["Approved UNDP oneUNOPS feed", "Managed service identity", "Secure immutable source-file storage"]),

  integration("WF-028", ["D12", "D19", "D21", "D27", "D31"], ["D12"], ["REC-PROGRAMME", "REC-REPORTING-CYCLE", "REC-FINANCE", "REC-AUTHORITY", "REC-CONFIG", "REC-QA"], ["REC-AWP"], [
    s("National Coordinator", ["ST03"], "Responsible", "Prepares normalized annual/close-down plan lines and explanations.", "Hands reconciled totals to CPMT eligibility review."),
    s("CPMT budget reviewer", ["ST10"], "Accountable", "Records eligibility and independently clears the plan.", "Hands the cleared version to GM approval when configured."),
    s("GM approver", ["ST13"], "Accountable", "Approves when required by the cycle policy.", "Hands the approved version back for locking."),
    s("UNDP finance source owner", ["ST12"], "Consulted", "Confirms prior actuals and eligible cost policy.", "Supplies source references without editing country request lines.")
  ], "All lines, categories, funding splits, prior/actual comparisons, explanations, eligibility and configured approvals must reconcile.", "Country preparation, CPMT eligibility clearance and conditional GM approval remain separate.", ["Budget-owner approval of cost categories, eligibility and GM route"]),

  integration("WF-029", ["D20", "D29"], [], ["REC-CONFIG", "REC-WORKSPACE-RECORD", "REC-CORRECTION"], ["REC-QA"], [
    s("Issue owner", ["ST03", "ST04", "ST07", "ST10", "ST11", "ST12"], "Responsible", "Corrects the source or proposes a reasoned resolution.", "Hands unchanged finding evidence plus the resolution to verification."),
    s("Independent CPMT verifier", ["ST10", "ST11"], "Accountable", "Re-evaluates the rule and closes only a resolution proposed by another identity.", "Releases dependent workflow gates only after independent verification."),
    s("National Coordinator or CPMT waiver authority", ["ST03", "ST10", "ST11"], "Accountable", "Approves eligible time-bound waivers with a review date within the operational assignment.", "Hands the waiver status to every dependent gate."),
    s("Affected applicant or grantee", ["ST01"], "Informed", "Receives actionable remediation where appropriate.", "Has no authority to waive a blocking rule.")
  ], "Rule/version, reproducible finding, owner, due date, resolution evidence and independent verification or complete waiver must persist.", "Issue owner cannot self-verify; waivers require separate authority, reason and expiry/review date.", ["Business-owner activation of rules, thresholds and waiver policy"]),

  integration("WF-030", ["D27", "D29", "D30", "D31"], ["D30"], ["REC-PROGRAMME", "REC-FINANCE", "REC-REPORTING", "REC-AUTHORITY", "REC-CONFIG", "REC-QA"], ["REC-TRANSITION"], [
    s("CPMT assessment lead", ["ST10"], "Responsible", "Prepares source snapshot references and calculates the candidate score.", "Hands the reproducible assessment to regional review."),
    s("Regional reviewer", ["ST10"], "Responsible", "Reviews source evidence under a stable locally evidenced account ID pending SSO.", "Hands a separately attributable review to CPMT."),
    s("CPMT reviewer", ["ST10"], "Responsible", "Reviews evidence, freshness and the computed recommendation under an identity distinct from the regional reviewer.", "Hands the reviewed assessment to the human decision maker."),
    s("CPMT decision maker", ["ST10", "ST13"], "Accountable", "Records final decision, date and any override rationale under a third distinct identity.", "The human decision remains distinct from the calculation and reviews."),
    s("Independent CPMT publisher", ["ST10"], "Accountable", "Publishes under an identity different from both reviewers and the decision maker.", "Hands the effective transition result to programme administration and reporting.")
  ], "Rule version, all component values, source snapshots, freshness, review, final decision and override fields must resolve.", "The calculation cannot make or publish the human decision automatically.", ["Transition-owner approval of score bands, dates and decision authority"]),

  integration("WF-031", ["D27", "D28", "D29", "D30"], ["D28"], ["REC-REPORTING-CYCLE", "REC-AMR", "REC-IMPORT", "REC-FINANCE", "REC-ALLOCATION", "REC-QA", "REC-TRANSITION", "REC-CONFIG"], ["REC-REPORTING", "OUT-LINEAGE-MANIFEST"], [
    s("CPMT reporting lead", ["ST11"], "Responsible", "Prepares the period, source snapshots, governed definitions and projection assumptions.", "Hands a fully reconciled working period to publication."),
    s("Reconciliation signatory", ["ST12"], "Accountable", "Provides a stable finance-reconciliation sign-off identity recorded locally pending SSO.", "Hands accepted control totals and source freshness to publication approval."),
    s("Publication approver", ["ST11"], "Accountable", "Provides a distinct stable publication and projection approval identity.", "Hands the fully approved period to an independent CPMT publisher."),
    s("Independent CPMT publisher", ["ST11"], "Accountable", "Publishes as an authenticated CPMT actor different from both signatories.", "Hands immutable outputs to analytics, knowledge and approved recipients."),
    s("UNDP finance source owner", ["ST12"], "Consulted", "Signs off authoritative finance reconciliation.", "Supplies accepted control totals and source freshness."),
    s("External reporting recipient", ["ST14"], "Informed", "Receives approved scope-filtered outputs and manifest.", "Cannot access working or restricted records."),
    s("External governance consumer", ["ST15"], "Informed", "Receives approved board/governance outputs.", "Uses published definitions and reporting date."),
    s("Public consumer", ["ST20"], "Informed", "Receives only cleared public-safe derivatives.", "No operational or restricted fields are exposed.")
  ], "Period dates, source snapshots, definitions, QA dispositions, reconciliation, projection approval, scope and lineage manifest must reconcile.", "The reporting preparer cannot alone freeze and publish an official period.", ["Reporting-owner sign-off", "Production-scale XLSX/PDF generation and distribution", "Authoritative source connections"])
];

const WORKFLOW_LINK_TOPOLOGY: WorkflowLinkTopology[] = [
  { from: "WF-011", to: "WF-001", relationship: "supplies", artifact: "REC-CALL", handoff: "An active governed call opens intake." },
  { from: "WF-017", to: "WF-001", relationship: "supplies", artifact: "REC-ORGANIZATION", handoff: "Canonical organization identity is matched during intake." },
  { from: "WF-018", to: "WF-001", relationship: "governs", artifact: "REC-AUTHORITY", handoff: "Effective country assignments authorize acceptance." },
  { from: "WF-001", to: "WF-002", relationship: "precedes", artifact: "REC-INTAKE", handoff: "Accepted intake becomes the application starting point." },
  { from: "WF-011", to: "WF-002", relationship: "supplies", artifact: "REC-PROGRAMME", handoff: "Programme rules and templates govern application validation." },
  { from: "WF-017", to: "WF-002", relationship: "supplies", artifact: "REC-ORGANIZATION", handoff: "The canonical applicant is linked, not copied." },
  { from: "WF-018", to: "WF-002", relationship: "governs", artifact: "REC-AUTHORITY", handoff: "Effective appointments control submission authority." },
  { from: "WF-002", to: "WF-003", relationship: "precedes", artifact: "REC-APPLICATION-SNAPSHOT", handoff: "The reviewer receives the frozen application checksum/version." },
  { from: "WF-018", to: "WF-003", relationship: "governs", artifact: "REC-AUTHORITY", handoff: "Reviewer appointment and record assignment control access." },
  { from: "WF-003", to: "WF-004", relationship: "precedes", artifact: "REC-REVIEW", handoff: "The locked recommendation enters the decision pack." },
  { from: "WF-018", to: "WF-004", relationship: "governs", artifact: "REC-AUTHORITY", handoff: "Effective membership, conflicts and quorum authorize the outcome." },
  { from: "WF-004", to: "WF-013", relationship: "precedes", artifact: "REC-DECISION", handoff: "The attested decision becomes the agreement baseline." },
  { from: "WF-004", to: "WF-005", relationship: "precedes", artifact: "REC-GRANT", handoff: "Exactly one provenance-linked grant enters delivery." },
  { from: "WF-013", to: "WF-005", relationship: "supplies", artifact: "REC-AGREEMENT", handoff: "A fully signed assured agreement unlocks activation." },
  { from: "WF-026", to: "WF-005", relationship: "supplies", artifact: "REC-ALLOCATION", handoff: "Approved funding authority constrains grant delivery." },
  { from: "WF-028", to: "WF-005", relationship: "supplies", artifact: "REC-AWP", handoff: "Locked annual work plans provide delivery planning context." },
  { from: "WF-005", to: "WF-006", relationship: "precedes", artifact: "REC-GRANT", handoff: "A canonical in-scope grant anchors the monitoring record and its governed inverse link; Active grant state is not a target gate." },
  { from: "WF-005", to: "WF-007", relationship: "supplies", artifact: "REC-DELIVERY", handoff: "A canonical in-scope grant anchors the result read model; delivery-stage state is not a target gate." },
  { from: "WF-006", to: "WF-007", relationship: "supplies", artifact: "REC-MONITORING", handoff: "Governed D20 evidence may support result validation; no monitoring-record state gate is claimed." },
  { from: "WF-005", to: "WF-014", relationship: "supplies", artifact: "REC-GRANT", handoff: "Grant identity and approved baseline anchor reconciliation." },
  { from: "WF-027", to: "WF-014", relationship: "supplies", artifact: "REC-IMPORT", handoff: "Applied authoritative rows become finance reconciliation inputs." },
  { from: "WF-026", to: "WF-014", relationship: "supplies", artifact: "REC-ALLOCATION", handoff: "Approved allocations provide financial control ceilings." },
  { from: "WF-002", to: "WF-015", relationship: "supplies", artifact: "REC-APPLICATION-SNAPSHOT", handoff: "Screening and safeguards commitments form the assurance baseline." },
  { from: "WF-005", to: "WF-015", relationship: "supplies", artifact: "REC-GRANT", handoff: "Delivery risks and incidents remain tied to the award." },
  { from: "WF-011", to: "WF-019", relationship: "supplies", artifact: "REC-PROGRAMME", handoff: "Effective programmes determine cycle scope and assignments." },
  { from: "WF-019", to: "WF-008", relationship: "governs", artifact: "REC-REPORTING-CYCLE", handoff: "The active cycle fixes dates, rules, templates and authorities." },
  { from: "WF-005", to: "WF-008", relationship: "supplies", artifact: "REC-DELIVERY", handoff: "Eligible delivery records enter annual reporting." },
  { from: "WF-007", to: "WF-008", relationship: "supplies", artifact: "REC-RESULT", handoff: "Only reporting-ready validated results enter the basket." },
  { from: "WF-014", to: "WF-008", relationship: "supplies", artifact: "REC-FINANCE", handoff: "Reconciled expenditure and co-financing values enter the snapshot." },
  { from: "WF-028", to: "WF-008", relationship: "supplies", artifact: "REC-AWP", handoff: "Approved plan context supports variance and narrative checks." },
  { from: "WF-016", to: "WF-027", relationship: "precedes", artifact: "REC-EXCHANGE", handoff: "Acknowledged source exchange enters controlled financial import." },
  { from: "WF-008", to: "WF-031", relationship: "supplies", artifact: "REC-AMR", handoff: "Locked country reports contribute to the official period." },
  { from: "WF-027", to: "WF-031", relationship: "supplies", artifact: "REC-IMPORT", handoff: "Reconciled source runs are bound to the official period." },
  { from: "WF-014", to: "WF-031", relationship: "supplies", artifact: "REC-FINANCE", handoff: "Finance sign-off supplies official control totals." },
  { from: "WF-026", to: "WF-031", relationship: "supplies", artifact: "REC-ALLOCATION", handoff: "Approved allocation events supply official allocation measures." },
  { from: "WF-029", to: "WF-031", relationship: "governs", artifact: "REC-QA", handoff: "Blocking issues or waivers control publication readiness." },
  { from: "WF-030", to: "WF-031", relationship: "supplies", artifact: "REC-TRANSITION", handoff: "Published transition decisions provide portfolio status context." },
  { from: "WF-031", to: "WF-010", relationship: "publishes", artifact: "REC-REPORTING", handoff: "Analytics reads the immutable official period and definitions." },
  { from: "WF-031", to: "WF-009", relationship: "publishes", artifact: "REC-REPORTING", handoff: "Cleared official outputs may enter knowledge governance." },
  { from: "WF-030", to: "WF-011", relationship: "supplies", artifact: "REC-TRANSITION", handoff: "The effective human decision informs the next programme version." },
  { from: "WF-012", to: "WF-002", relationship: "corrects", artifact: "REC-CORRECTION", handoff: "Authorized application corrections create a new traceable version." },
  { from: "WF-012", to: "WF-005", relationship: "corrects", artifact: "REC-CORRECTION", handoff: "Protected grant corrections recalculate delivery impacts." },
  { from: "WF-012", to: "WF-008", relationship: "corrects", artifact: "REC-CORRECTION", handoff: "Locked reports remain immutable while affected baskets are recalculated or superseded." },
  { from: "WF-012", to: "WF-014", relationship: "corrects", artifact: "REC-CORRECTION", handoff: "Approved source-reference corrections require finance acknowledgement." },
  { from: "WF-012", to: "WF-017", relationship: "corrects", artifact: "REC-CORRECTION", handoff: "Protected organization changes preserve prior identity history." },
  { from: "WF-012", to: "WF-029", relationship: "supplies", artifact: "REC-CORRECTION", handoff: "Correction impact and reconciliation findings may open or resolve a traceable QA issue." },
  { from: "WF-029", to: "WF-002", relationship: "governs", artifact: "REC-QA", handoff: "Blocking application findings prevent submission." },
  { from: "WF-029", to: "WF-005", relationship: "governs", artifact: "REC-QA", handoff: "Blocking delivery findings prevent activation or closure." },
  { from: "WF-029", to: "WF-008", relationship: "governs", artifact: "REC-QA", handoff: "Blocking report findings prevent validation or locking." },
  { from: "WF-029", to: "WF-026", relationship: "governs", artifact: "REC-QA", handoff: "Allocation approval waits for issue resolution or waiver." },
  { from: "WF-029", to: "WF-027", relationship: "governs", artifact: "REC-QA", handoff: "Quarantine and blocking controls prevent apply." },
  { from: "WF-029", to: "WF-028", relationship: "governs", artifact: "REC-QA", handoff: "Budget submission/locking waits for required issue resolution." },
  { from: "WF-029", to: "WF-030", relationship: "governs", artifact: "REC-QA", handoff: "Missing or stale source findings block calculation/publication." },
  { from: "WF-009", to: "WF-025", relationship: "supplies", artifact: "REC-KNOWLEDGE", handoff: "Governed supporting documents preserve the lifecycle evidence graph." },
  { from: "WF-010", to: "WF-025", relationship: "supplies", artifact: "REC-ANALYTICS", handoff: "Scoped analytics confirm portfolio-level lifecycle reconciliation." },
  { from: "WF-008", to: "WF-025", relationship: "supplies", artifact: "REC-AMR", handoff: "The locked country report proves the terminal reporting outcome." },
  { from: "WF-011", to: "WF-025", relationship: "supplies", artifact: "REC-PROGRAMME", handoff: "Programme readiness anchors the lifecycle source." },
  { from: "WF-017", to: "WF-025", relationship: "supplies", artifact: "REC-ORGANIZATION", handoff: "Canonical grantee identity persists across the lifecycle." },
  { from: "WF-018", to: "WF-025", relationship: "governs", artifact: "REC-AUTHORITY", handoff: "Authority snapshots explain every protected action." },
  { from: "WF-012", to: "WF-025", relationship: "corrects", artifact: "REC-CORRECTION", handoff: "Correction lineage preserves before/after lifecycle provenance." },
  { from: "WF-031", to: "WF-025", relationship: "publishes", artifact: "REC-REPORTING", handoff: "The official reporting period closes the portfolio reporting chain." },
  { from: "WF-020", to: "WF-025", relationship: "enables", artifact: "REC-SUPPORT", handoff: "Account-scoped support resolves blockers without bypassing workflow controls." },
  { from: "WF-021", to: "WF-025", relationship: "enables", artifact: "REC-LEARNING", handoff: "Role-aware learning supports correct execution without granting authority." },
  { from: "WF-022", to: "WF-025", relationship: "enables", artifact: "REC-SAVED", handoff: "Saved work and assistant context preserve scoped continuity." },
  { from: "WF-023", to: "WF-025", relationship: "enables", artifact: "REC-EVIDENCE-EXPORT", handoff: "Read-only lifecycle evidence supports audit without mutating the governed workflow graph." },
  { from: "WF-018", to: "WF-024", relationship: "governs", artifact: "REC-AUTHORITY", handoff: "Effective appointment evidence bounds Platform Admin access to diagnostics and audit." }
];

const RUNTIME_HANDOFF_EVIDENCE: Readonly<Record<string, WorkflowLink["evidence"]>> = {
  "WF-001>WF-002:REC-INTAKE": {
    kind: "executable-test",
    file: "tests/workflow-reconciliation.test.ts",
    assertion: "converts one accepted frozen intake into one provenance-linked application on safe replay"
  },
  "WF-002>WF-003:REC-APPLICATION-SNAPSHOT": {
    kind: "executable-test",
    file: "tests/end-to-end-workflows.test.ts",
    assertion: "WF-003 segregates NC assignment from reviewer evidence and produces a decision-ready locked version"
  },
  "WF-003>WF-004:REC-REVIEW": {
    kind: "executable-test",
    file: "tests/workflow-reconciliation.test.ts",
    assertion: "decision blocks stale frozen inputs and below-quorum rosters, then attests a referentially complete D16 package"
  },
  "WF-004>WF-005:REC-GRANT": {
    kind: "executable-test",
    file: "tests/end-to-end-workflows.test.ts",
    assertion: "WF-004 GPD-011 GPD-012 separates decision authority and creates one idempotent immutable-source grant"
  },
  "WF-004>WF-013:REC-DECISION": {
    kind: "executable-test",
    file: "tests/end-to-end-workflows.test.ts",
    assertion: "WF-013 activates one canonical CPMT agreement assurance before grant signing"
  },
  "WF-013>WF-005:REC-AGREEMENT": {
    kind: "executable-test",
    file: "tests/end-to-end-workflows.test.ts",
    assertion: "WF-013 activates one canonical CPMT agreement assurance before grant signing"
  },
  "WF-007>WF-008:REC-RESULT": {
    kind: "executable-test",
    file: "tests/amr-result-lineage.test.ts",
    assertion: "WF-007 to WF-008 exact result lineage"
  },
  "WF-008>WF-031:REC-AMR": {
    kind: "executable-test",
    file: "tests/gms-package-integration.test.ts",
    assertion: "WF-008→WF-031 publishes only from reconciled imports and locked checksummed AMR output manifests with programme-period coverage"
  }
};

const LINKED_READ_MODEL_EVIDENCE: Readonly<Record<string, WorkflowLink["evidence"]>> = {
  "WF-005>WF-006:REC-GRANT": {
    kind: "read-model-test",
    file: "tests/lifecycle-workspace.test.ts",
    assertion: "resolves monitoring and result records through governed inverse links"
  },
  "WF-005>WF-007:REC-DELIVERY": {
    kind: "read-model-test",
    file: "tests/lifecycle-workspace.test.ts",
    assertion: "resolves monitoring and result records through governed inverse links"
  }
};

const EXTERNAL_INTEGRATION_HANDOFFS = new Set([
  "WF-016>WF-027:REC-EXCHANGE"
]);

function workflowLinkKey(link: WorkflowLinkTopology) {
  return `${link.from}>${link.to}:${link.artifact}`;
}

/**
 * Every graph edge carries an honest implementation classification. Only an
 * edge with a target-side gate and a named executable assertion is described
 * as runtime-enforced. A mapped-local edge is a normalized product contract,
 * not an implied state coupling. External integrations remain explicit until
 * their authoritative production connection is available.
 */
export const WORKFLOW_LINKS: WorkflowLink[] = WORKFLOW_LINK_TOPOLOGY.map((link) => {
  const key = workflowLinkKey(link);
  const runtimeEvidence = RUNTIME_HANDOFF_EVIDENCE[key];
  if (runtimeEvidence) return { ...link, enforcement: "runtime-enforced", evidence: runtimeEvidence };
  const readModelEvidence = LINKED_READ_MODEL_EVIDENCE[key];
  if (readModelEvidence) return { ...link, enforcement: "linked-read-model", evidence: readModelEvidence };
  if (EXTERNAL_INTEGRATION_HANDOFFS.has(key)) return {
    ...link,
    enforcement: "external-integration",
    evidence: {
      kind: "external-dependency",
      assertion: "The local exchange contract is modeled, but the authoritative UNDP source-system connection and service identity remain a production integration."
    }
  };
  return {
    ...link,
    enforcement: "mapped-local",
    evidence: {
      kind: "topology-contract",
      assertion: `${link.from} produces ${link.artifact} and ${link.to} declares it as an input; no target-state runtime gate is claimed.`
    }
  };
});

export const WORKFLOW_ARTIFACT_LABELS: Record<string, string> = {
  "REC-PROGRAMME": "Country programme and call configuration",
  "REC-CALL": "Versioned call",
  "REC-ORGANIZATION": "Canonical organization/grantee",
  "REC-AUTHORITY": "Effective person, appointment, delegation and committee authority",
  "REC-INTAKE": "Accepted intake",
  "REC-APPLICATION-SNAPSHOT": "Frozen grant application",
  "REC-REVIEW": "Locked independent review",
  "REC-DECISION": "Attested committee decision",
  "REC-GRANT": "Provenance-linked grant",
  "REC-AGREEMENT": "Assured agreement",
  "REC-ALLOCATION": "Approved allocation/recoding event",
  "REC-AWP": "Locked annual work plan",
  "REC-DELIVERY": "Grant delivery ledgers and obligations",
  "REC-CLOSED-GRANT": "Closed grant",
  "REC-MONITORING": "Attested monitoring visit",
  "REC-RESULT": "Country-validated result",
  "REC-AMR": "Locked annual monitoring report",
  "REC-KNOWLEDGE": "Governed knowledge record",
  "REC-ANALYTICS": "Authorized analytical view/export",
  "REC-CORRECTION": "Authorized correction and impact manifest",
  "REC-FINANCE": "Reconciled grant finance",
  "REC-SAFEGUARD": "Safeguards/risk case",
  "REC-EXCHANGE": "Acknowledged UNDP data exchange",
  "REC-REPORTING-CYCLE": "Active reporting-cycle configuration",
  "REC-SUPPORT": "Resolved account-scoped support case",
  "REC-COURSE-CATALOGUE": "Role-aware course catalogue",
  "REC-LEARNING": "Role-aware learning completion",
  "REC-WORKSPACE-RECORD": "Assignment-scoped workspace record",
  "REC-SAVED": "Saved items and scoped assistant history",
  "REC-EVIDENCE-EXPORT": "Read-only role-scoped lifecycle evidence export",
  "REC-CONFIG": "Versioned policy, mapping and reference configuration",
  "REC-AUDIT": "Append-only audit evidence",
  "REC-QA": "Versioned QA issue/resolution/waiver",
  "REC-IMPORT": "Reconciled authoritative import",
  "REC-TRANSITION": "Published human transition decision",
  "REC-REPORTING": "Published official reporting period",
  "REC-LIFECYCLE-PROVENANCE": "Complete grant-lifecycle relationship graph",
  "SRC-EXCHANGE-FILE": "Immutable UNDP source file or payload",
  "SRC-FINANCIAL-SNAPSHOT": "Immutable financial source snapshot and query manifest",
  "SRC-SCHEMA-CONTRACT": "Versioned source schema and mapping contract",
  "OUT-AMR-PACKAGE": "Reconciled DOCX/XLSX/PDF/JSON annual-report package",
  "OUT-LINEAGE-MANIFEST": "Scope, filter, source, rule and version lineage manifest"
};

export function workflowIntersectionProjection(item: WorkflowIntersection) {
  return {
    workflowId: item.workflowId,
    lifecyclePhases: item.lifecyclePhases,
    phaseEngagements: item.phaseEngagements.map(({ phaseCode, role }) => ({ phaseCode, role })),
    phaseActivities: item.phaseActivities.map(({ code, phaseRole }) => ({ code, phaseRole })),
    documentInputs: item.documentInputs,
    documentOutputs: item.documentOutputs,
    documentUses: item.documentUses.map(({ code, directions, inputRole, outputRole, matchingPhases, phaseRelationship }) => ({
      code, directions, inputRole, outputRole, matchingPhases, phaseRelationship
    })),
    documentComponents: item.documentComponents.map(({ code, directions }) => ({ code, directions })),
    recordInputs: item.recordInputs,
    recordOutputs: item.recordOutputs,
    stakeholders: item.stakeholders,
    stakeholderRoles: item.stakeholderRoles.map(({ code, participant, raci, engagementFunction }) => ({ code, participant, raci, engagementFunction })),
    workflowSubprocessCodes: item.workflowSubprocesses.map((child) => child.code),
    evidenceGate: item.evidenceGate,
    separationRule: item.separationRule,
    productionDependencies: item.productionDependencies
  };
}

export function workflowIntersection(workflowId: string) {
  return WORKFLOW_INTERSECTIONS.find((item) => item.workflowId === workflowId);
}

export function incomingWorkflowLinks(workflowId: string) {
  return WORKFLOW_LINKS.filter((link) => link.to === workflowId);
}

export function outgoingWorkflowLinks(workflowId: string) {
  return WORKFLOW_LINKS.filter((link) => link.from === workflowId);
}
