export const WORKFLOW_SECTIONS = [
  "intake", "proposals", "reviews", "decisions", "grants", "monitoring", "results", "amr",
  "knowledge", "analytics", "programmes", "corrections", "agreements", "finance", "safeguards", "data-exchange"
] as const;

export type WorkflowSection = (typeof WORKFLOW_SECTIONS)[number];
export type OperationalRole =
  | "programme-assistant"
  | "reviewer"
  | "nsc"
  | "national-coordinator"
  | "cpmt";
export type WorkflowValue = string | number | boolean;
export type WorkflowFieldType = "text" | "textarea" | "number" | "date" | "select" | "checkbox";
export type WorkflowReference =
  | "organizations" | "programmes" | "calls" | "committees" | "appointments" | "memberships" | "conflictDeclarations" | "documentVersions"
  | "proposalRecords" | "grantRecords" | "decisionRecords" | "proposalVersions" | "reviewVersions" | "reviewerPeople" | "reviewerAppointments" | "monitoringAppointments";

export type WorkflowFieldDefinition = {
  key: string;
  label: string;
  type: WorkflowFieldType;
  required?: boolean;
  /** First stage at which this field is required to advance. Defaults to stage 0. */
  requiredFromStage?: number;
  help?: string;
  options?: string[];
  /** Canonical records offered by the generic workbench instead of free-form identifiers. */
  reference?: WorkflowReference;
  min?: number;
  max?: number;
  /** Lifecycle stages in which a human may change this field. */
  editableStages?: number[];
  /** Roles that may change this field within an otherwise jointly visible stage. */
  editableRoles?: OperationalRole[];
  /** Derived from canonical records and never accepted from a generic edit form. */
  systemManaged?: boolean;
  /** Changed only by the named governed action, never by a generic record update. */
  actionOnly?: "decision-attestation";
};

export type WorkflowDefinition = {
  section: WorkflowSection;
  singular: string;
  plural: string;
  intro: string;
  stages: string[];
  roles: OperationalRole[];
  fields: WorkflowFieldDefinition[];
};

export type WorkflowPermission = {
  createRoles: OperationalRole[];
  stageOwners: OperationalRole[][];
  /** Actors allowed to perform the stage handoff. Defaults to stageOwners. */
  advanceOwners?: OperationalRole[][];
};

export const GRANT_STATES = [
  "Approved", "Agreement preparation", "Sent for signature", "Signed", "Active", "Suspended", "Closing", "Closed", "Cancelled"
] as const;
export type GrantState = (typeof GRANT_STATES)[number];
export const GRANT_STATE_TRANSITIONS: Record<GrantState, readonly GrantState[]> = {
  Approved: ["Agreement preparation", "Cancelled"],
  "Agreement preparation": ["Sent for signature", "Cancelled"],
  "Sent for signature": ["Agreement preparation", "Signed", "Cancelled"],
  Signed: ["Active", "Cancelled"],
  Active: ["Suspended", "Closing"],
  Suspended: ["Active", "Closing", "Cancelled"],
  Closing: ["Active", "Closed"],
  Closed: [],
  Cancelled: []
};

export function allowedGrantTransition(from: string, to: string) {
  return GRANT_STATE_TRANSITIONS[from as GrantState]?.includes(to as GrantState) || false;
}

const field = (
  key: string,
  label: string,
  type: WorkflowFieldType,
  options: Partial<Omit<WorkflowFieldDefinition, "key" | "label" | "type">> = {}
): WorkflowFieldDefinition => ({ key, label, type, ...options });

export const WORKFLOW_DEFINITIONS: Record<WorkflowSection, WorkflowDefinition> = {
  intake: {
    section: "intake", singular: "intake record", plural: "Intake", roles: ["programme-assistant", "national-coordinator"],
    intro: "Record the source channel, proponent organization, proposal context and initial completeness decision.",
    stages: ["Received", "Organization matched", "Validated", "Accepted to country process"],
    fields: [
      field("sourceChannel", "Source channel", "select", { required: true, options: ["Country email", "UNDP Country Office", "National Coordinator", "UNDP referral", "Other"] }),
      field("sourceReference", "Source reference", "text", { required: true, help: "Message, referral or intake register identifier retained for provenance." }),
      field("organizationId", "Canonical proponent organization", "select", { required: true, reference: "organizations" }),
      field("organization", "Proponent name as received", "text", { required: true }),
      field("programmeId", "Country programme", "select", { required: true, requiredFromStage: 1, reference: "programmes" }),
      field("callId", "Governed call version", "select", { required: true, requiredFromStage: 1, reference: "calls" }),
      field("country", "Country context", "text", { required: true, requiredFromStage: 1 }),
      field("theme", "Primary focal area", "select", { required: true, requiredFromStage: 1, options: ["Biodiversity", "Climate change", "Land degradation", "International waters", "Chemicals and waste", "Sustainable forest management", "Capacity development", "Urban systems"] }),
      field("completeness", "Completeness notes", "textarea", { required: true, requiredFromStage: 1 }),
      field("completenessDecision", "Completeness decision", "select", { required: true, requiredFromStage: 2, options: ["Complete", "Requires follow-up", "Rejected"] })
    ]
  },
  proposals: {
    section: "proposals", singular: "grant application", plural: "Grant Applications", roles: ["programme-assistant", "national-coordinator", "reviewer", "cpmt"],
    intro: "Create and validate the complete country grant application, its supporting documents and a controlled submission version.",
    stages: ["Draft", "Complete", "In review", "Decision package"],
    fields: [
      field("intakeRecordId", "Originating accepted intake", "text", { systemManaged: true }),
      field("intakeSourceChannel", "Intake source channel", "text", { systemManaged: true }),
      field("intakeSourceReference", "Intake source reference", "text", { systemManaged: true }),
      field("proposalCode", "Application code", "text", { required: true }),
      field("organizationId", "Applicant organization", "text", { required: true }),
      field("programmeId", "Country programme", "text", { required: true }),
      field("callId", "Governed call version", "text", { required: true }),
      field("organizationEligibility", "Organization eligibility and registration", "textarea", { required: true, help: "Record the legal status, community mandate and country eligibility evidence." }),
      field("primaryContactPersonId", "Primary organization contact", "text", { required: true }),
      field("requestedCurrency", "Requested currency", "select", { required: true, options: ["USD", "EUR", "GBP"] }),
      field("requestedAmount", "Requested amount (USD)", "number", { required: true, min: 0 }),
      field("summary", "Project rationale and summary", "textarea", { required: true }),
      field("expectedOutcomes", "Expected outcomes and indicators", "textarea", { required: true }),
      field("workplan", "Workplan and delivery milestones", "textarea", { required: true }),
      field("budgetNarrative", "Budget and cofinancing justification", "textarea", { required: true }),
      field("safeguards", "Safeguards, consent and risk screening", "textarea", { required: true }),
      field("conceptPaperOutcome", "Concept-paper outcome", "select", { required: true, options: ["Proceed to full proposal", "Revise concept", "Do not proceed"] }),
      field("baselineSiteStatus", "Baseline and site record status", "select", { required: true, options: ["Verified", "Conditional", "Pending"] }),
      field("consultationConsentStatus", "Community consultation and consent", "select", { required: true, options: ["Cleared", "Conditional", "Not cleared"] }),
      field("planningGrantOutcome", "Planning-grant outcome", "select", { required: true, options: ["Not requested", "Approved", "Approved with conditions", "Not approved"] }),
      field("planningRevisionHistory", "Planning package revision history", "textarea", { required: true }),
      field("supportingDocuments", "Supporting document checklist", "textarea", { required: true, help: "List governance, budget, cofinancing, safeguards and other required files." }),
      field("budgetEvidence", "Budget and cofinancing evidence complete", "checkbox", { required: true }),
      field("submissionAttested", "Application accuracy and submission authority confirmed", "checkbox", { required: true })
    ]
  },
  reviews: {
    section: "reviews", singular: "application review", plural: "Application Review", roles: ["reviewer", "national-coordinator"],
    intro: "Declare conflicts, assess immutable application evidence and submit an independent, traceable recommendation.",
    stages: ["Assigned", "Conflict cleared", "Evidence assessed", "Recommendation locked"],
    fields: [
      field("reviewerPersonId", "Reviewer person", "select", { required: true, reference: "reviewerPeople", editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("reviewerAppointmentId", "Reviewer appointment", "select", { required: true, reference: "reviewerAppointments", editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("criteriaRuleVersion", "Criteria / rule version", "text", { required: true, editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("applicationRecordId", "Assigned application", "select", { required: true, reference: "proposalRecords", editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("applicationVersionId", "Assigned frozen application version", "select", { required: true, reference: "proposalVersions", editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("applicationVersionChecksum", "Frozen application version checksum", "text", { required: true, editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("dueDate", "Review due date", "date", { required: true, editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("reviewType", "Review type", "select", { required: true, options: ["Eligibility", "Technical", "Safeguards", "Financial", "Combined"], editableStages: [0], editableRoles: ["national-coordinator"] }),
      field("conflictStatus", "Conflict declaration", "select", { required: true, options: ["No conflict", "Potential conflict disclosed", "Recused"], editableStages: [0], editableRoles: ["reviewer"] }),
      field("conflictRecordId", "Conflict declaration record", "select", { required: true, reference: "conflictDeclarations", editableStages: [0], editableRoles: ["reviewer"] }),
      field("criteriaScore", "Criteria score", "number", { required: true, requiredFromStage: 1, min: 0, max: 100, editableStages: [1], editableRoles: ["reviewer"] }),
      field("evidenceAssessment", "Evidence assessment", "textarea", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["reviewer"] }),
      field("recommendation", "Recommendation", "select", { required: true, requiredFromStage: 2, options: ["Recommend", "Recommend with conditions", "Request clarification", "Do not recommend"], editableStages: [2], editableRoles: ["reviewer"] })
    ]
  },
  decisions: {
    section: "decisions", singular: "decision package", plural: "Meetings and Decisions", roles: ["nsc", "national-coordinator"],
    intro: "Preserve meeting scope, conflicts, quorum, formal outcomes, conditions and minutes.",
    stages: ["Pack prepared", "Conflicts recorded", "NSC decision", "Outcome attested"],
    fields: [
      field("committeeId", "Decision committee", "select", { required: true, reference: "committees", editableStages: [0] }),
      field("meetingDate", "Meeting date", "date", { required: true, editableStages: [0] }),
      field("agendaItem", "Agenda item", "text", { required: true, editableStages: [0] }),
      field("applicationRecordId", "Application record", "select", { required: true, reference: "proposalRecords", editableStages: [0] }),
      field("applicationVersionId", "Frozen application version", "select", { required: true, reference: "proposalVersions", editableStages: [0] }),
      field("applicationVersionChecksum", "Frozen application version checksum", "text", { required: true, editableStages: [0] }),
      field("reviewEvidenceVersionIds", "Locked review evidence versions", "textarea", { required: true, reference: "reviewVersions", help: "Enter every frozen review version ID separated by commas.", editableStages: [0] }),
      field("eligibleMembershipIds", "Effective eligible membership IDs", "textarea", { required: true, requiredFromStage: 1, reference: "memberships", editableStages: [1] }),
      field("conflictDeclarationIds", "Conflict declaration IDs", "textarea", { required: true, requiredFromStage: 1, reference: "conflictDeclarations", editableStages: [1] }),
      field("quorumRuleVersion", "Quorum rule version", "text", { required: true, requiredFromStage: 1, systemManaged: true }),
      field("quorumRuleMinimum", "Quorum minimum", "number", { required: true, requiredFromStage: 1, min: 1, systemManaged: true }),
      field("quorumRuleBasis", "Quorum basis", "select", { required: true, requiredFromStage: 1, options: ["eligible-active-voting"], systemManaged: true }),
      field("quorumConfirmed", "Quorum confirmed", "checkbox", { required: true, requiredFromStage: 1, editableStages: [1] }),
      field("conflictRecord", "Conflict and recusal record", "textarea", { required: true, requiredFromStage: 1, editableStages: [1] }),
      field("outcome", "Formal outcome", "select", { required: true, requiredFromStage: 2, options: ["Approved", "Approved with conditions", "Deferred", "Not approved"], editableStages: [2] }),
      field("conditions", "Conditions and decision notes", "textarea", { required: true, requiredFromStage: 2, editableStages: [2] }),
      field("minutesVersionId", "D16 minutes document version", "select", { required: true, requiredFromStage: 2, reference: "documentVersions", editableStages: [2] }),
      field("attestation", "Decision attestation", "textarea", { requiredFromStage: 2, actionOnly: "decision-attestation", help: "Recorded only through the governed attestation action after the NSC outcome is saved." }),
      field("attestedByPersonId", "Attesting person", "text", { systemManaged: true }),
      field("attestedByAppointmentId", "Attesting appointment", "text", { systemManaged: true }),
      field("attestedAt", "Attested at", "text", { systemManaged: true })
    ]
  },
  grants: {
    section: "grants", singular: "grant", plural: "Grants", roles: ["programme-assistant", "national-coordinator", "cpmt"],
    intro: "Create grants from approved decisions and track agreements, milestones, delivery and closure.",
    stages: [...GRANT_STATES],
    fields: [
      field("grantCode", "Grant code", "text", { required: true, systemManaged: true }),
      field("decisionReference", "Decision reference", "text", { required: true, systemManaged: true }),
      field("decisionBaselineVersion", "Attested decision baseline version", "text", { required: true, systemManaged: true }),
      field("decisionBaselineChecksum", "Attested decision baseline checksum", "text", { required: true, systemManaged: true }),
      field("applicationBaselineVersion", "Approved application baseline version", "text", { required: true, systemManaged: true }),
      field("applicationBaselineChecksum", "Approved application baseline checksum", "text", { required: true, systemManaged: true }),
      field("amount", "Approved amount (USD)", "number", { required: true, min: 0, systemManaged: true }),
      field("startDate", "Start date", "date", { required: true }),
      field("milestone", "Current milestone", "textarea", { required: true }),
      field("agreementAssuranceRecordId", "CPMT agreement assurance record", "text", { systemManaged: true }),
      field("agreementAssuranceVersionId", "Activated assurance version", "text", { systemManaged: true }),
      field("agreementAssuranceVersionChecksum", "Activated assurance checksum", "text", { systemManaged: true }),
      field("agreementVersionId", "Signed D17 agreement version", "text", { systemManaged: true }),
      field("agreementVersionChecksum", "Signed D17 agreement checksum", "text", { systemManaged: true }),
      field("signatoryAppointmentId", "Signatory authority appointment", "text", { systemManaged: true }),
      field("agreementSignatureStatus", "Agreement signature status", "select", { options: ["Draft", "Sent for signature", "Partially signed", "Fully signed"], systemManaged: true }),
      field("activationConditionsConfirmed", "Activation conditions satisfied or authorized waiver recorded", "checkbox", { systemManaged: true }),
      field("agreementDecisionVersionId", "Agreement decision version", "text", { systemManaged: true }),
      field("agreementDecisionVersionChecksum", "Agreement decision checksum", "text", { systemManaged: true }),
      field("suspensionReason", "Suspension or resumption reason", "textarea"),
      field("closureChecklist", "D22–D24 closure checklist and waiver references", "textarea"),
      field("closureEvidenceComplete", "Closure evidence complete", "checkbox"),
      field("finalTechnicalReportVersionId", "Final technical report version", "text"),
      field("finalFinancialReportVersionId", "Final financial report version", "text"),
      field("finalIndicatorVersionId", "Final validated indicator version", "text"),
      field("cofinancingActualEvidenceVersionId", "Co-financing actual evidence version", "text"),
      field("assetSustainabilityVersionId", "Asset and sustainability record version", "text"),
      field("finalAcquittalEvidenceVersionId", "Final disbursement/acquittal evidence version", "text")
    ]
  },
  monitoring: {
    section: "monitoring", singular: "monitoring record", plural: "Monitoring and Field Visits", roles: ["programme-assistant", "reviewer", "national-coordinator"],
    intro: "Plan visits, preserve source evidence and follow corrective actions without overwriting observations.",
    stages: ["Planned", "Evidence captured", "Follow-up assigned", "Closed"],
    fields: [
      field("grantRecordId", "Linked grant", "select", { required: true, reference: "grantRecords", editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("visitDate", "Visit date", "date", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("planVersion", "Monitoring plan version", "text", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("assignedAppointmentId", "Assigned reviewer appointment", "select", { required: true, reference: "monitoringAppointments", editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("participants", "Participants and roles", "textarea", { required: true, editableStages: [0], editableRoles: ["reviewer"] }),
      field("consentStatus", "Consent status", "select", { required: true, options: ["Cleared", "Conditional", "Not cleared"], editableStages: [0], editableRoles: ["reviewer"] }),
      field("observations", "Observations", "textarea", { required: true, editableStages: [0], editableRoles: ["reviewer"] }),
      field("findings", "Findings", "textarea", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["reviewer"] }),
      field("communityFeedback", "Community feedback", "textarea", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["reviewer"] }),
      field("followUp", "Required follow-up", "textarea", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["reviewer"] }),
      field("evidenceVersionIds", "Governed evidence version IDs", "textarea", { required: true, editableStages: [0], editableRoles: ["reviewer"] }),
      field("attestedByAppointmentId", "Visit attestation appointment", "select", { required: true, reference: "monitoringAppointments", editableStages: [0], editableRoles: ["reviewer"] }),
      field("attestedAt", "Visit attestation date", "date", { required: true, editableStages: [0], editableRoles: ["reviewer"] }),
      field("closureEvidenceVersionId", "Closure evidence version", "text", { editableStages: [2], editableRoles: ["national-coordinator"] }),
      field("closureVerifiedByAppointmentId", "Closure verifier appointment", "select", { reference: "appointments", editableStages: [2], editableRoles: ["national-coordinator"] }),
      field("correctionIds", "Linked correction IDs", "textarea", { editableStages: [2], editableRoles: ["national-coordinator"] }),
      field("evidenceConfirmed", "Source evidence attached", "checkbox", { required: true, editableStages: [0], editableRoles: ["reviewer"] })
    ]
  },
  results: {
    section: "results", singular: "results record", plural: "Results", roles: ["programme-assistant", "national-coordinator", "cpmt"],
    intro: "Capture indicators, qualitative results and evidence with country validation and reporting status.",
    stages: ["Entered", "Evidence linked", "Country validated", "Reporting ready"],
    fields: [
      field("grantRecordId", "Linked grant", "select", { required: true, reference: "grantRecords", editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("indicator", "Indicator", "text", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("indicatorVersion", "Indicator definition version", "text", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("reportingPeriod", "Reporting period", "text", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("reportedValue", "Reported value", "number", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("cofinancingActual", "Co-financing actual", "number", { required: true, min: 0, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("unit", "Unit", "text", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("disaggregation", "Disaggregation", "textarea", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("narrative", "Qualitative result", "textarea", { required: true, editableStages: [0], editableRoles: ["programme-assistant", "national-coordinator"] }),
      field("evidenceReference", "Evidence reference", "text", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["national-coordinator"] }),
      field("evidenceVersionId", "Governed evidence version", "text", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["national-coordinator"] }),
      field("sourceChecksum", "Result source checksum", "text", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["national-coordinator"] }),
      field("validationRuleVersion", "Validation rule version", "text", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["national-coordinator"] }),
      field("verifierAppointmentId", "Verifier appointment", "text", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["national-coordinator"] }),
      field("countryValidated", "Country validation confirmed", "checkbox", { required: true, requiredFromStage: 1, editableStages: [1], editableRoles: ["national-coordinator"] })
    ]
  },
  amr: {
    section: "amr", singular: "AMR submission", plural: "Results and AMR", roles: ["programme-assistant", "nsc", "national-coordinator", "cpmt"],
    intro: "Aggregate selected project results while retaining traceability for adjustments and reporting snapshots.",
    stages: ["Projects selected", "Aggregated", "Country endorsed", "CPMT validated"],
    fields: [
      field("reportingYear", "Reporting year", "number", { required: true, min: 2000, max: 2100 }),
      field("projectCount", "Projects included", "number", { required: true, min: 1 }),
      field("aggregationNote", "Aggregation and adjustment note", "textarea", { required: true }),
      field("countryEndorsed", "Country endorsement recorded", "checkbox", { required: true }),
      field("validationNote", "CPMT validation note", "textarea")
    ]
  },
  knowledge: {
    section: "knowledge", singular: "knowledge record", plural: "Documents and Knowledge", roles: ["programme-assistant", "national-coordinator", "cpmt"],
    intro: "Classify documents and make separate rights, publication, API exposure and AI eligibility decisions.",
    stages: ["Nomination draft", "Nominated", "Rights recommended", "Publication decided", "AI/API decided"],
    fields: [
      field("documentTitle", "Document title", "text", { required: true, editableStages: [0] }),
      field("documentVersionId", "Immutable document version", "text", { required: true, editableStages: [0] }),
      field("classification", "Access classification", "select", { required: true, options: ["Public", "Internal", "Restricted", "Confidential"], editableStages: [0] }),
      field("rightsStatus", "Rights and consent recommendation", "select", { required: true, requiredFromStage: 1, options: ["Cleared", "Conditions recorded", "Review required", "Not cleared"], editableStages: [1] }),
      field("rightsEvidenceVersionId", "Rights evidence version", "text", { required: true, requiredFromStage: 1, editableStages: [1] }),
      field("publicationStatus", "Publication decision", "select", { required: true, requiredFromStage: 2, options: ["Not reviewed", "Approved for publication", "Internal only", "Withheld"], editableStages: [2] }),
      field("apiEligibility", "API exposure decision", "select", { required: true, requiredFromStage: 3, options: ["Not reviewed", "Eligible", "Excluded", "Conditional"], editableStages: [3] }),
      field("aiEligibility", "AI corpus decision", "select", { required: true, requiredFromStage: 3, options: ["Not reviewed", "Eligible", "Excluded", "Conditional"], editableStages: [3] })
    ]
  },
  analytics: {
    section: "analytics", singular: "analytics view", plural: "Analytics and Exports", roles: ["nsc", "national-coordinator", "cpmt"],
    intro: "Save scoped analytical views and authorized export decisions without widening record access.",
    stages: ["Source current", "Quality checked", "Scope applied", "Export authorized"],
    fields: [
      field("viewName", "View name", "text", { required: true }),
      field("sourcePeriod", "Source period / snapshot", "text", { required: true }),
      field("geography", "Geographic scope", "text", { required: true }),
      field("metric", "Metric set", "textarea", { required: true }),
      field("qualityNote", "Data quality note", "textarea", { required: true, requiredFromStage: 1 }),
      field("filterRecipe", "Reproducible filter recipe", "textarea", { required: true, requiredFromStage: 2 }),
      field("exportAuthorized", "Export authorization confirmed", "checkbox", { required: true, requiredFromStage: 2 })
    ]
  },
  programmes: {
    section: "programmes", singular: "programme record", plural: "Country Programmes", roles: ["programme-assistant", "nsc", "national-coordinator", "cpmt"],
    intro: "Monitor only country programmes included in the active assignment.",
    stages: ["Source connected", "Quality checked", "Action assigned", "Current"],
    fields: [
      field("programmeName", "Programme", "text", { required: true }),
      field("assignmentScope", "Assignment scope", "textarea", { required: true }),
      field("healthStatus", "Programme health", "select", { required: true, options: ["On track", "Attention", "Material risk", "Paused"] }),
      field("dataFreshness", "Source data date", "date", { required: true }),
      field("supportNeed", "Support action", "textarea", { required: true })
    ]
  },
  corrections: {
    section: "corrections", singular: "correction request", plural: "Data Quality and Corrections", roles: ["programme-assistant", "national-coordinator", "cpmt"],
    intro: "Correct protected values while retaining the original value, evidence and downstream recalculation history.",
    stages: ["Requested", "Evidence verified", "Authorized", "Recalculated"],
    fields: [
      field("fieldName", "Field to correct", "text", { required: true }),
      field("originalValue", "Original value", "textarea", { required: true }),
      field("proposedValue", "Proposed value", "textarea", { required: true }),
      field("evidenceReference", "Evidence reference", "text", { required: true }),
      field("approvalNote", "Authorization note", "textarea", { required: true })
    ]
  },
  agreements: {
    section: "agreements", singular: "agreement record", plural: "Agreements and Assurance", roles: ["cpmt"],
    intro: "Review approved proposal and agreement packages without changing the underlying NSC outcome.",
    stages: ["Decision verified", "Agreement checked", "Signed", "Activated"],
    fields: [
      field("grantRecordId", "Governed grant", "select", { required: true, reference: "grantRecords", editableStages: [0] }),
      field("agreementCode", "Agreement code", "text", { required: true, editableStages: [0] }),
      field("decisionReference", "NSC decision reference", "text", { required: true, systemManaged: true }),
      field("decisionVersionId", "Attested decision version", "text", { required: true, systemManaged: true }),
      field("decisionVersionChecksum", "Attested decision checksum", "text", { required: true, systemManaged: true }),
      field("approvedAmount", "Approved amount", "number", { required: true, min: 0, systemManaged: true }),
      field("agreementVersionId", "Agreement document version", "select", { required: true, reference: "documentVersions", editableStages: [0, 1] }),
      field("agreementVersionChecksum", "Agreement version checksum", "text", { required: true, systemManaged: true }),
      field("assuranceNote", "Assurance review", "textarea", { required: true, editableStages: [0, 1] }),
      field("signatureStatus", "Signature status", "select", { required: true, requiredFromStage: 1, options: ["Draft", "Sent for signature", "Partially signed", "Fully signed"], editableStages: [1] }),
      field("signatoryAppointmentId", "Signatory authority appointment", "select", { required: true, requiredFromStage: 1, reference: "appointments", editableStages: [1] }),
      field("activationConfirmed", "Activation conditions met", "checkbox", { required: true, requiredFromStage: 2, editableStages: [2] })
    ]
  },
  finance: {
    section: "finance", singular: "finance exception", plural: "Finance and Reconciliation", roles: ["cpmt"],
    intro: "Reconcile assigned grant, commitment and payment values while protecting unrelated programme data.",
    stages: ["Source matched", "Variance reviewed", "Resolved", "Reconciled"],
    fields: [
      field("grantRecordId", "Governed grant record", "select", { required: true, reference: "grantRecords" }),
      field("grantCode", "Grant code", "text", { required: true }),
      field("sourceSystem", "Authoritative source system", "text", { required: true }),
      field("sourceRecordId", "Authoritative source record", "text", { required: true }),
      field("sourceVersion", "Source version", "text", { required: true }),
      field("sourceChecksum", "Source checksum", "text", { required: true }),
      field("sourceAsOfDate", "Source as-of date", "date", { required: true }),
      field("sourceEvidenceVersionId", "D18 source evidence version", "select", { required: true, reference: "documentVersions" }),
      field("approvedAmount", "Governed approved amount", "number", { required: true, min: 0 }),
      field("commitmentAmount", "Commitment amount", "number", { required: true, min: 0 }),
      field("paidAmount", "Paid amount", "number", { required: true, min: 0 }),
      field("currency", "Currency", "select", { required: true, options: ["USD", "EUR", "GBP", "Local currency"] }),
      field("varianceAmount", "Calculated variance", "number", { required: true, requiredFromStage: 1 }),
      field("disposition", "Variance disposition", "select", { required: true, requiredFromStage: 1, options: ["Unresolved", "Correct source", "Authorized variance", "No variance"] }),
      field("reconciliationNote", "Reconciliation evidence", "textarea", { required: true, requiredFromStage: 1 }),
      field("resolvedByAppointmentId", "Finance resolver appointment", "select", { required: true, requiredFromStage: 2, reference: "appointments" }),
      field("resolutionEvidenceVersionId", "D21 resolution evidence version", "select", { required: true, requiredFromStage: 2, reference: "documentVersions" }),
      field("controlTotalExpected", "Expected control total", "number", { required: true, requiredFromStage: 2 }),
      field("controlTotalActual", "Actual control total", "number", { required: true, requiredFromStage: 2 }),
      field("controlTotalsReconciled", "Control totals reconciled", "checkbox", { required: true, requiredFromStage: 2 })
    ]
  },
  safeguards: {
    section: "safeguards", singular: "safeguards case", plural: "Safeguards and Risk", roles: ["cpmt"],
    intro: "Review only safeguards, risk and incident evidence explicitly included in the assignment.",
    stages: ["Screened", "Condition assigned", "Evidence reviewed", "Closed"],
    fields: [
      field("grantRecordId", "Governed grant record", "select", { required: true, reference: "grantRecords" }),
      field("riskType", "Risk type", "select", { required: true, options: ["Environmental", "Social", "Indigenous peoples", "Access and tenure", "Safety", "Other"] }),
      field("severity", "Severity", "select", { required: true, options: ["Low", "Moderate", "High", "Critical"] }),
      field("screeningRuleVersion", "Screening rule version", "text", { required: true }),
      field("screeningEvidenceVersionId", "D09 screening evidence", "select", { required: true, reference: "documentVersions" }),
      field("consentStatus", "Consent status", "select", { required: true, options: ["Cleared", "Conditional", "Not cleared"] }),
      field("consentEvidenceVersionId", "D06 consent evidence", "select", { required: true, reference: "documentVersions" }),
      field("condition", "Required condition", "textarea", { required: true, requiredFromStage: 1 }),
      field("ownerAppointmentId", "Condition owner appointment", "select", { required: true, requiredFromStage: 1, reference: "appointments" }),
      field("dueDate", "Condition due date", "date", { required: true, requiredFromStage: 1 }),
      field("evidenceAssessment", "Evidence assessment", "textarea", { required: true, requiredFromStage: 2 }),
      field("actionTaken", "Action taken", "textarea", { required: true, requiredFromStage: 2 }),
      field("evidenceVersionId", "D20 action evidence", "select", { required: true, requiredFromStage: 2, reference: "documentVersions" }),
      field("closureEvidenceVersionId", "D13 closure evidence", "select", { required: true, requiredFromStage: 2, reference: "documentVersions" }),
      field("closureVerifiedByAppointmentId", "Independent closure verifier", "select", { required: true, requiredFromStage: 2, reference: "appointments" }),
      field("closureConfirmed", "Independent closure criteria met", "checkbox", { required: true, requiredFromStage: 2 })
    ]
  },
  "data-exchange": {
    section: "data-exchange", singular: "data exchange record", plural: "Reporting and Data Exchange", roles: ["cpmt"],
    intro: "Monitor authoritative-source synchronization, reporting handoffs and versioned exchange exceptions.",
    stages: ["Received", "Validated", "Reconciled", "Acknowledged"],
    fields: [
      field("sourceSystem", "Authoritative source", "text", { required: true }),
      field("sourceVersion", "Source version", "text", { required: true }),
      field("sourceChecksum", "Source checksum", "text", { required: true }),
      field("schemaStatus", "Schema validation", "select", { required: true, requiredFromStage: 1, options: ["Valid", "Warnings", "Rejected"] }),
      field("receivedCount", "Rows received", "number", { required: true, requiredFromStage: 1, min: 0 }),
      field("acceptedCount", "Rows accepted", "number", { required: true, requiredFromStage: 1, min: 0 }),
      field("exceptionCount", "Rows with exceptions", "number", { required: true, requiredFromStage: 1, min: 0 }),
      field("exceptionDetail", "Exception or reconciliation detail", "textarea", { required: true, requiredFromStage: 1 }),
      field("completenessConfirmed", "Row counts and reconciliation are complete", "checkbox", { required: true, requiredFromStage: 2 }),
      field("acknowledged", "Receiving system acknowledged", "checkbox", { required: true, requiredFromStage: 2 })
    ]
  }
};

export const WORKFLOW_PERMISSIONS: Record<WorkflowSection, WorkflowPermission> = {
  intake: { createRoles: ["programme-assistant", "national-coordinator"], stageOwners: Array.from({ length: 4 }, () => ["programme-assistant", "national-coordinator"]) },
  proposals: {
    createRoles: ["programme-assistant", "national-coordinator"],
    stageOwners: [
      ["programme-assistant", "national-coordinator"],
      ["programme-assistant", "national-coordinator"],
      ["national-coordinator"],
      ["national-coordinator"]
    ]
  },
  reviews: {
    createRoles: ["national-coordinator"],
    stageOwners: [
      ["reviewer", "national-coordinator"],
      ["reviewer"],
      ["reviewer"],
      ["reviewer"]
    ],
    advanceOwners: [["reviewer"], ["reviewer"], ["reviewer"], ["reviewer"]]
  },
  decisions: {
    createRoles: ["national-coordinator"],
    stageOwners: [["national-coordinator"], ["nsc"], ["nsc"], ["nsc", "national-coordinator"]]
  },
  grants: {
    createRoles: ["national-coordinator"],
    stageOwners: [
      ["programme-assistant", "national-coordinator"],
      ["programme-assistant", "national-coordinator"],
      ["programme-assistant", "national-coordinator"],
      ["national-coordinator"],
      ["programme-assistant", "national-coordinator"],
      ["national-coordinator", "cpmt"],
      ["programme-assistant", "national-coordinator"],
      ["national-coordinator", "cpmt"],
      ["national-coordinator", "cpmt"]
    ]
  },
  monitoring: {
    createRoles: ["programme-assistant", "national-coordinator"],
    stageOwners: [
      ["programme-assistant", "reviewer", "national-coordinator"],
      ["reviewer"],
      ["national-coordinator"],
      ["programme-assistant", "national-coordinator"]
    ],
    advanceOwners: [["reviewer"], ["reviewer"], ["national-coordinator"], ["national-coordinator"]]
  },
  results: {
    createRoles: ["programme-assistant", "national-coordinator"],
    stageOwners: [
      ["programme-assistant", "national-coordinator"],
      ["national-coordinator"],
      ["cpmt"],
      ["cpmt"]
    ]
  },
  amr: {
    createRoles: ["national-coordinator"],
    stageOwners: [["national-coordinator"], ["national-coordinator"], ["national-coordinator", "nsc"], ["cpmt"]]
  },
  knowledge: {
    createRoles: ["programme-assistant", "national-coordinator"],
    stageOwners: [["programme-assistant", "national-coordinator"], ["national-coordinator"], ["cpmt"], ["cpmt"], ["cpmt"]]
  },
  analytics: {
    createRoles: ["national-coordinator", "cpmt"],
    stageOwners: [
      ["national-coordinator"],
      ["national-coordinator", "cpmt"],
      ["national-coordinator", "cpmt"],
      ["national-coordinator", "cpmt"]
    ]
  },
  programmes: { createRoles: ["cpmt"], stageOwners: Array.from({ length: 4 }, () => ["national-coordinator", "cpmt"]) },
  corrections: { createRoles: ["programme-assistant", "national-coordinator", "cpmt"], stageOwners: Array.from({ length: 4 }, () => ["cpmt"]) },
  agreements: { createRoles: ["cpmt"], stageOwners: Array.from({ length: 4 }, () => ["cpmt"]) },
  finance: { createRoles: ["cpmt"], stageOwners: Array.from({ length: 4 }, () => ["cpmt"]) },
  safeguards: { createRoles: ["cpmt"], stageOwners: Array.from({ length: 4 }, () => ["cpmt"]) },
  "data-exchange": { createRoles: ["cpmt"], stageOwners: Array.from({ length: 4 }, () => ["cpmt"]) }
};

export function canCreateWorkflowRecord(section: WorkflowSection, role: OperationalRole) {
  return WORKFLOW_PERMISSIONS[section].createRoles.includes(role);
}

export function canEditWorkflowRecord(section: WorkflowSection, stageIndex: number, role: OperationalRole) {
  return WORKFLOW_PERMISSIONS[section].stageOwners[stageIndex]?.includes(role) || false;
}

export function canAdvanceWorkflowRecord(section: WorkflowSection, stageIndex: number, role: OperationalRole) {
  const permission = WORKFLOW_PERMISSIONS[section];
  return (permission.advanceOwners?.[stageIndex] || permission.stageOwners[stageIndex])?.includes(role) || false;
}

export function canEditWorkflowField(section: WorkflowSection, stageIndex: number, role: OperationalRole, fieldKey: string) {
  if (!canEditWorkflowRecord(section, stageIndex, role)) return false;
  const definition = WORKFLOW_DEFINITIONS[section];
  const definitionField = definition.fields.find((item) => item.key === fieldKey);
  if (!definitionField || definitionField.systemManaged || definitionField.actionOnly) return false;
  return (!definitionField.editableStages || definitionField.editableStages.includes(stageIndex))
    && (!definitionField.editableRoles || definitionField.editableRoles.includes(role));
}

export function canEditWorkflowHeader(section: WorkflowSection, stageIndex: number, role: OperationalRole) {
  if (!canEditWorkflowRecord(section, stageIndex, role)) return false;
  if (section === "reviews") return stageIndex === 0 && role === "national-coordinator";
  if (section === "monitoring") return stageIndex === 0 && ["programme-assistant", "national-coordinator"].includes(role);
  if (section === "results") return stageIndex === 0 && ["programme-assistant", "national-coordinator"].includes(role);
  return !["decisions", "knowledge"].includes(section) || stageIndex === 0;
}

export function workflowContentLocked(section: WorkflowSection, stageIndex: number) {
  if (section === "proposals") return stageIndex >= 2;
  if (section === "reviews" || section === "decisions") return stageIndex >= WORKFLOW_DEFINITIONS[section].stages.length - 1;
  if (section === "grants") return ["Closed", "Cancelled"].includes(WORKFLOW_DEFINITIONS.grants.stages[stageIndex]);
  return stageIndex >= WORKFLOW_DEFINITIONS[section].stages.length - 1;
}

export type WorkflowSeed = {
  id: string;
  section: WorkflowSection;
  title: string;
  summary: string;
  stageIndex: number;
  values: Record<string, WorkflowValue>;
};

/** These workflow families use canonical operational records and purpose-built workspaces. */
export const SPECIALIZED_OPERATIONAL_WORKFLOW_SECTIONS = ["amr", "programmes", "corrections"] as const satisfies readonly WorkflowSection[];

export function isGenericWorkflowSection(section: WorkflowSection) {
  return !(SPECIALIZED_OPERATIONAL_WORKFLOW_SECTIONS as readonly WorkflowSection[]).includes(section);
}

export const WORKFLOW_SEEDS: WorkflowSeed[] = [
  { id: "KEN-INT-001", section: "intake", title: "Coastal resilience proposal intake", summary: "Country email received; completeness review underway.", stageIndex: 1, values: { sourceChannel: "Country email", sourceReference: "KEN-INBOX-2026-08-001", organizationId: "ORG-KEN-001", organization: "Coastal Community Network", programmeId: "PRG-KEN-OP8", callId: "CALL-KEN-OP8-01", country: "Kenya", theme: "Climate change", completeness: "Governance record received; budget narrative still requires confirmation.", completenessDecision: "Requires follow-up" } },
  { id: "KEN-PRP-014", section: "proposals", title: "Community biodiversity corridors", summary: "Application version 3 is preparing for country review.", stageIndex: 1, values: {
    proposalCode: "SGP-KEN-2026-014", callId: "CALL-KEN-OP8-01", programmeId: "PRG-KEN-OP8", projectLocation: "Kwale and Kilifi coastal landscapes", primaryFocalArea: "Biodiversity", secondaryThemes: "Climate change, sustainable livelihoods", durationMonths: 18, requestedCurrency: "USD", requestedAmount: 48000, projectObjective: "Restore priority coastal habitat while strengthening locally governed, climate-resilient livelihoods.",
    organizationId: "ORG-KEN-001", legalStatus: "Registered CSO", registrationNumber: "KEN-CBO-4471", registrationDate: "2014-04-18", organizationEligibility: "Registered community organization with a current governance record and documented coastal community mandate.", primaryContactPersonId: "PER-KEN-003", contactEmail: "fatuma.ali@example.invalid", contactPhone: "+254 000 000 003", governance: "The board approves annual plans and budgets; two signatories and quarterly reconciliation are required.", communityMandate: "Village committees identified the priority sites and nominated representatives for project governance.", priorExperience: "The organization has delivered three community conservation initiatives with county and civil-society partners.",
    summary: "Community-led restoration and livelihood activities across two coastal landscapes.", problemStatement: "Coastal habitat loss and livelihood pressure are reducing ecosystem services and community resilience.", proposedApproach: "Community groups will restore priority sites, strengthen sustainable enterprises and use participatory monitoring to adapt delivery.", beneficiaries: "Approximately 1,200 community members, with direct participation by restoration groups, women-led enterprises and youth monitors.", genderAndInclusion: "Representation targets, accessible meeting arrangements and sex-disaggregated participation records are included.", partnerships: "Community committees lead delivery with county technical services and local research support.", innovation: "The approach connects community restoration agreements to livelihood incentives and a locally managed evidence system.",
    expectedOutcomes: "Restore community-managed habitat, strengthen local livelihood resilience and report hectares under improved management.", resultsRows: "[{\"id\":\"result-1\",\"level\":\"Outcome\",\"statement\":\"Improved community stewardship of priority ecosystems\",\"indicatorCode\":\"AREA_IMPROVED\",\"indicator\":\"Hectares under improved management\",\"baseline\":\"0\",\"target\":\"120\",\"unit\":\"ha\",\"frequency\":\"Semi-annual\",\"disaggregation\":\"Landscape\",\"responsibleRole\":\"Project M&E focal point\",\"verification\":\"Participatory monitoring records\"},{\"id\":\"result-2\",\"level\":\"Output\",\"statement\":\"Community restoration groups trained and active\",\"indicatorCode\":\"GROUPS_ACTIVE\",\"indicator\":\"Groups applying agreed practices\",\"baseline\":\"0\",\"target\":\"8\",\"unit\":\"groups\",\"frequency\":\"Quarterly\",\"disaggregation\":\"Women-led / mixed\",\"responsibleRole\":\"Project coordinator\",\"verification\":\"Training and field evidence\"}]",
    workplan: "Mobilization, baseline, restoration, livelihoods support, monitoring and closeout milestones over 18 months.", workplanRows: "[{\"id\":\"activity-1\",\"activity\":\"Community mobilization and baseline\",\"result\":\"Output 1\",\"owner\":\"Project coordinator\",\"start\":\"Month 1\",\"end\":\"Month 3\",\"milestone\":\"Baseline and participation plan approved\"},{\"id\":\"activity-2\",\"activity\":\"Restoration and livelihood activities\",\"result\":\"Outcome 1\",\"owner\":\"Community delivery teams\",\"start\":\"Month 3\",\"end\":\"Month 15\",\"milestone\":\"Priority sites under active management\"}]",
    budgetNarrative: "Requested funds cover restoration materials, community delivery and monitoring; cash and in-kind cofinancing are recorded separately.", cofinancingNarrative: "Community labor is valued using the approved country rate; county technical support and partner monitoring funds are documented separately.", budgetRows: "[{\"id\":\"budget-1\",\"category\":\"Community restoration activities\",\"source\":\"Applicant and community contribution\",\"currency\":\"USD\",\"requestedAmount\":30000,\"cofinancingAmount\":8000,\"actualAmount\":0,\"contributionType\":\"In-kind\",\"status\":\"Confirmed\",\"evidenceVersionId\":\"DV-KEN-REG-001\",\"justification\":\"Materials, local delivery and contributed community labor\"},{\"id\":\"budget-2\",\"category\":\"Monitoring and learning\",\"source\":\"County partner\",\"currency\":\"USD\",\"requestedAmount\":10000,\"cofinancingAmount\":3000,\"actualAmount\":0,\"contributionType\":\"Cash\",\"status\":\"Planned\",\"evidenceVersionId\":\"\",\"justification\":\"Baseline, field monitoring and learning exchange\"},{\"id\":\"budget-3\",\"category\":\"Project coordination\",\"source\":\"Applicant\",\"currency\":\"USD\",\"requestedAmount\":8000,\"cofinancingAmount\":2000,\"actualAmount\":0,\"contributionType\":\"In-kind\",\"status\":\"Confirmed\",\"evidenceVersionId\":\"DV-KEN-REG-001\",\"justification\":\"Part-time coordination and partner technical support\"}]", budgetEvidence: true,
    safeguards: "Access, consent and environmental screening completed; one site-access condition requires follow-up.", consentProcess: "Community assemblies and representative planning groups reviewed the proposed activities and documented consent conditions.", grievanceMechanism: "Feedback can be raised through named community focal points or directly with the country programme; cases are logged and tracked.", sensitiveLocationTreatment: "Generalized for working records", privacyReview: true, riskRows: "[{\"id\":\"risk-1\",\"risk\":\"Seasonal access limits delay field activities\",\"category\":\"Delivery\",\"rating\":\"Moderate\",\"mitigation\":\"Sequence restoration around the seasonal access calendar and maintain alternate sites.\",\"owner\":\"Project coordinator\"},{\"id\":\"risk-2\",\"risk\":\"Community participation is uneven\",\"category\":\"Social\",\"rating\":\"Moderate\",\"mitigation\":\"Use representative planning groups, accessible meeting times and documented feedback channels.\",\"owner\":\"Community engagement lead\"}]",
    monitoringPlan: "Community monitors will collect monthly activity evidence and quarterly outcome measures using agreed verification sources.", learningPlan: "Quarterly reflection meetings will review progress, risks and changes required to the workplan.", knowledgeSharing: "A community practice note and learning exchange will share non-sensitive results with neighboring groups.", sustainabilityPlan: "Community governance agreements, locally maintained monitoring and linked livelihood activities will continue beyond grant closure.",
    conceptPaperOutcome: "Proceed to full proposal", baselineSiteStatus: "Verified", consultationConsentStatus: "Conditional", planningGrantOutcome: "Not requested", planningRevisionHistory: "v1 concept screened; v2 baseline and consultation evidence added; v3 full application package prepared.",
    supportingDocuments: "Governance record; concept paper; baseline/site record; consultation and consent evidence; screening record; detailed budget; cofinancing evidence; safeguards screen; workplan; organization registration.", documentChecklist: "[{\"id\":\"registration\",\"label\":\"Organization registration or legal-status evidence\",\"required\":true,\"confirmed\":true},{\"id\":\"governance\",\"label\":\"Governance and authorized-signatory record\",\"required\":true,\"confirmed\":true},{\"id\":\"budget\",\"label\":\"Detailed budget and justification\",\"required\":true,\"confirmed\":true},{\"id\":\"cofinancing\",\"label\":\"Cofinancing confirmation or valuation evidence\",\"required\":true,\"confirmed\":true},{\"id\":\"safeguards\",\"label\":\"Safeguards and risk screening\",\"required\":true,\"confirmed\":true},{\"id\":\"workplan\",\"label\":\"Detailed workplan\",\"required\":true,\"confirmed\":true},{\"id\":\"maps\",\"label\":\"Non-sensitive map or location reference\",\"required\":false,\"confirmed\":false}]", submissionAttested: true
  } },
  { id: "KEN-REV-014", section: "reviews", title: "Technical and safeguards review", summary: "Assigned TAG review due this week.", stageIndex: 0, values: { reviewerPersonId: "PER-KEN-004", reviewerAppointmentId: "APT-KEN-TAG-004", criteriaRuleVersion: "KEN-OP8-REVIEW-1", applicationRecordId: "KEN-PRP-014", applicationVersionId: "KEN-PRP-014-V1", applicationVersionChecksum: "fnv1a:ken-prp-014-v3", dueDate: "2026-08-22", reviewType: "Combined", conflictStatus: "No conflict", conflictRecordId: "CFD-KEN-REV-014", criteriaScore: 82, evidenceAssessment: "Eligibility evidence is complete; safeguards conditions require clarification.", recommendation: "Request clarification" } },
  { id: "KEN-DEC-2026-08", section: "decisions", title: "20 August NSC decision package", summary: "Five proposal outcomes require formal attestation.", stageIndex: 1, values: { committeeId: "COM-KEN-NSC", meetingDate: "2026-08-20", agendaItem: "08 · Community biodiversity corridors", applicationRecordId: "KEN-PRP-014", applicationVersionId: "KEN-PRP-014-V1", applicationVersionChecksum: "fnv1a:ken-prp-014-v3", reviewEvidenceVersionIds: "KEN-REV-014-V1", eligibleMembershipIds: "MEM-KEN-001", conflictDeclarationIds: "CFD-KEN-DEC-001, CFD-KEN-DEC-004", quorumRuleVersion: "KEN-NSC-Q1", quorumRuleMinimum: 3, quorumRuleBasis: "eligible-active-voting", quorumConfirmed: true, conflictRecord: "One voting member recused from this agenda item; the effective roster is reconciled before decision.", outcome: "Approved with conditions", conditions: "Record the safeguards condition before agreement activation.", minutesVersionId: "DV-KEN-D16-001", attestation: "", attestedByPersonId: "", attestedByAppointmentId: "", attestedAt: "" } },
  { id: "KEN-GRT-014", section: "grants", title: "Community biodiversity corridors", summary: "Approved grant awaiting activation review.", stageIndex: 1, values: {
    grantCode: "SGP-KEN-GRT-014", decisionReference: "KEN-DEC-2026-08", decisionBaselineVersion: "KEN-DEC-2026-08-V1", decisionBaselineChecksum: "fnv1a:ken-dec-2026-08-v1", applicationBaselineVersion: "KEN-PRP-014-V1", applicationBaselineChecksum: "fnv1a:ken-prp-014-v3", amount: 48000, startDate: "2026-09-01", milestone: "Confirm signed MoA and first delivery milestone.", agreementVersionId: "DV-KEN-D17-001", signatoryAppointmentId: "APT-KEN-NC-001", agreementStatus: "Fully signed", agreementSignatureStatus: "Fully signed", activationConditionsConfirmed: true, suspensionReason: "", closureChecklist: "", closureEvidenceComplete: false,
    deliveryParties: "[{\"id\":\"party-1\",\"organizationId\":\"ORG-KEN-001\",\"personId\":\"PER-KEN-003\",\"role\":\"Grantee\",\"authorityEvidenceVersionId\":\"DV-KEN-REG-001\",\"status\":\"Verified\"},{\"id\":\"party-2\",\"organizationId\":\"ORG-UNDP-KEN\",\"personId\":\"PER-KEN-001\",\"role\":\"Grantor\",\"authorityEvidenceVersionId\":\"DV-KEN-D17-001\",\"status\":\"Verified\"}]",
    deliveryWorkplan: "[{\"id\":\"wp-1\",\"version\":1,\"effectiveFrom\":\"2026-09-01\",\"activity\":\"Community mobilization and baseline\",\"responsiblePartyId\":\"ORG-KEN-001\",\"due\":\"2026-11-30\",\"status\":\"Ready\",\"milestone\":\"Baseline approved\",\"revisionReason\":\"Approved baseline\",\"approvedByAppointmentId\":\"APT-KEN-NC-001\"},{\"id\":\"wp-2\",\"version\":1,\"effectiveFrom\":\"2026-09-01\",\"activity\":\"Restoration and livelihoods delivery\",\"responsiblePartyId\":\"ORG-KEN-001\",\"due\":\"2027-11-30\",\"status\":\"Planned\",\"milestone\":\"Priority sites under management\",\"revisionReason\":\"Approved baseline\",\"approvedByAppointmentId\":\"APT-KEN-NC-001\"}]",
    deliveryTranches: "[{\"id\":\"tr-1\",\"label\":\"Initial tranche\",\"plannedAmount\":24000,\"actualAmount\":0,\"currency\":\"USD\",\"due\":\"2026-09-15\",\"status\":\"Condition review\",\"condition\":\"Fully signed MoA and verified bank readiness\",\"verificationStatus\":\"Pending\",\"sourceSystemReference\":\"\",\"evidenceVersionId\":\"DV-KEN-D17-001\"},{\"id\":\"tr-2\",\"label\":\"Performance tranche\",\"plannedAmount\":24000,\"actualAmount\":0,\"currency\":\"USD\",\"due\":\"2027-05-31\",\"status\":\"Planned\",\"condition\":\"Accepted progress and expenditure report\",\"verificationStatus\":\"Pending\",\"sourceSystemReference\":\"\",\"evidenceVersionId\":\"\"}]",
    deliveryProgress: "[{\"id\":\"pr-1\",\"period\":\"Sep–Dec 2026\",\"due\":\"2027-01-31\",\"status\":\"Not due\",\"documentVersionId\":\"\",\"narrative\":\"\",\"expenditure\":0,\"indicatorUpdates\":\"\",\"cofinancingActual\":0,\"risks\":\"\",\"nextPeriodPlan\":\"\",\"attestedByAppointmentId\":\"\"}]",
    deliveryRisks: "[{\"id\":\"risk-1\",\"risk\":\"Site access condition\",\"rating\":\"Moderate\",\"ownerAppointmentId\":\"APT-KEN-NC-001\",\"status\":\"Open\",\"action\":\"Verify signed community access agreement before site work\",\"due\":\"2026-09-30\",\"requiredEvidenceVersionId\":\"DV-KEN-D17-001\",\"escalation\":\"Escalate to CPMT if overdue\",\"closureEvidenceVersionId\":\"\",\"closureVerifiedByAppointmentId\":\"\"}]"
  } },
  { id: "KEN-MON-014", section: "monitoring", title: "Coastal livelihoods field visit", summary: "Visit planned with community and country programme participants.", stageIndex: 0, values: { grantRecordId: "KEN-GRT-014", visitDate: "2026-09-12", planVersion: "MON-PLAN-v1", assignedAppointmentId: "APT-KEN-TAG-004", participants: "Assigned reviewer; Programme Assistant; community representatives", consentStatus: "Conditional", observations: "Baseline observations will be recorded during the visit.", findings: "Pending field visit.", communityFeedback: "Pending consent-cleared consultation.", followUp: "Confirm participant consent and travel plan.", evidenceVersionIds: "DV-KEN-D20-001", attestedByAppointmentId: "APT-KEN-TAG-004", attestedAt: "2026-09-12", closureEvidenceVersionId: "", closureVerifiedByAppointmentId: "", correctionIds: "", evidenceConfirmed: false } },
  { id: "KEN-RES-014", section: "results", title: "Community biodiversity results", summary: "Country-validated result is eligible for the current reporting basket.", stageIndex: 3, values: { grantRecordId: "KEN-GRT-014", indicator: "Hectares under improved community management", indicatorVersion: "SGP-IND-OP8.2", reportingPeriod: "2026", reportedValue: 120, cofinancingActual: 11000, unit: "ha", disaggregation: "Landscape", narrative: "Community groups established monitoring arrangements and restoration plots.", evidenceReference: "Field monitoring package KEN-MON-014", evidenceVersionId: "DV-KEN-D20-001", sourceChecksum: "sha256:ken-res-014-v1", validationRuleVersion: "AMR-VAL-2026.1", verifierAppointmentId: "APT-KEN-NC-001", countryValidated: true } },
  { id: "KEN-KNW-014", section: "knowledge", title: "Community mangrove restoration guide", summary: "Rights recommendation complete; publication decision pending.", stageIndex: 2, values: { documentTitle: "Community mangrove restoration guide", documentVersionId: "DV-KEN-KNW-014-V1", classification: "Public", rightsStatus: "Cleared", rightsEvidenceVersionId: "DV-KEN-RIGHTS-014-V1", publicationStatus: "Not reviewed", apiEligibility: "Not reviewed", aiEligibility: "Not reviewed" } },
  { id: "KEN-ANL-001", section: "analytics", title: "Country programme coverage", summary: "Saved country view with two quality notices.", stageIndex: 1, values: { viewName: "Kenya country programme coverage", sourcePeriod: "2026-01-01 to 2026-08-02 · snapshot KEN-PORTFOLIO-2026-08-02", geography: "Kenya", metric: "Active grants; focal area; district coverage; evidence completeness", qualityNote: "Two records have missing district precision.", filterRecipe: "countryCode=KEN; status=Active; include=evidence-completeness", exportAuthorized: false } },
  { id: "UNDP-AGR-014", section: "agreements", title: "Kenya coastal MoA", summary: "Signed package received; assurance review open.", stageIndex: 1, values: { grantRecordId: "KEN-GRT-014", agreementCode: "UNDP-SGP-KEN-014", decisionReference: "KEN-DEC-2026-08", decisionVersionId: "", decisionVersionChecksum: "", approvedAmount: 48000, agreementVersionId: "DV-KEN-D17-001", agreementVersionChecksum: "sha256:ken-d17-v1", signatureStatus: "Fully signed", signatoryAppointmentId: "APT-KEN-NC-001", assuranceNote: "Signatories and approved amount match the decision package.", activationConfirmed: false } },
  { id: "UNDP-FIN-014", section: "finance", title: "Commitment-to-grant variance", summary: "USD 2,400 variance requires reconciliation.", stageIndex: 1, values: { grantRecordId: "KEN-GRT-014", grantCode: "SGP-KEN-GRT-014", sourceSystem: "UNDP Quantum", sourceRecordId: "KEN-CMT-2026-014", sourceVersion: "2026-08-02T18:00:00Z", sourceChecksum: "sha256:ken-cmt-2026-014-v1", sourceAsOfDate: "2026-08-02", sourceEvidenceVersionId: "DV-KEN-D18-001", approvedAmount: 48000, commitmentAmount: 45600, paidAmount: 0, currency: "USD", varianceAmount: 2400, disposition: "Authorized variance", reconciliationNote: "Commitment excludes the approved contingency line; UNDP finance confirmation requested.", resolvedByAppointmentId: "APT-CPMT-ECA-001", resolutionEvidenceVersionId: "DV-KEN-D21-001", controlTotalExpected: 48000, controlTotalActual: 48000, controlTotalsReconciled: false } },
  { id: "UNDP-SAF-014", section: "safeguards", title: "Coastal access condition", summary: "Follow-up evidence received for independent UNDP closure review.", stageIndex: 2, values: { grantRecordId: "KEN-GRT-014", riskType: "Access and tenure", severity: "Moderate", screeningRuleVersion: "SGP-SES-2026.1", screeningEvidenceVersionId: "DV-KEN-D09-001", consentStatus: "Conditional", consentEvidenceVersionId: "DV-KEN-D06-001", condition: "Document community access agreement before site work.", ownerAppointmentId: "APT-KEN-NC-001", dueDate: "2026-09-30", evidenceAssessment: "Signed community meeting record and mapped access agreement received.", actionTaken: "The country team verified the signed access agreement and updated the site workplan.", evidenceVersionId: "DV-KEN-D20-001", closureEvidenceVersionId: "DV-KEN-D13-001", closureVerifiedByAppointmentId: "APT-CPMT-ECA-001", closureConfirmed: false } },
  { id: "UNDP-EXC-001", section: "data-exchange", title: "UNDP agreement feed", summary: "Two records rejected by schema validation.", stageIndex: 1, values: { sourceSystem: "UNDP grant management source", sourceVersion: "2026-08-02T18:00Z", sourceChecksum: "sha256:undp-agreement-feed-2026-08-02", schemaStatus: "Warnings", receivedCount: 42, acceptedCount: 40, exceptionCount: 2, exceptionDetail: "Two country codes require canonical ISO3 mapping before reconciliation.", completenessConfirmed: false, acknowledged: false } }
];

export function workflowDefinition(section: string): WorkflowDefinition | null {
  return WORKFLOW_SECTIONS.includes(section as WorkflowSection)
    ? WORKFLOW_DEFINITIONS[section as WorkflowSection]
    : null;
}

export function emptyWorkflowValues(definition: WorkflowDefinition) {
  return Object.fromEntries(definition.fields.map((item) => [item.key, item.type === "checkbox" ? false : ""])) as Record<string, WorkflowValue>;
}

export function validateWorkflowValues(
  definition: WorkflowDefinition,
  values: Record<string, WorkflowValue>,
  stageIndex = Number.POSITIVE_INFINITY
) {
  return definition.fields.flatMap((item) => {
    const value = values[item.key];
    if (!item.required || stageIndex < (item.requiredFromStage ?? 0)) return [];
    if (item.type === "checkbox" && value !== true) return [`${item.label} must be confirmed.`];
    if (value === "" || value === null || value === undefined) return [`${item.label} is required.`];
    if (item.type === "number" && !Number.isFinite(Number(value))) return [`${item.label} must be a number.`];
    if (item.type === "number" && item.min !== undefined && Number(value) < item.min) return [`${item.label} must be at least ${item.min}.`];
    if (item.type === "number" && item.max !== undefined && Number(value) > item.max) return [`${item.label} must be at most ${item.max}.`];
    return [];
  });
}

/**
 * Validates the evidence required for one lifecycle transition. Unlike queue
 * completeness, this is stage-aware and also enforces semantic gates that a
 * non-empty value or checked box cannot prove on its own.
 */
export function validateWorkflowAdvance(
  definition: WorkflowDefinition,
  values: Record<string, WorkflowValue>,
  stageIndex: number
) {
  const issues = validateWorkflowValues(definition, values, stageIndex);

  if (definition.section === "reviews" && stageIndex === 0 && values.conflictStatus === "Recused") {
    issues.push("A recused reviewer cannot advance this assignment. Reassign it to an eligible reviewer.");
  }

  if (definition.section === "agreements") {
    if (stageIndex >= 1 && values.signatureStatus !== "Fully signed") {
      issues.push("The agreement cannot reach Signed until the fully signed version is confirmed.");
    }
    if (stageIndex >= 2 && values.activationConfirmed !== true) {
      issues.push("Activation conditions must be confirmed before the agreement can be activated.");
    }
  }

  if (definition.section === "data-exchange") {
    if (stageIndex >= 1 && values.schemaStatus === "Rejected") {
      issues.push("A rejected schema result must be corrected and revalidated before reconciliation.");
    }
    if (stageIndex >= 1) {
      const received = Number(values.receivedCount);
      const accepted = Number(values.acceptedCount);
      const exceptions = Number(values.exceptionCount);
      if ([received, accepted, exceptions].every(Number.isFinite) && accepted + exceptions !== received) {
        issues.push("Accepted rows plus exception rows must equal rows received.");
      }
      if (values.schemaStatus === "Warnings" && !String(values.exceptionDetail || "").trim()) {
        issues.push("Schema warnings require an exception and reconciliation note.");
      }
    }
  }

  if (definition.section === "knowledge") {
    if (stageIndex >= 2 && values.publicationStatus === "Not reviewed") {
      issues.push("A publication decision is required before the record can advance.");
    }
    if (stageIndex >= 2 && values.publicationStatus === "Approved for publication"
      && !["Cleared", "Conditions recorded"].includes(String(values.rightsStatus || ""))) {
      issues.push("Publication cannot be approved until rights are cleared or their conditions are recorded.");
    }
    if (stageIndex >= 2 && values.publicationStatus === "Approved for publication" && values.classification !== "Public") {
      issues.push("Only a Public-classified version can be approved for publication.");
    }
    if (stageIndex >= 3 && values.apiEligibility === "Not reviewed") {
      issues.push("An API exposure decision is required before completion.");
    }
    if (stageIndex >= 3 && values.aiEligibility === "Not reviewed") {
      issues.push("An AI corpus decision is required before completion.");
    }
    if (stageIndex >= 3 && ["Restricted", "Confidential"].includes(String(values.classification || ""))
      && values.apiEligibility === "Eligible") {
      issues.push("Restricted or Confidential content cannot be exposed through the API.");
    }
  }

  if (definition.section === "analytics" && stageIndex >= 2 && values.exportAuthorized !== true) {
    issues.push("Export authorization must be confirmed by an authorized role before completion.");
  }

  return [...new Set(issues)];
}

export function workflowAdvanceCreatesFrozenVersion(section: WorkflowSection, nextStageIndex: number) {
  const definition = WORKFLOW_DEFINITIONS[section];
  return (section === "proposals" && nextStageIndex === 2)
    || (["intake", "reviews", "decisions", "agreements", "finance", "safeguards", "knowledge", "analytics"].includes(section)
      && nextStageIndex === definition.stages.length - 1)
    || (section === "grants" && nextStageIndex === 1)
    || (section === "monitoring" && nextStageIndex === 1)
    || (section === "results" && nextStageIndex === 2);
}
