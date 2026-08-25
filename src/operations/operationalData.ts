import type { Role } from "../auth/roles";
import { COUNTRY_ALIASES, normalizeCountryName } from "../lib/data/countryMapping";
import { COUNTRY_GROUP_OPTIONS } from "../lib/data/countryGroups";

export const LIFECYCLE_PHASES = ["P00", "P01", "P02", "P03", "P04", "P05", "P06", "P07", "P08", "P09", "P10", "P11"] as const;
export const DOCUMENT_CODES = Array.from({ length: 31 }, (_, index) => `D${String(index + 1).padStart(2, "0")}`) as DocumentCode[];
export const STAKEHOLDER_CODES = Array.from({ length: 21 }, (_, index) => `ST${String(index + 1).padStart(2, "0")}`) as StakeholderCode[];

export type LifecyclePhase = (typeof LIFECYCLE_PHASES)[number];
export type DocumentCode = `D${string}`;
export type StakeholderCode = `ST${string}`;
export type RecordStatus = string;
export type RecordCollection =
  | "programmes" | "calls" | "organizations" | "organizationRelationships" | "people" | "appointments" | "delegations" | "committees" | "memberships" | "conflictDeclarations"
  | "reportingCycles" | "countryReports" | "corrections" | "documents" | "templates" | "recordLinks" | "auditEvents";

export type SourceProvenance = {
  system: string;
  recordId?: string;
  batchId?: string;
  observedAt: string;
  authority: "authoritative" | "verified-copy" | "working-copy" | "unverified";
};

export type RecordScope = {
  countryCode?: string;
  programmeId?: string;
  agencyId?: string;
  recordIds?: string[];
};

export type RecordEnvelope = {
  id: string;
  code: string;
  status: RecordStatus;
  version: number;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  source: SourceProvenance;
  scope: RecordScope;
};

export type CountryProgramme = RecordEnvelope & {
  countryCode: string;
  countryName: string;
  regionCode: string;
  gefPhase: string;
  agencyId: string;
  modality: string;
  effectiveFrom: string;
  effectiveTo?: string;
  predecessorId?: string;
  successorId?: string;
  landscapeRationale: string;
  priorPhaseLessons: string[];
  assurance: {
    status: "Not reviewed" | "Confirmed" | "Exception";
    note: string;
    agencyId: string;
    updatedAt?: string;
    updatedBy?: string;
  };
  strategy: {
    version: number;
    status: "Draft" | "In review" | "Approved" | "Superseded";
    approvedAt?: string;
    summary: string;
    priorities: string[];
    focalAreas: string[];
    targetGroups: string[];
    targetGeographies: string[];
    selectionCriteria: string[];
  };
  strategyVersions: Array<{
    version: number;
    status: "Draft" | "In review" | "Approved" | "Superseded";
    approvedAt?: string;
    summary: string;
    priorities: string[];
    focalAreas: string[];
    targetGroups: string[];
    targetGeographies: string[];
    selectionCriteria: string[];
    createdAt: string;
    createdBy: string;
  }>;
};

export type ProgrammeCall = RecordEnvelope & {
  programmeId: string;
  title: string;
  callVersion: number;
  effectiveFrom: string;
  effectiveTo: string;
  eligibilityRuleVersion: string;
  templateRequirementVersion: string;
  requiredDocumentCodes: DocumentCode[];
  allowedOrganizationTypes: Organization["typeCode"][];
  currency: string;
  maximumRequestAmount: number;
  openedAt?: string;
  closedAt?: string;
};

export type OrganizationEligibility = {
  id: string;
  status: "Eligible" | "Ineligible" | "Needs support" | "Expired";
  assessedAt: string;
  assessedBy: string;
  ruleVersion: string;
  reasons: string[];
  expiresAt?: string;
  evidenceVersionIds: string[];
};

export type OrganizationRelationship = RecordEnvelope & {
  organizationId: string;
  relatedOrganizationId: string;
  role: "Direct grantee" | "Intermediary / host" | "Responsible party" | "Downstream community organization";
  effectiveFrom: string;
  effectiveTo?: string;
  evidenceVersionId?: string;
};

export type Organization = RecordEnvelope & {
  legalName: string;
  displayName: string;
  localNames: string[];
  aliases: string[];
  typeCode: "CBO" | "NGO" | "Indigenous peoples organization" | "Academic" | "Public institution" | "Other";
  registrationId?: string;
  establishmentDate?: string;
  registrationCountry: string;
  operatingGeographies: string[];
  address: string;
  addresses: Array<{ id: string; type: "Registered" | "Operating" | "Mailing"; line1: string; locality: string; administrativeArea?: string; postalCode?: string; countryCode: string; startDate: string; endDate?: string; source: string }>;
  websites: string[];
  generalEmail?: string;
  primaryContactPersonId?: string;
  contactLinks: Array<{ id: string; personId: string; function: string; startDate: string; endDate?: string; primary: boolean; source: string }>;
  eligibility: OrganizationEligibility[];
  legacyIds: string[];
  identityProvenance: Record<string, { sourceSystem: string; sourceRecordId: string; importBatch?: string; verificationStatus: "Verified" | "Unverified" | "Exception"; reconciledAt?: string }>;
  statusHistory: Array<{ status: "Prospect" | "Active applicant" | "Active grantee" | "Former grantee" | "Inactive" | "Restricted" | "Merged"; effectiveAt: string; reason: string; actor: string }>;
  bankReadiness: { status: "Not assessed" | "Ready" | "Needs action"; verifiedAt?: string; verifiedBy?: string; evidenceVersionId?: string };
};

export type Person = RecordEnvelope & {
  preferredName: string;
  officialName: string;
  email?: string;
  phone?: string;
  contactVisibility: "Assignment" | "Country programme" | "Restricted";
  preferredLanguage: string;
  countryCode: string;
  linkedUserId?: string;
  linkedUserIds?: string[];
  affiliations: Array<{
    id: string;
    organizationId: string;
    title: string;
    startDate: string;
    endDate?: string;
    primary: boolean;
    source: string;
  }>;
};

export type Appointment = RecordEnvelope & {
  personId: string;
  roleCode: "NC" | "PA" | "CPMT" | "TAG_REVIEWER" | "NSC_MEMBER" | "NSC_CHAIR";
  authority: string[];
  startDate: string;
  endDate?: string;
  appointingBody: string;
  evidenceVersionId?: string;
  approved: boolean;
};

export type Delegation = RecordEnvelope & {
  delegatingAppointmentId: string;
  delegatePersonId: string;
  delegateRole: Role;
  authority: string[];
  startDate: string;
  endDate: string;
  reason: string;
  evidenceVersionId: string;
  revokedAt?: string;
  revokedBy?: string;
};

export type Committee = RecordEnvelope & {
  name: string;
  typeCode: "NSC" | "TAG" | "Country governance";
  programmeId: string;
  mandate: string;
  quorumRule: { version: string; minimum: number; basis: "eligible-active-voting" };
  secretariatAppointmentId?: string;
};

export type CommitteeMembership = RecordEnvelope & {
  committeeId: string;
  personId: string;
  seat: string;
  representation: string;
  expertise: string[];
  voting: boolean;
  functions: string[];
  startDate: string;
  endDate?: string;
  evidenceVersionId?: string;
};

export type ConflictDeclaration = RecordEnvelope & {
  committeeId: string;
  personId: string;
  appointmentId?: string;
  decisionRecordId: string;
  declaration: "No conflict" | "Potential conflict" | "Recused";
  reason: string;
  declaredAt: string;
  evidenceVersionId?: string;
  resolvedAt?: string;
  resolvedBy?: string;
};

export type ReportingCycle = RecordEnvelope & {
  configurationVersion: number;
  title: string;
  reportingType: "AMR" | "Annual portfolio" | "Ad hoc";
  reportingYear: number;
  periodStart: string;
  periodEnd: string;
  gefPhase: string;
  agencyId: string;
  programmeIds: string[];
  timezone: string;
  predecessorCycleId?: string;
  successorCycleId?: string;
  scopeCountries: string[];
  opensAt: string;
  draftDueAt: string;
  endorsementDueAt: string;
  countryDueAt: string;
  validationDueAt: string;
  locksAt: string;
  closesAt: string;
  eligibilityRuleVersion: string;
  indicatorSetVersion: string;
  templateSetVersion: string;
  narrativeTemplateVersion: string;
  validationRuleVersion: string;
  assignmentRuleVersion: string;
  reminderOffsetsDays: number[];
  overrides: Array<{ countryCode: string; opensAt?: string; draftDueAt?: string; endorsementDueAt?: string; validationDueAt?: string; reason: string; approvedBy: string; expiresAt: string }>;
  approvals: Array<{ actor: string; at: string; action: string }>;
  eligibilityContract: { humanReadable: string; predicates: string[]; periodRule: string; carryOverRule: string; terminalStatusRule: string; initiativeExceptions: string[] };
  sectionConfiguration: Array<{ sectionCode: string; required: boolean; guidanceVersion: string; maxWords?: number; exampleRule?: string }>;
  validationRules: Array<{ code: string; severity: "Info" | "Warning" | "Error" | "Blocking"; blocking: boolean; message: string; remediationTarget: string; scope: string }>;
  assignmentExceptions: Array<{ role: "Preparer" | "Endorser" | "Validator" | "Escalation"; appointmentId: string; reason: string; approvedBy: string; expiresAt: string }>;
  materialChangeImpact?: { assessedAt: string; countries: string[]; reportIds: string[]; templateIds: string[]; decision: "No impact" | "Supersede configuration" | "Migrate drafts"; decidedBy: string; reason: string };
};

export type AmrProjectSource = {
  projectId: string;
  resultRecordId: string;
  /** Exact immutable generic-workflow result version. Missing only on explicitly migrated legacy sources. */
  resultVersionId?: string;
  resultVersion: number;
  sourceChecksum: string;
  evidenceVersionIds: string[];
  indicatorCode: string;
  indicatorVersion: string;
  reportingPeriod: string;
  disaggregation: Record<string, string>;
  value: number;
  unit: string;
  cofinancingActual: number;
  validated: boolean;
  eligible: boolean;
};

export type CountryReportSnapshot = {
  id: string;
  version: number;
  frozenAt: string;
  sourceChecksum: string;
  eligibilityRuleVersion: string;
  indicatorSetVersion: string;
  templateSetVersion: string;
  validationRuleVersion: string;
  adjustmentChecksum: string;
  includedProjectIds: string[];
  projectCount: number;
  indicatorTotals: Record<string, number>;
  indicatorGroups: Record<string, { indicatorCode: string; indicatorVersion: string; unit: string; reportingPeriod: string; disaggregation: Record<string, string>; value: number }>;
  cofinancingActual: number;
};

export type CountryReport = RecordEnvelope & {
  programmeId: string;
  cycleId: string;
  reportingYear: number;
  candidateEvaluation: {
    ruleVersion: string;
    evaluatedAt: string;
    candidateProjectIds: string[];
    systemExcludedProjectIds: string[];
  };
  sourceProjects: AmrProjectSource[];
  adjustments: Array<{ projectId: string; include: boolean; category: string; reason: string; evidenceVersionIds: string[]; actor: string; at: string }>;
  snapshot?: CountryReportSnapshot;
  snapshotHistory?: CountryReportSnapshot[];
  narratives: { progress: string; inclusion: string; broaderContributions: string };
  narrativeGovernance: Record<"progress" | "inclusion" | "broaderContributions", { guidanceVersion: string; maxWords: number; sourceLinks: string[] }>;
  representativeExamples: string[];
  representativeExampleDetails: Array<{
    projectId: string;
    resultRecordId: string;
    evidenceVersionIds: string[];
    inclusionReason: string;
    consentStatus: "Cleared" | "Conditional" | "Not cleared";
    publicSafetyStatus: "Safe" | "Restricted" | "Review required";
    editorialNotes: string;
    includeInPublicOutputs: boolean;
  }>;
  endorsement?: { personId: string; appointmentId: string; delegationId?: string; committeeId?: string; at: string; evidenceVersionId: string; snapshotId: string; attestation: string; reservations?: string };
  validation?: { appointmentId: string; at: string; note: string; findings: string[]; returnReasons?: string[]; resolution?: string; snapshotId: string };
  reviewHistory: Array<{ type: "Endorsed" | "Validated" | "Returned" | "Locked" | "Reopened"; at: string; actor: string; appointmentId?: string; snapshotId?: string; reason: string }>;
  outputVersions: Array<{
    id: string;
    format: "docx" | "xlsx" | "pdf" | "json";
    generatedAt: string;
    snapshotId: string;
    checksum: string;
    templateSetVersion: string;
    sourceReportVersion?: number;
    size?: number;
  }>;
  events: Array<{ id: string; type: "Opened" | "Due approaching" | "Returned" | "Endorsed" | "Validated" | "Locked" | "Reopened" | "Configuration changed"; at: string; recipientAppointmentIds: string[]; recipientDelegationIds?: string[]; recipientPersonIds?: string[]; deduplicationKey: string }>;
  supersedesId?: string;
  supersededById?: string;
  reopenImpact?: { assessedAt: string; reason: string; decidedBy: string; sourceReportId: string; sourceSnapshotId: string; retainedOutputIds: string[]; affectedRecordIds: string[] };
};

export type CorrectionState =
  | "Requested" | "Triaged" | "Evidence required" | "Evidence verified" | "Authorized" | "Applied"
  | "Recalculation pending" | "Reconciled" | "Rejected" | "Withdrawn";

export type CorrectionWorkflowClass =
  | "Editable draft self-correction" | "Submitted-record correction" | "Protected-field correction"
  | "Locked-snapshot correction" | "Duplicate merge" | "Migration exception";

export type CorrectionRequest = RecordEnvelope & {
  workflowClass: CorrectionWorkflowClass;
  targetCollection: RecordCollection | "workflowRecords";
  targetId: string;
  targetVersion: number;
  fieldName: string;
  originalValue: string;
  proposedValue: string;
  reason: string;
  severity: "Low" | "Medium" | "High";
  policyCode?: string;
  minimumApprovals?: number;
  recalculationRequired?: boolean;
  requester: string;
  requesterAppointmentId?: string;
  owner?: string;
  ownerAppointmentId?: string;
  dueAt: string;
  escalationAt: string;
  escalationRecipientAppointmentIds: string[];
  notificationEvents: Array<{ type: "Assigned" | "Due approaching" | "Escalated" | "Stopped"; at: string; recipientAppointmentIds: string[]; deduplicationKey: string }>;
  evidenceVersionIds: string[];
  approvals: Array<{ actor: string; role: Role; at: string; decision: "Approved" | "Rejected"; reason: string }>;
  impact: string[];
  impactManifest?: { correlationId: string; affectedRecordIds: string[]; affectedCounts: Record<string, number>; recalculationResults: Array<{ target: string; status: "Pending" | "Completed" | "Failed"; detail: string }>; unresolvedExceptions: string[] };
  reconciliation: Array<{ system: string; status: "Pending" | "Acknowledged" | "Failed"; at?: string; detail?: string }>;
  appliedTargetVersion?: number;
  appliedAt?: string;
};

export type DocumentRecord = RecordEnvelope & {
  documentCode: DocumentCode;
  title: string;
  language: string;
  lifecyclePhases: LifecyclePhase[];
  ownerIds: string[];
  classification: "Public" | "Internal" | "Restricted" | "Confidential";
  sensitivity: "Standard" | "Personal" | "Protected";
  rightsStatus: "Cleared" | "Conditions recorded" | "Review required" | "Not cleared";
  publicationStatus: "Not reviewed" | "Approved" | "Internal only" | "Withheld";
  apiExposure: "Not reviewed" | "Permitted" | "Excluded";
  aiEligibility: "Not reviewed" | "Eligible" | "Excluded" | "Conditional";
  retentionState: "Active" | "Superseded" | "Withdrawn" | "Archived";
  versions: Array<{
    id: string;
    versionLabel: string;
    fileName: string;
    mimeType: string;
    size: number;
    checksum: string;
    storageLocator: string;
    createdAt: string;
    createdBy: string;
    supersedesId?: string;
  }>;
};

export type TemplateVersion = RecordEnvelope & {
  templateCode: string;
  title: string;
  documentCodes: DocumentCode[];
  lifecyclePhases: LifecyclePhase[];
  countryCodes: string[];
  agencyIds: string[];
  gefPhases: string[];
  effectiveFrom: string;
  effectiveTo?: string;
  required: boolean;
  instructions: string;
  documentVersionId: string;
};

export type RecordLink = RecordEnvelope & {
  documentVersionId: string;
  hostCollection: RecordCollection | "workflowRecords";
  hostId: string;
  purpose: string;
  fieldName?: string;
};

export type OperationalAuditEvent = {
  id: string;
  actor: string;
  actorPersonId?: string;
  linkedUserAccountId: string;
  actorRole: Role;
  appointmentId?: string;
  appointmentIds: string[];
  delegationIds: string[];
  authoritySnapshot: string[];
  scope: RecordScope;
  action: string;
  targetCollection: RecordCollection | "workflowRecords";
  targetId: string;
  beforeVersion?: number;
  afterVersion?: number;
  reason: string;
  correlationId: string;
  at: string;
};

export type OrganizationMergeManifest = {
  id: string;
  survivorId: string;
  duplicateId: string;
  status: "Rollback available" | "Rolled back" | "Locked";
  performedAt: string;
  performedBy: string;
  correlationId: string;
  affectedPeople: number;
  affectedLinks: number;
  affectedRelationships: number;
  before: {
    survivor: Organization;
    duplicate: Organization;
    people: Person[];
    recordLinks: RecordLink[];
    organizationRelationships: OrganizationRelationship[];
  };
  rolledBackAt?: string;
  rolledBackBy?: string;
  rollbackReason?: string;
};

export type OperationalState = {
  schemaVersion: 2;
  programmes: CountryProgramme[];
  calls: ProgrammeCall[];
  organizations: Organization[];
  organizationRelationships: OrganizationRelationship[];
  people: Person[];
  appointments: Appointment[];
  delegations: Delegation[];
  committees: Committee[];
  memberships: CommitteeMembership[];
  conflictDeclarations: ConflictDeclaration[];
  reportingCycles: ReportingCycle[];
  countryReports: CountryReport[];
  corrections: CorrectionRequest[];
  documents: DocumentRecord[];
  templates: TemplateVersion[];
  recordLinks: RecordLink[];
  organizationMergeManifests: OrganizationMergeManifest[];
  auditEvents: OperationalAuditEvent[];
  idempotency: Record<string, { resultId: string; at: string }>;
};

export type AuthorizationContext = {
  role: Role;
  userId: string;
  personId?: string;
  appointmentIds: string[];
  delegationIds?: string[];
  authority?: string[];
  agencyIds: string[];
  countryCodes: string[];
  programmeIds: string[];
  recordIds: string[];
  deniedRecordIds?: string[];
  purpose: "workspace" | "review" | "committee" | "administration" | "diagnostics";
};

type MutableOperationalCollection = Exclude<RecordCollection, "auditEvents">;

export const OPERATIONAL_PATCH_FIELDS: Record<MutableOperationalCollection, readonly string[]> = {
  programmes: ["status", "countryName", "regionCode", "gefPhase", "agencyId", "modality", "effectiveFrom", "effectiveTo", "predecessorId", "successorId", "landscapeRationale", "priorPhaseLessons", "assurance"],
  calls: ["title", "effectiveFrom", "effectiveTo", "eligibilityRuleVersion", "templateRequirementVersion", "requiredDocumentCodes", "allowedOrganizationTypes", "currency", "maximumRequestAmount"],
  organizations: ["status", "legalName", "displayName", "localNames", "aliases", "typeCode", "registrationId", "establishmentDate", "registrationCountry", "operatingGeographies", "address", "addresses", "websites", "generalEmail", "primaryContactPersonId", "contactLinks", "bankReadiness"],
  organizationRelationships: ["role", "effectiveFrom", "effectiveTo", "evidenceVersionId", "status"],
  people: ["status", "preferredName", "officialName", "email", "phone", "contactVisibility", "preferredLanguage", "countryCode", "affiliations"],
  // Authority-bearing records are changed only through their explicit governed
  // actions.  Keeping a second generic PATCH surface would let a caller bypass
  // approval, activation or revocation evidence even though the UI never uses it.
  appointments: [],
  delegations: [],
  committees: ["status", "name", "typeCode", "mandate", "quorumRule", "secretariatAppointmentId"],
  memberships: [],
  conflictDeclarations: ["declaration", "reason", "evidenceVersionId", "resolvedAt", "resolvedBy", "status"],
  reportingCycles: ["title", "reportingType", "reportingYear", "periodStart", "periodEnd", "gefPhase", "agencyId", "programmeIds", "timezone", "predecessorCycleId", "successorCycleId", "scopeCountries", "opensAt", "draftDueAt", "endorsementDueAt", "countryDueAt", "validationDueAt", "locksAt", "closesAt", "eligibilityRuleVersion", "indicatorSetVersion", "templateSetVersion", "narrativeTemplateVersion", "validationRuleVersion", "assignmentRuleVersion", "reminderOffsetsDays", "overrides", "eligibilityContract", "sectionConfiguration", "validationRules", "assignmentExceptions", "materialChangeImpact"],
  countryReports: ["narratives", "representativeExamples", "representativeExampleDetails"],
  corrections: ["owner", "ownerAppointmentId", "dueAt", "escalationAt", "escalationRecipientAppointmentIds", "severity", "evidenceVersionIds", "impact", "reconciliation"],
  documents: ["title", "language", "lifecyclePhases", "ownerIds", "classification", "sensitivity", "rightsStatus", "publicationStatus", "apiExposure", "aiEligibility", "retentionState"],
  templates: ["title", "documentCodes", "lifecyclePhases", "countryCodes", "agencyIds", "gefPhases", "effectiveFrom", "effectiveTo", "required", "instructions", "documentVersionId", "status"],
  recordLinks: ["purpose", "fieldName", "status"]
};

const CONTROLLED_VALUES: Partial<Record<MutableOperationalCollection, Record<string, readonly string[]>>> = {
  programmes: { status: ["Preparing strategy", "Active", "Suspended", "Closed", "Superseded"] },
  calls: { status: ["Draft", "Open", "Closed", "Cancelled"] },
  organizations: {
    status: ["Prospect", "Active applicant", "Active grantee", "Former grantee", "Inactive", "Restricted", "Merged"],
    typeCode: ["CBO", "NGO", "Indigenous peoples organization", "Academic", "Public institution", "Other"]
  },
  organizationRelationships: { status: ["Active", "Ended", "Superseded"] },
  people: { status: ["Active", "Inactive", "Restricted"] },
  delegations: { status: ["Active", "Revoked", "Expired"] },
  committees: { status: ["Draft", "Active", "Inactive", "Superseded"], typeCode: ["NSC", "TAG", "Country governance"] },
  memberships: { status: ["Draft", "Active", "Ended", "Revoked"] },
  conflictDeclarations: { status: ["Active", "Resolved", "Withdrawn"], declaration: ["No conflict", "Potential conflict", "Recused"] },
  documents: {
    classification: ["Public", "Internal", "Restricted", "Confidential"], sensitivity: ["Standard", "Personal", "Protected"],
    rightsStatus: ["Cleared", "Conditions recorded", "Review required", "Not cleared"], publicationStatus: ["Not reviewed", "Approved", "Internal only", "Withheld"],
    apiExposure: ["Not reviewed", "Permitted", "Excluded"], aiEligibility: ["Not reviewed", "Eligible", "Excluded", "Conditional"],
    retentionState: ["Active", "Superseded", "Withdrawn", "Archived"]
  },
  templates: { status: ["Draft", "Active", "Superseded", "Withdrawn"] },
  recordLinks: { status: ["Active", "Withdrawn"] }
};

export type ControlledVocabularyDomain = "country" | "region" | "focalArea" | "organizationType" | "appointmentType" | "committeeType" | "reportingStatus" | "documentType" | "lifecyclePhase";
export type ControlledVocabularyEntry = { code: string; label: string; aliases: string[]; effectiveFrom: string; effectiveTo?: string };

const countryCodes = [...new Set(COUNTRY_GROUP_OPTIONS.flatMap((group) => [...group.iso3]))].sort();
const countryAliasEntries = Object.entries(COUNTRY_ALIASES).reduce<Record<string, string[]>>((all, [alias, code]) => ({ ...all, [code]: [...(all[code] || []), alias] }), {});
export const CONTROLLED_VOCABULARY: Record<ControlledVocabularyDomain, ControlledVocabularyEntry[]> = {
  country: countryCodes.map((code) => ({ code, label: code, aliases: [...(countryAliasEntries[code] || []), ...(code === "KEN" ? ["KENYA"] : code === "GEO" ? ["GEORGIA"] : [])], effectiveFrom: "1945-10-24" })),
  region: [...["AFR", "ARB", "ASI", "ECA", "LAC", "PAC", "GLOBAL"].map((code) => ({ code, label: code, aliases: code === "AFR" ? ["AFRICA"] : code === "ECA" ? ["EUROPE AND CENTRAL ASIA"] : [], effectiveFrom: "2000-01-01" })), { code: "AF", label: "Retired Africa code", aliases: [], effectiveFrom: "1990-01-01", effectiveTo: "2024-12-31" }],
  focalArea: ["Biodiversity", "Climate change", "Land degradation", "International waters", "Chemicals and waste", "Sustainable forest management", "Cross-cutting"].map((code) => ({ code, label: code, aliases: [], effectiveFrom: "2025-01-01" })),
  organizationType: ["CBO", "NGO", "Indigenous peoples organization", "Academic", "Public institution", "Other"].map((code) => ({ code, label: code, aliases: code === "CBO" ? ["COMMUNITY BASED ORGANIZATION"] : [], effectiveFrom: "2025-01-01" })),
  appointmentType: ["NC", "PA", "CPMT", "TAG_REVIEWER", "NSC_MEMBER", "NSC_CHAIR"].map((code) => ({ code, label: code, aliases: [], effectiveFrom: "2025-01-01" })),
  committeeType: ["NSC", "TAG", "Country governance"].map((code) => ({ code, label: code, aliases: [], effectiveFrom: "2025-01-01" })),
  reportingStatus: ["Projects selected", "Aggregated", "Country endorsed", "CPMT validated", "Returned", "Superseded", "Locked", "Draft", "Scheduled", "Open", "Review", "Closed", "Archived"].map((code) => ({ code, label: code, aliases: [], effectiveFrom: "2025-01-01" })),
  documentType: DOCUMENT_CODES.map((code) => ({ code, label: code, aliases: [], effectiveFrom: "2025-01-01" })),
  lifecyclePhase: LIFECYCLE_PHASES.map((code) => ({ code, label: code, aliases: [], effectiveFrom: "2025-01-01" }))
};

export function resolveControlledVocabulary(domain: ControlledVocabularyDomain, value: string, at = new Date().toISOString()) {
  const normalized = domain === "country" ? normalizeCountryName(value) : value.trim().toUpperCase();
  const entry = CONTROLLED_VOCABULARY[domain].find((item) => item.code.toUpperCase() === normalized || item.aliases.some((alias) => alias.toUpperCase() === normalized));
  if (!entry) return { code: null, active: false, reason: "unknown" as const };
  const day = at.slice(0, 10);
  const active = entry.effectiveFrom <= day && (!entry.effectiveTo || entry.effectiveTo >= day);
  return { code: entry.code, active, reason: active ? "active" as const : "retired" as const };
}

export function controlledVocabularyIssues(collection: MutableOperationalCollection, value: Record<string, unknown>, at = new Date().toISOString()) {
  const candidates: Array<{ domain: ControlledVocabularyDomain; field: string; values: unknown[] }> = [];
  const add = (domain: ControlledVocabularyDomain, field: string, raw: unknown) => candidates.push({ domain, field, values: Array.isArray(raw) ? raw : raw === undefined ? [] : [raw] });
  const scope = value.scope && typeof value.scope === "object" ? value.scope as Record<string, unknown> : {};
  add("country", "scope.countryCode", scope.countryCode);
  if (collection === "programmes") { add("country", "countryCode", value.countryCode); add("region", "regionCode", value.regionCode); const strategy = value.strategy && typeof value.strategy === "object" ? value.strategy as Record<string, unknown> : {}; add("focalArea", "strategy.focalAreas", strategy.focalAreas); }
  if (collection === "calls") add("organizationType", "allowedOrganizationTypes", value.allowedOrganizationTypes);
  if (collection === "organizations") { add("country", "registrationCountry", value.registrationCountry); add("organizationType", "typeCode", value.typeCode); }
  if (collection === "appointments") add("appointmentType", "roleCode", value.roleCode);
  if (collection === "committees") add("committeeType", "typeCode", value.typeCode);
  if (collection === "reportingCycles") { add("reportingStatus", "status", value.status); add("country", "scopeCountries", value.scopeCountries); }
  if (collection === "countryReports") add("reportingStatus", "status", value.status);
  if (collection === "documents") { add("documentType", "documentCode", value.documentCode); add("lifecyclePhase", "lifecyclePhases", value.lifecyclePhases); }
  if (collection === "templates") { add("documentType", "documentCodes", value.documentCodes); add("lifecyclePhase", "lifecyclePhases", value.lifecyclePhases); add("country", "countryCodes", value.countryCodes); }
  return candidates.flatMap(({ domain, field, values }) => values.flatMap((raw) => {
    const supplied = String(raw || "");
    if (!supplied) return [];
    const resolved = resolveControlledVocabulary(domain, supplied, at);
    if (!resolved.code) return [`${field} contains unknown ${domain} code ${supplied}.`];
    if (!resolved.active) return [`${field} contains retired ${domain} code ${supplied}; preserve it only on unchanged historical records.`];
    if (resolved.code !== supplied) return [`${field} must store canonical code ${resolved.code} instead of alias ${supplied}.`];
    return [];
  }));
}

export function containsSensitiveFinancialField(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(containsSensitiveFinancialField);
  return Object.entries(value as Record<string, unknown>).some(([key, nested]) => (
    /bank.*(account|routing|credential)|account.*number|iban|swift.*code/i.test(key) || containsSensitiveFinancialField(nested)
  ));
}

export function validateOperationalPatch(collection: MutableOperationalCollection, current: RecordEnvelope, patch: Record<string, unknown>) {
  const errors: string[] = [];
  const allowed = new Set(OPERATIONAL_PATCH_FIELDS[collection]);
  const unknown = Object.keys(patch).filter((key) => !allowed.has(key));
  if (unknown.length) errors.push(`Fields cannot be patched through this endpoint: ${unknown.join(", ")}.`);
  for (const [fieldName, values] of Object.entries(CONTROLLED_VALUES[collection] || {})) {
    if (patch[fieldName] !== undefined && !values.includes(String(patch[fieldName]))) errors.push(`${fieldName} must use an active controlled value.`);
  }
  errors.push(...controlledVocabularyIssues(collection, patch));
  if (containsSensitiveFinancialField(patch)) errors.push("Bank account, routing and credential fields are prohibited.");
  if (collection === "reportingCycles" && ["Open", "Review", "Locked"].includes(current.status) && Object.keys(patch).length) {
    errors.push("An open reporting cycle is immutable. Clone it to a new configuration version.");
  }
  if (collection === "calls" && current.status !== "Draft" && Object.keys(patch).length) {
    errors.push("An opened call is immutable. Create a new call version instead of changing its rules or dates.");
  }
  if (collection === "countryReports" && patch.narratives && typeof patch.narratives === "object") {
    const report = current as CountryReport;
    for (const key of ["progress", "inclusion", "broaderContributions"] as const) {
      const text = String((patch.narratives as Record<string, unknown>)[key] || "");
      const count = text.trim() ? text.trim().split(/\s+/).length : 0;
      const limit = report.narrativeGovernance?.[key]?.maxWords || (key === "progress" ? 180 : 140);
      if (count > limit) errors.push(`${key} exceeds its configured ${limit}-word limit.`);
    }
  }
  return errors;
}

const PROGRAMME_PREPARATION_FIELDS = new Set(["countryName", "modality", "effectiveFrom", "effectiveTo", "landscapeRationale", "priorPhaseLessons"]);

export function programmeMaintenanceIssues(role: Role, patch: Record<string, unknown>) {
  const fields = Object.keys(patch);
  if (role === "platform-admin") return [];
  if (["programme-assistant", "national-coordinator"].includes(role)) {
    const forbidden = fields.filter((field) => !PROGRAMME_PREPARATION_FIELDS.has(field));
    return forbidden.length ? [`Delegated programme preparation cannot change canonical or assurance fields: ${forbidden.join(", ")}.`] : [];
  }
  if (role === "cpmt") {
    return fields.every((field) => field === "assurance") ? [] : ["CPMT users are read-only outside assigned assurance fields."];
  }
  return ["The active role cannot maintain country programme fields."];
}

export function programmeStatusTransitionIssues(currentStatus: string, nextStatus: unknown) {
  if (typeof nextStatus !== "string" || nextStatus === currentStatus) return [];
  const allowed: Record<string, string[]> = {
    "Preparing strategy": ["Active"],
    Active: ["Suspended", "Closed", "Superseded"],
    Suspended: ["Active", "Closed", "Superseded"]
  };
  return allowed[currentStatus]?.includes(nextStatus)
    ? []
    : [`Country programme status cannot change from ${currentStatus} to ${nextStatus}.`];
}

export function canPublishProgrammeStrategy(role: Role, status: CountryProgramme["strategy"]["status"]) {
  if (role === "platform-admin") return true;
  if (["programme-assistant", "national-coordinator"].includes(role)) return ["Draft", "In review"].includes(status);
  if (role === "cpmt") return ["Approved", "Superseded"].includes(status);
  return false;
}

export type CorrectionFieldPolicy = {
  code: string;
  class: "standard" | "identity" | "decision" | "finance" | "result" | "reporting";
  minimumApprovals: number;
  evidenceRequired: boolean;
  recalculationRequired: boolean;
};

export function correctionFieldPolicy(collection: CorrectionRequest["targetCollection"], fieldName: string): CorrectionFieldPolicy {
  const value = `${collection}.${fieldName}`.toLowerCase();
  if (/decision|outcome|recommendation|quorum/.test(value)) return { code: "COR-POL-DECISION-1", class: "decision", minimumApprovals: 2, evidenceRequired: true, recalculationRequired: true };
  if (/amount|budget|finance|cofinanc|tranche|paid|commitment/.test(value)) return { code: "COR-POL-FINANCE-1", class: "finance", minimumApprovals: 2, evidenceRequired: true, recalculationRequired: true };
  if (/result|indicator|value|unit|baseline|target/.test(value)) return { code: "COR-POL-RESULT-1", class: "result", minimumApprovals: 1, evidenceRequired: true, recalculationRequired: true };
  if (/project.?status|grant.?status/.test(value)) return { code: "COR-POL-REPORT-1", class: "reporting", minimumApprovals: 2, evidenceRequired: true, recalculationRequired: true };
  if (/report|snapshot|endorsement|validation/.test(value)) return { code: "COR-POL-REPORT-1", class: "reporting", minimumApprovals: 2, evidenceRequired: true, recalculationRequired: true };
  if (/name|registration|identity|countrycode|organization/.test(value)) return { code: "COR-POL-IDENTITY-1", class: "identity", minimumApprovals: 1, evidenceRequired: true, recalculationRequired: false };
  return { code: "COR-POL-STANDARD-1", class: "standard", minimumApprovals: 1, evidenceRequired: true, recalculationRequired: false };
}

export function correctionWorkflowClass(
  collection: CorrectionRequest["targetCollection"],
  fieldName: string,
  targetStatus: string,
  sourceSystem = ""
): CorrectionWorkflowClass {
  if (/migration|legacy|import/i.test(sourceSystem)) return "Migration exception";
  if (collection === "organizations" && /merge|duplicate/i.test(fieldName)) return "Duplicate merge";
  if (collection === "countryReports" && ["Locked", "Superseded"].includes(targetStatus)) return "Locked-snapshot correction";
  const policy = correctionFieldPolicy(collection, fieldName);
  if (policy.class !== "standard") return "Protected-field correction";
  if (/draft/i.test(targetStatus)) return "Editable draft self-correction";
  return "Submitted-record correction";
}

export function correctionSla(severity: CorrectionRequest["severity"], openedAt: string) {
  const dueDays = severity === "High" ? 3 : severity === "Medium" ? 7 : 14;
  const dueAt = new Date(openedAt); dueAt.setUTCDate(dueAt.getUTCDate() + dueDays);
  const escalationAt = new Date(dueAt); escalationAt.setUTCDate(escalationAt.getUTCDate() + (severity === "High" ? 1 : 2));
  return { dueAt: dueAt.toISOString(), escalationAt: escalationAt.toISOString(), dueDays };
}

export function correctionSlaState(correction: CorrectionRequest, at = new Date().toISOString()) {
  if (["Reconciled", "Rejected", "Withdrawn"].includes(correction.status)) return "Stopped" as const;
  if (at >= correction.escalationAt) return "Escalated" as const;
  if (at >= correction.dueAt) return "Overdue" as const;
  const approachingAt = new Date(correction.dueAt); approachingAt.setUTCDate(approachingAt.getUTCDate() - 2);
  return at >= approachingAt.toISOString() ? "Due approaching" as const : "On track" as const;
}

const ROLE_APPOINTMENT_CODES: Partial<Record<Role, Appointment["roleCode"][]>> = {
  "programme-assistant": ["PA"],
  "national-coordinator": ["NC"],
  reviewer: ["TAG_REVIEWER"],
  nsc: ["NSC_MEMBER", "NSC_CHAIR"],
  cpmt: ["CPMT"]
};

const ROLE_PURPOSE: Partial<Record<Role, AuthorizationContext["purpose"]>> = {
  reviewer: "review",
  nsc: "committee",
  "platform-admin": "administration"
};

const FIXTURE_TIME = "2026-08-03T09:00:00.000Z";
const source = (system: string, recordId: string, authority: SourceProvenance["authority"] = "verified-copy"): SourceProvenance => ({
  system, recordId, observedAt: FIXTURE_TIME, authority
});
const envelope = (id: string, code: string, status: string, scope: RecordScope, system = "SGP legacy migration fixture"): RecordEnvelope => ({
  id, code, status, scope, version: 1, createdAt: FIXTURE_TIME, createdBy: "migration", updatedAt: FIXTURE_TIME, updatedBy: "migration", source: source(system, code)
});

export function initialOperationalState(): OperationalState {
  const programmes: CountryProgramme[] = [{
    ...envelope("PRG-KEN-OP8", "KEN-OP8", "Active", { countryCode: "KEN", agencyId: "UNDP" }),
    countryCode: "KEN", countryName: "Kenya", regionCode: "AFR", gefPhase: "OP8", agencyId: "UNDP", modality: "Country programme",
    effectiveFrom: "2025-07-01", effectiveTo: "2030-06-30", landscapeRationale: "Coastal, rift-valley and western forest landscapes combine globally significant biodiversity with community-led livelihood priorities.",
    priorPhaseLessons: ["Pair restoration targets with locally governed livelihood incentives.", "Plan evidence and consent requirements before call launch."], assurance: { status: "Confirmed", note: "Operating modality and UNDP accountability confirmed for OP8.", agencyId: "UNDP", updatedAt: "2025-09-15T12:00:00.000Z", updatedBy: "cpmt" }, strategy: {
      version: 2, status: "Approved", approvedAt: "2025-09-15T12:00:00.000Z",
      summary: "Community-led biodiversity, climate resilience and inclusive livelihoods across priority landscapes and seascapes.",
      priorities: ["Community conservation", "Climate-resilient livelihoods", "Inclusive local governance"],
      focalAreas: ["Biodiversity", "Climate change", "Land degradation"], targetGroups: ["Community organizations", "Women-led groups", "Indigenous peoples"],
      targetGeographies: ["Coastal Kenya", "Rift Valley", "Western forest landscapes"],
      selectionCriteria: ["Country strategy alignment", "Community mandate", "Measurable environmental and inclusion results"]
    }, strategyVersions: [{ version: 2, status: "Approved", approvedAt: "2025-09-15T12:00:00.000Z", summary: "Community-led biodiversity, climate resilience and inclusive livelihoods across priority landscapes and seascapes.", priorities: ["Community conservation", "Climate-resilient livelihoods", "Inclusive local governance"], focalAreas: ["Biodiversity", "Climate change", "Land degradation"], targetGroups: ["Community organizations", "Women-led groups", "Indigenous peoples"], targetGeographies: ["Coastal Kenya", "Rift Valley", "Western forest landscapes"], selectionCriteria: ["Country strategy alignment", "Community mandate", "Measurable environmental and inclusion results"], createdAt: "2025-09-15T12:00:00.000Z", createdBy: "PER-KEN-001" }]
  }, {
    ...envelope("PRG-GEO-OP8", "GEO-OP8", "Preparing strategy", { countryCode: "GEO", agencyId: "UNDP" }),
    countryCode: "GEO", countryName: "Georgia", regionCode: "ECA", gefPhase: "OP8", agencyId: "UNDP", modality: "Country programme",
    effectiveFrom: "2025-07-01", effectiveTo: "2030-06-30", landscapeRationale: "Draft landscape rationale pending country validation.", priorPhaseLessons: ["Complete alignment and governance evidence before the first call."], assurance: { status: "Not reviewed", note: "UNDP assurance remains pending.", agencyId: "UNDP" }, strategy: {
      version: 1, status: "In review", summary: "Draft OP8 strategy for community landscapes and climate resilience.", priorities: ["Landscape restoration"],
      focalAreas: ["Land degradation", "Climate change"], targetGroups: ["Rural communities"], targetGeographies: ["Caucasus landscapes"], selectionCriteria: ["Draft criteria pending approval"]
    }, strategyVersions: [{ version: 1, status: "In review", summary: "Draft OP8 strategy for community landscapes and climate resilience.", priorities: ["Landscape restoration"], focalAreas: ["Land degradation", "Climate change"], targetGroups: ["Rural communities"], targetGeographies: ["Caucasus landscapes"], selectionCriteria: ["Draft criteria pending approval"], createdAt: FIXTURE_TIME, createdBy: "migration" }]
  }];

  const calls: ProgrammeCall[] = [{
    ...envelope("CALL-KEN-OP8-01", "KEN-OP8-CALL-01", "Open", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP country call register"),
    programmeId: "PRG-KEN-OP8", title: "Kenya OP8 community grant call", callVersion: 1,
    effectiveFrom: "2026-04-01", effectiveTo: "2026-09-30", eligibilityRuleVersion: "KEN-OP8-ELIG-1",
    templateRequirementVersion: "SGP-OP8-TEMPLATES-2026.1", requiredDocumentCodes: ["D05", "D06", "D07", "D08", "D09", "D10", "D11", "D12", "D13", "D14", "D15", "D16"],
    allowedOrganizationTypes: ["CBO", "NGO", "Indigenous peoples organization"], currency: "USD", maximumRequestAmount: 50000,
    openedAt: "2026-04-01T07:00:00.000Z"
  }];

  const organizations: Organization[] = [{
    ...envelope("ORG-KEN-001", "KEN-GRANTEE-001", "Active grantee", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    legalName: "Coastal Community Conservation Network", displayName: "Coastal Conservation Network", localNames: [], aliases: ["CCCN", "Coastal Community Network"],
    typeCode: "CBO", registrationId: "KEN-CBO-4471", establishmentDate: "2014-04-18", registrationCountry: "KEN",
    operatingGeographies: ["KEN-Mombasa", "KEN-Kilifi"], address: "Mombasa County, Kenya", addresses: [{ id: "ADDR-KEN-001", type: "Registered", line1: "Community resource centre", locality: "Mombasa", administrativeArea: "Mombasa County", countryCode: "KEN", startDate: "2014-04-18", source: "Registration evidence" }], websites: ["https://example.invalid/cccn"],
    generalEmail: "info@example.invalid", primaryContactPersonId: "PER-KEN-003", contactLinks: [{ id: "CNT-KEN-001", personId: "PER-KEN-003", function: "Primary organizational contact", startDate: "2020-01-01", primary: true, source: "Organization evidence" }], legacyIds: ["GranteeID-8821"], identityProvenance: { legalName: { sourceSystem: "SGP legacy database", sourceRecordId: "GranteeID-8821", importBatch: "BATCH-KEN-2026-01", verificationStatus: "Verified", reconciledAt: "2026-05-10T10:00:00.000Z" }, registrationId: { sourceSystem: "SGP legacy grantee file", sourceRecordId: "DV-KEN-REG-001", verificationStatus: "Verified", reconciledAt: "2026-05-10T10:00:00.000Z" } },
    statusHistory: [{ status: "Active grantee", effectiveAt: "2026-08-03T09:00:00.000Z", reason: "Migrated current lifecycle relationship", actor: "migration" }],
    eligibility: [{ id: "ELG-KEN-001", status: "Eligible", assessedAt: "2026-05-10T10:00:00.000Z", assessedBy: "PER-KEN-001", ruleVersion: "KEN-OP8-ELIG-1", reasons: ["Registered community organization", "Country presence and community mandate verified"], expiresAt: "2027-05-10", evidenceVersionIds: ["DV-KEN-REG-001"] }],
    bankReadiness: { status: "Ready", verifiedAt: "2026-05-12T10:00:00.000Z", verifiedBy: "UNDP assurance", evidenceVersionId: "DV-KEN-REG-001" }
  }, {
    ...envelope("ORG-KEN-002", "KEN-PARTNER-014", "Active applicant", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    legalName: "Coastal Community Conservation Network Trust", displayName: "Coastal Conservation Network Trust", localNames: [], aliases: ["CCCN Trust"],
    typeCode: "NGO", registrationId: "KEN-NGO-8820", registrationCountry: "KEN", operatingGeographies: ["KEN-Mombasa"], address: "Mombasa, Kenya", addresses: [{ id: "ADDR-KEN-002", type: "Registered", line1: "Unverified legacy address", locality: "Mombasa", countryCode: "KEN", startDate: "2020-01-01", source: "Legacy extract" }],
    websites: [], generalEmail: "secretariat@example.invalid", contactLinks: [], eligibility: [], legacyIds: ["GranteeID-8821-B"], identityProvenance: { legalName: { sourceSystem: "SGP legacy database", sourceRecordId: "GranteeID-8821-B", importBatch: "BATCH-KEN-2026-01", verificationStatus: "Unverified" } }, statusHistory: [{ status: "Active applicant", effectiveAt: "2026-08-03T09:00:00.000Z", reason: "Migrated current lifecycle relationship", actor: "migration" }], bankReadiness: { status: "Not assessed" }
  }, {
    ...envelope("ORG-UNDP-KEN", "UNDP-KEN", "Active grantee", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "UNDP organizational directory"),
    legalName: "United Nations Development Programme – Kenya", displayName: "UNDP Kenya", localNames: [], aliases: ["UNDP Country Office Kenya"],
    typeCode: "Public institution", registrationCountry: "KEN", operatingGeographies: ["KEN"], address: "UNDP Country Office, Kenya",
    addresses: [{ id: "ADDR-UNDP-KEN-001", type: "Operating", line1: "UNDP Country Office", locality: "Nairobi", countryCode: "KEN", startDate: "1966-01-01", source: "UNDP organizational directory" }],
    websites: ["https://www.undp.org/kenya"], generalEmail: "registry.ke@undp.invalid", primaryContactPersonId: "PER-KEN-001",
    contactLinks: [{ id: "CNT-UNDP-KEN-001", personId: "PER-KEN-001", function: "SGP National Coordinator", startDate: "2025-07-01", primary: true, source: "Approved appointment" }],
    eligibility: [], legacyIds: [], identityProvenance: { legalName: { sourceSystem: "UNDP organizational directory", sourceRecordId: "UNDP-KEN", verificationStatus: "Verified", reconciledAt: FIXTURE_TIME } },
    statusHistory: [{ status: "Active grantee", effectiveAt: "2025-07-01T00:00:00.000Z", reason: "Canonical grantor organization reference", actor: "platform-admin" }], bankReadiness: { status: "Not assessed" }
  }];

  const organizationRelationships: OrganizationRelationship[] = [{
    ...envelope("OREL-KEN-001", "KEN-ORG-REL-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP KLP relationship register"),
    organizationId: "ORG-KEN-001", relatedOrganizationId: "ORG-KEN-002", role: "Responsible party",
    effectiveFrom: "2026-06-01", evidenceVersionId: "DV-KEN-REG-001"
  }];

  const people: Person[] = [{
    ...envelope("PER-KEN-001", "KEN-NC-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    preferredName: "Amina Mwangi", officialName: "Amina Wanjiku Mwangi", email: "amina.mwangi@example.invalid", phone: "+254 000 000 001", contactVisibility: "Country programme", preferredLanguage: "English", countryCode: "KEN", linkedUserId: "demo-national-coordinator",
    affiliations: [{ id: "AFF-KEN-001", organizationId: "ORG-UNDP-KEN", title: "National Coordinator", startDate: "2025-07-01", primary: true, source: "Appointment record" }]
  }, {
    ...envelope("PER-KEN-002", "KEN-PA-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    preferredName: "Daniel Otieno", officialName: "Daniel Otieno", email: "daniel.otieno@example.invalid", contactVisibility: "Country programme", preferredLanguage: "English", countryCode: "KEN", linkedUserId: "demo-programme-assistant",
    affiliations: [{ id: "AFF-KEN-002", organizationId: "ORG-UNDP-KEN", title: "Programme Assistant", startDate: "2025-07-01", primary: true, source: "Appointment record" }]
  }, {
    ...envelope("PER-KEN-003", "KEN-CONTACT-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    preferredName: "Fatuma Ali", officialName: "Fatuma Ali", email: "fatuma.ali@example.invalid", phone: "+254 000 000 003", contactVisibility: "Assignment", preferredLanguage: "Swahili", countryCode: "KEN",
    affiliations: [{ id: "AFF-KEN-003", organizationId: "ORG-KEN-001", title: "Executive Director", startDate: "2020-01-01", primary: true, source: "Organization evidence" }]
  }, {
    ...envelope("PER-KEN-004", "KEN-NSC-004", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    preferredName: "Joseph Njoroge", officialName: "Joseph Njoroge", email: "joseph.njoroge@example.invalid", contactVisibility: "Assignment", preferredLanguage: "English", countryCode: "KEN", linkedUserId: "demo-nsc", linkedUserIds: ["demo-nsc", "demo-reviewer"],
    affiliations: [{ id: "AFF-KEN-004", organizationId: "ORG-KEN-001", title: "Biodiversity specialist", startDate: "2024-07-01", primary: true, source: "NSC nomination" }]
  }, {
    ...envelope("PER-KEN-005", "KEN-NSC-005", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    preferredName: "Mary Wambui", officialName: "Mary Wambui", email: "mary.wambui@example.invalid", contactVisibility: "Assignment", preferredLanguage: "English", countryCode: "KEN",
    affiliations: [{ id: "AFF-KEN-005", organizationId: "ORG-KEN-002", title: "Community governance representative", startDate: "2025-07-01", primary: true, source: "NSC nomination" }]
  }, {
    ...envelope("PER-KEN-006", "KEN-NSC-006", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    preferredName: "Peter Kilonzo", officialName: "Peter Kilonzo", email: "peter.kilonzo@example.invalid", contactVisibility: "Assignment", preferredLanguage: "English", countryCode: "KEN",
    affiliations: [{ id: "AFF-KEN-006", organizationId: "ORG-KEN-001", title: "Community conservation representative", startDate: "2025-07-01", primary: true, source: "NSC nomination" }]
  }, {
    ...envelope("PER-CPMT-ECA-001", "CPMT-ECA-001", "Active", { agencyId: "UNDP", recordIds: ["PRG-KEN-OP8", "PRG-GEO-OP8", "AMR-KEN-2026", "AMR-GEO-2026"] }),
    preferredName: "Regional CPMT Validator", officialName: "Regional CPMT Validator", email: "cpmt.validator@example.invalid", contactVisibility: "Assignment", preferredLanguage: "English", countryCode: "GLOBAL", linkedUserId: "demo-cpmt",
    affiliations: [{ id: "AFF-CPMT-ECA-001", organizationId: "ORG-UNDP-CPMT", title: "Regional results validator", startDate: "2025-07-01", primary: true, source: "CPMT appointment" }]
  }];

  const appointments: Appointment[] = [{
    ...envelope("APT-KEN-NC-001", "KEN-NC-2025", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    personId: "PER-KEN-001", roleCode: "NC", authority: ["programme.prepare", "application.validate", "grant.manage", "report.endorse", "master-data.manage"], startDate: "2025-07-01", endDate: "2027-06-30", appointingBody: "UNDP Country Office", evidenceVersionId: "DV-KEN-APT-001", approved: true
  }, {
    ...envelope("APT-KEN-PA-001", "KEN-PA-2025", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    personId: "PER-KEN-002", roleCode: "PA", authority: ["programme.prepare", "application.prepare", "grant.prepare", "master-data.manage"], startDate: "2025-07-01", endDate: "2027-06-30", appointingBody: "UNDP Country Office", evidenceVersionId: "DV-KEN-APT-002", approved: true
  }, {
    ...envelope("APT-KEN-NSC-004", "KEN-NSC-TERM-004", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }),
    personId: "PER-KEN-004", roleCode: "NSC_MEMBER", authority: ["committee.read", "decision.vote", "report.review"], startDate: "2024-07-01", endDate: "2027-06-30", appointingBody: "Kenya NSC", evidenceVersionId: "DV-KEN-APT-003", approved: true
  }, {
    ...envelope("APT-KEN-TAG-004", "KEN-TAG-TERM-004", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-REV-014", "KEN-PRP-014", "ORG-KEN-001", "PER-KEN-003", "PER-KEN-004", "DOC-KEN-REG", "LNK-KEN-ORG"] }),
    personId: "PER-KEN-004", roleCode: "TAG_REVIEWER", authority: ["review.assigned", "evidence.assigned"], startDate: "2026-08-01", endDate: "2026-09-30", appointingBody: "Kenya National Coordinator", evidenceVersionId: "DV-KEN-APT-004", approved: true
  }, {
    ...envelope("APT-KEN-NSC-005", "KEN-NSC-TERM-005", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }),
    personId: "PER-KEN-005", roleCode: "NSC_MEMBER", authority: ["committee.read", "decision.vote", "report.review"], startDate: "2025-07-01", endDate: "2027-06-30", appointingBody: "Kenya NSC", evidenceVersionId: "DV-KEN-APT-005", approved: true
  }, {
    ...envelope("APT-KEN-NSC-006", "KEN-NSC-TERM-006", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }),
    personId: "PER-KEN-006", roleCode: "NSC_MEMBER", authority: ["committee.read", "decision.vote", "report.review"], startDate: "2025-07-01", endDate: "2027-06-30", appointingBody: "Kenya NSC", evidenceVersionId: "DV-KEN-APT-006", approved: true
  }, {
    ...envelope("APT-CPMT-ECA-001", "CPMT-ECA-TERM-001", "Active", { agencyId: "UNDP", recordIds: ["PRG-KEN-OP8", "PRG-GEO-OP8", "AMR-KEN-2026", "AMR-GEO-2026", "COR-KEN-014"] }),
    personId: "PER-CPMT-ECA-001", roleCode: "CPMT", authority: ["report.validate", "report.return", "correction.triage"], startDate: "2025-07-01", endDate: "2027-06-30", appointingBody: "SGP Central Programme Management Team", evidenceVersionId: "DV-CPMT-APT-001", approved: true
  }];

  const delegations: Delegation[] = [{
    ...envelope("DLG-KEN-NC-PA-001", "KEN-NC-DELEGATION-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["AMR-KEN-2026"] }, "SGP KLP authority register"),
    delegatingAppointmentId: "APT-KEN-NC-001", delegatePersonId: "PER-KEN-002", delegateRole: "programme-assistant",
    authority: ["report.endorse"], startDate: "2026-08-15", endDate: "2026-08-31",
    reason: "Time-bound annual-report endorsement cover", evidenceVersionId: "DV-KEN-APT-002"
  }];

  const committees: Committee[] = [{
    ...envelope("COM-KEN-NSC", "KEN-NSC", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    name: "Kenya National Steering Committee", typeCode: "NSC", programmeId: "PRG-KEN-OP8", mandate: "Provide country programme governance and formal grant decisions.", quorumRule: { version: "KEN-NSC-Q1", minimum: 3, basis: "eligible-active-voting" }, secretariatAppointmentId: "APT-KEN-PA-001"
  }];
  const memberships: CommitteeMembership[] = ["PER-KEN-001", "PER-KEN-002", "PER-KEN-004", "PER-KEN-005", "PER-KEN-006"].map((personId, index) => ({
    ...envelope(`MEM-KEN-00${index + 1}`, `KEN-NSC-M${index + 1}`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }),
    committeeId: "COM-KEN-NSC", personId, seat: index === 0 ? "Secretary" : index === 1 ? "Secretariat" : "Community / technical member",
    representation: index >= 2 ? "Civil society" : "Country programme", expertise: index === 2 ? ["Biodiversity"] : index >= 3 ? ["Community governance"] : ["Programme governance"], voting: index !== 1,
    functions: index === 0 ? ["Secretary"] : [], startDate: "2025-07-01", endDate: "2027-06-30", evidenceVersionId: `DV-KEN-MEM-00${index + 1}`
  }));
  const conflictDeclarations: ConflictDeclaration[] = [{
    ...envelope("CFD-KEN-DEC-001", "KEN-DEC-2026-08-CFD-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }, "NSC decision pack"),
    committeeId: "COM-KEN-NSC", personId: "PER-KEN-001", appointmentId: "APT-KEN-NC-001", decisionRecordId: "KEN-DEC-2026-08",
    declaration: "No conflict", reason: "No conflict declared for this agenda item.", declaredAt: "2026-08-20T09:20:00.000Z", evidenceVersionId: "DV-KEN-APT-001"
  }, {
    ...envelope("CFD-KEN-DEC-004", "KEN-DEC-2026-08-CFD-004", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }, "NSC decision pack"),
    committeeId: "COM-KEN-NSC", personId: "PER-KEN-004", appointmentId: "APT-KEN-NSC-004", decisionRecordId: "KEN-DEC-2026-08",
    declaration: "No conflict", reason: "No conflict declared for this agenda item.", declaredAt: "2026-08-20T09:30:00.000Z", evidenceVersionId: "DV-KEN-APT-003"
  }, {
    ...envelope("CFD-KEN-DEC-005", "KEN-DEC-2026-08-CFD-005", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }, "NSC decision pack"),
    committeeId: "COM-KEN-NSC", personId: "PER-KEN-005", appointmentId: "APT-KEN-NSC-005", decisionRecordId: "KEN-DEC-2026-08",
    declaration: "No conflict", reason: "No conflict declared for this agenda item.", declaredAt: "2026-08-20T09:35:00.000Z", evidenceVersionId: "DV-KEN-APT-005"
  }, {
    ...envelope("CFD-KEN-DEC-006", "KEN-DEC-2026-08-CFD-006", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-DEC-2026-08"] }, "NSC decision pack"),
    committeeId: "COM-KEN-NSC", personId: "PER-KEN-006", appointmentId: "APT-KEN-NSC-006", decisionRecordId: "KEN-DEC-2026-08",
    declaration: "Recused", reason: "Declared organizational affiliation for this agenda item.", declaredAt: "2026-08-20T09:40:00.000Z", evidenceVersionId: "DV-KEN-APT-006"
  }, {
    ...envelope("CFD-KEN-REV-014", "KEN-REV-014-CFD", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-REV-014"] }, "TAG review assignment"),
    committeeId: "COM-KEN-NSC", personId: "PER-KEN-004", appointmentId: "APT-KEN-TAG-004", decisionRecordId: "KEN-REV-014",
    declaration: "No conflict", reason: "Independent review declaration recorded for the assigned proposal.", declaredAt: "2026-08-04T09:00:00.000Z", evidenceVersionId: "DV-KEN-APT-004"
  }];

  const reportingCycles: ReportingCycle[] = [{
    ...envelope("CYC-AMR-2026", "AMR-2026", "Open", { agencyId: "UNDP" }, "SGP KLP configuration"),
    configurationVersion: 1, title: "Annual Monitoring Report 2026", reportingType: "AMR", reportingYear: 2026, periodStart: "2026-01-01", periodEnd: "2026-12-31", gefPhase: "OP8", agencyId: "UNDP", programmeIds: ["PRG-KEN-OP8", "PRG-GEO-OP8"], timezone: "UTC", scopeCountries: ["KEN", "GEO"], opensAt: "2026-07-01T00:00:00.000Z",
    draftDueAt: "2026-09-15T23:59:59.000Z", endorsementDueAt: "2026-09-30T23:59:59.000Z", countryDueAt: "2026-09-30T23:59:59.000Z", validationDueAt: "2026-10-31T23:59:59.000Z", locksAt: "2026-11-15T23:59:59.000Z", closesAt: "2026-12-15T23:59:59.000Z",
    eligibilityRuleVersion: "AMR-ELIG-2026.1", indicatorSetVersion: "SGP-IND-OP8.2", templateSetVersion: "AMR-TPL-2026.1", narrativeTemplateVersion: "AMR-NAR-2026.1", validationRuleVersion: "AMR-VAL-2026.1", assignmentRuleVersion: "AMR-ASG-2026.1",
    reminderOffsetsDays: [30, 14, 7, 1], overrides: [], approvals: [
      { actor: "platform-configurator", at: "2026-06-19T09:00:00.000Z", action: "Configuration approved" },
      { actor: "platform-admin", at: "2026-06-20T09:00:00.000Z", action: "Open approved" }
    ],
    eligibilityContract: { humanReadable: "Include grants active during the reporting period with country-validated results; exclude unresolved terminal or duplicate carry-over records.", predicates: ["programmeId in cycle.programmeIds", "grant.startDate <= periodEnd", "grant.status not in Cancelled", "result.countryValidated = true"], periodRule: "Use source reportingPeriod matching the cycle reporting year.", carryOverRule: "A source result version may enter only one annual basket unless explicitly configured as cumulative.", terminalStatusRule: "Closed grants are included only when delivery overlaps the period; cancelled grants are excluded.", initiativeExceptions: [] },
    sectionConfiguration: [{ sectionCode: "progress", required: true, guidanceVersion: "AMR-NAR-2026.1", maxWords: 180 }, { sectionCode: "inclusion", required: true, guidanceVersion: "AMR-NAR-2026.1", maxWords: 140 }, { sectionCode: "broaderContributions", required: true, guidanceVersion: "AMR-NAR-2026.1", maxWords: 140 }, { sectionCode: "representativeExamples", required: false, guidanceVersion: "AMR-NAR-2026.1", exampleRule: "Eligible result, cleared consent and safe public treatment" }],
    validationRules: [{ code: "AMR-VAL-MISSING-RESULT", severity: "Blocking", blocking: true, message: "Eligible project result is missing or not validated.", remediationTarget: "Project result record", scope: "Country report basket" }, { code: "AMR-VAL-COFIN-ACTUAL", severity: "Error", blocking: true, message: "Co-financing actual is unsupported.", remediationTarget: "D19 progress report evidence", scope: "Included project" }],
    assignmentExceptions: []
  }];

  const countryReports: CountryReport[] = [{
    ...envelope("AMR-KEN-2026", "KEN-AMR-2026", "Projects selected", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP KLP"),
    programmeId: "PRG-KEN-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
    candidateEvaluation: { ruleVersion: "AMR-ELIG-2026.1", evaluatedAt: FIXTURE_TIME, candidateProjectIds: ["KEN-GRT-014", "KEN-GRT-011", "KEN-GRT-009"], systemExcludedProjectIds: ["KEN-GRT-011", "KEN-GRT-009"] },
    sourceProjects: [
      { projectId: "KEN-GRT-014", resultRecordId: "KEN-RES-014", resultVersionId: "KEN-RES-014-V1", resultVersion: 1, sourceChecksum: "fnv1a:ba147d94", evidenceVersionIds: ["DV-KEN-D20-001"], indicatorCode: "Hectares under improved community management", indicatorVersion: "SGP-IND-OP8.2", reportingPeriod: "2026", disaggregation: { category: "Landscape" }, value: 120, unit: "ha", cofinancingActual: 11000, validated: true, eligible: true },
      { projectId: "KEN-GRT-011", resultRecordId: "KEN-RES-011", resultVersion: 2, sourceChecksum: "sha256:ken-res-011-v2", evidenceVersionIds: ["DV-KEN-REG-001"], indicatorCode: "AREA_IMPROVED", indicatorVersion: "SGP-IND-OP8.2", reportingPeriod: "2026", disaggregation: {}, value: 80, unit: "ha", cofinancingActual: 6200, validated: true, eligible: false },
      { projectId: "KEN-GRT-009", resultRecordId: "KEN-RES-009", resultVersion: 1, sourceChecksum: "sha256:ken-res-009-v1", evidenceVersionIds: [], indicatorCode: "BENEFICIARIES", indicatorVersion: "SGP-IND-OP8.2", reportingPeriod: "2026", disaggregation: { sex: "all" }, value: 240, unit: "people", cofinancingActual: 4000, validated: false, eligible: false }
    ], adjustments: [], narratives: { progress: "Country portfolio delivery remains broadly on track.", inclusion: "Women-led groups and youth representatives participate in delivery and monitoring.", broaderContributions: "Projects contribute to national restoration and climate resilience priorities." },
    narrativeGovernance: {
      progress: { guidanceVersion: "AMR-NAR-2026.1", maxWords: 180, sourceLinks: ["KEN-GRT-014", "KEN-GRT-011"] },
      inclusion: { guidanceVersion: "AMR-NAR-2026.1", maxWords: 140, sourceLinks: ["KEN-GRT-014"] },
      broaderContributions: { guidanceVersion: "AMR-NAR-2026.1", maxWords: 140, sourceLinks: ["KEN-GRT-014", "KEN-GRT-011"] }
    },
    representativeExamples: ["KEN-GRT-014"],
    representativeExampleDetails: [{ projectId: "KEN-GRT-014", resultRecordId: "KEN-RES-014", evidenceVersionIds: ["DV-KEN-REG-001"], inclusionReason: "Demonstrates verified community-led restoration and inclusive delivery.", consentStatus: "Cleared", publicSafetyStatus: "Safe", editorialNotes: "Use aggregate location information only.", includeInPublicOutputs: true }],
    reviewHistory: [], outputVersions: [], events: [{ id: "EVT-AMR-KEN-OPEN", type: "Opened", at: "2026-07-01T00:00:00.000Z", recipientAppointmentIds: ["APT-KEN-NC-001", "APT-KEN-PA-001"], deduplicationKey: "CYC-AMR-2026:KEN:opened" }]
  }];

  const documents: DocumentRecord[] = [{
    ...envelope("DOC-KEN-CPS", "KEN-D01-OP8", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP template library"),
    documentCode: "D01", title: "Kenya OP8 Country Programme Strategy", language: "English", lifecyclePhases: ["P00"], ownerIds: ["PRG-KEN-OP8"],
    classification: "Internal", sensitivity: "Standard", rightsStatus: "Cleared", publicationStatus: "Internal only", apiExposure: "Excluded", aiEligibility: "Conditional", retentionState: "Active",
    versions: [
      { id: "DV-KEN-CPS-001", versionLabel: "1.0 consultation draft", fileName: "Kenya_OP8_CPS_draft.pdf", mimeType: "application/pdf", size: 396000, checksum: "sha256:ken-cps-v1", storageLocator: "external://documents/KEN/D01/v1", createdAt: "2025-07-15T12:00:00.000Z", createdBy: "PER-KEN-002" },
      { id: "DV-KEN-CPS-002", versionLabel: "2.0 approved", fileName: "Kenya_OP8_CPS.pdf", mimeType: "application/pdf", size: 418000, checksum: "sha256:ken-cps-v2", storageLocator: "external://documents/KEN/D01/v2", createdAt: "2025-09-15T12:00:00.000Z", createdBy: "PER-KEN-001", supersedesId: "DV-KEN-CPS-001" }
    ]
  }, {
    ...envelope("DOC-KEN-REG", "KEN-D04-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "Legacy grantee file"),
    documentCode: "D04", title: "CCCN registration and mandate evidence", language: "English", lifecyclePhases: ["P02"], ownerIds: ["ORG-KEN-001"],
    classification: "Restricted", sensitivity: "Protected", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Excluded", retentionState: "Active",
    versions: [{ id: "DV-KEN-REG-001", versionLabel: "Verified copy", fileName: "CCCN_registration.pdf", mimeType: "application/pdf", size: 178000, checksum: "sha256:ken-reg-v1", storageLocator: "external://documents/KEN/D04/v1", createdAt: "2026-05-10T10:00:00.000Z", createdBy: "PER-KEN-002" }]
  }, {
    ...envelope("DOC-KEN-D17-001", "KEN-D17-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-GRT-014"] }, "SGP agreement register"),
    documentCode: "D17", title: "Community biodiversity corridors signed grant agreement", language: "English", lifecyclePhases: ["P06"], ownerIds: ["KEN-GRT-014"],
    classification: "Restricted", sensitivity: "Protected", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Excluded", retentionState: "Active",
    versions: [{ id: "DV-KEN-D17-001", versionLabel: "Fully signed", fileName: "KEN_GRT_014_signed_agreement.pdf", mimeType: "application/pdf", size: 284000, checksum: "sha256:ken-d17-v1", storageLocator: "external://agreements/KEN-GRT-014/D17/v1", createdAt: "2026-08-01T12:00:00.000Z", createdBy: "PER-KEN-001" }]
  }];
  const syntheticEvidence = [
    ...appointments.map((appointment) => ({ versionId: appointment.evidenceVersionId, ownerId: appointment.id })),
    ...memberships.map((membership) => ({ versionId: membership.evidenceVersionId, ownerId: membership.id }))
  ].filter((item): item is { versionId: string; ownerId: string } => Boolean(item.versionId));
  for (const [index, { versionId, ownerId }] of syntheticEvidence.entries()) {
    documents.push({
      ...envelope(`DOC-KEN-GOV-${index + 1}`, `KEN-D31-${index + 1}`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "Country governance record"),
      documentCode: "D31", title: `Governance appointment evidence ${index + 1}`, language: "English", lifecyclePhases: ["P00", "P05"], ownerIds: [ownerId],
      classification: "Restricted", sensitivity: "Personal", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Excluded", retentionState: "Active",
      versions: [{ id: versionId, versionLabel: "Approved", fileName: `${versionId}.pdf`, mimeType: "application/pdf", size: 64000 + index, checksum: `sha256:${versionId.toLowerCase()}`, storageLocator: `external://governance/${versionId}`, createdAt: FIXTURE_TIME, createdBy: "platform-admin" }]
    });
  }
  const planningEvidence = [
    { code: "D05" as DocumentCode, title: "Concept paper package", purpose: "Concept-paper outcome and revision evidence" },
    { code: "D06" as DocumentCode, title: "Community consultation and consent record", purpose: "Community consultation and consent evidence" },
    { code: "D07" as DocumentCode, title: "Planning and early monitoring record", purpose: "Planning-stage monitoring evidence" },
    { code: "D08" as DocumentCode, title: "Baseline and site record", purpose: "Baseline and non-sensitive site evidence" },
    { code: "D09" as DocumentCode, title: "Application screening record", purpose: "Eligibility and safeguards screening evidence" },
    { code: "D10" as DocumentCode, title: "Planning-grant support record", purpose: "Separate planning-grant outcome evidence" }
  ];
  for (const [index, item] of planningEvidence.entries()) {
    documents.push({
      ...envelope(`DOC-KEN-${item.code}-001`, `KEN-${item.code}-001`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-PRP-014"] }, "SGP application planning package"),
      documentCode: item.code, title: item.title, language: "English", lifecyclePhases: ["P03"], ownerIds: ["KEN-PRP-014"],
      classification: "Restricted", sensitivity: "Protected", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Excluded", retentionState: "Active",
      versions: [{ id: `DV-KEN-${item.code}-001`, versionLabel: "Application v3 evidence", fileName: `KEN_PRP_014_${item.code}.pdf`, mimeType: "application/pdf", size: 96000 + index, checksum: `sha256:ken-prp-014-${item.code.toLowerCase()}-v1`, storageLocator: `external://applications/KEN-PRP-014/${item.code}/v1`, createdAt: FIXTURE_TIME, createdBy: "PER-KEN-002" }]
    });
  }
  documents.push({
    ...envelope("DOC-KEN-D20-001", "KEN-D20-001", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-MON-014", "KEN-RES-014"] }, "SGP monitoring evidence register"),
    documentCode: "D20", title: "Attested monitoring and result evidence", language: "English", lifecyclePhases: ["P08", "P09"], ownerIds: ["KEN-MON-014", "KEN-RES-014"],
    classification: "Restricted", sensitivity: "Protected", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Conditional", retentionState: "Active",
    versions: [{ id: "DV-KEN-D20-001", versionLabel: "Attested evidence v1", fileName: "KEN_MON_RES_014_evidence.pdf", mimeType: "application/pdf", size: 124000, checksum: "sha256:ken-mon-res-014-v1", storageLocator: "external://monitoring/KEN-MON-014/D20/v1", createdAt: FIXTURE_TIME, createdBy: "PER-KEN-001" }]
  });
  const controlledLifecycleEvidence: Array<{
    code: DocumentCode; id: string; versionId: string; title: string; phases: LifecyclePhase[]; ownerIds: string[]; classification: DocumentRecord["classification"];
  }> = [
    { code: "D13", id: "DOC-KEN-D13-001", versionId: "DV-KEN-D13-001", title: "Safeguards condition and independent closure record", phases: ["P06", "P08"], ownerIds: ["UNDP-SAF-014", "KEN-GRT-014"], classification: "Confidential" },
    { code: "D16", id: "DOC-KEN-D16-001", versionId: "DV-KEN-D16-001", title: "Kenya NSC decision minutes", phases: ["P05"], ownerIds: ["KEN-DEC-2026-08"], classification: "Restricted" },
    { code: "D18", id: "DOC-KEN-D18-001", versionId: "DV-KEN-D18-001", title: "Authoritative commitment and tranche source record", phases: ["P07", "P08"], ownerIds: ["UNDP-FIN-014", "KEN-GRT-014"], classification: "Confidential" },
    { code: "D21", id: "DOC-KEN-D21-001", versionId: "DV-KEN-D21-001", title: "Finance variance disposition and control-total evidence", phases: ["P08", "P09"], ownerIds: ["UNDP-FIN-014", "KEN-GRT-014"], classification: "Restricted" },
    { code: "D22", id: "DOC-KEN-D22-001", versionId: "DV-KEN-D22-001", title: "Final technical report", phases: ["P09", "P10"], ownerIds: ["KEN-GRT-014"], classification: "Restricted" },
    { code: "D23", id: "DOC-KEN-D23-001", versionId: "DV-KEN-D23-001", title: "Final financial report and acquittal", phases: ["P09", "P10"], ownerIds: ["KEN-GRT-014"], classification: "Restricted" },
    { code: "D24", id: "DOC-KEN-D24-001", versionId: "DV-KEN-D24-001", title: "Asset and sustainability record", phases: ["P09", "P10"], ownerIds: ["KEN-GRT-014"], classification: "Restricted" }
  ];
  for (const item of controlledLifecycleEvidence) documents.push({
    ...envelope(item.id, `KEN-${item.code}-001`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: item.ownerIds }, "SGP governed lifecycle evidence register"),
    documentCode: item.code, title: item.title, language: "English", lifecyclePhases: item.phases, ownerIds: item.ownerIds,
    classification: item.classification, sensitivity: "Protected", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Excluded", retentionState: "Active",
    versions: [{ id: item.versionId, versionLabel: "Governed evidence v1", fileName: `${item.versionId}.pdf`, mimeType: "application/pdf", size: 128000, checksum: `sha256:${item.versionId.toLowerCase()}-v1`, storageLocator: `external://lifecycle/${item.ownerIds[0]}/${item.code}/v1`, createdAt: FIXTURE_TIME, createdBy: "PER-CPMT-ECA-001" }]
  });

  const templates: TemplateVersion[] = DOCUMENT_CODES.map((documentCode, index) => ({
    ...envelope(`TPL-${documentCode}-V1`, `TPL-${documentCode}`, "Active", { agencyId: "UNDP" }, "SGP grant lifecycle template library"),
    templateCode: `SGP-${documentCode}`, title: `${documentCode} governed lifecycle template`, documentCodes: [documentCode],
    lifecyclePhases: [LIFECYCLE_PHASES[Math.min(Math.floor(index / 3), LIFECYCLE_PHASES.length - 1)]], countryCodes: [], agencyIds: ["UNDP"], gefPhases: ["OP8"],
    effectiveFrom: "2026-01-01", required: index < 18, instructions: "Use the active approved template and link the completed document version to the governed host record.", documentVersionId: `TEMPLATE-VERSION-${documentCode}`
  }));

  const corrections: CorrectionRequest[] = [{
    ...envelope("COR-KEN-014", "KEN-COR-014", "Evidence verified", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP KLP"),
    workflowClass: "Protected-field correction",
    targetCollection: "workflowRecords", targetId: "KEN-GRT-014", targetVersion: 1, fieldName: "project_status", originalValue: "Active", proposedValue: "Completed",
    reason: "Final report and closure evidence were confirmed after the source extract.", severity: "High", requester: "PER-KEN-001", requesterAppointmentId: "APT-KEN-NC-001", owner: "cpmt-demo", ownerAppointmentId: "APT-CPMT-ECA-001",
    dueAt: "2026-08-06T09:00:00.000Z", escalationAt: "2026-08-07T09:00:00.000Z", escalationRecipientAppointmentIds: ["APT-CPMT-ECA-001"],
    notificationEvents: [{ type: "Assigned", at: FIXTURE_TIME, recipientAppointmentIds: ["APT-CPMT-ECA-001"], deduplicationKey: "COR-KEN-014:assigned:APT-CPMT-ECA-001" }],
    evidenceVersionIds: ["DV-KEN-CPS-002"], approvals: [], impact: ["Country programme active-grant count", "AMR 2026 eligible basket", "Portfolio exports"], reconciliation: [{ system: "Authoritative grant system", status: "Pending" }]
  }];

  const recordLinks: RecordLink[] = [{
    ...envelope("LNK-KEN-CPS", "LNK-KEN-CPS", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP KLP"),
    documentVersionId: "DV-KEN-CPS-002", hostCollection: "programmes", hostId: "PRG-KEN-OP8", purpose: "Approved strategy evidence"
  }, {
    ...envelope("LNK-KEN-ORG", "LNK-KEN-ORG", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }, "SGP KLP"),
    documentVersionId: "DV-KEN-REG-001", hostCollection: "organizations", hostId: "ORG-KEN-001", purpose: "Legal identity and eligibility evidence"
  }, {
    ...envelope("LNK-KEN-D17", "LNK-KEN-D17", "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-GRT-014"] }, "SGP KLP"),
    documentVersionId: "DV-KEN-D17-001", hostCollection: "workflowRecords", hostId: "KEN-GRT-014", purpose: "Fully signed D17 agreement and signatory authority"
  }];
  for (const item of planningEvidence) recordLinks.push({
    ...envelope(`LNK-KEN-PRP-${item.code}`, `LNK-KEN-PRP-${item.code}`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-PRP-014"] }, "SGP KLP"),
    documentVersionId: `DV-KEN-${item.code}-001`, hostCollection: "workflowRecords", hostId: "KEN-PRP-014", purpose: item.purpose
  });
  for (const [hostId, purpose] of [["KEN-MON-014", "Attested monitoring observation evidence"], ["KEN-RES-014", "Country-validated result evidence"]] as const) recordLinks.push({
    ...envelope(`LNK-KEN-D20-${hostId}`, `LNK-KEN-D20-${hostId}`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: [hostId] }, "SGP KLP"),
    documentVersionId: "DV-KEN-D20-001", hostCollection: "workflowRecords", hostId, purpose
  });
  for (const [versionId, hostId, purpose] of [
    ["DV-KEN-D16-001", "KEN-DEC-2026-08", "Attested NSC decision minutes"],
    ["DV-KEN-D18-001", "UNDP-FIN-014", "Authoritative finance source evidence"],
    ["DV-KEN-D21-001", "UNDP-FIN-014", "Variance disposition and reconciled control totals"],
    ["DV-KEN-D13-001", "UNDP-SAF-014", "Independent safeguards closure evidence"],
    ["DV-KEN-D20-001", "UNDP-SAF-014", "Safeguards action evidence"]
  ] as const) recordLinks.push({
    ...envelope(`LNK-${hostId}-${versionId}`, `LNK-${hostId}-${versionId}`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: [hostId] }, "SGP KLP"),
    documentVersionId: versionId, hostCollection: "workflowRecords", hostId, purpose
  });
  for (const [versionId, purpose] of [
    ["DV-KEN-D22-001", "Final technical closure evidence"],
    ["DV-KEN-D23-001", "Final financial, co-financing and acquittal evidence"],
    ["DV-KEN-D24-001", "Asset and sustainability closure evidence"]
  ] as const) recordLinks.push({
    ...envelope(`LNK-KEN-GRT-014-${versionId}`, `LNK-KEN-GRT-014-${versionId}`, "Active", { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP", recordIds: ["KEN-GRT-014"] }, "SGP KLP"),
    documentVersionId: versionId, hostCollection: "workflowRecords", hostId: "KEN-GRT-014", purpose
  });

  return {
    schemaVersion: 2, programmes, calls, organizations, organizationRelationships, people, appointments, delegations, committees, memberships, conflictDeclarations, reportingCycles, countryReports,
    corrections, documents, templates, recordLinks, organizationMergeManifests: [], auditEvents: [], idempotency: {}
  };
}

export function authorizationContext(role: Role): AuthorizationContext {
  const common = { role, userId: `demo-${role}`, agencyIds: ["UNDP"], recordIds: [] as string[] };
  if (role === "programme-assistant") return { ...common, personId: "PER-KEN-002", appointmentIds: ["APT-KEN-PA-001"], countryCodes: ["KEN"], programmeIds: ["PRG-KEN-OP8"], purpose: "workspace" };
  if (role === "national-coordinator") return { ...common, personId: "PER-KEN-001", appointmentIds: ["APT-KEN-NC-001"], countryCodes: ["KEN"], programmeIds: ["PRG-KEN-OP8"], purpose: "workspace" };
  if (role === "reviewer") return { ...common, personId: "PER-KEN-004", appointmentIds: ["APT-KEN-TAG-004"], countryCodes: ["KEN"], programmeIds: ["PRG-KEN-OP8"], recordIds: ["KEN-REV-014", "KEN-PRP-014", "ORG-KEN-001", "PER-KEN-003", "PER-KEN-004", "DOC-KEN-REG", "LNK-KEN-ORG"], purpose: "review" };
  if (role === "nsc") return { ...common, personId: "PER-KEN-004", appointmentIds: ["APT-KEN-NSC-004"], countryCodes: ["KEN"], programmeIds: ["PRG-KEN-OP8"], recordIds: ["COM-KEN-NSC", "KEN-DEC-2026-08", "AMR-KEN-2026"], purpose: "committee" };
  if (role === "cpmt") return { ...common, personId: "PER-CPMT-ECA-001", appointmentIds: ["APT-CPMT-ECA-001"], countryCodes: ["KEN", "GEO"], programmeIds: ["PRG-KEN-OP8", "PRG-GEO-OP8"], recordIds: ["PER-CPMT-ECA-001", "AMR-KEN-2026", "AMR-GEO-2026"], purpose: "workspace" };
  if (role === "platform-admin") return { ...common, agencyIds: ["*"], appointmentIds: [], countryCodes: ["*"], programmeIds: ["*"], purpose: "administration" };
  return { ...common, agencyIds: [], appointmentIds: [], countryCodes: [], programmeIds: [], purpose: "workspace" };
}

/**
 * Resolve operational access from the authoritative people/appointment records.
 * The role-only context above is retained for route presentation, but data access
 * and mutations must use this state-aware context so expiry or revocation takes
 * effect without changing application code or a user's nominal account role.
 */
export function authorizationContextForState(state: OperationalState, role: Role, at = new Date().toISOString()): AuthorizationContext {
  const userId = `demo-${role}`;
  const purpose = ROLE_PURPOSE[role] || "workspace";
  if (role === "platform-admin") return { role, userId, appointmentIds: [], agencyIds: ["*"], countryCodes: ["*"], programmeIds: ["*"], recordIds: [], purpose };
  if (role === "public") return { role, userId, appointmentIds: [], agencyIds: [], countryCodes: [], programmeIds: [], recordIds: [], purpose };

  const person = state.people.find((item) => item.linkedUserId === userId || item.linkedUserIds?.includes(userId));
  const allowedCodes = ROLE_APPOINTMENT_CODES[role] || [];
  const appointments = person ? state.appointments.filter((item) => (
    item.personId === person.id
    && item.approved
    && item.status === "Active"
    && allowedCodes.includes(item.roleCode)
    && effectiveOn(item.startDate, item.endDate, at)
  )) : [];
  const delegations = person ? state.delegations.filter((item) => {
    const sourceAppointment = state.appointments.find((appointment) => appointment.id === item.delegatingAppointmentId);
    return item.delegatePersonId === person.id
      && item.delegateRole === role
      && item.status === "Active"
      && !item.revokedAt
      && effectiveOn(item.startDate, item.endDate, at)
      && Boolean(sourceAppointment?.approved && sourceAppointment.status === "Active" && effectiveOn(sourceAppointment.startDate, sourceAppointment.endDate, at))
      && item.authority.every((authority) => sourceAppointment?.authority.includes(authority));
  }) : [];
  const authorityScopes = [...appointments, ...delegations];
  const deniedRecordIds = person ? state.conflictDeclarations.filter((declaration) => (
    declaration.personId === person.id && declaration.status === "Active" && declaration.declaration === "Recused"
    && declaration.declaredAt <= at && !declaration.resolvedAt
  )).map((declaration) => declaration.decisionRecordId) : [];
  const grantedRecordIds = [...new Set(authorityScopes.flatMap((item) => item.scope.recordIds || []))].filter((recordId) => !deniedRecordIds.includes(recordId));
  return {
    role,
    userId,
    personId: person?.id,
    appointmentIds: appointments.map((item) => item.id),
    delegationIds: delegations.map((item) => item.id),
    authority: [...new Set([...appointments.flatMap((item) => item.authority), ...delegations.flatMap((item) => item.authority)])],
    agencyIds: [...new Set(authorityScopes.map((item) => item.scope.agencyId).filter((value): value is string => Boolean(value)))],
    countryCodes: [...new Set(authorityScopes.map((item) => item.scope.countryCode).filter((value): value is string => Boolean(value)))],
    programmeIds: [...new Set(authorityScopes.map((item) => item.scope.programmeId).filter((value): value is string => Boolean(value)))],
    recordIds: grantedRecordIds,
    deniedRecordIds,
    purpose
  };
}

export function hasEffectiveAppointment(context: AuthorizationContext) {
  return context.role === "platform-admin" || context.appointmentIds.length > 0 || Boolean(context.delegationIds?.length);
}

export function scopeAllows(context: AuthorizationContext, record: { id: string; scope: RecordScope }) {
  if (context.role === "public") return false;
  if (context.deniedRecordIds?.includes(record.id) || record.scope.recordIds?.some((id) => context.deniedRecordIds?.includes(id))) return false;
  if (context.countryCodes.includes("*") || context.programmeIds.includes("*") || context.agencyIds.includes("*")) return true;
  if (context.appointmentIds.includes(record.id)) return true;
  if (context.recordIds.includes(record.id)) return true;
  if (record.scope.programmeId && context.recordIds.includes(record.scope.programmeId)) return true;
  if (record.scope.recordIds?.some((id) => context.recordIds.includes(id))) return true;
  if (context.purpose === "review") return false;
  if (record.scope.programmeId && context.programmeIds.includes(record.scope.programmeId)) return true;
  if (record.scope.countryCode && context.countryCodes.includes(record.scope.countryCode)) return true;
  if (record.scope.agencyId && context.agencyIds.includes(record.scope.agencyId) && context.purpose === "administration") return true;
  return false;
}

export function canReadCollection(role: Role, collection: RecordCollection) {
  if (role === "public") return false;
  if (role === "reviewer") return ["calls", "organizations", "organizationRelationships", "people", "appointments", "delegations", "conflictDeclarations", "documents", "recordLinks", "auditEvents"].includes(collection);
  if (role === "nsc") return ["programmes", "calls", "people", "appointments", "delegations", "committees", "memberships", "conflictDeclarations", "countryReports", "documents", "recordLinks", "auditEvents"].includes(collection);
  return true;
}

export function canMutateCollection(role: Role, collection: RecordCollection, action: "create" | "update" | "transition" | "merge" = "update") {
  if (collection === "conflictDeclarations" && action === "create") return ["reviewer", "nsc", "national-coordinator", "platform-admin"].includes(role);
  if (collection === "conflictDeclarations") return ["national-coordinator", "platform-admin"].includes(role);
  if (role === "public" || role === "reviewer" || role === "nsc") return false;
  if (collection === "reportingCycles" || collection === "templates") return role === "platform-admin";
  if (collection === "auditEvents") return false;
  if (action === "merge") return role === "platform-admin";
  if (collection === "corrections" && action === "create") return ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"].includes(role);
  if (collection === "countryReports") {
    if (action === "create" || action === "update") return role === "national-coordinator";
    if (action === "transition") return ["programme-assistant", "national-coordinator", "cpmt"].includes(role);
  }
  if (collection === "programmes" && action === "create") return ["national-coordinator", "platform-admin"].includes(role);
  if (collection === "appointments" && action === "create") return ["programme-assistant", "national-coordinator"].includes(role);
  if (["appointments", "memberships", "delegations"].includes(collection) && action === "update") return false;
  if (["documents", "recordLinks"].includes(collection)) return ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"].includes(role);
  if (["organizations", "organizationRelationships", "people", "appointments", "delegations", "committees", "memberships"].includes(collection)) {
    return ["programme-assistant", "national-coordinator", "platform-admin"].includes(role);
  }
  if (["calls", "programmes"].includes(collection)) {
    return ["programme-assistant", "national-coordinator", "cpmt", "platform-admin"].includes(role);
  }
  return ["national-coordinator", "cpmt", "platform-admin"].includes(role);
}

/**
 * Security-sensitive records always enter a governed initial state. Callers may
 * suggest content, but never an already-approved or terminal workflow state.
 * The same contract is shared by the backend and browser-side policy tests.
 */
export function governedOperationalCreateStatus(role: Role, collection: RecordCollection) {
  if (collection === "calls") return "Draft";
  if (collection === "organizations") return "Prospect";
  if (collection === "organizationRelationships") return "Active";
  if (collection === "people") return "Active";
  if (collection === "appointments") return "Pending approval";
  if (collection === "delegations") return "Active";
  if (collection === "committees") return role === "programme-assistant" ? "Draft" : "Active";
  if (collection === "conflictDeclarations") return "Active";
  if (collection === "countryReports") return "Projects selected";
  if (collection === "reportingCycles") return "Draft";
  if (collection === "programmes") return "Preparing strategy";
  if (collection === "memberships") return role === "programme-assistant" ? "Draft" : "Active";
  // "Requested" is the existing correction state for a submitted request.
  if (collection === "corrections") return "Requested";
  if (collection === "templates") return "Draft";
  if (collection === "recordLinks") return "Active";
  return undefined;
}

export function canPerformMembershipAction(role: Role, status: string, action: "activate" | "revoke") {
  if (action === "activate") return status === "Draft" && ["national-coordinator", "platform-admin"].includes(role);
  if (role === "programme-assistant") return status === "Draft";
  return ["national-coordinator", "platform-admin"].includes(role) && ["Draft", "Active"].includes(status);
}

export function committeeMaintenanceIssues(role: Role, currentStatus: string, patch: Record<string, unknown>) {
  if (role === "programme-assistant") {
    if (patch.status !== undefined) return ["Programme Assistants cannot change committee lifecycle status."];
    if (currentStatus !== "Draft") return ["Programme Assistants may maintain committee details only while the committee is Draft."];
    return [];
  }
  if (!["national-coordinator", "platform-admin"].includes(role)) return ["The active role cannot maintain committee records."];
  const nextStatus = typeof patch.status === "string" ? patch.status : currentStatus;
  if (nextStatus === currentStatus) return [];
  const allowed: Record<string, string[]> = {
    Draft: ["Active"],
    Active: ["Inactive", "Superseded"]
  };
  return allowed[currentStatus]?.includes(nextStatus)
    ? []
    : [`Committee status cannot change from ${currentStatus} to ${nextStatus}.`];
}

export function canTransitionOperationalRecord(
  role: Role,
  collection: "reportingCycles" | "countryReports" | "corrections",
  from: string,
  to: string,
  requester?: string,
  contextValue?: AuthorizationContext
) {
  if (!allowedTransition(collection, from, to)) return false;
  const context = contextValue || authorizationContext(role);
  if (role !== "platform-admin" && !hasEffectiveAppointment(context)) return false;
  if (collection === "reportingCycles") return role === "platform-admin";
  if (collection === "countryReports") {
    // Aggregated is created only by snapshot freeze; preparation re-entry is
    // created by a governed edit/adjustment or administrative supersession.
    if (to === "Aggregated" || to === "Projects selected" || to === "Superseded") return false;
    if (to === "Country endorsed") return role === "national-coordinator"
      || (role === "programme-assistant" && Boolean(context.authority?.includes("report.endorse")));
    if (to === "CPMT validated" || to === "Returned" || to === "Locked") return role === "cpmt";
    return false;
  }
  if (to === "Withdrawn") return Boolean(requester && (requester === context.personId || requester === context.userId));
  if (["Triaged", "Evidence required", "Evidence verified"].includes(to)) return ["cpmt", "platform-admin"].includes(role);
  if (to === "Authorized") {
    return ["cpmt", "platform-admin"].includes(role) && requester !== context.personId && requester !== context.userId;
  }
  if (to === "Rejected") return ["cpmt", "platform-admin"].includes(role) && requester !== context.personId && requester !== context.userId;
  if (["Applied", "Recalculation pending", "Reconciled"].includes(to)) {
    return role === "platform-admin" && requester !== context.personId && requester !== context.userId;
  }
  return false;
}

export const COUNTRY_REPORT_PREPARATION_FIELDS = ["narratives", "representativeExamples", "representativeExampleDetails"] as const;

export function countryReportPreparationMutationIssues(
  role: Role,
  report: Pick<CountryReport, "status">,
  patch: Record<string, unknown>,
  contextValue?: AuthorizationContext
) {
  const fields = Object.keys(patch).filter((field) => (COUNTRY_REPORT_PREPARATION_FIELDS as readonly string[]).includes(field));
  if (!fields.length) return [];
  const context = contextValue || authorizationContext(role);
  if (role !== "national-coordinator" || !hasEffectiveAppointment(context)) {
    return ["Only the active National Coordinator appointment may prepare AMR narratives and representative examples."];
  }
  return ["Projects selected", "Aggregated", "Returned"].includes(report.status)
    ? []
    : [`AMR preparation content is immutable while the report is ${report.status}.`];
}

export function canAdjustCountryReport(role: Role, status: string, contextValue?: AuthorizationContext) {
  const context = contextValue || authorizationContext(role);
  return role === "national-coordinator" && hasEffectiveAppointment(context)
    && ["Projects selected", "Aggregated", "Returned"].includes(status);
}

export function canFreezeCountryReport(role: Role, status: string, contextValue?: AuthorizationContext) {
  const context = contextValue || authorizationContext(role);
  return role === "national-coordinator" && hasEffectiveAppointment(context)
    && ["Projects selected", "Returned"].includes(status);
}

export function operationalSnapshotForRole(state: OperationalState, role: Role, additionalRecordIds: string[] = []): OperationalState {
  const baseContext = authorizationContextForState(state, role);
  const context = additionalRecordIds.length ? {
    ...baseContext,
    recordIds: [...new Set([...baseContext.recordIds, ...additionalRecordIds])]
  } : baseContext;
  const filter = <T extends { id: string; scope: RecordScope }>(collection: RecordCollection, records: T[]) => (
    canReadCollection(role, collection) ? records.filter((record) => scopeAllows(context, record)) : []
  );
  const reviewerAuthorityEvidenceVersionIds = new Set(role === "reviewer" ? [
    ...state.appointments
      .filter((appointment) => context.appointmentIds.includes(appointment.id))
      .map((appointment) => appointment.evidenceVersionId),
    ...state.conflictDeclarations
      .filter((declaration) => declaration.personId === context.personId
        && (context.recordIds.includes(declaration.decisionRecordId)
          || Boolean(declaration.appointmentId && context.appointmentIds.includes(declaration.appointmentId))))
      .map((declaration) => declaration.evidenceVersionId)
  ].filter((value): value is string => Boolean(value)) : []);
  const programmes = filter("programmes", state.programmes);
  const programmeIds = new Set(programmes.map((item) => item.id));
  const committees = filter("committees", state.committees);
  const reportingCycles = canReadCollection(role, "reportingCycles") ? state.reportingCycles.filter((cycle) => (
    scopeAllows(context, cycle) || cycle.programmeIds.some((programmeId) => context.programmeIds.includes(programmeId))
    || state.countryReports.some((report) => report.cycleId === cycle.id && context.recordIds.includes(report.id))
  )) : [];
  const organizations = filter("organizations", state.organizations);
  const people = filter("people", state.people).filter((person) => {
    if (!['reviewer', 'nsc'].includes(role)) return true;
    return context.personId === person.id || context.recordIds.includes(person.id) || person.affiliations.some((item) => organizations.some((organization) => organization.id === item.organizationId));
  }).map((person) => {
    const contactAllowed = role === "platform-admin" || context.personId === person.id
      || (person.contactVisibility === "Assignment" && context.recordIds.includes(person.id))
      || (person.contactVisibility === "Country programme" && Boolean(person.scope.programmeId && context.programmeIds.includes(person.scope.programmeId)));
    return contactAllowed ? person : { ...person, email: undefined, phone: undefined };
  });
  const documents = (canReadCollection(role, "documents") ? state.documents.filter((document) => (
    scopeAllows(context, document)
    || document.versions.some((version) => reviewerAuthorityEvidenceVersionIds.has(version.id))
  )) : []).filter((document) => {
    if (document.classification === "Confidential" && !["cpmt", "platform-admin"].includes(role)) return false;
    const protectedByRecusal = state.recordLinks.some((link) => context.deniedRecordIds?.includes(link.hostId) && document.versions.some((version) => version.id === link.documentVersionId));
    return !protectedByRecusal;
  });
  return {
    schemaVersion: 2,
    programmes,
    calls: filter("calls", state.calls),
    organizations,
    organizationRelationships: filter("organizationRelationships", state.organizationRelationships).filter((relationship) => (
      organizations.some((item) => item.id === relationship.organizationId)
      && organizations.some((item) => item.id === relationship.relatedOrganizationId)
    )),
    people,
    appointments: filter("appointments", state.appointments).filter((item) => people.some((person) => person.id === item.personId) || context.appointmentIds.includes(item.id)),
    delegations: filter("delegations", state.delegations).filter((item) => people.some((person) => person.id === item.delegatePersonId) || context.delegationIds?.includes(item.id)),
    committees,
    memberships: filter("memberships", state.memberships).filter((item) => people.some((person) => person.id === item.personId) || programmeIds.has(item.scope.programmeId || "")),
    conflictDeclarations: filter("conflictDeclarations", state.conflictDeclarations).filter((item) => role === "nsc"
      ? context.recordIds.includes(item.decisionRecordId)
      : people.some((person) => person.id === item.personId) || context.recordIds.includes(item.decisionRecordId)),
    reportingCycles,
    countryReports: filter("countryReports", state.countryReports),
    corrections: filter("corrections", state.corrections),
    documents,
    templates: canReadCollection(role, "templates") ? state.templates.filter((template) => (
      scopeAllows(context, template) || Boolean(template.scope.agencyId && context.agencyIds.includes(template.scope.agencyId))
    )) : [],
    recordLinks: filter("recordLinks", state.recordLinks).filter((link) => documents.some((document) => document.versions.some((version) => version.id === link.documentVersionId))),
    organizationMergeManifests: role === "platform-admin" ? state.organizationMergeManifests : [],
    auditEvents: canReadCollection(role, "auditEvents") ? state.auditEvents.filter((event) => scopeAllows(context, { id: event.targetId, scope: event.scope })) : [],
    idempotency: {}
  };
}

export function normalizedName(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function organizationDuplicateCandidates(organizations: Organization[]) {
  return organizations.flatMap((left, index) => organizations.slice(index + 1).flatMap((right) => {
    const reasons: string[] = [];
    const leftNames = [left.legalName, left.displayName, ...left.aliases].map(normalizedName);
    const rightNames = [right.legalName, right.displayName, ...right.aliases].map(normalizedName);
    if (left.registrationId && right.registrationId && normalizedName(left.registrationId) === normalizedName(right.registrationId)) reasons.push("same registration identifier");
    if (leftNames.some((name) => rightNames.some((other) => name === other || (name.length > 8 && (name.includes(other) || other.includes(name)))))) reasons.push("similar canonical or alias name");
    if (left.addresses.some((address) => right.addresses.some((other) => normalizedName(`${address.line1} ${address.locality}`) === normalizedName(`${other.line1} ${other.locality}`)))) reasons.push("same structured address");
    if (left.contactLinks.some((contact) => right.contactLinks.some((other) => contact.personId === other.personId))) reasons.push("same effective named contact");
    if (left.generalEmail && right.generalEmail && left.generalEmail.split("@")[1] === right.generalEmail.split("@")[1]) reasons.push("shared email domain");
    if (!reasons.length) return [];
    return [{ id: `${left.id}::${right.id}`, organizationIds: [left.id, right.id] as [string, string], reasons }];
  }));
}

export function organizationQuality(state: OperationalState, organizationId: string, at = new Date().toISOString()) {
  const organization = state.organizations.find((item) => item.id === organizationId);
  if (!organization) return [];
  const issues: Array<{ id: string; label: string; severity: "Warning" | "Error"; href: string }> = [];
  const href = `/workspace/organizations/${organization.id}`;
  if (!organization.legalName.trim() || !organization.registrationCountry || !organization.registrationId) issues.push({ id: "identity", label: "Legal identity is incomplete", severity: "Error", href: `${href}?tab=identity` });
  if (organizationDuplicateCandidates(state.organizations).some((candidate) => candidate.organizationIds.includes(organization.id))) issues.push({ id: "duplicate", label: "Possible duplicate requires disposition", severity: "Error", href: `${href}?tab=quality` });
  const latestEligibility = organization.eligibility.at(-1);
  if (!latestEligibility || latestEligibility.status === "Expired" || Boolean(latestEligibility.expiresAt && latestEligibility.expiresAt < at.slice(0, 10))) issues.push({ id: "eligibility", label: "Eligibility is missing or expired", severity: "Warning", href: `${href}?tab=eligibility` });
  if (organization.contactLinks.some((contact) => !state.people.some((person) => person.id === contact.personId))) issues.push({ id: "contacts", label: "Named contact link is orphaned", severity: "Error", href: `${href}?tab=contacts` });
  const inconsistentRelationship = state.organizationRelationships.some((relationship) => {
    if (relationship.organizationId !== organization.id && relationship.relatedOrganizationId !== organization.id) return false;
    const relatedId = relationship.organizationId === organization.id ? relationship.relatedOrganizationId : relationship.organizationId;
    const related = state.organizations.find((item) => item.id === relatedId);
    return Boolean(related && related.registrationCountry !== organization.registrationCountry && relationship.role === "Direct grantee");
  });
  if (inconsistentRelationship) issues.push({ id: "country-relationship", label: "Country relationship is inconsistent", severity: "Warning", href: `${href}?tab=relationships` });
  return issues;
}

export function repointOrganizationRelationships(relationships: OrganizationRelationship[], survivorId: string, duplicateId: string, at: string, actor: string) {
  return relationships.map((relationship) => {
    if (relationship.organizationId !== duplicateId && relationship.relatedOrganizationId !== duplicateId) return relationship;
    return {
      ...relationship,
      organizationId: relationship.organizationId === duplicateId ? survivorId : relationship.organizationId,
      relatedOrganizationId: relationship.relatedOrganizationId === duplicateId ? survivorId : relationship.relatedOrganizationId,
      version: relationship.version + 1,
      updatedAt: at,
      updatedBy: actor
    };
  }).filter((relationship) => relationship.organizationId !== relationship.relatedOrganizationId);
}

export function effectiveOn(startDate: string, endDate: string | undefined, at: string) {
  const value = at.slice(0, 10);
  return startDate <= value && (!endDate || endDate >= value);
}

export function countryReportNotificationRecipients(state: OperationalState, report: CountryReport, audience: "country" | "validation", at: string) {
  const appointments = state.appointments.filter((appointment) => (
    appointment.status === "Active" && appointment.approved && effectiveOn(appointment.startDate, appointment.endDate, at)
    && (appointment.scope.programmeId === report.programmeId || appointment.scope.recordIds?.includes(report.id))
    && (audience === "validation" ? appointment.roleCode === "CPMT" || appointment.authority.includes("report.validate") : ["NC", "PA"].includes(appointment.roleCode))
  ));
  const delegations = state.delegations.filter((delegation) => {
    const source = state.appointments.find((appointment) => appointment.id === delegation.delegatingAppointmentId);
    return delegation.status === "Active" && !delegation.revokedAt && effectiveOn(delegation.startDate, delegation.endDate, at)
      && Boolean(source && source.status === "Active" && source.approved && effectiveOn(source.startDate, source.endDate, at))
      && (delegation.scope.programmeId === report.programmeId || delegation.scope.recordIds?.includes(report.id))
      && (audience === "validation" ? delegation.authority.includes("report.validate") : delegation.authority.some((authority) => ["report.endorse", "report.prepare"].includes(authority)));
  });
  return {
    appointmentIds: [...new Set(appointments.map((appointment) => appointment.id))],
    delegationIds: delegations.map((delegation) => delegation.id),
    personIds: [...new Set([...appointments.map((appointment) => appointment.personId), ...delegations.map((delegation) => delegation.delegatePersonId)])]
  };
}

export function countryReportDueNotification(state: OperationalState, reportId: string, at: string) {
  const report = state.countryReports.find((item) => item.id === reportId);
  if (!report || ["Locked", "Superseded"].includes(report.status)) return null;
  const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
  const programme = state.programmes.find((item) => item.id === report.programmeId);
  if (!cycle || !programme) return null;
  const override = cycle.overrides.find((item) => item.countryCode === programme.countryCode && item.expiresAt >= at.slice(0, 10));
  const dueAt = override?.endorsementDueAt || cycle.endorsementDueAt || cycle.countryDueAt;
  const daysRemaining = Math.ceil((new Date(dueAt).getTime() - new Date(at).getTime()) / 86_400_000);
  if (!cycle.reminderOffsetsDays.includes(daysRemaining)) return null;
  const deduplicationKey = `${cycle.id}:${report.id}:due:${dueAt}:${daysRemaining}`;
  if (report.events.some((event) => event.deduplicationKey === deduplicationKey)) return null;
  const recipients = countryReportNotificationRecipients(state, report, "country", at);
  if (!recipients.appointmentIds.length && !recipients.delegationIds.length) return null;
  return {
    id: `EVT-${report.id}-${daysRemaining}`,
    type: "Due approaching" as const,
    at,
    recipientAppointmentIds: recipients.appointmentIds,
    recipientDelegationIds: recipients.delegationIds,
    recipientPersonIds: recipients.personIds,
    deduplicationKey
  };
}

export function programmePeriodsOverlap(left: Pick<CountryProgramme, "countryCode" | "agencyId" | "effectiveFrom" | "effectiveTo" | "status">, right: Pick<CountryProgramme, "countryCode" | "agencyId" | "effectiveFrom" | "effectiveTo" | "status">) {
  if (left.countryCode !== right.countryCode || left.agencyId !== right.agencyId) return false;
  if (["Closed", "Superseded"].includes(left.status) || ["Closed", "Superseded"].includes(right.status)) return false;
  const leftEnd = left.effectiveTo || "9999-12-31";
  const rightEnd = right.effectiveTo || "9999-12-31";
  return left.effectiveFrom <= rightEnd && right.effectiveFrom <= leftEnd;
}

export function committeeQuorum(state: OperationalState, committeeId: string, at: string, recusedPersonIds: string[] = [], decisionRecordId?: string) {
  const committee = state.committees.find((item) => item.id === committeeId);
  if (!committee) return { met: false, numerator: 0, denominator: 0, minimum: 0, exclusions: ["Committee not found"], ruleVersion: "unknown" };
  const latestDeclarations = decisionRecordId ? state.conflictDeclarations.filter((item) => (
    item.committeeId === committeeId && item.decisionRecordId === decisionRecordId && item.status === "Active"
  )).sort((left, right) => left.declaredAt.localeCompare(right.declaredAt)).reduce<Map<string, ConflictDeclaration>>((latest, item) => latest.set(item.personId, item), new Map()) : new Map<string, ConflictDeclaration>();
  const persistedRecusals = [...latestDeclarations.values()].filter((item) => item.declaration === "Recused").map((item) => item.personId);
  const allRecusals = [...new Set([...recusedPersonIds, ...persistedRecusals])];
  const active = state.memberships.filter((item) => item.committeeId === committeeId && item.status === "Active" && item.voting && effectiveOn(item.startDate, item.endDate, at));
  const eligible = active.filter((item) => !allRecusals.includes(item.personId));
  return {
    met: eligible.length >= committee.quorumRule.minimum,
    numerator: eligible.length,
    denominator: active.length,
    minimum: committee.quorumRule.minimum,
    exclusions: active.filter((item) => allRecusals.includes(item.personId)).map((item) => item.personId),
    ruleVersion: committee.quorumRule.version
  };
}

export function governanceTermIssues(state: OperationalState, programmeId: string, at = new Date().toISOString(), windowDays = 90) {
  const threshold = new Date(at); threshold.setUTCDate(threshold.getUTCDate() + windowDays);
  const thresholdDay = threshold.toISOString().slice(0, 10);
  const appointments = state.appointments.filter((item) => item.scope.programmeId === programmeId && item.status === "Active");
  const memberships = state.memberships.filter((item) => item.scope.programmeId === programmeId && item.status === "Active");
  const issues: Array<{ id: string; label: string; href: string }> = [];
  for (const appointment of appointments) {
    if (!appointment.evidenceVersionId) issues.push({ id: `appointment-evidence-${appointment.id}`, label: `${appointment.roleCode} appointment lacks governed evidence`, href: `/workspace/people/${appointment.personId}?tab=appointments` });
    if (appointment.endDate && appointment.endDate <= thresholdDay) issues.push({ id: `appointment-expiry-${appointment.id}`, label: `${appointment.roleCode} appointment expires by ${appointment.endDate}`, href: `/workspace/people/${appointment.personId}?tab=appointments` });
    if (appointments.some((other) => other.id !== appointment.id && other.roleCode === appointment.roleCode && other.personId !== appointment.personId && other.startDate <= (appointment.endDate || "9999-12-31") && appointment.startDate <= (other.endDate || "9999-12-31"))) issues.push({ id: `appointment-overlap-${appointment.roleCode}`, label: `${appointment.roleCode} appointments overlap`, href: "/workspace/people?filter=appointments" });
  }
  for (const membership of memberships) {
    if (!membership.evidenceVersionId) issues.push({ id: `membership-evidence-${membership.id}`, label: `${membership.seat} membership lacks governed evidence`, href: `/workspace/committees/${membership.committeeId}?tab=terms` });
    if (membership.endDate && membership.endDate <= thresholdDay) issues.push({ id: `membership-expiry-${membership.id}`, label: `${membership.seat} membership expires by ${membership.endDate}`, href: `/workspace/committees/${membership.committeeId}?tab=terms` });
  }
  return [...new Map(issues.map((issue) => [issue.id, issue])).values()];
}

export function programmeQuality(state: OperationalState, programmeId: string, at = new Date().toISOString()) {
  const programme = state.programmes.find((item) => item.id === programmeId);
  if (!programme) return [];
  const activeAppointments = state.appointments.filter((item) => item.scope.programmeId === programmeId && item.status === "Active" && item.approved && effectiveOn(item.startDate, item.endDate, at));
  const issues: Array<{ id: string; severity: "warning" | "critical"; label: string; href: string }> = [];
  if (programme.strategy.status !== "Approved") issues.push({ id: "strategy", severity: "critical", label: "Approved strategy required", href: `/workspace/programmes/${programmeId}?tab=strategy` });
  if (!activeAppointments.some((item) => item.roleCode === "NC")) issues.push({ id: "nc", severity: "critical", label: "Active National Coordinator missing", href: "/workspace/people?filter=appointments" });
  if (!activeAppointments.some((item) => item.roleCode === "PA")) issues.push({ id: "pa", severity: "warning", label: "Active Programme Assistant missing", href: "/workspace/people?filter=appointments" });
  const activeCommitteeIds = state.committees.filter((item) => item.programmeId === programmeId && item.status === "Active").map((item) => item.id);
  if (!activeCommitteeIds.length) issues.push({ id: "committee", severity: "critical", label: "Active country governance committee missing", href: "/workspace/committees" });
  else if (!state.memberships.some((item) => activeCommitteeIds.includes(item.committeeId) && item.status === "Active" && effectiveOn(item.startDate, item.endDate, at))) {
    issues.push({ id: "committee-membership", severity: "critical", label: "Active country governance committee membership missing", href: "/workspace/committees" });
  }
  issues.push(...governanceTermIssues(state, programmeId, at).map((issue) => ({ ...issue, severity: "warning" as const })));
  const sourceAgeDays = Math.floor((new Date(at).getTime() - new Date(programme.source.observedAt).getTime()) / 86400000);
  if (sourceAgeDays > 365) issues.push({ id: "freshness", severity: "warning", label: `Programme source has not been reconciled for ${sourceAgeDays} days`, href: `/workspace/programmes/${programmeId}?tab=history` });
  const overdueReports = state.countryReports.filter((report) => {
    const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
    return report.programmeId === programmeId && Boolean(cycle && cycle.endorsementDueAt < at && !["Country endorsed", "CPMT validated", "Locked", "Superseded"].includes(report.status));
  });
  if (overdueReports.length) issues.push({ id: "overdue-reporting", severity: "critical", label: `${overdueReports.length} country report${overdueReports.length === 1 ? " is" : "s are"} overdue for endorsement`, href: "/workspace/amr" });
  const unresolvedCorrections = state.corrections.filter((item) => item.scope.programmeId === programmeId && !["Reconciled", "Rejected", "Withdrawn"].includes(item.status));
  if (unresolvedCorrections.length) issues.push({ id: "corrections", severity: "warning", label: `${unresolvedCorrections.length} unresolved correction${unresolvedCorrections.length === 1 ? "" : "s"}`, href: "/workspace/corrections" });
  return issues;
}

export function programmeReadiness(state: OperationalState, programmeId: string, at = new Date().toISOString()) {
  const programme = state.programmes.find((item) => item.id === programmeId);
  const issues = programmeQuality(state, programmeId, at);
  const hasActiveTemplate = state.templates.some((item) => item.status === "Active" && effectiveOn(item.effectiveFrom, item.effectiveTo, at));
  const blockers = [...issues.filter((item) => item.severity === "critical").map((item) => item.label)];
  if (!programme || programme.status !== "Active") blockers.push("Country programme must be active");
  if (!hasActiveTemplate) blockers.push("Active template set is unresolved");
  return { ready: blockers.length === 0, blockers };
}

export type CountryReportCoverageIssue = {
  code: "missing-cycle" | "missing-programme" | "missing-project" | "missing-report" | "unvalidated-result" | "unsupported-value" | "material-correction" | "missing-cofinancing" | "inconsistent-status";
  severity: "warning" | "blocking";
  projectId?: string;
  fieldName?: string;
  message: string;
  href: string;
};

export function countryReportCoverageIssues(state: OperationalState, report: CountryReport): CountryReportCoverageIssue[] {
  const issues: CountryReportCoverageIssue[] = [];
  const cycle = state.reportingCycles.find((item) => item.id === report.cycleId);
  const programme = state.programmes.find((item) => item.id === report.programmeId);
  if (!cycle) issues.push({ code: "missing-cycle", severity: "blocking", fieldName: "cycleId", message: "The reporting-cycle configuration cannot be resolved.", href: `/platform-admin/reporting-cycles/${report.cycleId}` });
  if (!programme) issues.push({ code: "missing-programme", severity: "blocking", fieldName: "programmeId", message: "The country programme cannot be resolved.", href: `/workspace/programmes/${report.programmeId}` });
  const sources = new Map(report.sourceProjects.map((source) => [source.projectId, source]));
  for (const projectId of report.candidateEvaluation.candidateProjectIds) {
    const source = sources.get(projectId);
    if (!source) {
      issues.push({ code: "missing-project", severity: "blocking", projectId, message: `${projectId} is an eligible candidate but has no source entry.`, href: `/workspace/grants/${projectId}` });
      continue;
    }
    if (!source.resultRecordId) issues.push({ code: "missing-report", severity: "blocking", projectId, fieldName: "resultRecordId", message: `${projectId} has no linked project result report.`, href: `/workspace/results?grant=${encodeURIComponent(projectId)}` });
    if (source.eligible && !source.validated) issues.push({ code: "unvalidated-result", severity: "blocking", projectId, fieldName: "validated", message: `${source.resultRecordId || projectId} is not country validated.`, href: `/workspace/results/${source.resultRecordId || projectId}?field=validated` });
    if (source.eligible && (!source.sourceChecksum || !source.evidenceVersionIds.length || !Number.isFinite(source.value))) issues.push({ code: "unsupported-value", severity: "blocking", projectId, fieldName: "evidenceVersionIds", message: `${source.resultRecordId || projectId} has an unsupported indicator value or missing governed evidence.`, href: `/workspace/results/${source.resultRecordId || projectId}?field=evidenceVersionId` });
    if (source.eligible && (!Number.isFinite(source.cofinancingActual) || source.cofinancingActual < 0)) issues.push({ code: "missing-cofinancing", severity: "blocking", projectId, fieldName: "cofinancingActual", message: `${source.resultRecordId || projectId} has no valid co-financing actual.`, href: `/workspace/results/${source.resultRecordId || projectId}?field=cofinancingActual` });
  }
  for (const correction of state.corrections.filter((item) => (
    !["Reconciled", "Rejected", "Withdrawn"].includes(item.status)
    && (item.targetId === report.id || item.scope.programmeId === report.programmeId)
    && item.impact.some((impact) => /AMR|report|indicator|co-financ/i.test(impact))
  ))) issues.push({ code: "material-correction", severity: correction.severity === "High" ? "blocking" : "warning", fieldName: correction.fieldName, message: `${correction.code} has unresolved downstream reporting impact.`, href: `/workspace/corrections/${correction.id}` });
  if (report.snapshot && ["Projects selected", "Returned"].includes(report.status)) issues.push({ code: "inconsistent-status", severity: "blocking", fieldName: "status", message: "The report status is inconsistent with its frozen aggregation snapshot.", href: `/workspace/amr/${report.id}?tab=history` });
  return issues;
}

export function reportingCycleAssignmentReadiness(state: OperationalState, cycle: ReportingCycle, at = new Date().toISOString()) {
  const activeExceptions = cycle.assignmentExceptions.filter((item) => item.expiresAt >= at.slice(0, 10));
  const globalValidators = state.appointments.filter((item) => item.roleCode === "CPMT" && item.status === "Active" && item.approved && item.scope.agencyId === cycle.agencyId && effectiveOn(item.startDate, item.endDate, at));
  const countries = cycle.scopeCountries.map((countryCode) => {
    const programme = state.programmes.find((item) => item.countryCode === countryCode && cycle.programmeIds.includes(item.id) && item.status === "Active");
    const appointments = programme ? state.appointments.filter((item) => item.scope.programmeId === programme.id && item.status === "Active" && item.approved && effectiveOn(item.startDate, item.endDate, at)) : [];
    const resolve = (role: ReportingCycle["assignmentExceptions"][number]["role"], codes: Appointment["roleCode"][], fallback: Appointment[] = []) => {
      const regular = [...appointments, ...fallback].filter((item) => codes.includes(item.roleCode));
      const exception = activeExceptions.filter((item) => item.role === role).flatMap((item) => state.appointments.filter((appointment) => appointment.id === item.appointmentId && appointment.status === "Active" && appointment.approved && effectiveOn(appointment.startDate, appointment.endDate, at)));
      return [...new Map([...regular, ...exception].map((item) => [item.id, item])).values()];
    };
    const preparers = resolve("Preparer", ["PA", "NC"]);
    const endorsers = resolve("Endorser", ["NC"]);
    const validators = resolve("Validator", ["CPMT"], globalValidators);
    const escalations = resolve("Escalation", ["NC", "PA", "CPMT"], globalValidators);
    const missing = [!programme && "Programme", !preparers.length && "Preparer", !endorsers.length && "Endorser", !validators.length && "Validator", !escalations.length && "Escalation"].filter((item): item is string => Boolean(item));
    return { countryCode, programmeId: programme?.id, preparerAppointmentIds: preparers.map((item) => item.id), endorserAppointmentIds: endorsers.map((item) => item.id), validatorAppointmentIds: validators.map((item) => item.id), escalationAppointmentIds: escalations.map((item) => item.id), missing };
  });
  return { ready: countries.every((item) => item.missing.length === 0), countries };
}

export function resolveTemplateForCode(
  state: OperationalState,
  documentCode: DocumentCode,
  context: { countryCode?: string; agencyId?: string; gefPhase?: string },
  at = new Date().toISOString()
) {
  return state.templates.filter((template) => (
    template.status === "Active"
    && effectiveOn(template.effectiveFrom, template.effectiveTo, at)
    && template.documentCodes.includes(documentCode)
    && (!template.countryCodes.length || Boolean(context.countryCode && template.countryCodes.includes(context.countryCode)))
    && (!template.agencyIds.length || Boolean(context.agencyId && template.agencyIds.includes(context.agencyId)))
    && (!template.gefPhases.length || Boolean(context.gefPhase && template.gefPhases.includes(context.gefPhase)))
  ));
}

export function callReadiness(state: OperationalState, callId: string, at = new Date().toISOString()) {
  const call = state.calls.find((item) => item.id === callId);
  if (!call) return { ready: false, blockers: ["Call record not found"], templateResolutions: {} as Record<string, string> };
  const programme = state.programmes.find((item) => item.id === call.programmeId);
  const blockers = programme ? [...programmeReadiness(state, programme.id, at).blockers] : ["Country programme not found"];
  if (call.status !== "Draft" && call.status !== "Open") blockers.push("Only a Draft call can be opened");
  if (call.effectiveFrom > call.effectiveTo) blockers.push("Call effective dates are not chronological");
  if (!call.eligibilityRuleVersion) blockers.push("Eligibility rule version is unresolved");
  if (!call.templateRequirementVersion) blockers.push("Template requirement version is unresolved");
  const templateResolutions: Record<string, string> = {};
  for (const code of call.requiredDocumentCodes) {
    const matches = resolveTemplateForCode(state, code, { countryCode: programme?.countryCode, agencyId: programme?.agencyId, gefPhase: programme?.gefPhase }, at);
    if (matches.length === 1) templateResolutions[code] = matches[0].id;
    else blockers.push(matches.length ? `${code} resolves to ${matches.length} active templates` : `${code} has no active template`);
  }
  return { ready: blockers.length === 0, blockers: [...new Set(blockers)], templateResolutions };
}

export function applicationSubmissionReadiness(state: OperationalState, values: Record<string, unknown>, at = new Date().toISOString()) {
  const issues: Array<{ fieldKey: string; message: string }> = [];
  const programmeId = String(values.programmeId || "");
  const callId = String(values.callId || "");
  const organizationId = String(values.organizationId || "");
  const primaryContactPersonId = String(values.primaryContactPersonId || "");
  const programme = state.programmes.find((item) => item.id === programmeId);
  const call = state.calls.find((item) => item.id === callId);
  const organization = state.organizations.find((item) => item.id === organizationId);
  const contact = state.people.find((item) => item.id === primaryContactPersonId);
  if (!programme) issues.push({ fieldKey: "programmeId", message: "Select a canonical country programme." });
  if (!call) issues.push({ fieldKey: "callId", message: "Select a governed call version." });
  else {
    if (call.status !== "Open") issues.push({ fieldKey: "callId", message: "The selected call is not Open." });
    if (programme && call.programmeId !== programme.id) issues.push({ fieldKey: "callId", message: "The selected call does not belong to the selected programme." });
    const date = at.slice(0, 10);
    if (date < call.effectiveFrom || date > call.effectiveTo) issues.push({ fieldKey: "callId", message: "The selected call is outside its effective submission period." });
    const readiness = callReadiness(state, call.id, at);
    for (const blocker of readiness.blockers) issues.push({ fieldKey: "callId", message: blocker });
  }
  if (!organization) issues.push({ fieldKey: "organizationId", message: "Select a canonical applicant organization." });
  else if (call) {
    if (!["Active applicant", "Active grantee"].includes(organization.status)) issues.push({ fieldKey: "organizationId", message: "The applicant organization is not active for applications." });
    if (!call.allowedOrganizationTypes.includes(organization.typeCode)) issues.push({ fieldKey: "organizationId", message: "The organization type is not eligible under this call version." });
    const eligible = [...organization.eligibility].sort((left, right) => right.assessedAt.localeCompare(left.assessedAt)).find((item) => (
      item.status === "Eligible" && item.ruleVersion === call.eligibilityRuleVersion && (!item.expiresAt || item.expiresAt >= at.slice(0, 10)) && item.evidenceVersionIds.length > 0
    ));
    if (!eligible) issues.push({ fieldKey: "organizationId", message: `A current eligibility decision under ${call.eligibilityRuleVersion} is required.` });
  }
  if (!contact || !organization || !contact.affiliations.some((item) => item.organizationId === organization.id && effectiveOn(item.startDate, item.endDate, at))) {
    issues.push({ fieldKey: "primaryContactPersonId", message: "Select a Person with an effective affiliation to the applicant organization." });
  }
  if (call && Number(values.requestedAmount || 0) > call.maximumRequestAmount) issues.push({ fieldKey: "requestedAmount", message: `Requested amount exceeds the call maximum of ${call.currency} ${call.maximumRequestAmount.toLocaleString()}.` });
  return { ready: issues.length === 0, issues };
}

export function calculateAmrSnapshot(report: CountryReport, at = new Date().toISOString(), configuration: Partial<Pick<ReportingCycle, "eligibilityRuleVersion" | "indicatorSetVersion" | "templateSetVersion" | "validationRuleVersion">> = {}) {
  const adjustment = new Map(report.adjustments.map((item) => [item.projectId, item.include]));
  const included = report.sourceProjects.filter((item) => (adjustment.has(item.projectId) ? adjustment.get(item.projectId) : item.eligible) && item.validated && item.evidenceVersionIds.length > 0 && Boolean(item.sourceChecksum));
  const indicatorTotals = included.reduce<Record<string, number>>((totals, item) => ({ ...totals, [item.indicatorCode]: (totals[item.indicatorCode] || 0) + item.value }), {});
  const indicatorGroups = included.reduce<CountryReportSnapshot["indicatorGroups"]>((groups, item) => {
    const disaggregation = Object.fromEntries(Object.entries(item.disaggregation).sort(([left], [right]) => left.localeCompare(right)));
    const key = [item.indicatorCode, item.indicatorVersion, item.unit, item.reportingPeriod, JSON.stringify(disaggregation)].join("|");
    const current = groups[key];
    groups[key] = { indicatorCode: item.indicatorCode, indicatorVersion: item.indicatorVersion, unit: item.unit, reportingPeriod: item.reportingPeriod, disaggregation, value: (current?.value || 0) + item.value };
    return groups;
  }, {});
  const adjustmentSignature = report.adjustments.map((item) => `${item.projectId}:${item.include}:${item.reason}`).sort().join("|");
  const signature = included.map((item) => `${item.projectId}:${item.resultRecordId}:${item.resultVersion}:${item.sourceChecksum}:${item.evidenceVersionIds.slice().sort().join(",")}:${item.indicatorVersion}:${item.reportingPeriod}:${item.unit}:${JSON.stringify(item.disaggregation)}`).sort().join("|");
  return {
    id: `SNP-${report.code}-V${(report.snapshot?.version || 0) + 1}`,
    version: (report.snapshot?.version || 0) + 1,
    frozenAt: at,
    sourceChecksum: `deterministic:${signature}`,
    eligibilityRuleVersion: configuration.eligibilityRuleVersion || "unresolved",
    indicatorSetVersion: configuration.indicatorSetVersion || "unresolved",
    templateSetVersion: configuration.templateSetVersion || "unresolved",
    validationRuleVersion: configuration.validationRuleVersion || "unresolved",
    adjustmentChecksum: `deterministic:${adjustmentSignature}`,
    includedProjectIds: included.map((item) => item.projectId),
    projectCount: included.length,
    indicatorTotals,
    indicatorGroups,
    cofinancingActual: included.reduce((total, item) => total + item.cofinancingActual, 0)
  };
}

const COUNTRY_REPORT_TRANSITIONS: Record<string, string[]> = {
  "Projects selected": [], Aggregated: ["Country endorsed"], "Country endorsed": ["CPMT validated", "Returned"],
  "CPMT validated": ["Locked", "Returned"], Returned: [], Locked: [], Superseded: []
};
const REPORTING_CYCLE_TRANSITIONS: Record<string, string[]> = {
  Draft: ["Scheduled"], Scheduled: ["Open", "Draft"], Open: ["Review"], Review: ["Locked", "Open"], Locked: ["Closed", "Open"], Closed: ["Archived"], Archived: []
};
export const CORRECTION_TRANSITIONS: Record<CorrectionState, CorrectionState[]> = {
  Requested: ["Triaged", "Withdrawn"], Triaged: ["Evidence required", "Evidence verified", "Rejected", "Withdrawn"], "Evidence required": ["Evidence verified", "Rejected", "Withdrawn"],
  "Evidence verified": ["Authorized", "Rejected", "Withdrawn"], Authorized: ["Applied", "Rejected"], Applied: ["Recalculation pending", "Reconciled"],
  "Recalculation pending": ["Reconciled"], Reconciled: [], Rejected: [], Withdrawn: []
};

export function allowedTransition(collection: RecordCollection, from: string, to: string) {
  const transitions: Record<string, readonly string[]> = collection === "countryReports" ? COUNTRY_REPORT_TRANSITIONS
    : collection === "reportingCycles" ? REPORTING_CYCLE_TRANSITIONS
      : collection === "corrections" ? CORRECTION_TRANSITIONS : {};
  return (transitions[from] || []).includes(to);
}

export function documentVersionById(state: OperationalState, versionId: string) {
  for (const document of state.documents) {
    const version = document.versions.find((item) => item.id === versionId);
    if (version) return { document, version };
  }
  return null;
}

export function documentVersionContentAvailable(version: Pick<DocumentRecord["versions"][number], "storageLocator">) {
  return version.storageLocator.startsWith("managed://");
}

export function governedEvidenceIssues(state: OperationalState, role: Role, versionIds: string[]) {
  if (!versionIds.length) return ["At least one governed DocumentVersion is required."];
  const accessibleVersionIds = new Set(operationalSnapshotForRole(state, role).documents.flatMap((document) => document.versions.map((version) => version.id)));
  return [...new Set(versionIds)].flatMap((versionId) => {
    const resolved = documentVersionById(state, versionId);
    if (!resolved) return [`Evidence version ${versionId} does not exist.`];
    if (resolved.document.retentionState === "Withdrawn") return [`Evidence version ${versionId} belongs to a withdrawn document.`];
    if (!accessibleVersionIds.has(versionId)) return [`Evidence version ${versionId} is outside the approver's authorized scope.`];
    if (!resolved.version.checksum.startsWith("sha256:") || !resolved.document.source.recordId || !resolved.document.source.observedAt || !resolved.document.source.authority) {
      return [`Evidence version ${versionId} is missing checksum or source provenance.`];
    }
    return [];
  });
}

function nonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

function invalidEffectiveRange(startDate: unknown, endDate: unknown) {
  return nonEmptyString(startDate) && nonEmptyString(endDate) && String(startDate) > String(endDate);
}

/**
 * Referential and nested-value checks shared by the connected backend and the
 * browser fallback. Flat patch allowlists are not enough for contact,
 * affiliation and effective-dated relationship arrays because their IDs and
 * dates must resolve inside the active assignment.
 */
export function structuredOperationalPatchIssues(
  state: OperationalState,
  role: Role,
  collection: "organizations" | "organizationRelationships" | "people" | "conflictDeclarations",
  current: RecordEnvelope,
  patch: Record<string, unknown>
) {
  const issues: string[] = [];
  const context = authorizationContextForState(state, role);

  if (collection === "organizations") {
    if (patch.addresses !== undefined) {
      if (!Array.isArray(patch.addresses)) issues.push("Addresses must be a structured list.");
      else {
        const ids = new Set<string>();
        for (const raw of patch.addresses) {
          const address = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
          const id = String(address.id || "");
          if (!id || ids.has(id)) issues.push("Every address needs a unique stable ID.");
          ids.add(id);
          if (!["Registered", "Operating", "Mailing"].includes(String(address.type || ""))
            || !["line1", "locality", "countryCode", "startDate", "source"].every((key) => nonEmptyString(address[key]))) {
            issues.push(`Address ${id || "without ID"} is missing its type, location, effective date or source.`);
          }
          const country = resolveControlledVocabulary("country", String(address.countryCode || ""));
          if (!country.code || !country.active || country.code !== address.countryCode) issues.push(`Address ${id || "without ID"} must use an active canonical country code.`);
          if (invalidEffectiveRange(address.startDate, address.endDate)) issues.push(`Address ${id || "without ID"} ends before it starts.`);
        }
      }
    }
    if (patch.contactLinks !== undefined) {
      if (!Array.isArray(patch.contactLinks)) issues.push("Organization contacts must be a structured list.");
      else {
        const ids = new Set<string>();
        let primaryCount = 0;
        for (const raw of patch.contactLinks) {
          const contact = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
          const id = String(contact.id || "");
          if (!id || ids.has(id)) issues.push("Every organization contact needs a unique stable ID.");
          ids.add(id);
          const person = state.people.find((item) => item.id === String(contact.personId || ""));
          if (!person || !scopeAllows(context, person)) issues.push(`Contact ${id || "without ID"} must resolve to a person in the active assignment.`);
          if (!["function", "startDate", "source"].every((key) => nonEmptyString(contact[key]))) issues.push(`Contact ${id || "without ID"} is missing its function, effective date or source.`);
          if (invalidEffectiveRange(contact.startDate, contact.endDate)) issues.push(`Contact ${id || "without ID"} ends before it starts.`);
          if (contact.primary === true && !contact.endDate) primaryCount += 1;
        }
        if (primaryCount > 1) issues.push("An organization may have only one current primary contact.");
      }
    }
    if (patch.primaryContactPersonId !== undefined && patch.primaryContactPersonId !== "") {
      const person = state.people.find((item) => item.id === String(patch.primaryContactPersonId));
      if (!person || !scopeAllows(context, person)) issues.push("The primary contact must resolve to a person in the active assignment.");
    }
    if (patch.contactLinks !== undefined || patch.primaryContactPersonId !== undefined) {
      const organization = current as Partial<Organization>;
      const links = Array.isArray(patch.contactLinks) ? patch.contactLinks : organization.contactLinks || [];
      const primaryContactPersonId = patch.primaryContactPersonId !== undefined
        ? String(patch.primaryContactPersonId || "")
        : organization.primaryContactPersonId || "";
      const currentPrimaryLinks = links.filter((raw) => {
        const link = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
        return link.primary === true && !link.endDate;
      });
      if (primaryContactPersonId) {
        if (currentPrimaryLinks.length !== 1 || String((currentPrimaryLinks[0] as Record<string, unknown>).personId || "") !== primaryContactPersonId) {
          issues.push("The primary contact must reconcile to exactly one current effective contact role.");
        }
      } else if (currentPrimaryLinks.length) {
        issues.push("A primary contact role cannot remain flagged when the canonical primary contact is cleared.");
      }
    }
    if (patch.websites !== undefined) {
      if (!Array.isArray(patch.websites)) issues.push("Websites must be a list of approved HTTP or HTTPS addresses.");
      else for (const website of patch.websites) {
        try {
          const parsed = new URL(String(website));
          if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("unsupported protocol");
        } catch {
          issues.push(`Website ${String(website)} is not a valid HTTP or HTTPS address.`);
        }
      }
    }
  }

  if (collection === "people" && patch.affiliations !== undefined) {
    if (!Array.isArray(patch.affiliations)) issues.push("Affiliations must be a structured list.");
    else {
      const ids = new Set<string>();
      let currentPrimaryCount = 0;
      for (const raw of patch.affiliations) {
        const affiliation = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
        const id = String(affiliation.id || "");
        if (!id || ids.has(id)) issues.push("Every affiliation needs a unique stable ID.");
        ids.add(id);
        const organization = state.organizations.find((item) => item.id === String(affiliation.organizationId || ""));
        if (!organization || !scopeAllows(context, organization)) issues.push(`Affiliation ${id || "without ID"} must resolve to an organization in the active assignment.`);
        if (!["title", "startDate", "source"].every((key) => nonEmptyString(affiliation[key]))) issues.push(`Affiliation ${id || "without ID"} is missing its title, effective date or source.`);
        if (invalidEffectiveRange(affiliation.startDate, affiliation.endDate)) issues.push(`Affiliation ${id || "without ID"} ends before it starts.`);
        if (affiliation.primary === true && !affiliation.endDate) currentPrimaryCount += 1;
      }
      if (currentPrimaryCount > 1) issues.push("A person may have only one current primary affiliation.");
    }
  }

  if (collection === "organizationRelationships") {
    const relationship = current as OrganizationRelationship;
    const nextStatus = String(patch.status ?? relationship.status);
    const nextEndDate = patch.effectiveTo ?? relationship.effectiveTo;
    if (["Ended", "Superseded"].includes(relationship.status) && Object.keys(patch).length) issues.push("A completed organization relationship is immutable; create a successor relationship instead.");
    if (relationship.id && Object.keys(patch).some((key) => !["status", "effectiveTo"].includes(key))) issues.push("An effective relationship can only be ended or superseded; create a successor to change its parties, role, start date or evidence.");
    if (relationship.status === "Active" && !["Active", "Ended", "Superseded"].includes(nextStatus)) issues.push("An active organization relationship may only end or be superseded.");
    if (["Ended", "Superseded"].includes(nextStatus) && !nonEmptyString(nextEndDate)) issues.push("An ended or superseded relationship requires an effective end date.");
    if (invalidEffectiveRange(relationship.effectiveFrom, nextEndDate)) issues.push("The organization relationship ends before it starts.");
  }

  if (collection === "conflictDeclarations") {
    const declaration = current as ConflictDeclaration;
    const nextStatus = String(patch.status ?? declaration.status);
    if (["Resolved", "Withdrawn"].includes(declaration.status) && Object.keys(patch).length) issues.push("A resolved or withdrawn conflict declaration is immutable.");
    if (declaration.status === "Active" && !["Active", "Resolved", "Withdrawn"].includes(nextStatus)) issues.push("An active conflict declaration may only be resolved or withdrawn.");
    if (nextStatus === "Active" && (patch.resolvedAt !== undefined || patch.resolvedBy !== undefined)) issues.push("Resolution time and actor are recorded by the system only when the declaration is resolved or withdrawn.");
  }

  return [...new Set(issues)];
}

export function representativeExampleIssues(
  state: OperationalState,
  role: Role,
  report: CountryReport,
  rawDetails: unknown,
  rawProjectIds?: unknown
) {
  if (!Array.isArray(rawDetails)) return ["Representative examples must be a structured list."];
  const issues: string[] = [];
  const projectIds = rawDetails.map((raw) => String(raw && typeof raw === "object" ? (raw as Record<string, unknown>).projectId || "" : ""));
  if (new Set(projectIds).size !== projectIds.length) issues.push("A project may appear only once in representative examples.");
  if (rawProjectIds !== undefined) {
    const suppliedIds = Array.isArray(rawProjectIds) ? rawProjectIds.map(String) : [];
    if (JSON.stringify(suppliedIds) !== JSON.stringify(projectIds)) issues.push("Representative-example project IDs must reconcile exactly to the detailed examples.");
  }
  for (const raw of rawDetails) {
    const example = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const projectId = String(example.projectId || "unknown");
    const resultRecordId = String(example.resultRecordId || "");
    const source = report.sourceProjects.find((item) => item.projectId === projectId && item.resultRecordId === resultRecordId);
    const evidenceVersionIds = Array.isArray(example.evidenceVersionIds) ? example.evidenceVersionIds.map(String) : [];
    if (!source?.eligible || !source.validated) issues.push(`${projectId} is not an eligible, country-validated source result.`);
    if (!nonEmptyString(example.inclusionReason)) issues.push(`${projectId} requires an inclusion rationale.`);
    issues.push(...governedEvidenceIssues(state, role, evidenceVersionIds).map((issue) => `${projectId}: ${issue}`));
    const consentStatus = String(example.consentStatus || "");
    const publicSafetyStatus = String(example.publicSafetyStatus || "");
    if (!["Cleared", "Conditional", "Not cleared"].includes(consentStatus)) issues.push(`${projectId} has an invalid consent status.`);
    if (!["Safe", "Restricted", "Review required"].includes(publicSafetyStatus)) issues.push(`${projectId} has an invalid public-safety status.`);
    if (example.includeInPublicOutputs === true && (consentStatus !== "Cleared" || publicSafetyStatus !== "Safe")) issues.push(`${projectId} cannot enter public outputs until consent is Cleared and public-safety treatment is Safe.`);
    if (example.includeInPublicOutputs === true && !nonEmptyString(example.editorialNotes)) issues.push(`${projectId} requires editorial treatment notes before public inclusion.`);
  }
  return [...new Set(issues)];
}

export function linkedDocuments(state: OperationalState, hostCollection: RecordLink["hostCollection"], hostId: string) {
  return state.recordLinks.filter((link) => link.hostCollection === hostCollection && link.hostId === hostId).flatMap((link) => {
    const resolved = documentVersionById(state, link.documentVersionId);
    return resolved ? [{ link, ...resolved }] : [];
  });
}

export function resolvedTemplates(state: OperationalState, phase: LifecyclePhase, documentCode?: DocumentCode, at = new Date().toISOString()) {
  return state.templates.filter((template) => template.status === "Active" && effectiveOn(template.effectiveFrom, template.effectiveTo, at)
    && template.lifecyclePhases.includes(phase) && (!documentCode || template.documentCodes.includes(documentCode)));
}

export function migrateOperationalState(value: unknown): OperationalState {
  const seeded = initialOperationalState();
  if (!value || typeof value !== "object") return seeded;
  const candidate = value as Partial<OperationalState>;
  const array = <T>(key: keyof OperationalState, fallback: T[]) => Array.isArray(candidate[key]) ? candidate[key] as T[] : fallback;
  return {
    schemaVersion: 2,
    programmes: array<CountryProgramme>("programmes", seeded.programmes).map((programme) => ({
      ...programme,
      landscapeRationale: programme.landscapeRationale || "Not yet recorded.",
      priorPhaseLessons: Array.isArray(programme.priorPhaseLessons) ? programme.priorPhaseLessons : [],
      assurance: programme.assurance || { status: "Not reviewed", note: "Migrated programme requires UNDP assurance review.", agencyId: programme.agencyId },
      strategyVersions: Array.isArray(programme.strategyVersions) && programme.strategyVersions.length
        ? programme.strategyVersions
        : [{ ...programme.strategy, createdAt: programme.updatedAt, createdBy: programme.updatedBy }]
    })), calls: array("calls", seeded.calls), organizations: array<Organization>("organizations", seeded.organizations).map((organization) => ({
      ...organization,
      addresses: Array.isArray(organization.addresses) ? organization.addresses : [{ id: `${organization.id}-ADDR-LEGACY`, type: "Registered" as const, line1: organization.address || "Not recorded", locality: organization.registrationCountry, countryCode: organization.registrationCountry, startDate: organization.createdAt.slice(0, 10), source: organization.source.system }],
      contactLinks: Array.isArray(organization.contactLinks) ? organization.contactLinks : organization.primaryContactPersonId ? [{ id: `${organization.id}-CONTACT-LEGACY`, personId: organization.primaryContactPersonId, function: "Primary organizational contact", startDate: organization.createdAt.slice(0, 10), primary: true, source: organization.source.system }] : [],
      identityProvenance: organization.identityProvenance && typeof organization.identityProvenance === "object" ? organization.identityProvenance : { legalName: { sourceSystem: organization.source.system, sourceRecordId: organization.source.recordId || organization.code, verificationStatus: organization.source.authority === "unverified" ? "Unverified" as const : "Verified" as const } },
      statusHistory: Array.isArray(organization.statusHistory) ? organization.statusHistory : [{ status: organization.status as Organization["statusHistory"][number]["status"], effectiveAt: organization.updatedAt, reason: "Migrated current lifecycle status", actor: organization.updatedBy }]
    })), organizationRelationships: array("organizationRelationships", seeded.organizationRelationships), people: array("people", seeded.people),
    appointments: array("appointments", seeded.appointments), delegations: array("delegations", seeded.delegations), committees: array("committees", seeded.committees), memberships: array("memberships", seeded.memberships), conflictDeclarations: array("conflictDeclarations", seeded.conflictDeclarations),
    reportingCycles: array<ReportingCycle>("reportingCycles", seeded.reportingCycles).map((cycle) => ({
      ...cycle,
      configurationVersion: cycle.configurationVersion || cycle.version || 1,
      reportingType: cycle.reportingType || "AMR",
      periodStart: cycle.periodStart || `${cycle.reportingYear}-01-01`,
      periodEnd: cycle.periodEnd || `${cycle.reportingYear}-12-31`,
      gefPhase: cycle.gefPhase || "OP8",
      agencyId: cycle.agencyId || cycle.scope.agencyId || "UNDP",
      programmeIds: Array.isArray(cycle.programmeIds) ? cycle.programmeIds : [],
      timezone: cycle.timezone || "UTC",
      draftDueAt: cycle.draftDueAt || cycle.countryDueAt,
      endorsementDueAt: cycle.endorsementDueAt || cycle.countryDueAt,
      closesAt: cycle.closesAt || cycle.locksAt,
      narrativeTemplateVersion: cycle.narrativeTemplateVersion || cycle.templateSetVersion,
      assignmentRuleVersion: cycle.assignmentRuleVersion || "active-appointments-v1",
      eligibilityContract: cycle.eligibilityContract || { humanReadable: "Legacy eligibility rule; configuration detail pending.", predicates: [], periodRule: "Legacy rule", carryOverRule: "Legacy rule", terminalStatusRule: "Legacy rule", initiativeExceptions: [] },
      sectionConfiguration: Array.isArray(cycle.sectionConfiguration) ? cycle.sectionConfiguration : [],
      validationRules: Array.isArray(cycle.validationRules) ? cycle.validationRules : [],
      assignmentExceptions: Array.isArray(cycle.assignmentExceptions) ? cycle.assignmentExceptions : []
    })), countryReports: array<CountryReport>("countryReports", seeded.countryReports).map((report) => ({
      ...report,
      status: report.status === "Aggregated" && !report.snapshot ? "Projects selected" : report.status,
      candidateEvaluation: report.candidateEvaluation || {
        ruleVersion: array<ReportingCycle>("reportingCycles", seeded.reportingCycles).find((cycle) => cycle.id === report.cycleId)?.eligibilityRuleVersion || "legacy-unversioned",
        evaluatedAt: report.updatedAt,
        candidateProjectIds: report.sourceProjects.map((source) => source.projectId),
        systemExcludedProjectIds: report.sourceProjects.filter((source) => !source.eligible).map((source) => source.projectId)
      },
      sourceProjects: report.sourceProjects.map((source) => ({
        ...source,
        evidenceVersionIds: Array.isArray(source.evidenceVersionIds) ? source.evidenceVersionIds : [],
        indicatorVersion: source.indicatorVersion || "legacy-unversioned",
        reportingPeriod: source.reportingPeriod || String(report.reportingYear),
        disaggregation: source.disaggregation && typeof source.disaggregation === "object" ? source.disaggregation : {}
      })),
      adjustments: (report.adjustments || []).map((adjustment) => ({ ...adjustment, category: adjustment.category || "Eligibility exception", evidenceVersionIds: Array.isArray(adjustment.evidenceVersionIds) ? adjustment.evidenceVersionIds : [] })),
      narrativeGovernance: report.narrativeGovernance || {
        progress: { guidanceVersion: "legacy-unversioned", maxWords: 180, sourceLinks: [] },
        inclusion: { guidanceVersion: "legacy-unversioned", maxWords: 140, sourceLinks: [] },
        broaderContributions: { guidanceVersion: "legacy-unversioned", maxWords: 140, sourceLinks: [] }
      },
      representativeExampleDetails: (Array.isArray(report.representativeExampleDetails) ? report.representativeExampleDetails : report.representativeExamples.map((projectId) => ({ projectId, resultRecordId: report.sourceProjects.find((source) => source.projectId === projectId)?.resultRecordId || "unresolved", evidenceVersionIds: [], inclusionReason: "Migrated representative example", consentStatus: "Conditional" as const, publicSafetyStatus: "Review required" as const, editorialNotes: "Requires editorial review.", includeInPublicOutputs: false }))).map((example) => ({ ...example, includeInPublicOutputs: example.includeInPublicOutputs === true })),
      snapshotHistory: Array.isArray(report.snapshotHistory) ? report.snapshotHistory : [],
      reviewHistory: Array.isArray(report.reviewHistory) ? report.reviewHistory : [],
      outputVersions: (report.outputVersions || []).map((output) => ({ ...output, templateSetVersion: output.templateSetVersion || "legacy-unversioned" })),
      events: Array.isArray(report.events) ? report.events : []
    })), corrections: array<CorrectionRequest>("corrections", seeded.corrections).map((correction) => {
      const sla = correctionSla(correction.severity || "Medium", correction.createdAt);
      return {
        ...correction,
        workflowClass: correction.workflowClass || correctionWorkflowClass(correction.targetCollection, correction.fieldName, "Submitted", correction.source.system),
        requesterAppointmentId: correction.requesterAppointmentId,
        ownerAppointmentId: correction.ownerAppointmentId,
        dueAt: correction.dueAt || sla.dueAt,
        escalationAt: correction.escalationAt || sla.escalationAt,
        escalationRecipientAppointmentIds: Array.isArray(correction.escalationRecipientAppointmentIds) ? correction.escalationRecipientAppointmentIds : correction.ownerAppointmentId ? [correction.ownerAppointmentId] : [],
        notificationEvents: Array.isArray(correction.notificationEvents) ? correction.notificationEvents : [],
        evidenceVersionIds: Array.isArray(correction.evidenceVersionIds) ? correction.evidenceVersionIds : [],
        approvals: Array.isArray(correction.approvals) ? correction.approvals : [],
        impact: Array.isArray(correction.impact) ? correction.impact : [],
        reconciliation: Array.isArray(correction.reconciliation) ? correction.reconciliation : []
      };
    }),
    documents: array("documents", seeded.documents), templates: array("templates", seeded.templates), recordLinks: array("recordLinks", seeded.recordLinks),
    organizationMergeManifests: array<OrganizationMergeManifest>("organizationMergeManifests", []),
    auditEvents: array<OperationalAuditEvent>("auditEvents", []).map((event) => ({
      ...event,
      linkedUserAccountId: event.linkedUserAccountId || event.actor,
      appointmentIds: Array.isArray(event.appointmentIds) ? event.appointmentIds : event.appointmentId ? [event.appointmentId] : [],
      delegationIds: Array.isArray(event.delegationIds) ? event.delegationIds : [],
      authoritySnapshot: Array.isArray(event.authoritySnapshot) ? event.authoritySnapshot : []
    })), idempotency: candidate.idempotency && typeof candidate.idempotency === "object" ? candidate.idempotency : {}
  };
}
