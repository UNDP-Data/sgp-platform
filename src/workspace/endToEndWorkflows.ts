import type { WorkflowCode } from "./lifecycleMetadata";
import {
  routePrefixesForWorkflow, workflowCodeForRoute, workflowCodesForRoute
} from "./workflowRouteRegistry";

export type EndToEndWorkflowStep = {
  actor: string;
  action: string;
  systemResult: string;
};

export type EndToEndWorkflowEvidence = {
  file: string;
  level: "domain" | "api" | "browser" | "contract";
  assertion: string;
};

export type EndToEndWorkflow = {
  id: WorkflowCode;
  title: string;
  family: string;
  purpose: string;
  canonicalSection?: string;
  actors: string[];
  preconditions: string[];
  steps: EndToEndWorkflowStep[];
  terminalOutcome: string;
  persistedArtifacts: string[];
  exportArtifacts: string[];
  failurePaths: string[];
  evidence: EndToEndWorkflowEvidence[];
};

const domainMatrix = (id: string, assertion: string): EndToEndWorkflowEvidence => ({
  file: "tests/end-to-end-workflows.test.ts",
  level: "domain",
  assertion: `${id} ${assertion}`
});

const queueExportBrowser = (id: string): EndToEndWorkflowEvidence => ({
  file: "tests/e2e/operational-expansion.spec.ts",
  level: "browser",
  assertion: `${id} downloads and parses its assignment-scoped queue export manifest`
});

export const END_TO_END_WORKFLOWS: EndToEndWorkflow[] = [
  {
    id: "WF-001", title: "Accept an intake into the country process", family: "Intake", canonicalSection: "intake",
    purpose: "Turn a received expression of interest into a validated, organization-linked country intake record.",
    actors: ["Programme Assistant", "National Coordinator"],
    preconditions: ["An active country assignment exists.", "The source channel and proponent are known."],
    steps: [
      { actor: "Programme Assistant", action: "Create the intake and record source, proponent, country, focal area and completeness notes.", systemResult: "A scoped Received record is versioned." },
      { actor: "Programme Assistant", action: "Match the canonical organization.", systemResult: "The organization relationship is retained." },
      { actor: "National Coordinator", action: "Resolve completeness issues and validate the intake.", systemResult: "Validation succeeds only with all required values." },
      { actor: "National Coordinator", action: "Accept the intake into the country process.", systemResult: "The record reaches Accepted to country process with history." }
    ],
    terminalOutcome: "Accepted to country process", persistedArtifacts: ["Intake record", "organization/programme links", "version and audit history"], exportArtifacts: ["Scoped queue JSON"],
    failurePaths: ["Incomplete data is rejected without advancing.", "Out-of-scope users cannot read or change the intake."], evidence: [domainMatrix("WF-001", "submits complete intake test data to its terminal state"), queueExportBrowser("WF-001")]
  },
  {
    id: "WF-002", title: "Prepare and submit a complete grant application", family: "Grant Applications", canonicalSection: "proposals",
    purpose: "Capture the full governed application package, validate every section and preserve an immutable submission version.",
    actors: ["Programme Assistant", "National Coordinator", "Reviewer"],
    preconditions: ["The call, programme, organization and primary contact are active.", "Required templates and evidence versions are available."],
    steps: [
      { actor: "National Coordinator", action: "Create or open the application and complete organization, design, results, workplan, budget, safeguards and document sections.", systemResult: "Autosaved versions retain typed and structured values." },
      { actor: "National Coordinator", action: "Attach evidence, review the validation summary and confirm submission authority.", systemResult: "Blocking issues identify the exact field or prerequisite." },
      { actor: "National Coordinator", action: "Submit the complete application for review.", systemResult: "A frozen application version and checksum are created." },
      { actor: "Reviewer or National Coordinator", action: "Move the submitted package into review and the decision queue.", systemResult: "The terminal Decision package state remains linked to the frozen source." }
    ],
    terminalOutcome: "Decision package", persistedArtifacts: ["Complete application", "attachments", "frozen submission", "checksum", "canonical links", "audit history"], exportArtifacts: ["Grant application JSON", "attached evidence files"],
    failurePaths: ["Submission is blocked by missing fields, invalid structured rows or unresolved programme readiness.", "Submitted source data cannot be silently overwritten."],
    evidence: [domainMatrix("WF-002", "submits the full application package to Decision package"), { file: "tests/e2e/principal-journeys.spec.ts", level: "browser", assertion: "WF-002 enters, saves, exports, submits and reloads a complete application" }]
  },
  {
    id: "WF-003", title: "Complete an independent application review", family: "Application Review", canonicalSection: "reviews",
    purpose: "Assign a reviewer, clear conflicts, assess frozen evidence and lock an independent recommendation.",
    actors: ["National Coordinator", "Reviewer"],
    preconditions: ["A frozen application exists.", "The reviewer has an effective appointment and explicit record assignment."],
    steps: [
      { actor: "National Coordinator", action: "Create the review assignment against a frozen application and criteria version.", systemResult: "The reviewer, due date and source checksum are recorded." },
      { actor: "Reviewer", action: "Declare conflict status and confirm independence.", systemResult: "Recusal or missing conflict evidence prevents assessment." },
      { actor: "Reviewer", action: "Score the criteria and enter the evidence assessment.", systemResult: "Reviewer-owned fields are protected from coordinator edits." },
      { actor: "Reviewer", action: "Submit and lock the recommendation.", systemResult: "The recommendation and authority snapshot are frozen." }
    ],
    terminalOutcome: "Recommendation locked", persistedArtifacts: ["Review assignment", "conflict declaration", "criteria evidence", "frozen recommendation"], exportArtifacts: ["Scoped review queue JSON"],
    failurePaths: ["A recused or unassigned reviewer cannot complete the review.", "Locked recommendations reject later edits."], evidence: [domainMatrix("WF-003", "completes reviewer-owned test data and freezes the recommendation"), queueExportBrowser("WF-003")]
  },
  {
    id: "WF-004", title: "Attest a committee decision and create the grant", family: "Meetings and Decisions", canonicalSection: "decisions",
    purpose: "Preserve committee authority, conflicts, quorum, minutes and the formal outcome before creating one grant.",
    actors: ["National Coordinator", "NSC member"],
    preconditions: ["The submitted application and review evidence are frozen.", "Effective committee membership and quorum rules are available."],
    steps: [
      { actor: "National Coordinator", action: "Prepare the meeting pack with agenda, membership, conflicts and cited evidence versions.", systemResult: "The decision is linked to its immutable inputs." },
      { actor: "NSC", action: "Confirm eligible non-recused membership and quorum.", systemResult: "Invalid quorum or conflicts block the outcome." },
      { actor: "NSC", action: "Record the formal outcome, conditions and minutes version.", systemResult: "The decision reaches NSC decision." },
      { actor: "National Coordinator or eligible NSC member", action: "Attest the saved outcome without changing it.", systemResult: "A separately attributable immutable decision version is created." },
      { actor: "National Coordinator", action: "Convert an approved outcome to a grant.", systemResult: "Exactly one provenance-linked grant is created idempotently." }
    ],
    terminalOutcome: "Outcome attested and one grant created", persistedArtifacts: ["Decision pack", "quorum/conflict evidence", "frozen outcome", "grant provenance links"], exportArtifacts: ["Scoped decision queue JSON"],
    failurePaths: ["Unattested or non-approved outcomes cannot create grants.", "A repeated conversion returns the same grant."],
    evidence: [{ file: "tests/end-to-end-workflows.test.ts", level: "domain", assertion: "WF-004 GPD-011 GPD-012 rejects non-approved or unattested conversions, replays one idempotent grant and prevents grant or agreement flows from rewriting the frozen decision and application source package" }, { file: "tests/e2e/decision-grant-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-004 visibly prepares the frozen pack, records NSC controls and outcome, attests under eligible authority and creates one durable grant" }, queueExportBrowser("WF-004")]
  },
  {
    id: "WF-005", title: "Activate, deliver and close a grant", family: "Grants", canonicalSection: "grants",
    purpose: "Move an approved award through agreement, activation, delivery control and evidence-complete closure.",
    actors: ["Programme Assistant", "National Coordinator", "CPMT"],
    preconditions: ["An attested approved decision exists.", "Agreement, signatory, tranche and delivery records can be linked."],
    steps: [
      { actor: "National Coordinator", action: "Verify the decision baseline and prepare the agreement.", systemResult: "The approved baseline is frozen for delivery." },
      { actor: "Programme Assistant", action: "Send the agreement for signature and store the signed version.", systemResult: "Signature status and authority evidence are retained." },
      { actor: "National Coordinator", action: "Confirm activation conditions and activate the grant.", systemResult: "Delivery workplan, tranches and reporting obligations become active." },
      { actor: "Delivery team", action: "Record progress, expenditure, monitoring, results, risks and corrective actions.", systemResult: "All delivery evidence remains linked and versioned." },
      { actor: "National Coordinator", action: "Enter closing and complete the technical, financial, indicator, cofinancing, asset and acquittal checklist.", systemResult: "Closure validation resolves every blocking item." },
      { actor: "National Coordinator or CPMT", action: "Close the grant.", systemResult: "The Closed state is terminal and immutable." }
    ],
    terminalOutcome: "Closed", persistedArtifacts: ["Grant state history", "agreement and signatory evidence", "delivery ledgers", "closure package"], exportArtifacts: ["Scoped grant queue JSON"],
    failurePaths: ["Illegal state transitions are rejected.", "Activation and closure are blocked until their evidence contracts pass."], evidence: [domainMatrix("WF-005", "moves complete delivery test data through the legal state graph to Closed"), queueExportBrowser("WF-005")]
  },
  {
    id: "WF-006", title: "Plan, attest and close a monitoring visit", family: "Monitoring and Field Visits", canonicalSection: "monitoring",
    purpose: "Preserve field observations as immutable evidence while managing follow-up and independent closure.",
    actors: ["Programme Assistant", "Reviewer", "National Coordinator"],
    preconditions: ["A grant and monitoring plan exist.", "Consent-cleared governed evidence can be linked."],
    steps: [
      { actor: "National Coordinator", action: "Plan the visit, assign an appointment and record participants and consent.", systemResult: "The visit is scheduled in scope." },
      { actor: "Assigned reviewer", action: "Capture consent, observations and governed D20 evidence, then attest the visit under the effective TAG appointment.", systemResult: "The evidence-captured source version is frozen under the assigned reviewer authority." },
      { actor: "Assigned reviewer", action: "Record findings, community feedback and required follow-up without overwriting attested observations.", systemResult: "Corrective actions remain linked to the frozen visit source." },
      { actor: "National Coordinator", action: "Link closure evidence and a distinct effective verification appointment, then close the record.", systemResult: "The monitoring record reaches Closed and remains inversely linked from the grant." }
    ],
    terminalOutcome: "Closed", persistedArtifacts: ["Visit plan", "frozen observations", "evidence links", "follow-up and independent closure"], exportArtifacts: ["Filtered monitoring queue JSON"],
    failurePaths: ["Missing governed evidence blocks attestation.", "The original attested observations cannot be overwritten.", "The visit attestor cannot self-verify closure."], evidence: [domainMatrix("WF-006", "attests monitoring evidence and completes independent closure"), { file: "tests/e2e/monitoring-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-006 visibly creates and assigns a grant-linked visit, captures and freezes exact D20 evidence under the assigned reviewer, records follow-up, closes under distinct authority and reloads the inverse grant link" }, { file: "tests/e2e/operational-expansion.spec.ts", level: "browser", assertion: "WF-006 exports the filtered monitoring queue and validates its manifest" }]
  },
  {
    id: "WF-007", title: "Validate results for reporting", family: "Results", canonicalSection: "results",
    purpose: "Enter quantitative and qualitative results, bind governed evidence and preserve country validation lineage.",
    actors: ["Programme Assistant", "National Coordinator", "CPMT"],
    preconditions: ["The grant, indicator definition and reporting period exist.", "A governed evidence version is readable in scope."],
    steps: [
      { actor: "Programme Assistant", action: "Enter indicator values, units, disaggregation and narrative.", systemResult: "Typed result data is versioned." },
      { actor: "National Coordinator", action: "Link governed evidence, source checksum and validation rule version, then confirm country validation under an effective verifier appointment.", systemResult: "The country owner independently validates and freezes the evidence-linked result." },
      { actor: "CPMT", action: "Review the frozen country result at aggregate level and perform the reporting-ready handoff without editing country evidence.", systemResult: "Only governed country-validated evidence enters the reporting basket." }
    ],
    terminalOutcome: "Reporting ready", persistedArtifacts: ["Result values", "evidence lineage", "validation rule", "frozen country validation"], exportArtifacts: ["Scoped results queue JSON"],
    failurePaths: ["Unknown or inaccessible evidence blocks progression.", "Unvalidated results are excluded from aggregation."], evidence: [domainMatrix("WF-007", "submits evidence-linked results through Reporting ready"), queueExportBrowser("WF-007")]
  },
  {
    id: "WF-008", title: "Complete annual reporting and generate the output set", family: "Results and AMR", canonicalSection: "amr",
    purpose: "Freeze eligible project results, endorse and independently validate the country report, lock it and generate reconciled outputs.",
    actors: ["National Coordinator", "Delegated Programme Assistant", "NSC oversight", "CPMT"],
    preconditions: ["An active reporting cycle resolves.", "Eligible projects and evidence-linked results are available."],
    steps: [
      { actor: "National Coordinator", action: "Select projects, enter governed narratives and freeze the calculated snapshot.", systemResult: "Eligibility, exclusions, adjustments and totals are immutable." },
      { actor: "National Coordinator or Programme Assistant holding an active report.endorse delegation", action: "Endorse the country submission.", systemResult: "Country authority, delegation evidence where applicable and the endorsed version are retained." },
      { actor: "NSC oversight", action: "Read the endorsed country submission for governance oversight without changing its endorsement.", systemResult: "Oversight is read-only and does not confer report.endorse authority." },
      { actor: "CPMT", action: "Independently validate the submission.", systemResult: "Self-validation and unresolved blocking rules are rejected." },
      { actor: "CPMT", action: "Lock the validated report.", systemResult: "The locked snapshot becomes the only output source." },
      { actor: "CPMT", action: "Generate and download DOCX, XLSX, PDF and JSON outputs.", systemResult: "All four files reconcile to the same snapshot and template set." }
    ],
    terminalOutcome: "Locked report with a four-format reconciled output manifest", persistedArtifacts: ["Candidate evaluation", "frozen snapshot", "endorsement", "validation", "lock", "output versions"], exportArtifacts: ["DOCX annual report", "XLSX reconciliation", "PDF annual report", "JSON manifest"],
    failurePaths: ["Word limits, coverage failures or unsupported results block submission.", "The preparer cannot validate their own report.", "Outputs cannot be generated from an unlocked report."],
    evidence: [{ file: "tests/operational-domain.test.ts", level: "domain", assertion: "WF-008 WF-019 AMR-013 produces valid DOCX, XLSX, PDF and JSON bytes from one locked canonical country-report snapshot" }, { file: "tests/e2e/amr-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-008 visibly completes preparation, NC endorsement, independent CPMT validation, lock, generation and download verification for all four outputs" }, { file: "tests/e2e/backend-connected.spec.ts", level: "api", assertion: "WF-008 idempotently replays freeze, endorsement, validation, lock and output requests without duplicate terminal artifacts" }, { file: "tests/e2e/operational-ui-completion.spec.ts", level: "browser", assertion: "WF-008 enters representative-example source, evidence, consent, safety and publication decisions in the AMR workspace" }]
  },
  {
    id: "WF-009", title: "Govern and publish a knowledge record", family: "Documents and Knowledge", canonicalSection: "knowledge",
    purpose: "Make independent classification, rights, publication, AI and API decisions for a governed document.",
    actors: ["Programme Assistant", "National Coordinator", "CPMT"],
    preconditions: ["A versioned source document and rights evidence exist."],
    steps: [
      { actor: "Programme team", action: "Nominate the document and set its access classification.", systemResult: "The source remains versioned and linked to its host record." },
      { actor: "Rights reviewer", action: "Record rights and consent status.", systemResult: "Uncleared rights prevent publication." },
      { actor: "Publication owner", action: "Approve publication, restrict internally or withhold.", systemResult: "Publication status is independent of storage classification." },
      { actor: "Knowledge owner", action: "Decide AI-corpus and API eligibility.", systemResult: "The record reaches AI/API decided with separate decisions." }
    ],
    terminalOutcome: "AI/API decided", persistedArtifacts: ["Document version", "classification", "rights evidence", "publication decision", "AI/API decision"], exportArtifacts: ["Scoped knowledge queue JSON"],
    failurePaths: ["Missing rights evidence blocks public release.", "Restricted content is denied to unauthorized readers."], evidence: [domainMatrix("WF-009", "completes document-governance decisions"), queueExportBrowser("WF-009")]
  },
  {
    id: "WF-010", title: "Authorize a scoped analytics export", family: "Analytics and Exports", canonicalSection: "analytics",
    purpose: "Apply data-quality and access scope before permitting an analytical export.",
    actors: ["National Coordinator", "NSC", "CPMT"],
    preconditions: ["The source dataset is current and the user has an active assignment."],
    steps: [
      { actor: "National Coordinator", action: "Name the view and select geography and metrics.", systemResult: "The source-current view is saved." },
      { actor: "National Coordinator or CPMT", action: "Record data-quality findings.", systemResult: "Known limitations travel with the view." },
      { actor: "Authorized user", action: "Apply assignment scope and filters.", systemResult: "Hidden records never enter the export set." },
      { actor: "National Coordinator or CPMT", action: "Confirm export authorization and download.", systemResult: "The export manifest records role, scope, filters and count." }
    ],
    terminalOutcome: "Export authorized", persistedArtifacts: ["Saved analytical view", "quality note", "scope", "authorization history"], exportArtifacts: ["Scoped analytics/queue JSON"],
    failurePaths: ["An unconfirmed export authorization blocks terminal status.", "Out-of-scope records are omitted rather than redacted after export."], evidence: [domainMatrix("WF-010", "authorizes a fully scoped export record"), queueExportBrowser("WF-010")]
  },
  {
    id: "WF-011", title: "Approve and maintain a country programme", family: "Country Programmes", canonicalSection: "programmes",
    purpose: "Maintain the effective programme strategy, calls, governance, assurance, templates and readiness signals.",
    actors: ["National Coordinator", "CPMT", "CPMT assurance user", "Platform administrator"],
    preconditions: ["The country, UNDP programme, phase and effective period are governed."],
    steps: [
      { actor: "National Coordinator", action: "Prepare programme identity, strategy, landscape rationale and prior lessons.", systemResult: "The source-connected version is retained." },
      { actor: "CPMT", action: "Independently validate and approve the strategy version.", systemResult: "Self-publication is prevented." },
      { actor: "CPMT assurance user", action: "Record assigned UNDP assurance.", systemResult: "Assurance does not overwrite canonical fields." },
      { actor: "Programme team", action: "Resolve appointments, committees, calls and required templates.", systemResult: "Readiness is computed from independent prerequisites." },
      { actor: "Authorized user", action: "Export the programme profile and manifest.", systemResult: "The export reconciles scope, source date, counts and governed documents." }
    ],
    terminalOutcome: "Current and ready for configured calls", persistedArtifacts: ["Effective programme version", "approved strategy", "UNDP assurance", "readiness evidence"], exportArtifacts: ["Country programme profile JSON"],
    failurePaths: ["Overlapping effective periods are rejected.", "Missing governance or templates keep readiness blocked."], evidence: [{ file: "tests/operational-domain.test.ts", level: "domain", assertion: "WF-011 CPR-001 CPR-007 CPR-008 CPR-012 preserves effective canonical programme versions and computes independent readiness signals" }, { file: "tests/e2e/operational-expansion.spec.ts", level: "browser", assertion: "WF-011 validates the canonical programme workspace and downloads its profile manifest" }, { file: "tests/e2e/operational-master-data-tabs.spec.ts", level: "browser", assertion: "WF-011 verifies every country-programme tab and its governed maintenance boundaries" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-011 creates a non-overlapping programme through the visible connected form and verifies persistence after reload" }]
  },
  {
    id: "WF-012", title: "Correct protected data and reconcile downstream impact", family: "Data Quality and Corrections", canonicalSection: "corrections",
    purpose: "Request, evidence, independently authorize and atomically apply a protected-field correction.",
    actors: ["Requester", "Independent approver", "Second approver for high risk", "Platform Admin operator"],
    preconditions: ["The target version is frozen and the field policy permits correction.", "Governed correction evidence exists."],
    steps: [
      { actor: "Requester", action: "Identify target, original value, proposed value, reason and evidence.", systemResult: "A Requested correction is bound to the original version." },
      { actor: "Independent approver", action: "Verify the evidence and downstream impact.", systemResult: "Separation of duties prevents self-approval." },
      { actor: "Second approver", action: "Authorize a high-risk protected-field change.", systemResult: "The required approval chain is immutable." },
      { actor: "Authorized operator", action: "Apply the correction atomically and trigger recalculation or supersession.", systemResult: "Target, derived impacts and reconciliation state update together." },
      { actor: "Authorized user", action: "Export the filtered correction queue.", systemResult: "The export records applied filters, scope, SLA and counts." }
    ],
    terminalOutcome: "Recalculated and reconciled", persistedArtifacts: ["Correction request", "evidence", "approval chain", "before/after values", "impact and audit events"], exportArtifacts: ["Filtered correction queue JSON"],
    failurePaths: ["Stale targets, missing evidence and self-approval are rejected.", "Locked reports are superseded rather than overwritten."], evidence: [{ file: "tests/operational-domain.test.ts", level: "domain", assertion: "WF-012 ACR-006 ACR-007 applies one authorized canonical correction atomically and records every derived impact" }, { file: "tests/e2e/cpmt-operational-tabs.spec.ts", level: "browser", assertion: "WF-012 exports the canonical correction evidence package and verifies authority boundaries" }, { file: "tests/e2e/operational-ui-completion.spec.ts", level: "browser", assertion: "WF-012 derives target version and original value through the visible correction workspace while withholding server-owned controls" }]
  },
  {
    id: "WF-013", title: "Assure and activate an agreement", family: "Agreements and Assurance", canonicalSection: "agreements",
    purpose: "Verify the decision, agreement terms, signatures and activation evidence for a UNDP-managed award.",
    actors: ["National Coordinator", "CPMT assurance user"],
    preconditions: ["A provenance-linked grant is in Agreement preparation.", "Its approved decision is terminal and attested.", "A grant-linked governed D17 version is available."],
    steps: [
      { actor: "National Coordinator", action: "Reconcile parties, workplan and tranches, freeze the approved grant baseline, and link the exact D17 version.", systemResult: "Agreement preparation is open against one canonical grant and attested decision baseline." },
      { actor: "CPMT assurance user", action: "Create one grant-linked assurance record and verify decision version/checksum, approved amount, D17 checksum and findings.", systemResult: "The agreement reaches Agreement checked without changing the grant or NSC outcome." },
      { actor: "National Coordinator", action: "Move the governed grant to Sent for signature.", systemResult: "Signature assurance cannot occur out of sequence." },
      { actor: "CPMT assurance user", action: "Confirm the fully signed version, effective signatory authority and activation conditions.", systemResult: "The exact assurance version is frozen at Activated and projected to the grant." },
      { actor: "National Coordinator", action: "Record the grant as Signed and then Active using the terminal assurance projection.", systemResult: "Country delivery state advances without typing over CPMT assurance evidence." }
    ],
    terminalOutcome: "Activated", persistedArtifacts: ["Decision link", "agreement version", "signature status", "assurance and activation evidence"], exportArtifacts: ["Scoped agreement queue JSON"],
    failurePaths: ["Duplicate, out-of-sequence or cross-scope assurance is rejected.", "Missing signatures, mismatched authority or an unrelated D17 version blocks activation.", "An agreement cannot change the approved decision, amount or underlying authority source."], evidence: [domainMatrix("WF-013", "submits agreement test data through Activated"), { file: "tests/e2e/decision-grant-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-013 visibly opens agreement preparation, uploads and links an exact D17 version, completes independent CPMT assurance, records Signed and activates the durable grant after reload" }, queueExportBrowser("WF-013")]
  },
  {
    id: "WF-014", title: "Reconcile grant finance", family: "Finance and Reconciliation", canonicalSection: "finance",
    purpose: "Match authoritative commitment and payment data, resolve variances and preserve reconciliation evidence.",
    actors: ["CPMT finance user", "UNDP finance source owner", "CPMT reporting reviewer"],
    preconditions: ["The grant exists in the active CPMT assignment.", "The UNDP finance source owner has supplied an authoritative versioned finance reference through the approved external source boundary."],
    steps: [
      { actor: "UNDP finance source owner", action: "Supply the authoritative transaction snapshot, source version and freshness evidence through the approved external integration.", systemResult: "The local workflow records the external source identity without granting the source owner programme or platform-administration authority." },
      { actor: "CPMT finance user", action: "Match grant, commitment, payment, currency and source reference.", systemResult: "The source-matched local version is retained." },
      { actor: "CPMT finance user", action: "Review the variance and record its explanation.", systemResult: "Unresolved variance remains visible." },
      { actor: "CPMT finance user", action: "Apply the authorized local resolution and confirm reconciliation.", systemResult: "The record reaches Reconciled with source and decision history." },
      { actor: "CPMT reporting reviewer", action: "Review the country/programme exception and reporting impact.", systemResult: "Accepted control totals are available to reporting without changing authoritative source transactions." }
    ],
    terminalOutcome: "Reconciled", persistedArtifacts: ["Source values", "variance", "resolution", "reconciliation history"], exportArtifacts: ["Scoped finance queue JSON"],
    failurePaths: ["Incomplete source values or reconciliation notes block progression.", "Banking credentials are never collected."], evidence: [domainMatrix("WF-014", "submits complete finance data through Reconciled"), queueExportBrowser("WF-014")]
  },
  {
    id: "WF-015", title: "Resolve safeguards and risk conditions", family: "Safeguards and Risk", canonicalSection: "safeguards",
    purpose: "Screen a risk, assign a condition, review evidence and close only when criteria are met.",
    actors: ["CPMT safeguards user"],
    preconditions: ["The grant and relevant risk or incident evidence are in assignment scope."],
    steps: [
      { actor: "CPMT safeguards user", action: "Classify the risk type and severity.", systemResult: "The screened risk is versioned." },
      { actor: "CPMT safeguards user", action: "Assign the required condition and owner.", systemResult: "The condition remains visible until resolved." },
      { actor: "CPMT safeguards user", action: "Assess the governed evidence.", systemResult: "The record reaches Evidence reviewed." },
      { actor: "CPMT safeguards user", action: "Confirm the closure criteria.", systemResult: "The case reaches Closed." }
    ],
    terminalOutcome: "Closed", persistedArtifacts: ["Risk screen", "condition", "evidence assessment", "closure confirmation"], exportArtifacts: ["Scoped safeguards queue JSON"],
    failurePaths: ["Unconfirmed closure criteria or missing evidence block closure.", "Out-of-scope or unassigned cases remain unavailable to the assigned UNDP user."], evidence: [domainMatrix("WF-015", "submits safeguards evidence through Closed"), queueExportBrowser("WF-015")]
  },
  {
    id: "WF-016", title: "Validate and acknowledge a UNDP data exchange", family: "Reporting and Data Exchange", canonicalSection: "data-exchange",
    purpose: "Receive a versioned authoritative feed, validate schema, reconcile exceptions and retain acknowledgement.",
    actors: ["CPMT data-exchange user", "UNDP source-system owner"],
    preconditions: ["The source system, source version and exchange schema are identified.", "The approved source-system connection and service identity remain an external production integration."],
    steps: [
      { actor: "UNDP source-system owner", action: "Supply the authorized immutable source payload and versioned schema contract through the approved external boundary.", systemResult: "The source identity and checksum are available for governed local validation without granting platform-administration authority." },
      { actor: "CPMT data-exchange user", action: "Register the received source and immutable source version.", systemResult: "The exchange reaches Received." },
      { actor: "CPMT data-exchange user", action: "Run schema validation and record warnings or rejection.", systemResult: "Validation status is preserved." },
      { actor: "CPMT data-exchange user", action: "Resolve mapping and reconciliation exceptions.", systemResult: "The exchange reaches Reconciled." },
      { actor: "CPMT data-exchange user", action: "Record the governed local acknowledgement after source and completeness checks pass.", systemResult: "The exchange reaches Acknowledged; this does not claim a live production source connection." }
    ],
    terminalOutcome: "Acknowledged", persistedArtifacts: ["Source/version", "schema result", "exceptions", "reconciliation", "acknowledgement"], exportArtifacts: ["Scoped data-exchange queue JSON"],
    failurePaths: ["Rejected schemas or unresolved exceptions prevent acknowledgement.", "A missing immutable source version or source identity prevents governed processing."], evidence: [domainMatrix("WF-016", "submits exchange test data through Acknowledged"), queueExportBrowser("WF-016")]
  },
  {
    id: "WF-017", title: "Register, assess and maintain a grantee organization", family: "Organization and Grantee Directory",
    purpose: "Maintain canonical identity, eligibility, contacts, relationships, duplicate disposition and status history.",
    actors: ["Programme Assistant", "National Coordinator", "Platform administrator"],
    preconditions: ["Legal identity and registration evidence are available."],
    steps: [
      { actor: "Programme team", action: "Create or locate the canonical organization and record legal identity, aliases, contacts and relationships.", systemResult: "Duplicate candidates are explained before creation or merge." },
      { actor: "National Coordinator", action: "Record a governed eligibility assessment with rule and evidence versions.", systemResult: "Eligibility history is effective-dated." },
      { actor: "Programme team", action: "Link applications, grants, people and programme relationships.", systemResult: "The grantee graph remains navigable and scoped." },
      { actor: "Platform administrator", action: "If confirmed, merge a duplicate and retain the reversible manifest.", systemResult: "Relationships repoint transactionally and rollback remains available." },
      { actor: "Authorized user", action: "Export the applied organization view.", systemResult: "Only filtered, in-scope directory rows are present." }
    ],
    terminalOutcome: "Canonical active or historically resolved organization record", persistedArtifacts: ["Organization identity", "eligibility history", "relationships", "quality issues", "merge/rollback manifest"], exportArtifacts: ["Applied organization directory CSV"],
    failurePaths: ["Potential duplicates require human disposition.", "Out-of-scope records return not found.", "Unsafe financial credentials are rejected."], evidence: [{ file: "tests/operational-domain.test.ts", level: "domain", assertion: "WF-017 validates identity, eligibility, merge and rollback" }, { file: "tests/e2e/operational-expansion.spec.ts", level: "browser", assertion: "WF-017 downloads and validates the applied directory CSV" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-017 creates canonical organization data through the visible connected form and verifies persistence after reload" }]
  },
  {
    id: "WF-018", title: "Govern people, appointments and committees", family: "People, Appointments and Committees",
    purpose: "Maintain person identity, effective authority, delegation, recusal, committee membership and quorum evidence.",
    actors: ["Programme Assistant", "National Coordinator", "Committee secretariat", "Platform administrator"],
    preconditions: ["Person and organization identity records exist.", "Appointment evidence and effective dates are known."],
    steps: [
      { actor: "Programme team", action: "Create or update the person with affiliations and protected contact details.", systemResult: "Role-scoped views redact contact fields where required." },
      { actor: "Authorized owner", action: "Create and approve an effective appointment with authority and scope.", systemResult: "Access resolves from active appointments, not nominal role alone." },
      { actor: "Committee secretariat", action: "Add effective membership and record seat, voting status and evidence.", systemResult: "The roster resolves for the meeting date." },
      { actor: "Member", action: "Declare conflicts, delegation or recusal.", systemResult: "Protected records and quorum update immediately." },
      { actor: "Authorized user", action: "Export the effective-date roster.", systemResult: "The CSV contains governed roster fields and omits private contact data." }
    ],
    terminalOutcome: "Effective authority and committee roster available for governed decisions", persistedArtifacts: ["Person", "appointment", "delegation", "membership", "conflict declaration", "quorum evidence"], exportArtifacts: ["Effective-date committee roster CSV"],
    failurePaths: ["Expired or revoked authority is removed immediately.", "A person with dependent appointments cannot be silently deactivated."], evidence: [{ file: "tests/operational-domain.test.ts", level: "domain", assertion: "WF-018 validates effective authority, conflicts, dependencies and quorum" }, { file: "tests/e2e/operational-expansion.spec.ts", level: "browser", assertion: "WF-018 downloads and validates the redacted roster CSV" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-018 visibly creates person, committee and pending appointment records, reloads them and completes independent approval" }]
  },
  {
    id: "WF-019", title: "Configure, activate and amend a reporting cycle", family: "Reporting-Cycle Administration",
    purpose: "Govern schedule, eligibility, indicators, templates, sections and validation rules with four-eyes activation and safe amendment.",
    actors: ["Platform administrator", "Independent second approver"],
    preconditions: ["The reporting calendar, template set, indicator set and country assignments are defined."],
    steps: [
      { actor: "Platform administrator", action: "Create the draft cycle and enter ordered schedule, eligibility, sections, word limits and validations.", systemResult: "Configuration is stored as a versioned draft." },
      { actor: "Platform administrator", action: "Preview assignment and downstream impact.", systemResult: "Countries and reports affected are explicit." },
      { actor: "Independent second approver", action: "Approve activation under four-eyes control.", systemResult: "The cycle moves through Scheduled to Open." },
      { actor: "Platform administrator", action: "For a material change, clone a superseding draft and choose report disposition.", systemResult: "The original remains immutable and recipients receive deduplicated events." },
      { actor: "Platform administrator", action: "Close the cycle after reports are locked or dispositioned.", systemResult: "The reporting cycle reaches its controlled terminal state." }
    ],
    terminalOutcome: "Closed cycle or approved superseding amendment", persistedArtifacts: ["Versioned configuration", "approval chain", "assignment impact", "predecessor/successor links", "recipient events"], exportArtifacts: ["AMR outputs governed by the cycle"],
    failurePaths: ["Overlapping identity scopes and unordered dates are rejected.", "One actor cannot complete both approvals."], evidence: [{ file: "tests/operational-domain.test.ts", level: "domain", assertion: "WF-019 validates four-eyes activation and generates the governed four-format output set" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-019 visibly creates and opens a cycle, then clones a material amendment and verifies successor impact and recipient events" }]
  },
  {
    id: "WF-020", title: "Open and resolve an account-scoped support case", family: "Support",
    purpose: "Give a signed-in user a durable support request with status and case history.",
    actors: ["Signed-in user"],
    preconditions: ["The user is signed in."],
    steps: [
      { actor: "User", action: "Choose a category and enter subject and description.", systemResult: "A durable Open case and reference are created." },
      { actor: "User", action: "Reopen the case and add a progress update.", systemResult: "The history records the actor and timestamp." },
      { actor: "User", action: "Set the case to Resolved with a resolution note.", systemResult: "Resolved is retained after reload." }
    ],
    terminalOutcome: "Resolved", persistedArtifacts: ["Support case", "account scope", "status history"], exportArtifacts: [],
    failurePaths: ["Missing category, subject or description is rejected.", "Another account cannot access the case."], evidence: [domainMatrix("WF-020", "creates, updates and resolves an isolated support case"), { file: "tests/e2e/principal-journeys.spec.ts", level: "browser", assertion: "WF-020 resolves a case and verifies persistence after reload" }]
  },
  {
    id: "WF-021", title: "Complete role-aware learning", family: "Learning",
    purpose: "Retain lesson completion against only the courses and lessons assigned to the active role.",
    actors: ["Signed-in learner"],
    preconditions: ["The user is signed in and has a role-aware course catalogue."],
    steps: [
      { actor: "Learner", action: "Open an assigned course and lesson.", systemResult: "Only role-eligible learning content is shown." },
      { actor: "Learner", action: "Mark each lesson complete.", systemResult: "Progress is saved with optimistic version control." },
      { actor: "Learner", action: "Reload or return later.", systemResult: "Course percentage and completed lessons are restored." }
    ],
    terminalOutcome: "All selected course lessons complete", persistedArtifacts: ["Account/role-scoped course progress", "version and update time"], exportArtifacts: [],
    failurePaths: ["Unknown courses or lessons are rejected.", "Stale progress updates return a conflict."], evidence: [domainMatrix("WF-021", "completes valid lessons and rejects cross-role or stale updates"), { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-021 saves and reloads backend learning progress" }]
  },
  {
    id: "WF-022", title: "Save work and retain assistant history", family: "Saved Items and Assistant",
    purpose: "Persist account-isolated saved resources and scoped assistant conversations.",
    actors: ["Signed-in user"],
    preconditions: ["The user is signed in."],
    steps: [
      { actor: "User", action: "Save a resource or workflow item.", systemResult: "The item ID is added to the account collection." },
      { actor: "User", action: "Use the assistant in a named workspace scope.", systemResult: "Messages, sources and ideas are stored under that role and scope." },
      { actor: "User", action: "Open Saved items or AI Chat History after reload.", systemResult: "The collection is restored without exposing another account's history." }
    ],
    terminalOutcome: "Saved collection and scoped conversation restored", persistedArtifacts: ["Saved item IDs", "role/scope assistant snapshot"], exportArtifacts: [],
    failurePaths: ["Public users cannot persist account collections.", "Cross-role reads return an empty isolated history."], evidence: [domainMatrix("WF-022", "saves items and restores isolated assistant history"), { file: "tests/e2e/principal-journeys.spec.ts", level: "browser", assertion: "WF-022 restores saved items and scoped assistant history after reload" }]
  },
  {
    id: "WF-023", title: "Save preferences and export lifecycle evidence", family: "Profile and Evidence Export",
    purpose: "Persist account preferences and export a read-only, role-scoped lifecycle evidence package without creating an authoritative restore path.",
    actors: ["Signed-in operational user", "Privileged user"],
    preconditions: ["The user is signed in.", "Lifecycle records and evidence remain within the active role assignment."],
    steps: [
      { actor: "User", action: "Choose language and notification preferences and save.", systemResult: "Account preferences persist after reload." },
      { actor: "Operational user", action: "Export the lifecycle evidence package.", systemResult: "Role-scoped records, cases, preferences and available evidence bytes are included in versioned JSON." },
      { actor: "Operational user", action: "Inspect or retain the downloaded package.", systemResult: "The package identifies itself as read-only evidence and cannot replace governed records." }
    ],
    terminalOutcome: "Preferences retained and read-only lifecycle evidence exported", persistedArtifacts: ["Preferences"], exportArtifacts: ["Read-only lifecycle evidence JSON with embedded evidence bytes"],
    failurePaths: ["Out-of-scope records and evidence are excluded from the package.", "No UI, client action or backend endpoint accepts the package as authoritative workflow state."], evidence: [domainMatrix("WF-023", "persists preferences and exposes no authoritative lifecycle import method"), { file: "tests/e2e/principal-journeys.spec.ts", level: "browser", assertion: "WF-023 exports and parses read-only role-scoped evidence while exposing no import control" }, { file: "server/smoke.ts", level: "api", assertion: "WF-023 rejects the retired workspace-import endpoint without changing governed records" }]
  },
  {
    id: "WF-024", title: "Inspect platform health and route governed administration", family: "UNDP Platform Administration",
    purpose: "Give the Platform Admin one truthful cross-system view while every business change remains in its canonical governed workspace.",
    actors: ["Platform administrator"],
    preconditions: ["The user has an active Platform Admin session.", "The local backend is available for live counts, diagnostics and retained audit."],
    steps: [
      { actor: "Platform administrator", action: "Open the overview and refresh live status.", systemResult: "Counts are derived from current workflow, operational, document, session and prepared-content data." },
      { actor: "Platform administrator", action: "Open Data & Documents or Access & Audit and choose the relevant record family.", systemResult: "The hub links to the canonical programme, organization, people, committee, correction or reporting-cycle workspace without a duplicate queue." },
      { actor: "Platform administrator", action: "Complete any authorized business change in that owning workspace.", systemResult: "The owning workflow applies its native scope, version, evidence and audit controls." },
      { actor: "Platform administrator", action: "Open System Operations and refresh diagnostics and audit.", systemResult: "Only actual local services and retained backend/domain events are shown; unavailable enterprise controls are explicitly not represented." }
    ],
    terminalOutcome: "Current platform status reviewed and any required change routed to its governed owner", persistedArtifacts: ["Canonical record version and audit event when a governed change is made", "retained administrative and domain audit trail"], exportArtifacts: [],
    failurePaths: ["Non-administrative roles are denied.", "Backend unavailability shows an explicit unavailable state rather than demo counts.", "Enterprise identity, incident, job and deployment controls are not offered without authoritative systems."], evidence: [{ file: "tests/end-to-end-workflows.test.ts", level: "domain", assertion: "WF-024 keeps five bounded administration destinations and routes changes to governed systems" }, { file: "server/smoke.ts", level: "api", assertion: "WF-024 returns real overview, diagnostics and audit while retired synthetic endpoints remain absent" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-024 exposes live diagnostics and canonical administration links without synthetic actions" }]
  },
  {
    id: "WF-025", title: "Run the complete grant lifecycle golden path", family: "Composite Grant Lifecycle",
    purpose: "Prove that canonical organization and programme data flow through application, review, decision, grant delivery, results, AMR and correction without broken lineage.",
    actors: ["Programme team", "Reviewer", "NSC", "CPMT programme user", "CPMT", "Platform administrator"],
    preconditions: ["Programme readiness, effective authority, templates and controlled vocabularies resolve."],
    steps: [
      { actor: "Programme team", action: "Validate the programme, organization and intake, then submit a complete application.", systemResult: "The frozen application cites canonical master data and documents." },
      { actor: "Reviewer", action: "Complete the independent evidence review.", systemResult: "The locked recommendation cites the frozen application." },
      { actor: "NSC and governed attestation authority", action: "Record the committee outcome, then separately attest the saved package under NC or eligible NSC authority.", systemResult: "Quorum, conflicts, minutes, outcome and attestation remain separately attributable." },
      { actor: "National Coordinator and CPMT assurance user", action: "Create the provenance-linked grant, complete D17 assurance, activate delivery, and retain monitoring, results and closure links.", systemResult: "Agreement and country delivery state remain distinct but canonically connected." },
      { actor: "National Coordinator or delegated Programme Assistant, then CPMT", action: "Freeze and endorse the country report, then independently validate, lock and generate outputs.", systemResult: "Only eligible validated results enter one reconciled snapshot; NSC oversight remains read-only." },
      { actor: "CPMT or Platform Admin", action: "Apply an independently authorized correction when needed.", systemResult: "Derived reporting impact recalculates without overwriting locked history." },
      { actor: "CPMT", action: "Generate the final output set.", systemResult: "DOCX, XLSX, PDF and JSON reconcile to the locked snapshot." }
    ],
    terminalOutcome: "Closed grant represented in a locked, exportable annual report with complete provenance", persistedArtifacts: ["Full organization-to-report relationship graph", "frozen versions", "authority snapshots", "audit trail", "correction lineage"], exportArtifacts: ["Application JSON", "programme manifest", "queue exports", "AMR DOCX/XLSX/PDF/JSON"],
    failurePaths: ["Every lifecycle boundary retains its own validation and role gate.", "Corrections supersede or recalculate; they never erase frozen evidence."], evidence: [{ file: "tests/operational-domain.test.ts", level: "contract", assertion: "WF-025 verifies the golden relationship, correction graph and reconciled output bytes" }, { file: "tests/e2e/decision-grant-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-025 visibly carries a frozen application through independent review, decision governance, separate attestation, provenance-linked grant creation, D17 assurance and grant activation" }, { file: "tests/e2e/monitoring-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-025 visibly creates and closes an assigned monitoring record with exact governed evidence and an inverse grant link" }, { file: "tests/e2e/amr-lifecycle-connected.spec.ts", level: "browser", assertion: "WF-025 visibly carries governed country results through NC or delegated-PA endorsement, CPMT validation, lock and verified output downloads" }, { file: "tests/e2e/backend-connected.spec.ts", level: "api", assertion: "WF-025 safely retries AMR terminal transactions and output generation without duplicate artifacts" }]
  },
  {
    id: "WF-026", title: "Approve an allocation and balanced recoding", family: "Allocations and Recodings", canonicalSection: "allocations",
    purpose: "Turn a governed funding envelope decision into an approved tranche, transfer, amendment, reversal or close-out event without losing double-entry evidence.",
    actors: ["CPMT allocation preparer", "Independent CPMT allocation reviewer"],
    preconditions: ["The funding envelope, programme and decision authority are in assignment scope.", "Evidence versions and effective date are recorded.", "Until enterprise SSO is connected, the preparer account ID is retained as local identity evidence and must differ from the authenticated CPMT reviewer."],
    steps: [
      { actor: "CPMT allocation preparer", action: "Enter the allocation event, envelope, amount, effective date, decision authority, evidence versions and stable preparer account ID.", systemResult: "A versioned Draft event is retained against the governed envelope." },
      { actor: "CPMT allocation preparer", action: "Submit the event for approval.", systemResult: "Currency, amount, evidence, QA blockers and balanced adjustment entries are validated." },
      { actor: "Independent CPMT allocation reviewer", action: "Review and approve the submitted event.", systemResult: "The authenticated reviewer must differ from the recorded preparer." },
      { actor: "Authorized user", action: "Download the applied allocation view and lineage manifest.", systemResult: "The file contains only authorized records, filters, source metadata and counts." }
    ],
    terminalOutcome: "Approved allocation event with balanced recoding evidence", persistedArtifacts: ["Funding envelope link", "allocation event version", "balanced entries", "evidence versions", "approval and audit history"], exportArtifacts: ["Allocation JSON lineage manifest"],
    failurePaths: ["Unbalanced entries, missing evidence, blocked QA or stale versions are rejected.", "The submitting actor cannot approve the same event."], evidence: [{ file: "tests/gms-package-integration.test.ts", level: "domain", assertion: "WF-026 submits and independently approves allocations and recodings" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-026 is exercised through the visible structured allocation and recoding UI" }, queueExportBrowser("WF-026")]
  },
  {
    id: "WF-027", title: "Import and reconcile authoritative financial data", family: "Financial Imports and Source Health", canonicalSection: "imports",
    purpose: "Ingest an immutable source snapshot, classify every row, approve its control totals and atomically apply a complete, explainable financial import.",
    actors: ["UNDP finance source preparer", "CPMT import validator", "Independent CPMT apply authority"],
    preconditions: ["A versioned source contract and immutable extract metadata exist.", "Every source row has a stable source transaction and line identity or an explicit disposition.", "Until enterprise SSO is connected, the source-preparer account ID is retained as local identity evidence and must differ from the authenticated CPMT apply authority."],
    steps: [
      { actor: "UNDP finance source preparer", action: "Register the source snapshot, query/job identifier, extraction time, parameters, schema, row count and amount.", systemResult: "The received import is traceable to one immutable source snapshot." },
      { actor: "UNDP finance source preparer", action: "Validate fields, mappings, duplicates, credits, dates, currency and expenditure classifications.", systemResult: "Every row becomes Accepted, Quarantined, Duplicate or Ignored and row/amount controls reconcile." },
      { actor: "UNDP finance source preparer", action: "Submit the validated import.", systemResult: "Unresolved validation or control-total differences block submission." },
      { actor: "CPMT import validator", action: "Validate the submitted import and its complete controls.", systemResult: "The source preparer cannot supply the independent apply identity and the ready version is frozen." },
      { actor: "Independent CPMT apply authority", action: "Apply and reconcile the validated import atomically.", systemResult: "Accepted ledger rows and dispositions persist once, with an idempotent audit trail." },
      { actor: "Authorized user", action: "Export the import and source-health manifest.", systemResult: "Parsed output reconciles source rows, source amount and all four disposition totals." }
    ],
    terminalOutcome: "Reconciled authoritative import with complete row and amount controls", persistedArtifacts: ["Source contract/version", "immutable snapshot metadata", "stable ledger identities", "row dispositions", "approval", "reconciliation audit"], exportArtifacts: ["Financial import JSON lineage manifest"],
    failurePaths: ["Missing stable keys, duplicate ambiguity, unclassified expenditure or incomplete controls block apply.", "A replay cannot create a second applied ledger result."], evidence: [{ file: "tests/gms-package-integration.test.ts", level: "domain", assertion: "WF-027 validates, approves, applies and reconciles every import row" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-027 is exercised through the visible structured import and reconciliation UI" }, queueExportBrowser("WF-027")]
  },
  {
    id: "WF-028", title: "Prepare and lock a country annual work plan", family: "COB and Annual Work Plans", canonicalSection: "budgets",
    purpose: "Build a normalized annual or close-down plan, compare prior budget and actuals, and complete the country, CPMT and required GM approval chain.",
    actors: ["National Coordinator", "CPMT budget reviewer", "GM approver"],
    preconditions: ["The budget cycle, cost-category version and programme are open and in scope.", "Each line identifies activity, category, request, co-financing, prior amount, actual and explanation.", "When GM approval is required, its stable account ID is retained as local identity evidence pending enterprise SSO and must differ from the submitter and CPMT clearer."],
    steps: [
      { actor: "National Coordinator", action: "Prepare normalized plan lines and review calculated request, co-financing and variance totals.", systemResult: "The Draft preserves every line and comparison value." },
      { actor: "National Coordinator", action: "Submit the complete plan.", systemResult: "Required lines, explanations, eligibility and blocking QA rules are validated." },
      { actor: "CPMT reviewer", action: "Record eligibility decision and rationale, then clear the plan.", systemResult: "The country submission and independent clearance are retained separately." },
      { actor: "GM approver", action: "Approve the cleared plan when the configured cycle requires it.", systemResult: "The current approved version is frozen." },
      { actor: "CPMT reviewer", action: "Lock the approved plan for the cycle.", systemResult: "The terminal plan remains exportable with its approval chain and totals." }
    ],
    terminalOutcome: "Locked annual work plan with reconciled comparison totals", persistedArtifacts: ["Budget cycle", "normalized plan lines", "calculated totals", "eligibility rationale", "clearance and approval chain", "locked version"], exportArtifacts: ["Annual work plan JSON lineage manifest"],
    failurePaths: ["Missing lines, explanations, eligibility or required approval block locking.", "Stale or out-of-order actions do not change the approved version."], evidence: [{ file: "tests/gms-package-integration.test.ts", level: "domain", assertion: "WF-028 takes a complete annual work plan through its approval chain" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-028 is exercised through the visible structured annual-work-plan UI" }, queueExportBrowser("WF-028")]
  },
  {
    id: "WF-029", title: "Resolve or govern a data-quality issue", family: "QA Issue Lifecycle", canonicalSection: "qa",
    purpose: "Turn a versioned rule finding into an assigned, evidenced and independently verified resolution or a time-bound approved waiver.",
    actors: ["Issue owner", "Independent CPMT verifier", "National Coordinator or CPMT waiver authority"],
    preconditions: ["The finding cites an active rule/version, entity and reproducible evidence.", "The issue is visible in the active assignment."],
    steps: [
      { actor: "Issue owner", action: "Assign the open issue and due date.", systemResult: "Ownership and SLA remain visible in the QA inbox." },
      { actor: "Issue owner", action: "Correct the source or propose an evidenced resolution.", systemResult: "The proposed resolution does not erase the original finding." },
      { actor: "Independent CPMT verifier", action: "Re-run or inspect the rule evidence and verify the resolution.", systemResult: "Verification identity and rule version are audited." },
      { actor: "Independent CPMT verifier", action: "Close the verified issue.", systemResult: "The authenticated closer must differ from the resolution proposer, and dependent blockers are released." },
      { actor: "National Coordinator or CPMT waiver authority", action: "When correction is not possible, approve a reasoned, review-dated waiver.", systemResult: "The waiver is explicit, time-bound and reportable." }
    ],
    terminalOutcome: "Closed verified issue or governed time-bound waiver", persistedArtifacts: ["Rule/version", "finding evidence", "assignment", "resolution", "verification", "waiver and review date", "audit history"], exportArtifacts: ["QA inbox JSON lineage manifest"],
    failurePaths: ["An issue cannot close before independent verification.", "Missing waiver reason or review date blocks waiver."], evidence: [{ file: "tests/gms-package-integration.test.ts", level: "domain", assertion: "WF-029 assigns, resolves, verifies and closes a QA issue" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-029 is exercised through the visible structured QA remediation and verification UI" }, queueExportBrowser("WF-029")]
  },
  {
    id: "WF-030", title: "Calculate and decide a programme transition assessment", family: "Transition Assessments", canonicalSection: "transitions",
    purpose: "Calculate a versioned readiness assessment from traceable source components while reserving the final decision for an authorized human reviewer.",
    actors: ["CPMT assessment lead", "Regional reviewer", "CPMT reviewer", "CPMT decision maker", "Independent CPMT publisher"],
    preconditions: ["The programme, candidate rule set and all required source snapshots are identified.", "Source freshness has been confirmed.", "Regional review, CPMT review, decision and publication use distinct stable account IDs recorded as local identity evidence pending enterprise SSO."],
    steps: [
      { actor: "CPMT assessment lead", action: "Prepare the assessment inputs and source snapshot references, then calculate the candidate score.", systemResult: "A Draft retains every component, raw value, score and rule-set version; missing or stale components block calculation." },
      { actor: "Regional reviewer", action: "Provide the stable reviewer identity recorded when the assessment enters regional review.", systemResult: "The regional review identity is retained separately from later reviewers and decision makers." },
      { actor: "CPMT reviewer", action: "Review the evidence and calculated result and record the review note under a distinct account ID.", systemResult: "The assessment enters CPMT review without collapsing regional and CPMT identities." },
      { actor: "CPMT decision maker", action: "Record the final decision, effective date and any override rationale under a third distinct account ID.", systemResult: "The human decision is distinct from the computed recommendation and both reviews." },
      { actor: "Independent CPMT publisher", action: "Record a fourth distinct publication identity and publish the decided assessment.", systemResult: "The published version and source lineage become immutable and exportable." }
    ],
    terminalOutcome: "Published transition assessment with human decision and reproducible score", persistedArtifacts: ["Rule-set version", "component values and scores", "source snapshots", "review", "final decision", "override rationale", "published version"], exportArtifacts: ["Transition assessment JSON lineage manifest"],
    failurePaths: ["Incomplete or stale evidence blocks calculation.", "The system cannot publish a computed score without a human decision."], evidence: [{ file: "tests/gms-package-integration.test.ts", level: "domain", assertion: "WF-030 calculates, reviews, decides and publishes a transition assessment" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-030 is exercised through the visible structured transition assessment UI" }, queueExportBrowser("WF-030")]
  },
  {
    id: "WF-031", title: "Publish an official reporting period and projection", family: "Official Reporting and Projections", canonicalSection: "reporting",
    purpose: "Freeze an official reporting period only after authoritative source, QA, reconciliation and approval gates pass, then generate a scoped lineage-complete output.",
    actors: ["CPMT reporting lead", "Reconciliation signatory", "Publication approver", "Independent CPMT publisher"],
    preconditions: ["Period dates, source snapshots, rules and parameter versions are fixed.", "Required projection assumptions and outputs are versioned.", "Reconciliation and publication-approval account IDs are distinct local identity evidence pending enterprise SSO and both differ from the authenticated publisher."],
    steps: [
      { actor: "CPMT reporting lead", action: "Prepare the working period and attach authoritative source snapshots, rules and parameters.", systemResult: "The working view records all source and calculation versions." },
      { actor: "Reconciliation signatory", action: "Provide the accountable reconciliation sign-off identity after source controls reconcile.", systemResult: "Unreconciled sources or unresolved quality gates remain explicit and block readiness." },
      { actor: "Publication approver", action: "Provide a distinct publication and projection approval identity.", systemResult: "The working period can advance to Ready for sign-off only after both governed approvals and all source gates resolve." },
      { actor: "Independent CPMT publisher", action: "Publish the ready period as an authenticated actor distinct from both sign-off identities.", systemResult: "An immutable official version is available within authorized scope." },
      { actor: "Authorized user", action: "Download and parse the reporting and projection manifest.", systemResult: "The export reconciles record count, filters, scope, source snapshots, rule and parameter versions." }
    ],
    terminalOutcome: "Published official period with approved projection and lineage-complete export", persistedArtifacts: ["Period identity", "source snapshots", "rule/parameter versions", "QA dispositions", "accountable sign-off identities", "published version and audit history"], exportArtifacts: ["Official reporting JSON lineage manifest"],
    failurePaths: ["Unreconciled sources, blocking QA, missing or duplicate sign-off identities prevent publication.", "Unauthorized roles and a publisher matching either signatory cannot publish or retrieve out-of-scope periods."], evidence: [{ file: "tests/gms-package-integration.test.ts", level: "domain", assertion: "WF-031 resolves publication gates and produces a reconciled reporting manifest" }, { file: "tests/e2e/backend-connected.spec.ts", level: "browser", assertion: "WF-031 is exercised through the visible structured official-reporting UI" }, queueExportBrowser("WF-031")]
  }
];

export function workflowsForRoute(path: string) {
  const ids = new Set(workflowCodesForRoute(path));
  return END_TO_END_WORKFLOWS.filter((workflow) => ids.has(workflow.id));
}

export { routePrefixesForWorkflow, workflowCodeForRoute };
