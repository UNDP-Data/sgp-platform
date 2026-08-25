# Internal system workflow and functionality map

Generated 2026-08-23T04:05:38.367Z. This is the executable local-backend map for all 68 internal routes.

## Coherence result

All 68 signed-in routes have an identified local backend owner. The remaining gaps are external production integrations or institutional approvals, not orphaned local routes.

## Grant lifecycle

| Phase | Unit of work | Scope / cadence | Gate and controlled outcome | Re-entry policy | Principal host |
| --- | --- | --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | Effective country-programme strategy and governance version | programme / once-per-version | programme-readiness approval; Approved strategy, governance and programme readiness | Create a successor strategy version; never rewrite an approved predecessor. | /workspace/programmes/:programmeId |
| P01 — Call for Proposals Design & Launch | Versioned call and applicant guidance set | call / per-call | launch clearance; Versioned call open with active rules/templates | Amend through a new call/template version; preserve submissions against their original version. | /workspace/programmes/:programmeId; /workspace/intake |
| P02 — Project Proponent Profile & Eligibility | Canonical organization and dated eligibility assessment | organization / per-organization-assessment | eligibility decision; Eligibility outcome and canonical applicant link | Reassess on expiry or material change while retaining earlier outcomes. | /workspace/organizations/:organizationId; /workspace/proposals/:proposalId |
| P03 — Concept Paper, Community Problem & Planning Support | Concept and planning-support version | application / per-application | concept submission; Concept/community/baseline/planning support submitted | Revise until submitted; freeze each submitted version and link planning-support iterations. | /workspace/proposals/:proposalId |
| P04 — NC Screening & Full Proposal Development | Screening decision plus full-proposal version | application / per-application | advance, return or decline; NC screen and full proposal version ready or returned | Returned applications create a traceable revision; screened versions remain immutable. | /workspace/proposals/:proposalId; /workspace/corrections |
| P05 — Technical Review, Country Governance Decision & Revision | Independent review and agenda-item decision | application / per-application | committee decision with quorum and conflict controls; Traceable review, quorum and governance outcome | Revisions create a new proposal/review package; attested decisions are corrected or superseded. | /workspace/reviews/:reviewId; /workspace/decisions/:decisionId |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | Clearance and agreement package | grant / per-grant | assurance and signature readiness; Safeguards/verification complete and agreement ready | Unmet conditions return to their owner; signed versions are superseded, not overwritten. | /workspace/grants/:grantId; /workspace/agreements/:agreementId; /workspace/safeguards/:caseId |
| P07 — MOA Signing & First Disbursement | Effective agreement and tranche event | grant / per-grant | signature and first-disbursement authorization; Fully signed/activated and first tranche status evidenced | Each tranche is an append-only event; failed conditions remain open until resolved. | /workspace/grants/:grantId; /workspace/agreements/:agreementId; /workspace/finance/:financeId |
| P08 — Implementation, Progress Reporting & Field Monitoring | Reporting period, monitoring visit or tranche cycle | grant / recurring | continue, release, correct or escalate; Progress/monitoring/action/tranche decision evidence | Recurring cycles append new reports, visits and corrective actions; attested evidence is immutable. | /workspace/grants/:grantId; /workspace/monitoring/:monitoringId; /workspace/results/:resultId |
| P09 — Final Results, Financial Closure & Acquittal | Technical, financial and asset closure package | grant / per-grant | closure or return for evidence/adjustment; Technical/financial/result/asset closure complete or returned | A locked closure is corrected by governed supersession with preserved before/after lineage. | /workspace/grants/:grantId; /workspace/results/:resultId |
| P10 — Knowledge Capture, Products & Replication | Rights-cleared knowledge or uptake product version | portfolio / on-demand | publish, restrict, revise or withhold; Publish/restrict decision remains in existing knowledge governance | Publication changes create a new cleared version; source evidence and earlier rights decisions remain retained. | LinkedDocumentsPanel; /workspace/knowledge interface |
| P11 — Global Reporting, PIR / AMR & RMF QA | Country reporting snapshot and official reporting period | portfolio / recurring | independent validation, lock and publication; Country submission validated, locked and aggregated | Locked periods are superseded or corrected through governed workflows; they are never edited in place. | /workspace/amr/:amrId; /platform-admin/reporting-cycles/:cycleId |

## Executable workflow families

These families are the cumulative functional inventory across every account type, not a universal user menu. Each account keeps its role- and assignment-specific navigation and sees only its authorized pages.

The signed-in route map contains 68 route patterns. Its 29 non-overview workspace destinations are cumulative across roles; `universalWorkspaceMenu` is `false`. The compact JSON map exports each role's home, navigation IDs, destination entitlements and group counts without duplicating page content.

| Family | Stages | Create authority | Stage owners | Required fields |
| --- | --- | --- | --- | --- |
| Intake | Received → Organization matched → Validated → Accepted to country process | programme-assistant, national-coordinator | programme-assistant/national-coordinator → programme-assistant/national-coordinator → programme-assistant/national-coordinator → programme-assistant/national-coordinator | 10 |
| Grant Applications | Draft → Complete → In review → Decision package | programme-assistant, national-coordinator | programme-assistant/national-coordinator → programme-assistant/national-coordinator → national-coordinator → national-coordinator | 21 |
| Application Review | Assigned → Conflict cleared → Evidence assessed → Recommendation locked | national-coordinator | reviewer/national-coordinator → reviewer → reviewer → reviewer | 13 |
| Meetings and Decisions | Pack prepared → Conflicts recorded → NSC decision → Outcome attested | national-coordinator | national-coordinator → nsc → nsc → nsc/national-coordinator | 17 |
| Grants | Approved → Agreement preparation → Sent for signature → Signed → Active → Suspended → Closing → Closed → Cancelled | national-coordinator | programme-assistant/national-coordinator → programme-assistant/national-coordinator → programme-assistant/national-coordinator → national-coordinator → programme-assistant/national-coordinator → national-coordinator/cpmt → programme-assistant/national-coordinator → national-coordinator/cpmt → national-coordinator/cpmt | 9 |
| Monitoring and Field Visits | Planned → Evidence captured → Follow-up assigned → Closed | programme-assistant, national-coordinator | programme-assistant/reviewer/national-coordinator → reviewer → national-coordinator → programme-assistant/national-coordinator | 14 |
| Results | Entered → Evidence linked → Country validated → Reporting ready | programme-assistant, national-coordinator | programme-assistant/national-coordinator → national-coordinator → cpmt → cpmt | 15 |
| Documents and Knowledge | Nomination draft → Nominated → Rights recommended → Publication decided → AI/API decided | programme-assistant, national-coordinator | programme-assistant/national-coordinator → national-coordinator → cpmt → cpmt → cpmt | 8 |
| Analytics and Exports | Source current → Quality checked → Scope applied → Export authorized | national-coordinator, cpmt | national-coordinator → national-coordinator/cpmt → national-coordinator/cpmt → national-coordinator/cpmt | 7 |
| Agreements and Assurance | Decision verified → Agreement checked → Signed → Activated | cpmt | cpmt → cpmt → cpmt → cpmt | 12 |
| Finance and Reconciliation | Source matched → Variance reviewed → Resolved → Reconciled | cpmt | cpmt → cpmt → cpmt → cpmt | 20 |
| Safeguards and Risk | Screened → Condition assigned → Evidence reviewed → Closed | cpmt | cpmt → cpmt → cpmt → cpmt | 16 |
| Reporting and Data Exchange | Received → Validated → Reconciled → Acknowledged | cpmt | cpmt → cpmt → cpmt → cpmt | 10 |
| Country Programmes | Preparing strategy → Active → Suspended → Closed → Superseded | national-coordinator, platform-admin | programme-assistant/national-coordinator/cpmt/platform-admin → programme-assistant/national-coordinator/cpmt/platform-admin → programme-assistant/national-coordinator/cpmt/platform-admin →  →  | 7 |
| Results and AMR | Projects selected → Aggregated → Country endorsed → CPMT validated → Returned → Locked → Superseded | national-coordinator | national-coordinator → national-coordinator → national-coordinator/programme-assistant → cpmt → national-coordinator/cpmt → cpmt →  | 5 |
| Data Quality and Corrections | Requested → Triaged → Evidence required → Evidence verified → Authorized → Applied → Recalculation pending → Reconciled → Rejected → Withdrawn | programme-assistant, national-coordinator, cpmt, platform-admin | programme-assistant/national-coordinator/cpmt/platform-admin → cpmt/platform-admin → cpmt/platform-admin → cpmt/platform-admin → cpmt/platform-admin → platform-admin → platform-admin →  →  →  | 7 |
| Allocations and Recodings | DRAFT → PENDING_REVIEW → CHANGES_REQUESTED → APPROVED → CANCELLED → SUPERSEDED | cpmt | cpmt → cpmt → cpmt → cpmt →  →  | 5 |
| Financial Imports and Source Health | RECEIVED → VALIDATING → QUARANTINED → READY → APPLIED → REJECTED → FAILED → RECONCILED | cpmt | cpmt → cpmt → cpmt → cpmt → cpmt →  → cpmt →  | 4 |
| COB and Annual Work Plans | DRAFT → SUBMITTED → ELIGIBILITY_REVIEW → REVISION_REQUESTED → CPMT_CLEARED → GM_APPROVED → WITHDRAWN → LOCKED | programme-assistant, national-coordinator | programme-assistant/national-coordinator → cpmt → cpmt → programme-assistant/national-coordinator → cpmt → cpmt →  →  | 3 |
| QA Issue Lifecycle | OPEN → ASSIGNED → IN_PROGRESS → RESOLUTION_PROPOSED → CLOSED → WAIVED → INVALIDATED | national-coordinator, cpmt | national-coordinator/cpmt → national-coordinator/cpmt → national-coordinator/cpmt → national-coordinator/cpmt → national-coordinator/cpmt →  →  | 5 |
| Transition Assessments | DRAFT → CALCULATED → REGIONAL_REVIEW → CPMT_REVIEW → FINAL_DECISION → PUBLISHED → SUPERSEDED | cpmt | cpmt → cpmt → cpmt → cpmt → cpmt → cpmt →  | 3 |
| Official Reporting and Projections | WORKING → READY_FOR_SIGN_OFF → PUBLISHED → SUPERSEDED | cpmt | cpmt → cpmt → cpmt →  | 6 |

## Workflow, document and stakeholder linkage

The 31 end-to-end journeys are connected by 66 artifact graph edges: 8 target-side runtime gates, 2 governed linked read models, 55 mapped local relationships and 1 external integration. Topology is never presented as runtime enforcement. All 31 D-coded document types and 21 stakeholder types are mapped. Four controlled dimensions now distinguish phase use, business-document semantics, stakeholder identity/authority and workflow control without changing the stable P/D/ST/WF codes. The detailed review is maintained in [Workflow, document and stakeholder completion review](WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md).

## Child-metadata materiality

The catalogue retains 177 children: 37 phase activities, 46 document components, 31 stakeholder roles and 63 subprocesses. Parents remain atomic unless a distinction has independent authority, state, version, classification, evidence/retention, reporting/search/link/export behavior, lifecycle relationship or material semantic ambiguity. Every retained child declares its criterion and exact workflow use.

## Internal route-to-backend map

The machine map stores the common persistence, authorization, audit and completion guarantees once. Each route references one of 13 backend capabilities, so identical contracts are not copied across all 68 route rows.

| Route | Function | Backend contract | Local status |
| --- | --- | --- | --- |
| `/workspace` | Assignment overview and work queue | GET /api/workspace/snapshot; GET /api/operations/snapshot | complete |
| `/workspace/intake` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/intake/:intakeId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/proposals` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/proposals/:proposalId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/reviews` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/reviews/:reviewId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/decisions` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/decisions/:decisionId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/grants` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/grants/:grantId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/monitoring` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/monitoring/:monitoringId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/results` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/results/audit` | Assignment-scoped indicator completeness audit | GET /api/workspace/indicator-audit | complete |
| `/workspace/results/:resultId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/amr` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/amr/:amrId` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/knowledge` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/knowledge/:documentId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/analytics` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/analytics/:viewId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/programmes` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/programmes/:programmeId` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/organizations` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/organizations/:organizationId` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/people` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/people/:personId` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/committees` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/committees/:committeeId` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/corrections` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/corrections/:correctionId` | Canonical operational records | GET|POST|PATCH /api/operations/:collection; POST /api/operations/:collection/:id/:action | complete |
| `/workspace/allocations` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/allocations/:allocationId` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/imports` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/imports/:importId` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/budgets` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/budgets/:planId` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/qa` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/qa/:issueId` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/transitions` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/transitions/:assessmentId` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/reporting` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/reporting/:periodId` | Integrated allocations, finance, budget, QA, transition and reporting records | GET /api/gms/snapshot; POST /api/gms/:collection/:id/transition; GET /api/gms/:collection/export | complete |
| `/workspace/agreements` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/agreements/:agreementId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/finance` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/finance/:financeId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/safeguards` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/safeguards/:caseId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/data-exchange` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/data-exchange/:exchangeId` | Grant-lifecycle workflow records | POST|PATCH /api/workflows; POST /api/workflows/:id/:action; GET|POST|DELETE /api/workflows/:id/files | complete |
| `/workspace/support` | Support case management | POST|PATCH /api/support/cases | complete |
| `/workspace/support/:requestId` | Support case management | POST|PATCH /api/support/cases | complete |
| `/workspace/learning` | Role-aware learning | GET|PUT /api/learning/progress | complete |
| `/workspace/saved` | Saved items and assistant history | GET|POST /api/saved; GET|PUT /api/assistant/history | complete |
| `/workspace/profile` | Account preferences and read-only lifecycle evidence export | GET|PUT /api/account/preferences; PUT /api/preferences | complete |
| `/platform-admin` | Platform diagnostics and retained audit | GET /api/admin/overview; GET /api/admin/diagnostics; GET /api/admin/audit | complete |
| `/platform-admin/reporting-cycles` | Canonical operational records | GET|POST|PATCH /api/operations/reportingCycles; POST /api/operations/reportingCycles/:id/:action | complete |
| `/platform-admin/reporting-cycles/:cycleId` | Canonical operational records | GET|POST|PATCH /api/operations/reportingCycles; POST /api/operations/reportingCycles/:id/:action | complete |
| `/platform-admin/reporting-cycles/:cycleId/reports/:reportId` | Canonical operational records | GET|POST|PATCH /api/operations/reportingCycles; POST /api/operations/reportingCycles/:id/:action | complete |
| `/platform-admin/data` | Platform diagnostics and retained audit | GET /api/admin/overview; GET /api/admin/diagnostics; GET /api/admin/audit | complete |
| `/platform-admin/data/organizations` | Canonical operational records | GET|POST|PATCH /api/operations/organizations; POST /api/operations/organizations/:id/:action | complete |
| `/platform-admin/data/organizations/:organizationId` | Canonical operational records | GET|POST|PATCH /api/operations/organizations; POST /api/operations/organizations/:id/:action | complete |
| `/platform-admin/data/corrections` | Canonical operational records | GET|POST|PATCH /api/operations/corrections; POST /api/operations/corrections/:id/:action | complete |
| `/platform-admin/data/corrections/:correctionId` | Canonical operational records | GET|POST|PATCH /api/operations/corrections; POST /api/operations/corrections/:id/:action | complete |
| `/platform-admin/access` | Platform diagnostics and retained audit | GET /api/admin/overview; GET /api/admin/diagnostics; GET /api/admin/audit | complete |
| `/platform-admin/operations` | Platform diagnostics and retained audit | GET /api/admin/overview; GET /api/admin/diagnostics; GET /api/admin/audit | complete |

## Platform administration

### platform-admin

Boundary: Controlled UNDP administration

| Section | Route | Mode | Completion | Backend |
| --- | --- | --- | --- | --- |
| Overview | `/platform-admin` | read-only status | Live counts and the retained audit trail are visible without creating a duplicate administrative action. | GET /api/admin/overview; GET /api/admin/audit |
| Reporting Cycles | `/platform-admin/reporting-cycles` | governed workspace | The governed reporting-cycle or country-report transition is persisted with version and audit evidence. | GET|POST|PATCH /api/operations/reportingCycles; GET|POST|PATCH /api/operations/countryReports |
| Data & Documents | `/platform-admin/data` | canonical-workspace hub | The change is completed and audited in the canonical governed record workspace. | GET /api/admin/overview; GET|POST|PATCH /api/operations/:collection; GET /api/admin/audit |
| Access & Audit | `/platform-admin/access` | canonical-workspace hub | Authority changes are completed in the people or committee workspace; audit review itself remains read-only. | GET /api/admin/diagnostics; GET|POST|PATCH /api/operations/people; GET|POST|PATCH /api/operations/committees; GET /api/admin/audit |
| System Operations | `/platform-admin/operations` | read-only status | A fresh diagnostic snapshot and retained audit events are available for review. | GET /api/admin/diagnostics; GET /api/admin/audit |

## Local backend guarantees

- SQLite WAL persistence with schema migration and canonical domain repositories.
- Role, assignment, effective-appointment and record-level scope enforcement; denied reads do not return protected payloads.
- Optimistic concurrency for governed records and learning progress.
- Idempotent high-risk transitions, immutable document versions, precise record links and rollback evidence.
- Append-only audit attribution; business changes remain in their canonical governed workspaces.
- Explicit browser fallback only where safe; canonical master data and high-risk actions require the local backend.
- Integrated GMS transitions enforce source contracts, row-and-amount completeness, stable ledger identity, separation of duties, blocking QA, human decisions and publication gates.

## Remaining production coherence gates

| Gap | Status | Owner | Closure requirement |
| --- | --- | --- | --- |
| Enterprise identity, MFA and authoritative user directory | external-blocked | UNDP identity/security | Replace development role sessions and connect verified identities to effective appointments. |
| Approved object storage, malware scanning and records retention | external-blocked | UNDP platform/information security | Replace the managed local file directory with approved custody and scanning services. |
| Email, notification, service-desk and escalation delivery | external-blocked | SGP operations/platform owner | Connect stored notification events and support cases to institutional delivery channels. |
| E-signature, finance and UNDP source integrations | external-blocked | UNDP integration owners | Bind local handoff records to authoritative UNDP services and reconciliation agreements. |
| Authoritative migration sign-off and unavailable source-file disposition | external-blocked | Named SGP data owners | Approve source ownership, exceptions, reconciliation and promotion manifest. |
| Production scheduler, workers and observability | external-blocked | UNDP platform operations | Deploy retry workers, scheduled jobs, alerting, telemetry and production recovery runbooks. |
| Institutional accessibility, localization, privacy, security and performance approval | external-blocked | UNDP assurance owners | Complete formal reviews on production-like infrastructure and record findings or waivers. |
