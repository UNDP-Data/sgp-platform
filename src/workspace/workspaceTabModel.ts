import type { Role } from "../auth/roles";
import {
  SIGNED_IN_WORKSPACE_DESTINATIONS, type WorkspaceDestinationId
} from "./workspaceConfig";
import { workflowCodeForRoute } from "./workflowRouteRegistry";

export type WorkspaceSurfaceKind = "overview" | "queue-detail" | "workbench" | "account";
export type WorkspaceTaskMode = "prepare" | "review" | "decide" | "coordinate" | "assure" | "administer" | "view" | "account";

export type WorkspaceTabContract = {
  id: WorkspaceDestinationId;
  workflowId: ReturnType<typeof workflowCodeForRoute>;
  outcome: string;
  recordType: string;
  completionEvidence: string;
  surface: WorkspaceSurfaceKind;
};

type ContractDefinition = Omit<WorkspaceTabContract, "id" | "workflowId">;

const contract = (
  id: WorkspaceDestinationId,
  definition: ContractDefinition
): WorkspaceTabContract => ({
  id,
  workflowId: workflowCodeForRoute(SIGNED_IN_WORKSPACE_DESTINATIONS[id].href),
  ...definition
});

export const WORKSPACE_TAB_CONTRACTS: Readonly<Record<WorkspaceDestinationId, WorkspaceTabContract>> = {
  overview: contract("overview", { outcome: "Prioritized work for the active assignment", recordType: "Cross-workflow action", completionEvidence: "Every open item links to its governed source record and current owner.", surface: "overview" }),
  programmes: contract("programmes", { outcome: "Current, approved country-programme basis", recordType: "Country programme and strategy version", completionEvidence: "Strategy, governance, readiness, calls, documents and quality checks reconcile.", surface: "workbench" }),
  organizations: contract("organizations", { outcome: "One verified identity for every applicant and grantee", recordType: "Organization, eligibility version and relationship", completionEvidence: "Identity, eligibility, evidence and any duplicate disposition are recorded.", surface: "workbench" }),
  people: contract("people", { outcome: "Current people and authority records", recordType: "Person, affiliation, appointment and delegation", completionEvidence: "Identity, effective appointment, scope, evidence and authority dates resolve.", surface: "workbench" }),
  committees: contract("committees", { outcome: "Reproducible committee authority", recordType: "Committee, membership, conflict and recusal", completionEvidence: "Effective roster, terms, conflict treatment and quorum basis reconcile.", surface: "workbench" }),
  intake: contract("intake", { outcome: "Accepted, traceable application intake", recordType: "Opportunity and intake record", completionEvidence: "Source, organization match, programme, theme and completeness decision are recorded.", surface: "queue-detail" }),
  proposals: contract("proposals", { outcome: "Frozen, complete grant application", recordType: "Application and controlled submission version", completionEvidence: "All required sections, evidence, validation and submission attestation pass.", surface: "workbench" }),
  reviews: contract("reviews", { outcome: "Independent application recommendation", recordType: "Assigned review", completionEvidence: "Assignment, conflict, criteria version, immutable evidence assessment and recommendation are locked.", surface: "queue-detail" }),
  decisions: contract("decisions", { outcome: "Attested NSC outcome", recordType: "Meeting and decision package", completionEvidence: "Eligible roster, conflicts, quorum, frozen inputs, decision, conditions and minutes reconcile.", surface: "queue-detail" }),
  grants: contract("grants", { outcome: "Governed award from activation through closure", recordType: "Grant, agreement, delivery and closure record", completionEvidence: "Decision provenance, signatures, workplan, tranches, reports, results, risks, documents and closure evidence reconcile.", surface: "workbench" }),
  monitoring: contract("monitoring", { outcome: "Attested visit and closed follow-up", recordType: "Monitoring visit and corrective action", completionEvidence: "Authority, consent, observations, evidence, actions and independent closure verification resolve.", surface: "queue-detail" }),
  results: contract("results", { outcome: "Country-validated, evidence-linked results", recordType: "Indicator result", completionEvidence: "Definition, period, value, disaggregation, evidence, checksum, rule and verifier resolve.", surface: "queue-detail" }),
  amr: contract("amr", { outcome: "Locked country annual-report snapshot", recordType: "Country report and output manifest", completionEvidence: "Eligible basket, validation, narratives, endorsement, CPMT validation, lock and output reconciliation pass.", surface: "workbench" }),
  corrections: contract("corrections", { outcome: "Authorized correction with reconciled downstream effects", recordType: "Correction request", completionEvidence: "Before/proposed values, evidence, independent approval, application and impact reconciliation persist.", surface: "workbench" }),
  allocations: contract("allocations", { outcome: "Balanced, approved allocation event", recordType: "Allocation, recoding or reversal", completionEvidence: "Envelope, authority, evidence, effective date, balanced entries and approvals pass.", surface: "workbench" }),
  imports: contract("imports", { outcome: "Reconciled authoritative-source import", recordType: "Immutable import run", completionEvidence: "Manifest, checksum, row dispositions, totals, apply and reconciliation all pass.", surface: "workbench" }),
  budgets: contract("budgets", { outcome: "Approved and locked annual work plan", recordType: "COB and annual work-plan version", completionEvidence: "Lines, funding, comparisons, explanations, eligibility, approval and lock reconcile.", surface: "workbench" }),
  qa: contract("qa", { outcome: "Verified or explicitly waived quality issue", recordType: "Versioned QA issue", completionEvidence: "Rule finding, owner, due date, evidence and independent verification or bounded waiver persist.", surface: "workbench" }),
  transitions: contract("transitions", { outcome: "Published transition-readiness decision", recordType: "Transition assessment", completionEvidence: "Rules, components, sources, freshness, reviews, human decision and publication resolve.", surface: "workbench" }),
  reporting: contract("reporting", { outcome: "Published official reporting period", recordType: "Reporting period and projection", completionEvidence: "Sources, definitions, QA, reconciliation, approvals, scope, lineage and published output reconcile.", surface: "workbench" }),
  agreements: contract("agreements", { outcome: "Assured, signed and activated agreement", recordType: "Agreement assurance record", completionEvidence: "Attested decision, amount, agreement version, authority, signatures and activation conditions match.", surface: "queue-detail" }),
  finance: contract("finance", { outcome: "Reconciled grant-finance position", recordType: "Finance exception and reconciliation", completionEvidence: "Source identities, project match, amounts, currency/date basis, disposition and control totals reconcile.", surface: "queue-detail" }),
  safeguards: contract("safeguards", { outcome: "Closed safeguard condition or incident", recordType: "Safeguards case", completionEvidence: "Screening, owner, consent-governed evidence, action and independent closure resolve.", surface: "queue-detail" }),
  "data-exchange": contract("data-exchange", { outcome: "Acknowledged and reconciled data handoff", recordType: "Data-exchange run", completionEvidence: "Source, checksum, schema result, completeness, exceptions and acknowledgement persist.", surface: "queue-detail" }),
  knowledge: contract("knowledge", { outcome: "Rights-cleared publication and AI/API decision", recordType: "Document and knowledge nomination", completionEvidence: "Classification, rights, publication, API and AI decisions reference an immutable version.", surface: "queue-detail" }),
  analytics: contract("analytics", { outcome: "Authorized, reproducible analytical output", recordType: "Saved analysis and export decision", completionEvidence: "Source period, scope, quality note, filters and export authority reconcile.", surface: "queue-detail" }),
  support: contract("support", { outcome: "Resolved, traceable support request", recordType: "Support case", completionEvidence: "Category, description, account scope, status history and resolution note persist.", surface: "queue-detail" }),
  learning: contract("learning", { outcome: "Role-relevant learning progress", recordType: "Course and lesson progress", completionEvidence: "Completion references the active role catalogue and content version.", surface: "account" }),
  saved: contract("saved", { outcome: "Scoped saved items and permitted assistant history", recordType: "Saved reference or conversation", completionEvidence: "Every item resolves in current scope and remains isolated to the active account.", surface: "account" }),
  profile: contract("profile", { outcome: "Current assignment, account preferences and read-only lifecycle evidence", recordType: "Profile, scope, preference version and evidence export", completionEvidence: "Identity, assignment, expiry and preferences reconcile; any lifecycle package is role-scoped and export-only.", surface: "account" })
};

export type RoleTabScope = {
  mode: WorkspaceTaskMode;
  modeLabel: string;
  task: string;
  handoff: string;
  completeWhen: string;
};

type ScopeOverride = Partial<RoleTabScope>;

const ROLE_DEFAULTS: Record<Exclude<Role, "public">, RoleTabScope> = {
  "programme-assistant": { mode: "prepare", modeLabel: "Prepare", task: "Prepare delegated country records and evidence within the active assignment.", handoff: "Send the validated record to the National Coordinator for country authority.", completeWhen: "Required fields and evidence are complete and the next owner can act without re-entry." },
  reviewer: { mode: "review", modeLabel: "Independent review", task: "Assess only the immutable evidence included in the active assignment.", handoff: "Return an independent finding or recommendation to the National Coordinator.", completeWhen: "Conflict status, criteria, evidence references and the signed-off finding are locked." },
  nsc: { mode: "decide", modeLabel: "Committee authority", task: "Exercise the effective committee appointment without changing source records.", handoff: "Return an attested oversight or decision record to the National Coordinator.", completeWhen: "Conflict, quorum, authority and the formal outcome are reproducible." },
  "national-coordinator": { mode: "coordinate", modeLabel: "Country process owner", task: "Maintain the country record and coordinate each independent authority and handoff.", handoff: "Advance a complete package to the named reviewer, NSC or CPMT owner.", completeWhen: "Country-owned evidence is validated and the receiving authority has an immutable package." },
  cpmt: { mode: "assure", modeLabel: "UNDP assurance", task: "Validate and assure records within the assigned programme or functional scope.", handoff: "Return exceptions to the country owner or advance an assured snapshot to the next control.", completeWhen: "Independent checks, source lineage, exceptions and sign-off are recorded." },
  "platform-admin": { mode: "account", modeLabel: "Account", task: "Maintain the preferences and assignment information available to this account.", handoff: "No business-workflow authority is exercised from the account page.", completeWhen: "The saved preference version is confirmed by the active persistence service." }
};

const ROLE_OVERRIDES: Partial<Record<Exclude<Role, "public">, Partial<Record<WorkspaceDestinationId, ScopeOverride>>>> = {
  "programme-assistant": {
    amr: { mode: "review", modeLabel: "Delegated endorsement", task: "Endorse a frozen country report only while an active report.endorse delegation explicitly covers the report.", handoff: "Return the endorsed immutable snapshot to CPMT for independent validation.", completeWhen: "The country endorsement records the delegated person, source appointment, delegation, attestation and snapshot." },
    corrections: { mode: "prepare", modeLabel: "Request correction", task: "Submit an evidence-backed correction against an authorized record without changing its protected value directly.", handoff: "Send the governed request to the independent correction owner.", completeWhen: "Target version, server-derived original value, proposed value, reason, evidence and impact are recorded." }
  },
  reviewer: {
    proposals: { mode: "view", modeLabel: "Immutable evidence", task: "Inspect the frozen application version referenced by an assigned review.", handoff: "Return to the assigned review; application content cannot be changed here." },
    organizations: { mode: "view", modeLabel: "Purpose-bound context", task: "View only the organization identity and eligibility needed for an assigned review.", handoff: "Use findings in the review record; do not maintain master data here." },
    people: { mode: "view", modeLabel: "Purpose-bound context", task: "View only contacts and appointments necessary for the active review purpose.", handoff: "Use authority or conflict findings in the review record." },
    monitoring: { modeLabel: "Assigned field review", task: "Record evidence only for a monitoring visit explicitly assigned to this account." }
  },
  nsc: {
    programmes: { mode: "view", modeLabel: "Strategy context", task: "Review the approved country strategy and portfolio context for committee business." },
    committees: { task: "Confirm effective membership, conflicts, recusals and the quorum basis for committee action." },
    analytics: { mode: "view", modeLabel: "Oversight", task: "Review authorized country portfolio summaries and material exceptions.", handoff: "Raise an oversight action through the formal country process." },
    amr: { mode: "view", modeLabel: "Read-only oversight", task: "Review the country report snapshot and validation status without recording a committee endorsement or changing report content.", handoff: "Raise any observation through the governed country process; this surface records no NSC act or local endorsement authority.", completeWhen: "The member has reviewed the immutable report context and any observation is routed to the authorized country owner." }
  },
  "national-coordinator": {
    reviews: { task: "Assign reviewers, preserve the frozen application version and coordinate clarification without changing the independent recommendation." },
    decisions: { task: "Prepare the meeting pack and record the attested NSC result without replacing committee authority." },
    amr: { task: "Prepare, validate and formally endorse the country reporting snapshot before CPMT validation." },
    corrections: { mode: "prepare", modeLabel: "Request correction", task: "Submit evidence-backed correction requests and withdraw only requests made under the active appointment.", handoff: "Send protected changes to an independent correction owner for verification and authorization.", completeWhen: "The immutable target version, original value, proposed value, reason, evidence and impact are recorded." },
    qa: { task: "Resolve country-owned quality findings and provide evidence for independent verification." }
  },
  cpmt: {
    proposals: { mode: "view", modeLabel: "Pipeline oversight", task: "Review lifecycle exceptions and country support needs without editing the country application." },
    grants: { mode: "view", modeLabel: "Portfolio oversight", task: "Review delivery risk, closure readiness and escalation without replacing country ownership." },
    organizations: { mode: "view", modeLabel: "Continuity view", task: "Review scoped identity, eligibility and duplicate signals; master-data correction follows WF-012 or WF-017." },
    people: { mode: "view", modeLabel: "Governance view", task: "Review effective appointments and authority in assigned programmes." },
    committees: { mode: "view", modeLabel: "Governance view", task: "Review effective rosters, term evidence and quorum-rule versions." },
    amr: { modeLabel: "Independent validation", task: "Validate country submissions, exceptions and aggregation evidence before lock." },
    reporting: { modeLabel: "Reporting control", task: "Prepare official reporting and projection records for final publication authority." }
  },
  "platform-admin": {
    programmes: { mode: "administer", modeLabel: "Governed administration", task: "Maintain canonical country-programme identity, effective dates and controlled lifecycle state without replacing country or CPMT content authority.", handoff: "Return programme preparation to the country team and assurance decisions to CPMT." },
    people: { mode: "administer", modeLabel: "Authority administration", task: "Review independently prepared appointment evidence and activate or revoke system authority.", handoff: "Return rejected authority records to the country owner with a recorded reason." },
    committees: { mode: "administer", modeLabel: "Governance administration", task: "Administer effective committee terms and independently activate prepared memberships.", handoff: "Return roster preparation to the country team; formal decisions remain with the appointed committee." }
  }
};

const ACCOUNT_SCOPE_OVERRIDES: Readonly<Partial<Record<WorkspaceDestinationId, ScopeOverride>>> = {
  learning: {
    mode: "account",
    modeLabel: "Learning",
    task: "Complete the learning assigned to the active role and retain progress for this account.",
    handoff: "No business record is handed off from learning; completed guidance informs later governed work.",
    completeWhen: "Lesson progress is saved against the active role catalogue and content version."
  },
  saved: {
    mode: "account",
    modeLabel: "Personal reference",
    task: "Review saved knowledge and permitted assistant history associated with this account.",
    handoff: "No workflow authority is exercised from saved items; open the governed source record to act.",
    completeWhen: "Every saved item resolves within current access and remains isolated to the active account."
  },
  profile: {
    mode: "account",
    modeLabel: "Account & assignment",
    task: "Maintain personal preferences and review the assignments that determine workspace access.",
    handoff: "Request any access or assignment change from Platform Administration; users cannot grant their own authority.",
    completeWhen: "Preferences persist successfully and the displayed assignment version matches the active session."
  }
};

const SHARED_SCOPE_OVERRIDES: Readonly<Partial<Record<WorkspaceDestinationId, ScopeOverride>>> = {
  support: {
    mode: "coordinate",
    modeLabel: "Requester-owned support",
    task: "Create and track this account's support cases, status changes, resolution notes and complete case history.",
    handoff: "External service-desk escalation is outside local authority; the case records its status but does not perform that external handoff.",
    completeWhen: "The requester-owned case retains its category, description, status history and final resolution note."
  }
};

export function workspaceTabContract(id: WorkspaceDestinationId) {
  return WORKSPACE_TAB_CONTRACTS[id];
}

export function roleTabScope(role: Exclude<Role, "public">, id: WorkspaceDestinationId): RoleTabScope {
  const base = ROLE_DEFAULTS[role];
  const override = ROLE_OVERRIDES[role]?.[id];
  const accountOverride = ACCOUNT_SCOPE_OVERRIDES[id];
  const sharedOverride = SHARED_SCOPE_OVERRIDES[id];
  const contractDefinition = WORKSPACE_TAB_CONTRACTS[id];
  return {
    ...base,
    completeWhen: contractDefinition.completionEvidence,
    ...accountOverride,
    ...sharedOverride,
    ...override
  };
}
