# Complete end-to-end workflow catalogue

Generated 2026-08-23T04:05:37.896Z. This catalogue defines 31 complete user journeys, maps all 68 signed-in routes, and validates 31 governed document types, 21 stakeholder types and 66 cross-workflow graph edges. Of those edges, 8 are target-side runtime gates, 2 are governed linked read models, 55 are explicit local topology and 1 remains an external integration. Only materially independent distinctions are retained: 37 phase activities, 46 document components, 31 stakeholder roles and 63 workflow subprocesses (177 child records total).

## Acceptance standard

A workflow is considered locally confirmed only when the evidence chain proves all of the following:

1. The user enters complete, typed test data and the backend validates required fields and prerequisites.
2. Every controlled step is performed by an authorized actor in assignment scope.
3. The terminal record, version, immutable history and cross-record links persist after the action.
4. Missing, stale, forbidden and cross-scope submissions are rejected without a terminal write.
5. Every advertised export is generated and its contents—not only its filename or HTTP status—are parsed and reconciled to source data.
6. Critical composite journeys are repeated through the connected browser/API stack, including reload persistence.

## Handoff enforcement standard

- **Runtime-enforced (8):** the target mutation validates the exact upstream identity/version/state and a named literal test proves rejection or acceptance.
- **Linked read model (2):** a governed reference or inverse link is resolved in the user experience, without implying an upstream-state transition gate.
- **Mapped local (55):** both sides are modeled and the product topology is explicit, but runtime state coupling is not claimed.
- **External integration (1):** an authoritative production source connection or institutional dependency remains outside the bounded local system.

## Metadata distinction standard

- Child metadata is sparse and explicit. A parent remains atomic unless a distinction has independent authority, state, versioning, classification, evidence/retention, reporting/search/link/export behavior, lifecycle relationship, or material semantic ambiguity.
- Headings, ordinary fields, duplicate stage labels and inherited behavior do not qualify as child metadata.
- Every retained phase activity, document component and stakeholder role names the exact workflows where the distinction is exercised; subprocesses are attached only to workflows with independently governed internal outcomes.

## Whole-system lifecycle

```mermaid
flowchart LR
  GOV["Programme, organizations,<br/>people and reporting cycle ready"] --> INT["Intake accepted"]
  INT --> APP["Complete application submitted"]
  APP --> REV["Independent review locked"]
  REV --> DEC["Committee outcome attested"]
  DEC --> GRT["Grant created and activated"]
  GRT --> DEL["Delivery, monitoring and results"]
  FIN["Immutable finance import<br/>and source-health controls"] --> DEL
  ALL["Approved allocation<br/>and balanced recoding"] --> GRT
  BUD["Locked annual work plan"] --> DEL
  DEL --> CLOSE["Grant closed"]
  DEL --> AMR["Country report frozen and endorsed"]
  AMR --> VAL["CPMT validation and lock"]
  VAL --> OUT["DOCX · XLSX · PDF · JSON"]
  FIN --> RPT["Official period and projection"]
  QA["Resolved or governed QA issue"] --> RPT
  RPT --> PUB["Published lineage-complete output"]
  TRN["Human-decided transition assessment"] --> GOV
  COR["Authorized correction"] -. "recalculate or supersede" .-> DEL
  COR -. "preserve locked history" .-> AMR
  DOC["Governed documents and knowledge"] --> APP
  DOC --> DEL
  ADM["Role-scoped administration,<br/>support, learning and recovery"] -. "supports" .-> GOV
```

## Workflow coverage summary

| ID | Workflow | Class / control | Lifecycle phases | Governed documents | Actors | Terminal outcome | Test evidence |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| WF-001 | Accept an intake into the country process | transactional / preparer-approver | P02 primary, P01 prerequisite | D02, D04 | Programme Assistant, National Coordinator | Accepted to country process | 2 |
| WF-002 | Prepare and submit a complete grant application | transactional / preparer-approver | P03 primary, P04 primary, P02 prerequisite | D03, D04, D05, D06, D08, D09, D10, D12, D13, D14, D11 | Programme Assistant, National Coordinator, Reviewer | Decision package | 2 |
| WF-003 | Complete an independent application review | assurance / independent-review | P05 primary, P04 prerequisite | D09, D11, D31, D15 | National Coordinator, Reviewer | Recommendation locked | 2 |
| WF-004 | Attest a committee decision and create the grant | governance / committee-quorum | P05 primary | D11, D15, D31, D16 | National Coordinator, NSC member | Outcome attested and one grant created | 3 |
| WF-005 | Activate, deliver and close a grant | transactional / multi-stage-approval | P06 primary, P07 primary, P08 primary, P09 primary | D12, D16, D17, D18, D19, D21, D22, D23, D24 | Programme Assistant, National Coordinator, CPMT | Closed | 2 |
| WF-006 | Plan, attest and close a monitoring visit | assurance / four-eyes | P08 primary | D06, D07, D08, D20 | Programme Assistant, Reviewer, National Coordinator | Closed | 3 |
| WF-007 | Validate results for reporting | assurance / preparer-approver | P08 primary, P09 primary | D12, D19, D20, D21, D23 | Programme Assistant, National Coordinator, CPMT | Reporting ready | 2 |
| WF-008 | Complete annual reporting and generate the output set | reporting / multi-stage-approval | P11 primary | D19, D21, D23, D27, D31, D28, D29 | National Coordinator, Delegated Programme Assistant, NSC oversight, CPMT | Locked report with a four-format reconciled output manifest | 4 |
| WF-009 | Govern and publish a knowledge record | governance / multi-stage-approval | P10 primary, P11 downstream-use | D01, D03, D04, D05, D06, D07, D08, D09, D10, D11, D12, D13, D14, D15, D16, D17, D18, D19, D20, D21, D22, D23, D24, D25, D26, D27, D28, D29, D30, D31 | Programme Assistant, National Coordinator, CPMT | AI/API decided | 2 |
| WF-010 | Authorize a scoped analytics export | reporting / scope-and-policy | P11 primary | D27, D28, D29 | National Coordinator, NSC, CPMT | Export authorized | 2 |
| WF-011 | Approve and maintain a country programme | governance / multi-stage-approval | P00 primary, P01 primary, P11 downstream-use | D01, D30, D31, D02, D03, D27 | National Coordinator, CPMT, CPMT assurance user, Platform administrator | Current and ready for configured calls | 4 |
| WF-012 | Correct protected data and reconcile downstream impact | governance / four-eyes | P04 cross-cutting-control, P08 cross-cutting-control, P09 cross-cutting-control, P11 cross-cutting-control | D20 | Requester, Independent approver, Second approver for high risk, Platform Admin operator | Recalculated and reconciled | 3 |
| WF-013 | Assure and activate an agreement | assurance / four-eyes | P06 primary, P07 primary | D16, D31, D17 | National Coordinator, CPMT assurance user | Activated | 3 |
| WF-014 | Reconcile grant finance | assurance / preparer-approver | P07 primary, P08 primary, P09 primary, P11 downstream-use | D18, D19, D21, D23 | CPMT finance user, UNDP finance source owner, CPMT reporting reviewer | Reconciled | 2 |
| WF-015 | Resolve safeguards and risk conditions | assurance / four-eyes | P06 primary, P08 primary, P03 prerequisite | D06, D09, D13, D20 | CPMT safeguards user | Closed | 2 |
| WF-016 | Validate and acknowledge a UNDP data exchange | assurance / preparer-approver | P07 primary, P11 primary | Structured records only | CPMT data-exchange user, UNDP source-system owner | Acknowledged | 2 |
| WF-017 | Register, assess and maintain a grantee organization | master-data / four-eyes | P02 primary | D04 | Programme Assistant, National Coordinator, Platform administrator | Canonical active or historically resolved organization record | 3 |
| WF-018 | Govern people, appointments and committees | master-data / four-eyes | P00 primary, P05 primary | D31 | Programme Assistant, National Coordinator, Committee secretariat, Platform administrator | Effective authority and committee roster available for governed decisions | 3 |
| WF-019 | Configure, activate and amend a reporting cycle | administrative / four-eyes | P11 primary | D27, D28, D31 | Platform administrator, Independent second approver | Closed cycle or approved superseding amendment | 2 |
| WF-020 | Open and resolve an account-scoped support case | administrative / single-owner | P00 cross-cutting-control, P11 cross-cutting-control | Structured records only | Signed-in user | Resolved | 2 |
| WF-021 | Complete role-aware learning | administrative / single-owner | P00 cross-cutting-control, P11 cross-cutting-control | D25 | Signed-in learner | All selected course lessons complete | 2 |
| WF-022 | Save work and retain assistant history | administrative / single-owner | P00 cross-cutting-control, P11 cross-cutting-control | D25 | Signed-in user | Saved collection and scoped conversation restored | 2 |
| WF-023 | Save preferences and export lifecycle evidence | administrative / scope-and-policy | P00 cross-cutting-control, P11 cross-cutting-control | Structured records only | Signed-in operational user, Privileged user | Preferences retained and read-only lifecycle evidence exported | 3 |
| WF-024 | Inspect platform health and route governed administration | administrative / scope-and-policy | P00 cross-cutting-control, P11 cross-cutting-control | D31 | Platform administrator | Current platform status reviewed and any required change routed to its governed owner | 3 |
| WF-025 | Run the complete grant lifecycle golden path | composite / multi-stage-approval | P00 primary, P01 primary, P02 primary, P03 primary, P04 primary, P05 primary, P06 primary, P07 primary, P08 primary, P09 primary, P10 primary, P11 primary | D01, D02, D03, D04, D05, D06, D07, D08, D09, D10, D11, D12, D13, D14, D15, D16, D17, D18, D19, D20, D21, D22, D23, D24, D25, D26, D27, D28, D29, D30, D31 | Programme team, Reviewer, NSC, CPMT programme user, CPMT, Platform administrator | Closed grant represented in a locked, exportable annual report with complete provenance | 5 |
| WF-026 | Approve an allocation and balanced recoding | governance / four-eyes | P06 primary, P07 primary, P01 prerequisite, P11 downstream-use | D16, D31, D18 | CPMT allocation preparer, Independent CPMT allocation reviewer | Approved allocation event with balanced recoding evidence | 3 |
| WF-027 | Import and reconcile authoritative financial data | assurance / four-eyes | P07 primary, P08 primary, P09 primary, P11 downstream-use | Structured records only | UNDP finance source preparer, CPMT import validator, Independent CPMT apply authority | Reconciled authoritative import with complete row and amount controls | 3 |
| WF-028 | Prepare and lock a country annual work plan | governance / multi-stage-approval | P07 primary, P08 primary, P00 prerequisite, P11 downstream-use | D12, D19, D21, D27, D31 | National Coordinator, CPMT budget reviewer, GM approver | Locked annual work plan with reconciled comparison totals | 3 |
| WF-029 | Resolve or govern a data-quality issue | assurance / four-eyes | P02 cross-cutting-control, P04 cross-cutting-control, P08 cross-cutting-control, P09 cross-cutting-control, P11 cross-cutting-control | D20, D29 | Issue owner, Independent CPMT verifier, National Coordinator or CPMT waiver authority | Closed verified issue or governed time-bound waiver | 3 |
| WF-030 | Calculate and decide a programme transition assessment | governance / multi-stage-approval | P11 primary, P00 downstream-use | D27, D29, D30, D31 | CPMT assessment lead, Regional reviewer, CPMT reviewer, CPMT decision maker, Independent CPMT publisher | Published transition assessment with human decision and reproducible score | 3 |
| WF-031 | Publish an official reporting period and projection | reporting / multi-stage-approval | P11 primary | D27, D28, D29, D30 | CPMT reporting lead, Reconciliation signatory, Publication approver, Independent CPMT publisher | Published official period with approved projection and lineage-complete export | 3 |

## WF-001 — Accept an intake into the country process

Turn a received expression of interest into a validated, organization-linked country intake record.

**Actors:** Programme Assistant; National Coordinator

**Routes:** `/workspace/intake`, `/workspace/intake/:intakeId`

### Preconditions

- An active country assignment exists.
- The source channel and proponent are known.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Programme Assistant | Create the intake and record source, proponent, country, focal area and completeness notes. | A scoped Received record is versioned. |
| 2 | Programme Assistant | Match the canonical organization. | The organization relationship is retained. |
| 3 | National Coordinator | Resolve completeness issues and validate the intake. | Validation succeeds only with all required values. |
| 4 | National Coordinator | Accept the intake into the country process. | The record reaches Accepted to country process with history. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-001 Start"])
  AUTH["Accountable: National Coordinator"] --> START
  DOC["Governed document types: D02 · D04"] --> START
  S1["1. Programme Assistant<br/>Create the intake and record source, proponent, country, focal area and completeness notes."]
  START --> S1
  S2["2. Programme Assistant<br/>Match the canonical organization."]
  S1 --> S2
  S3["3. National Coordinator<br/>Resolve completeness issues and validate the intake."]
  S2 --> S3
  S4["4. National Coordinator<br/>Accept the intake into the country process."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Accepted to country process"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Scoped queue JSON"]
  END --> NEXT["Linked downstream: WF-002"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** transactional; record; country-programme
- **Initiation / repeatability / control:** user; once-per-record; preparer-approver
- **Completion semantics:** Accepted intake with canonical applicant and call linkage
- **Rework policy:** Return incomplete intake before acceptance; correct accepted identity through governance.
- **Sensitivity:** Restricted
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** P01-LAUNCH prerequisite
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST03-NC National Coordinator
- **Structured inputs:** Country programme and call configuration; Versioned call; Canonical organization/grantee; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Accepted intake
- **Evidence gate:** The call, assignment and canonical organization must resolve before acceptance.
- **Separation rule:** The preparer may capture the intake; accountable acceptance remains with the National Coordinator.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P02 — Project Proponent Profile & Eligibility | primary | Canonical organization and dated eligibility assessment | eligibility decision |
| P01 — Call for Proposals Design & Launch | prerequisite | Versioned call and applicant guidance set | launch clearance |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D02 — Call for Proposals Design Package | input / governing-source | configuration / configuration | Internal / after-clearance | same-phase (P01) |
| D04 — Project Proponent / Grantee Partner Profile | input / governing-source | master-record / living-record | Confidential / metadata-only | same-phase (P02) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Records the source, proponent, classification and completeness evidence. | Hands the versioned intake to the National Coordinator. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Validates scope, completeness and acceptance into the country process. | Supplies the accepted intake to application preparation. |
| Consulted / contributes | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Provides the expression of interest and legal identity details. | Receives any request for missing information. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-011 — Approve and maintain a country programme | supplies | Versioned call | mapped-local | An active governed call opens intake. WF-011 produces REC-CALL and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-017 — Register, assess and maintain a grantee organization | supplies | Canonical organization/grantee | mapped-local | Canonical organization identity is matched during intake. WF-017 produces REC-ORGANIZATION and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-018 — Govern people, appointments and committees | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective country assignments authorize acceptance. WF-018 produces REC-AUTHORITY and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-002 — Prepare and submit a complete grant application | precedes | Accepted intake | runtime-enforced | Accepted intake becomes the application starting point. Evidence: `tests/workflow-reconciliation.test.ts` — converts one accepted frozen intake into one provenance-linked application on safe replay |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Accepted to country process
- **Persisted artifacts:** Intake record; organization/programme links; version and audit history
- **Generated exports:** Scoped queue JSON
- **Failure paths:** Incomplete data is rejected without advancing.; Out-of-scope users cannot read or change the intake.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-001 submits complete intake test data to its terminal state |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-001 downloads and parses its assignment-scoped queue export manifest |

## WF-002 — Prepare and submit a complete grant application

Capture the full governed application package, validate every section and preserve an immutable submission version.

**Actors:** Programme Assistant; National Coordinator; Reviewer

**Routes:** `/workspace/proposals`, `/workspace/proposals/:proposalId`

### Preconditions

- The call, programme, organization and primary contact are active.
- Required templates and evidence versions are available.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Create or open the application and complete organization, design, results, workplan, budget, safeguards and document sections. | Autosaved versions retain typed and structured values. |
| 2 | National Coordinator | Attach evidence, review the validation summary and confirm submission authority. | Blocking issues identify the exact field or prerequisite. |
| 3 | National Coordinator | Submit the complete application for review. | A frozen application version and checksum are created. |
| 4 | Reviewer or National Coordinator | Move the submitted package into review and the decision queue. | The terminal Decision package state remains linked to the frozen source. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-002 Start"])
  AUTH["Accountable: National Coordinator"] --> START
  DOC["Governed document types: D03 · D04 · D05 · D06 · D08 · D09 · D10 · D12 · D13 · D14 · D11"] --> START
  S1["1. National Coordinator<br/>Create or open the application and complete organization, design, results, workplan, budget, sa…"]
  START --> S1
  S2["2. National Coordinator<br/>Attach evidence, review the validation summary and confirm submission authority."]
  S1 --> S2
  S3["3. National Coordinator<br/>Submit the complete application for review."]
  S2 --> S3
  S4["4. Reviewer or National Coordinator<br/>Move the submitted package into review and the decision queue."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Decision package"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Grant application JSON; attached evidence files"]
  END --> NEXT["Linked downstream: WF-003 · WF-015"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** transactional; record; country-programme
- **Initiation / repeatability / control:** user; per-version; preparer-approver
- **Completion semantics:** Frozen complete application version
- **Rework policy:** Revise before submission; after submission create a governed successor version.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-002-CONCEPT Concept version; WF-002-SCREEN NC screening decision; WF-002-PROPOSAL Frozen full proposal
- **Phase activities:** P03-CONCEPT primary; P03-PLAN primary; P04-SCREEN primary; P04-PROPOSAL primary; P04-SUBMIT primary; P02-ELIG prerequisite
- **Document components:** D04-ELIG input; D06-CONSULT input+output; D06-CONSENT input+output; D12-WORKPLAN input+output; D12-RESULTS input+output; D12-ME input+output; D13-SCREEN input+output
- **Stakeholder roles:** ST03-NC National Coordinator; ST03-NPMT National project management team member
- **Structured inputs:** Accepted intake; Country programme and call configuration; Canonical organization/grantee; Effective person, appointment, delegation and committee authority; Authorized correction and impact manifest; Versioned QA issue/resolution/waiver
- **Structured outputs:** Frozen grant application
- **Evidence gate:** All required D03-D14 items, typed sections, authority confirmation and programme readiness must pass before D11 is frozen.
- **Separation rule:** The submitter cannot review or silently replace the submitted source version.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P03 — Concept Paper, Community Problem & Planning Support | primary | Concept and planning-support version | concept submission |
| P04 — NC Screening & Full Proposal Development | primary | Screening decision plus full-proposal version | advance, return or decline |
| P02 — Project Proponent Profile & Eligibility | prerequisite | Canonical organization and dated eligibility assessment | eligibility decision |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D03 — Applicant Guidance and Template Pack | input / governing-source | guidance-template / configuration | Public / public-by-design | same-phase (P02, P03, P04) |
| D04 — Project Proponent / Grantee Partner Profile | input / governing-source | master-record / living-record | Confidential / metadata-only | same-phase (P02, P03, P04) |
| D05 — Concept Paper Package | input+output / evidence-source+created-record | submission-package / versioned-package | Restricted / after-clearance | same-phase (P03, P04) |
| D06 — Community Consultation and Consent Record — Design | input+output / evidence-source+created-record | consent-evidence / versioned-package | Confidential / restricted-only | same-phase (P03, P04) |
| D08 — Site and Baseline Assessment | input+output / evidence-source+updated-living-record | assessment / living-record | Restricted / after-clearance | same-phase (P03, P04) |
| D09 — NC Concept Paper Screening Record | input+output / decision-source+frozen-output | screening-decision / immutable-record | Restricted / restricted-only | same-phase (P04) |
| D10 — Planning Grant Application and Support Record | input+output / evidence-source+created-record | support-case / versioned-package | Internal / internal-only | same-phase (P03, P04) |
| D12 — Workplan, Results Framework and M&E Plan | input+output / evidence-source+updated-living-record | living-plan / living-record | Internal / internal-only | same-phase (P04) |
| D13 — Safeguards Review / SES Screening Record | input+output / evidence-source+updated-living-record | assurance-record / living-record | Confidential / after-clearance | same-phase (P04) |
| D14 — Gender, Inclusion and Stakeholder Analysis Record | input+output / evidence-source+updated-living-record | analysis-record / living-record | Restricted / after-clearance | same-phase (P04) |
| D11 — Full Project Proposal Package | output / created-record | design-package / versioned-package | Restricted / after-clearance | same-phase (P04) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Supports structured entry, document completeness and corrections. | Hands complete sections and linked versions to the National Coordinator. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Attests authority, resolves validation and submits the complete package. | Hands an immutable application snapshot to the assigned reviewer. |
| Informed / receives | Reviewer | ST06 | time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review | Receives only the frozen application version after assignment. | Acknowledges the immutable review source. |
| Consulted / contributes | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Provides the proposal, budget and organizational declarations. | Responds to clarification without altering a frozen submission. |
| Consulted / contributes | Community evidence contributors | ST02 | consent-governed evidence link; no login by default; Consent, purpose and evidence visibility—not affiliation—govern use.; Confidential; scope community/grant/evidence | Provide consent-governed consultation and baseline evidence. | Evidence is linked by immutable version and visibility policy. |
| Consulted / contributes | Co-financier | ST19 | record-linked contributor; Evidence-bound partnership or co-financing relationship; no implied platform account or approval right.; Restricted; scope country/grant/commitment/knowledge-product | Provides commitment evidence and applicable conditions. | Commitments flow to delivery and annual reporting checks. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-001 — Accept an intake into the country process | precedes | Accepted intake | runtime-enforced | Accepted intake becomes the application starting point. Evidence: `tests/workflow-reconciliation.test.ts` — converts one accepted frozen intake into one provenance-linked application on safe replay |
| Upstream | WF-011 — Approve and maintain a country programme | supplies | Country programme and call configuration | mapped-local | Programme rules and templates govern application validation. WF-011 produces REC-PROGRAMME and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-017 — Register, assess and maintain a grantee organization | supplies | Canonical organization/grantee | mapped-local | The canonical applicant is linked, not copied. WF-017 produces REC-ORGANIZATION and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-018 — Govern people, appointments and committees | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective appointments control submission authority. WF-018 produces REC-AUTHORITY and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | corrects | Authorized correction and impact manifest | mapped-local | Authorized application corrections create a new traceable version. WF-012 produces REC-CORRECTION and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking application findings prevent submission. WF-029 produces REC-QA and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-003 — Complete an independent application review | precedes | Frozen grant application | runtime-enforced | The reviewer receives the frozen application checksum/version. Evidence: `tests/end-to-end-workflows.test.ts` — WF-003 segregates NC assignment from reviewer evidence and produces a decision-ready locked version |
| Downstream | WF-015 — Resolve safeguards and risk conditions | supplies | Frozen grant application | mapped-local | Screening and safeguards commitments form the assurance baseline. WF-002 produces REC-APPLICATION-SNAPSHOT and WF-015 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Decision package
- **Persisted artifacts:** Complete application; attachments; frozen submission; checksum; canonical links; audit history
- **Generated exports:** Grant application JSON; attached evidence files
- **Failure paths:** Submission is blocked by missing fields, invalid structured rows or unresolved programme readiness.; Submitted source data cannot be silently overwritten.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-002 submits the full application package to Decision package |
| browser | `tests/e2e/principal-journeys.spec.ts` | WF-002 enters, saves, exports, submits and reloads a complete application |

## WF-003 — Complete an independent application review

Assign a reviewer, clear conflicts, assess frozen evidence and lock an independent recommendation.

**Actors:** National Coordinator; Reviewer

**Routes:** `/workspace/reviews`, `/workspace/reviews/:reviewId`

### Preconditions

- A frozen application exists.
- The reviewer has an effective appointment and explicit record assignment.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Create the review assignment against a frozen application and criteria version. | The reviewer, due date and source checksum are recorded. |
| 2 | Reviewer | Declare conflict status and confirm independence. | Recusal or missing conflict evidence prevents assessment. |
| 3 | Reviewer | Score the criteria and enter the evidence assessment. | Reviewer-owned fields are protected from coordinator edits. |
| 4 | Reviewer | Submit and lock the recommendation. | The recommendation and authority snapshot are frozen. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-003 Start"])
  AUTH["Accountable: National Coordinator"] --> START
  DOC["Governed document types: D09 · D11 · D31 · D15"] --> START
  S1["1. National Coordinator<br/>Create the review assignment against a frozen application and criteria version."]
  START --> S1
  S2["2. Reviewer<br/>Declare conflict status and confirm independence."]
  S1 --> S2
  S3["3. Reviewer<br/>Score the criteria and enter the evidence assessment."]
  S2 --> S3
  S4["4. Reviewer<br/>Submit and lock the recommendation."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Recommendation locked"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Scoped review queue JSON"]
  END --> NEXT["Linked downstream: WF-004"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; record; country-programme
- **Initiation / repeatability / control:** event; per-version; independent-review
- **Completion semantics:** Locked independent review recommendation
- **Rework policy:** Clarifications remain linked; a new source version requires a new review.
- **Sensitivity:** Restricted
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** P05-TECH primary; P05-REVISE primary
- **Document components:** D31-APPOINT input; D31-CONFLICT input; D31-ASSIGN input
- **Stakeholder roles:** ST03-NC National Coordinator
- **Structured inputs:** Frozen grant application; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Locked independent review
- **Evidence gate:** A current appointment, explicit assignment, conflict declaration, criteria version and frozen application checksum are required.
- **Separation rule:** The reviewer owns scores and recommendations; the coordinator cannot edit reviewer-owned fields.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P05 — Technical Review, Country Governance Decision & Revision | primary | Independent review and agenda-item decision | committee decision with quorum and conflict controls |
| P04 — NC Screening & Full Proposal Development | prerequisite | Screening decision plus full-proposal version | advance, return or decline |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D09 — NC Concept Paper Screening Record | input / decision-source | screening-decision / immutable-record | Restricted / restricted-only | same-phase (P04, P05) |
| D11 — Full Project Proposal Package | input / evidence-source | design-package / versioned-package | Restricted / after-clearance | same-phase (P04, P05) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P04, P05) |
| D15 — Technical Review / TAG Appraisal Record | output / frozen-output | review-record / immutable-record | Restricted / restricted-only | same-phase (P05) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Assigns an eligible reviewer and freezes the criteria/source version. | Hands the record-bound assignment to the reviewer. |
| Responsible / performs | Reviewer | ST06 | time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review | Declares conflicts, assesses evidence and locks the recommendation. | Hands D15 and its authority snapshot to committee decision-making. |
| Informed / receives | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Is notified of the governed recommendation outcome where policy allows. | Receives clarification requests through the country process. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-002 — Prepare and submit a complete grant application | precedes | Frozen grant application | runtime-enforced | The reviewer receives the frozen application checksum/version. Evidence: `tests/end-to-end-workflows.test.ts` — WF-003 segregates NC assignment from reviewer evidence and produces a decision-ready locked version |
| Upstream | WF-018 — Govern people, appointments and committees | governs | Effective person, appointment, delegation and committee authority | mapped-local | Reviewer appointment and record assignment control access. WF-018 produces REC-AUTHORITY and WF-003 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-004 — Attest a committee decision and create the grant | precedes | Locked independent review | runtime-enforced | The locked recommendation enters the decision pack. Evidence: `tests/workflow-reconciliation.test.ts` — decision blocks stale frozen inputs and below-quorum rosters, then attests a referentially complete D16 package |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Recommendation locked
- **Persisted artifacts:** Review assignment; conflict declaration; criteria evidence; frozen recommendation
- **Generated exports:** Scoped review queue JSON
- **Failure paths:** A recused or unassigned reviewer cannot complete the review.; Locked recommendations reject later edits.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-003 completes reviewer-owned test data and freezes the recommendation |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-003 downloads and parses its assignment-scoped queue export manifest |

## WF-004 — Attest a committee decision and create the grant

Preserve committee authority, conflicts, quorum, minutes and the formal outcome before creating one grant.

**Actors:** National Coordinator; NSC member

**Routes:** `/workspace/decisions`, `/workspace/decisions/:decisionId`

### Preconditions

- The submitted application and review evidence are frozen.
- Effective committee membership and quorum rules are available.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Prepare the meeting pack with agenda, membership, conflicts and cited evidence versions. | The decision is linked to its immutable inputs. |
| 2 | NSC | Confirm eligible non-recused membership and quorum. | Invalid quorum or conflicts block the outcome. |
| 3 | NSC | Record the formal outcome, conditions and minutes version. | The decision reaches NSC decision. |
| 4 | National Coordinator or eligible NSC member | Attest the saved outcome without changing it. | A separately attributable immutable decision version is created. |
| 5 | National Coordinator | Convert an approved outcome to a grant. | Exactly one provenance-linked grant is created idempotently. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-004 Start"])
  AUTH["Accountable: NSC member"] --> START
  DOC["Governed document types: D11 · D15 · D31 · D16"] --> START
  S1["1. National Coordinator<br/>Prepare the meeting pack with agenda, membership, conflicts and cited evidence versions."]
  START --> S1
  S2["2. NSC<br/>Confirm eligible non-recused membership and quorum."]
  S1 --> S2
  S3["3. NSC<br/>Record the formal outcome, conditions and minutes version."]
  S2 --> S3
  S4["4. National Coordinator or eligible N…<br/>Attest the saved outcome without changing it."]
  S3 --> S4
  S5["5. National Coordinator<br/>Convert an approved outcome to a grant."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Outcome attested and one grant created"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Scoped decision queue JSON"]
  END --> NEXT["Linked downstream: WF-013 · WF-005"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; record; country-programme
- **Initiation / repeatability / control:** scheduled; once-per-record; committee-quorum
- **Completion semantics:** Attested agenda-item decision and idempotent grant creation
- **Rework policy:** Unattested decisions may be corrected; attested outcomes require governed correction/supersession.
- **Sensitivity:** Restricted
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** P05-GOV primary; P05-REVISE primary
- **Document components:** D31-COMMITTEE input; D31-MEMBER input; D31-CONFLICT input; D31-RECUSE input; D16-QUORUM output; D16-CONFLICT output; D16-DECISION output; D16-MINUTES output
- **Stakeholder roles:** ST03-NC National Coordinator; ST05-BODY Country governance body; ST05-MEMBER Committee member; ST05-CHAIR Committee chair; ST05-SECRETARY Committee secretariat
- **Structured inputs:** Frozen grant application; Locked independent review; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Attested committee decision; Provenance-linked grant
- **Evidence gate:** Quorum, effective membership, conflict dispositions, frozen application/review sources and minutes must reconcile.
- **Separation rule:** Recused members do not count toward the agenda-item decision; grant creation is idempotent and cannot precede attestation.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P05 — Technical Review, Country Governance Decision & Revision | primary | Independent review and agenda-item decision | committee decision with quorum and conflict controls |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D11 — Full Project Proposal Package | input / evidence-source | design-package / versioned-package | Restricted / after-clearance | same-phase (P05) |
| D15 — Technical Review / TAG Appraisal Record | input / decision-source | review-record / immutable-record | Restricted / restricted-only | same-phase (P05) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P05) |
| D16 — NSC / Country Governance Decision Record | output / frozen-output | governance-decision / immutable-record | Restricted / after-clearance | same-phase (P05) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Prepares the agenda pack, cited evidence and formal outcome record. | Hands the decision pack to eligible non-recused members and creates one grant after attestation. |
| Accountable / authorizes | NSC member | ST05 | effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item | Confirms conflict status, quorum, conditions and the formal outcome. | Attests D16 and its minutes version for grant creation. |
| Consulted / contributes | Reviewer | ST06 | time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review | Supplies the locked independent recommendation. | The review remains immutable and separately attributable. |
| Informed / receives | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Receives the attested outcome and conditions. | Approved outcomes proceed to agreement preparation. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-003 — Complete an independent application review | precedes | Locked independent review | runtime-enforced | The locked recommendation enters the decision pack. Evidence: `tests/workflow-reconciliation.test.ts` — decision blocks stale frozen inputs and below-quorum rosters, then attests a referentially complete D16 package |
| Upstream | WF-018 — Govern people, appointments and committees | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective membership, conflicts and quorum authorize the outcome. WF-018 produces REC-AUTHORITY and WF-004 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-013 — Assure and activate an agreement | precedes | Attested committee decision | runtime-enforced | The attested decision becomes the agreement baseline. Evidence: `tests/end-to-end-workflows.test.ts` — WF-013 activates one canonical CPMT agreement assurance before grant signing |
| Downstream | WF-005 — Activate, deliver and close a grant | precedes | Provenance-linked grant | runtime-enforced | Exactly one provenance-linked grant enters delivery. Evidence: `tests/end-to-end-workflows.test.ts` — WF-004 GPD-011 GPD-012 separates decision authority and creates one idempotent immutable-source grant |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Outcome attested and one grant created
- **Persisted artifacts:** Decision pack; quorum/conflict evidence; frozen outcome; grant provenance links
- **Generated exports:** Scoped decision queue JSON
- **Failure paths:** Unattested or non-approved outcomes cannot create grants.; A repeated conversion returns the same grant.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-004 GPD-011 GPD-012 rejects non-approved or unattested conversions, replays one idempotent grant and prevents grant or agreement flows from rewriting the frozen decision and application source package |
| browser | `tests/e2e/decision-grant-lifecycle-connected.spec.ts` | WF-004 visibly prepares the frozen pack, records NSC controls and outcome, attests under eligible authority and creates one durable grant |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-004 downloads and parses its assignment-scoped queue export manifest |

## WF-005 — Activate, deliver and close a grant

Move an approved award through agreement, activation, delivery control and evidence-complete closure.

**Actors:** Programme Assistant; National Coordinator; CPMT

**Routes:** `/workspace/grants`, `/workspace/grants/:grantId`

### Preconditions

- An attested approved decision exists.
- Agreement, signatory, tranche and delivery records can be linked.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Verify the decision baseline and prepare the agreement. | The approved baseline is frozen for delivery. |
| 2 | Programme Assistant | Send the agreement for signature and store the signed version. | Signature status and authority evidence are retained. |
| 3 | National Coordinator | Confirm activation conditions and activate the grant. | Delivery workplan, tranches and reporting obligations become active. |
| 4 | Delivery team | Record progress, expenditure, monitoring, results, risks and corrective actions. | All delivery evidence remains linked and versioned. |
| 5 | National Coordinator | Enter closing and complete the technical, financial, indicator, cofinancing, asset and acquittal checklist. | Closure validation resolves every blocking item. |
| 6 | National Coordinator or CPMT | Close the grant. | The Closed state is terminal and immutable. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-005 Start"])
  AUTH["Accountable: National Coordinator; Authorized signatory"] --> START
  DOC["Governed document types: D12 · D16 · D17 · D18 · D19 · D21 · D22 · D23 · D24"] --> START
  S1["1. National Coordinator<br/>Verify the decision baseline and prepare the agreement."]
  START --> S1
  S2["2. Programme Assistant<br/>Send the agreement for signature and store the signed version."]
  S1 --> S2
  S3["3. National Coordinator<br/>Confirm activation conditions and activate the grant."]
  S2 --> S3
  S4["4. Delivery team<br/>Record progress, expenditure, monitoring, results, risks and corrective actions."]
  S3 --> S4
  S5["5. National Coordinator<br/>Enter closing and complete the technical, financial, indicator, cofinancing, asset and acquitta…"]
  S4 --> S5
  S6["6. National Coordinator or CPMT<br/>Close the grant."]
  S5 --> S6
  S6 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Closed"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S6
  END --> EXPORT["Generate/test: Scoped grant queue JSON"]
  END --> NEXT["Linked downstream: WF-006 · WF-007 · WF-014 · WF-015 · WF-008"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** transactional; grant; country-programme
- **Initiation / repeatability / control:** event; recurring; multi-stage-approval
- **Completion semantics:** Closed grant with reconciled delivery, result and closure ledgers
- **Rework policy:** Return unmet gates; correct protected states through supersession and impact reconciliation.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-005-ACTIVATE Grant activation; WF-005-TRANCHE Tranche authorization; WF-005-PROGRESS Progress reporting cycle; WF-005-CLOSE Grant closure
- **Phase activities:** P06-CONTRACT primary; P07-ACTIVATE primary; P07-DISBURSE primary; P08-PROGRESS primary; P08-TRANCHE primary; P09-TECH primary; P09-FINANCE primary; P09-ASSET primary; P09-CLOSE primary
- **Document components:** D12-WORKPLAN input+output; D17-SIGN input; D17-CONDITION input; D18-PAYMENT input+output; D19-TECH output; D19-FINANCE output; D21-COMMIT output; D21-ACTUAL output; D22-TECH output; D22-FINANCE output; D24-ASSET output; D24-ACTION output
- **Stakeholder roles:** ST03-NC National Coordinator; ST03-NPMT National project management team member; ST10-PORTFOLIO Portfolio manager; ST09-ORG Organization signatory; ST09-DELEGATE Delegated signatory; ST07-PROGRAMME UNDP programme assurance user; ST07-FINANCE UNDP finance liaison
- **Structured inputs:** Provenance-linked grant; Attested committee decision; Assured agreement; Approved allocation/recoding event; Locked annual work plan; Authorized correction and impact manifest; Versioned QA issue/resolution/waiver
- **Structured outputs:** Provenance-linked grant; Grant delivery ledgers and obligations; Closed grant
- **Evidence gate:** D17 signature authority, activation conditions, D19-D24 closure coverage, finance status and corrective actions must be complete.
- **Separation rule:** Decision, signature, delivery verification and final closure remain separately attributable.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | primary | Clearance and agreement package | assurance and signature readiness |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | primary | Technical, financial and asset closure package | closure or return for evidence/adjustment |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D12 — Workplan, Results Framework and M&E Plan | input+output / evidence-source+updated-living-record | living-plan / living-record | Internal / internal-only | same-phase (P06, P07, P08, P09) |
| D16 — NSC / Country Governance Decision Record | input / decision-source | governance-decision / immutable-record | Restricted / after-clearance | prior-phase-source |
| D17 — MOA / Grant Agreement Package | input / decision-source | legal-instrument / immutable-record | Confidential / metadata-only | same-phase (P06, P07) |
| D18 — First Disbursement and Tranche Release Record | input+output / evidence-source+created-record | financial-event / event-ledger | Confidential / aggregate-only | same-phase (P07, P08) |
| D19 — Progress Report Package | output / created-record | periodic-report / versioned-package | Restricted / after-clearance | same-phase (P08) |
| D21 — Co-financing Evidence and Actuals Record | output / created-record | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P06, P07, P08, P09) |
| D22 — Final Technical and Financial Report Package | output / created-record | closure-package / versioned-package | Confidential / after-clearance | same-phase (P09) |
| D23 — Final Results / Indicator Verification Table | output / frozen-output | verified-dataset / snapshot | Internal / aggregate-only | same-phase (P09) |
| D24 — Closure, Sustainability and Asset Record | output / updated-living-record | asset-register / living-record | Restricted / after-clearance | same-phase (P09) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Maintains agreement, tranche, progress and closure evidence under delegation. | Hands verified records to the National Coordinator. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Activates the award, governs delivery and attests closure completeness. | Hands delivery facts to monitoring, results, finance and reporting. |
| Consulted / contributes | CPMT | ST10, ST11 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Reviews exceptions, regional delivery signals and closure evidence. | Receives escalations and confirms policy-dependent closure conditions. |
| Responsible / performs | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Signs the agreement and provides progress, results, expenditure and closure evidence. | Supplies D19-D24 through the country programme. |
| Responsible / performs | Responsible party | ST08 | effective organization relationship and appointment; Implementation-route relationship plus assigned obligations.; Restricted; scope country/programme/grant | Performs effective-dated delivery obligations. | Hands milestone and tranche evidence to the grant owner. |
| Accountable / authorizes | Authorized signatory | ST09 | effective appointment; Appointment, signature mandate and any decision-specific constraint or recusal.; Restricted; scope country/institution/grant/agenda-item | Provides effective signature authority for D17. | The fully signed version unlocks activation. |
| Consulted / contributes | UNDP programme assurance user | ST07 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function | Confirms assurance, agreement and finance-interface status. | Hands authoritative UNDP references to reconciliation. |
| Consulted / contributes | Co-financier | ST19 | record-linked contributor; Evidence-bound partnership or co-financing relationship; no implied platform account or approval right.; Restricted; scope country/grant/commitment/knowledge-product | Confirms commitment and actual evidence. | Hands D21 values to results and AMR. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-004 — Attest a committee decision and create the grant | precedes | Provenance-linked grant | runtime-enforced | Exactly one provenance-linked grant enters delivery. Evidence: `tests/end-to-end-workflows.test.ts` — WF-004 GPD-011 GPD-012 separates decision authority and creates one idempotent immutable-source grant |
| Upstream | WF-013 — Assure and activate an agreement | supplies | Assured agreement | runtime-enforced | A fully signed assured agreement unlocks activation. Evidence: `tests/end-to-end-workflows.test.ts` — WF-013 activates one canonical CPMT agreement assurance before grant signing |
| Upstream | WF-026 — Approve an allocation and balanced recoding | supplies | Approved allocation/recoding event | mapped-local | Approved funding authority constrains grant delivery. WF-026 produces REC-ALLOCATION and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-028 — Prepare and lock a country annual work plan | supplies | Locked annual work plan | mapped-local | Locked annual work plans provide delivery planning context. WF-028 produces REC-AWP and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | corrects | Authorized correction and impact manifest | mapped-local | Protected grant corrections recalculate delivery impacts. WF-012 produces REC-CORRECTION and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking delivery findings prevent activation or closure. WF-029 produces REC-QA and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-006 — Plan, attest and close a monitoring visit | precedes | Provenance-linked grant | linked-read-model | A canonical in-scope grant anchors the monitoring record and its governed inverse link; Active grant state is not a target gate. Evidence: `tests/lifecycle-workspace.test.ts` — resolves monitoring and result records through governed inverse links |
| Downstream | WF-007 — Validate results for reporting | supplies | Grant delivery ledgers and obligations | linked-read-model | A canonical in-scope grant anchors the result read model; delivery-stage state is not a target gate. Evidence: `tests/lifecycle-workspace.test.ts` — resolves monitoring and result records through governed inverse links |
| Downstream | WF-014 — Reconcile grant finance | supplies | Provenance-linked grant | mapped-local | Grant identity and approved baseline anchor reconciliation. WF-005 produces REC-GRANT and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-015 — Resolve safeguards and risk conditions | supplies | Provenance-linked grant | mapped-local | Delivery risks and incidents remain tied to the award. WF-005 produces REC-GRANT and WF-015 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | supplies | Grant delivery ledgers and obligations | mapped-local | Eligible delivery records enter annual reporting. WF-005 produces REC-DELIVERY and WF-008 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Approved e-signature service; Authoritative payment and finance integration

### Completion evidence

- **Terminal outcome:** Closed
- **Persisted artifacts:** Grant state history; agreement and signatory evidence; delivery ledgers; closure package
- **Generated exports:** Scoped grant queue JSON
- **Failure paths:** Illegal state transitions are rejected.; Activation and closure are blocked until their evidence contracts pass.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-005 moves complete delivery test data through the legal state graph to Closed |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-005 downloads and parses its assignment-scoped queue export manifest |

## WF-006 — Plan, attest and close a monitoring visit

Preserve field observations as immutable evidence while managing follow-up and independent closure.

**Actors:** Programme Assistant; Reviewer; National Coordinator

**Routes:** `/workspace/monitoring`, `/workspace/monitoring/:monitoringId`

### Preconditions

- A grant and monitoring plan exist.
- Consent-cleared governed evidence can be linked.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Plan the visit, assign an appointment and record participants and consent. | The visit is scheduled in scope. |
| 2 | Assigned reviewer | Capture consent, observations and governed D20 evidence, then attest the visit under the effective TAG appointment. | The evidence-captured source version is frozen under the assigned reviewer authority. |
| 3 | Assigned reviewer | Record findings, community feedback and required follow-up without overwriting attested observations. | Corrective actions remain linked to the frozen visit source. |
| 4 | National Coordinator | Link closure evidence and a distinct effective verification appointment, then close the record. | The monitoring record reaches Closed and remains inversely linked from the grant. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-006 Start"])
  AUTH["Accountable: National Coordinator"] --> START
  DOC["Governed document types: D06 · D07 · D08 · D20"] --> START
  S1["1. National Coordinator<br/>Plan the visit, assign an appointment and record participants and consent."]
  START --> S1
  S2["2. Assigned reviewer<br/>Capture consent, observations and governed D20 evidence, then attest the visit under the effect…"]
  S1 --> S2
  S3["3. Assigned reviewer<br/>Record findings, community feedback and required follow-up without overwriting attested observa…"]
  S2 --> S3
  S4["4. National Coordinator<br/>Link closure evidence and a distinct effective verification appointment, then close the record."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Closed"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Filtered monitoring queue JSON"]
  END --> NEXT["Linked downstream: WF-007"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; grant; country-programme
- **Initiation / repeatability / control:** scheduled; recurring; four-eyes
- **Completion semantics:** Attested monitoring visit and independently verified actions
- **Rework policy:** Append follow-ups; frozen observations are never overwritten.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-006-VISIT Attested monitoring visit; WF-006-REMEDIATE Corrective action; WF-006-VERIFY Independent closure verification
- **Phase activities:** P08-MONITOR primary
- **Document components:** D06-CONSULT input; D06-CONSENT input; D07-BENEFICIARY input; D07-GRIEVANCE input; D07-CONSENT input; D20-VISIT output; D20-ACTION output; D20-VERIFY output
- **Stakeholder roles:** ST03-NC National Coordinator; ST03-NPMT National project management team member; ST17-MONITOR Independent monitor
- **Structured inputs:** Provenance-linked grant; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Attested monitoring visit
- **Evidence gate:** Visit authority, participant consent, immutable observations and independent closure evidence are required.
- **Separation rule:** The attestor cannot self-verify closure and frozen field evidence cannot be overwritten.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D06 — Community Consultation and Consent Record — Design | input / evidence-source | consent-evidence / versioned-package | Confidential / restricted-only | prior-phase-source |
| D07 — Community Feedback and Beneficiary Evidence Record — Implementation | input / evidence-source | monitoring-evidence / versioned-package | Confidential / after-clearance | same-phase (P08) |
| D08 — Site and Baseline Assessment | input / evidence-source | assessment / living-record | Restricted / after-clearance | same-phase (P08) |
| D20 — Field Monitoring and Corrective Action Record | output / updated-living-record | corrective-action / living-record | Restricted / after-clearance | same-phase (P08) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Supports visit planning, participant records and evidence capture. | Hands consent-cleared observations to the verifier. |
| Responsible / performs | Reviewer | ST06 | time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review | Independently verifies corrective-action closure when assigned. | Hands verified closure back to the grant owner. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Owns the monitoring plan, attestation and follow-up assignment. | Supplies immutable D20 evidence to results and safeguards. |
| Consulted / contributes | Community evidence contributors | ST02 | consent-governed evidence link; no login by default; Consent, purpose and evidence visibility—not affiliation—govern use.; Confidential; scope community/grant/evidence | Provide consent-governed observations and feedback. | Visibility and retention follow the evidence classification. |
| Consulted / contributes | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Coordinates access and responds to findings. | Supplies completion evidence for follow-up actions. |
| Consulted / contributes | Independent evaluator or auditor | ST17 | time-bound purpose-limited assignment; Approved evidence scope, purpose, expiry and export controls.; Restricted; scope country/grant/reporting-period/purpose | May perform a time-bound verification assignment. | Cannot modify the attested observation source. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-005 — Activate, deliver and close a grant | precedes | Provenance-linked grant | linked-read-model | A canonical in-scope grant anchors the monitoring record and its governed inverse link; Active grant state is not a target gate. Evidence: `tests/lifecycle-workspace.test.ts` — resolves monitoring and result records through governed inverse links |
| Downstream | WF-007 — Validate results for reporting | supplies | Attested monitoring visit | mapped-local | Governed D20 evidence may support result validation; no monitoring-record state gate is claimed. WF-006 produces REC-MONITORING and WF-007 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Closed
- **Persisted artifacts:** Visit plan; frozen observations; evidence links; follow-up and independent closure
- **Generated exports:** Filtered monitoring queue JSON
- **Failure paths:** Missing governed evidence blocks attestation.; The original attested observations cannot be overwritten.; The visit attestor cannot self-verify closure.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-006 attests monitoring evidence and completes independent closure |
| browser | `tests/e2e/monitoring-lifecycle-connected.spec.ts` | WF-006 visibly creates and assigns a grant-linked visit, captures and freezes exact D20 evidence under the assigned reviewer, records follow-up, closes under distinct authority and reloads the inverse grant link |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-006 exports the filtered monitoring queue and validates its manifest |

## WF-007 — Validate results for reporting

Enter quantitative and qualitative results, bind governed evidence and preserve country validation lineage.

**Actors:** Programme Assistant; National Coordinator; CPMT

**Routes:** `/workspace/results`, `/workspace/results/audit`, `/workspace/results/:resultId`

### Preconditions

- The grant, indicator definition and reporting period exist.
- A governed evidence version is readable in scope.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Programme Assistant | Enter indicator values, units, disaggregation and narrative. | Typed result data is versioned. |
| 2 | National Coordinator | Link governed evidence, source checksum and validation rule version, then confirm country validation under an effective verifier appointment. | The country owner independently validates and freezes the evidence-linked result. |
| 3 | CPMT | Review the frozen country result at aggregate level and perform the reporting-ready handoff without editing country evidence. | Only governed country-validated evidence enters the reporting basket. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-007 Start"])
  AUTH["Accountable: National Coordinator"] --> START
  DOC["Governed document types: D12 · D19 · D20 · D21 · D23"] --> START
  S1["1. Programme Assistant<br/>Enter indicator values, units, disaggregation and narrative."]
  START --> S1
  S2["2. National Coordinator<br/>Link governed evidence, source checksum and validation rule version, then confirm country valid…"]
  S1 --> S2
  S3["3. CPMT<br/>Review the frozen country result at aggregate level and perform the reporting-ready handoff wit…"]
  S2 --> S3
  S3 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Reporting ready"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S3
  END --> EXPORT["Generate/test: Scoped results queue JSON"]
  END --> NEXT["Linked downstream: WF-008"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; grant; country-programme
- **Initiation / repeatability / control:** event; recurring; preparer-approver
- **Completion semantics:** Country-validated evidence-linked result
- **Rework policy:** Return evidence gaps; validated values change only through governed correction.
- **Sensitivity:** Restricted
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** D12-RESULTS input; D12-ME input; D21-COMMIT input; D21-ACTUAL input
- **Stakeholder roles:** ST03-NC National Coordinator; ST03-NPMT National project management team member; ST11-ME M&E specialist
- **Structured inputs:** Provenance-linked grant; Grant delivery ledgers and obligations; Attested monitoring visit; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Country-validated result
- **Evidence gate:** Indicator version, reporting period, typed value, unit, disaggregation, D20/D23 evidence and effective verifier must resolve.
- **Separation rule:** Entry, country validation and portfolio use remain distinct authorities.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | primary | Technical, financial and asset closure package | closure or return for evidence/adjustment |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D12 — Workplan, Results Framework and M&E Plan | input / evidence-source | living-plan / living-record | Internal / internal-only | same-phase (P08, P09) |
| D19 — Progress Report Package | input / evidence-source | periodic-report / versioned-package | Restricted / after-clearance | same-phase (P08) |
| D20 — Field Monitoring and Corrective Action Record | input / evidence-source | corrective-action / living-record | Restricted / after-clearance | same-phase (P08) |
| D21 — Co-financing Evidence and Actuals Record | input / evidence-source | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P08, P09) |
| D23 — Final Results / Indicator Verification Table | output / frozen-output | verified-dataset / snapshot | Internal / aggregate-only | same-phase (P09) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Enters typed values, disaggregation, narrative and evidence lineage. | Hands the evidence-linked result to country validation. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Confirms indicator, evidence and verifier authority. | Hands the frozen validated result to the AMR basket. |
| Consulted / contributes | CPMT | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Reviews aggregate readiness and exceptions. | Receives reporting-ready results without editing country validation. |
| Consulted / contributes | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Provides result and co-financing evidence. | Responds to evidence gaps before validation. |
| Consulted / contributes | Community evidence contributors | ST02 | consent-governed evidence link; no login by default; Consent, purpose and evidence visibility—not affiliation—govern use.; Confidential; scope community/grant/evidence | Contribute consent-governed outcome evidence. | Personal evidence remains restricted while aggregates may be reported. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-005 — Activate, deliver and close a grant | supplies | Grant delivery ledgers and obligations | linked-read-model | A canonical in-scope grant anchors the result read model; delivery-stage state is not a target gate. Evidence: `tests/lifecycle-workspace.test.ts` — resolves monitoring and result records through governed inverse links |
| Upstream | WF-006 — Plan, attest and close a monitoring visit | supplies | Attested monitoring visit | mapped-local | Governed D20 evidence may support result validation; no monitoring-record state gate is claimed. WF-006 produces REC-MONITORING and WF-007 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | supplies | Country-validated result | runtime-enforced | Only reporting-ready validated results enter the basket. Evidence: `tests/amr-result-lineage.test.ts` — WF-007 to WF-008 exact result lineage |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Reporting ready
- **Persisted artifacts:** Result values; evidence lineage; validation rule; frozen country validation
- **Generated exports:** Scoped results queue JSON
- **Failure paths:** Unknown or inaccessible evidence blocks progression.; Unvalidated results are excluded from aggregation.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-007 submits evidence-linked results through Reporting ready |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-007 downloads and parses its assignment-scoped queue export manifest |

## WF-008 — Complete annual reporting and generate the output set

Freeze eligible project results, endorse and independently validate the country report, lock it and generate reconciled outputs.

**Actors:** National Coordinator; Delegated Programme Assistant; NSC oversight; CPMT

**Routes:** `/workspace/amr`, `/workspace/amr/:amrId`

### Preconditions

- An active reporting cycle resolves.
- Eligible projects and evidence-linked results are available.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Select projects, enter governed narratives and freeze the calculated snapshot. | Eligibility, exclusions, adjustments and totals are immutable. |
| 2 | National Coordinator or Programme Assistant holding an active report.endorse delegation | Endorse the country submission. | Country authority, delegation evidence where applicable and the endorsed version are retained. |
| 3 | NSC oversight | Read the endorsed country submission for governance oversight without changing its endorsement. | Oversight is read-only and does not confer report.endorse authority. |
| 4 | CPMT | Independently validate the submission. | Self-validation and unresolved blocking rules are rejected. |
| 5 | CPMT | Lock the validated report. | The locked snapshot becomes the only output source. |
| 6 | CPMT | Generate and download DOCX, XLSX, PDF and JSON outputs. | All four files reconcile to the same snapshot and template set. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-008 Start"])
  AUTH["Accountable: National Coordinator; CPMT"] --> START
  DOC["Governed document types: D19 · D21 · D23 · D27 · D31 · D28 · D29"] --> START
  S1["1. National Coordinator<br/>Select projects, enter governed narratives and freeze the calculated snapshot."]
  START --> S1
  S2["2. National Coordinator or Programme…<br/>Endorse the country submission."]
  S1 --> S2
  S3["3. NSC oversight<br/>Read the endorsed country submission for governance oversight without changing its endorsement."]
  S2 --> S3
  S4["4. CPMT<br/>Independently validate the submission."]
  S3 --> S4
  S5["5. CPMT<br/>Lock the validated report."]
  S4 --> S5
  S6["6. CPMT<br/>Generate and download DOCX, XLSX, PDF and JSON outputs."]
  S5 --> S6
  S6 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Locked report with a four-format reconciled output manifest"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S6
  END --> EXPORT["Generate/test: DOCX annual report; XLSX reconciliation; PDF annual report; JSON manifest"]
  END --> NEXT["Linked downstream: WF-031 · WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** reporting; country-programme; regional; global
- **Initiation / repeatability / control:** scheduled; recurring; multi-stage-approval
- **Completion semantics:** Locked AMR/PIR snapshot with reconciled DOCX/XLSX/PDF/JSON outputs
- **Rework policy:** Return before lock; after lock supersede or correct with retained prior outputs.
- **Sensitivity:** Internal
- **Workflow subprocesses:** WF-008-PREPARE Country report preparation; WF-008-ENDORSE Country endorsement; WF-008-VALIDATE Independent validation; WF-008-LOCK Snapshot lock and output
- **Phase activities:** P11-PREPARE primary; P11-QA primary; P11-ENDORSE primary; P11-LOCK primary
- **Document components:** D19-TECH input; D19-FINANCE input; D21-COMMIT input; D21-ACTUAL input
- **Stakeholder roles:** ST03-NC National Coordinator; ST03-NPMT National project management team member; ST11-ME M&E specialist; ST11-QA Quality assurance specialist; ST11-REPORT Reporting specialist; ST07-PROGRAMME UNDP programme assurance user
- **Structured inputs:** Active reporting-cycle configuration; Grant delivery ledgers and obligations; Closed grant; Country-validated result; Reconciled grant finance; Locked annual work plan; Authorized correction and impact manifest; Versioned QA issue/resolution/waiver
- **Structured outputs:** Locked annual monitoring report; Reconciled DOCX/XLSX/PDF/JSON annual-report package
- **Evidence gate:** Eligibility, evidence coverage, word limits, independent validation and locked-snapshot reconciliation must pass for all four outputs.
- **Separation rule:** NC endorsement (or a PA's active report.endorse delegation), read-only NSC oversight and independent CPMT validation remain distinct; every output is generated only from the same locked snapshot.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D19 — Progress Report Package | input / evidence-source | periodic-report / versioned-package | Restricted / after-clearance | prior-phase-source |
| D21 — Co-financing Evidence and Actuals Record | input / evidence-source | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P11) |
| D23 — Final Results / Indicator Verification Table | input / evidence-source | verified-dataset / snapshot | Internal / aggregate-only | same-phase (P11) |
| D27 — Country Programme Results Report | input+output / evidence-source+published-output | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P11) |
| D28 — AMR / PIR Country Reporting Submission | output / published-output | statutory-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D29 — Evaluation and Audit Evidence Package | output / created-record | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Selects eligible projects, freezes calculations, prepares narratives and owns country endorsement. | Hands the endorsed immutable country snapshot to independent CPMT validation. |
| Responsible / performs | Delegated Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | May record country endorsement only while an active report.endorse delegation resolves from the National Coordinator. | Retains the delegation snapshot with the endorsed version. |
| Informed / receives | NSC oversight | ST05 | effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item | Reads the endorsed submission for country-governance oversight without acquiring report.endorse authority. | Provides oversight outside the protected endorsement mutation. |
| Accountable / authorizes | CPMT | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Validates, locks and generates the reconciled output set. | Publishes the locked source to official reporting and authorized recipients. |
| Consulted / contributes | UNDP programme assurance user | ST07 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function | Confirms UNDP-source and reconciliation exceptions. | Provides authoritative finance/report references without editing the locked report. |
| Consulted / contributes | Co-financier | ST19 | record-linked contributor; Evidence-bound partnership or co-financing relationship; no implied platform account or approval right.; Restricted; scope country/grant/commitment/knowledge-product | Supplies commitment/actual evidence where required. | Validated values enter the reconciled report. |
| Informed / receives | External reporting recipient | ST14 | approved reporting recipient or integration; Approved output contract and purpose; no operational edit authority by default.; Internal; scope global/reporting-period | Receives only approved output versions. | Uses the manifest to verify scope and lineage. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-019 — Configure, activate and amend a reporting cycle | governs | Active reporting-cycle configuration | mapped-local | The active cycle fixes dates, rules, templates and authorities. WF-019 produces REC-REPORTING-CYCLE and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-005 — Activate, deliver and close a grant | supplies | Grant delivery ledgers and obligations | mapped-local | Eligible delivery records enter annual reporting. WF-005 produces REC-DELIVERY and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-007 — Validate results for reporting | supplies | Country-validated result | runtime-enforced | Only reporting-ready validated results enter the basket. Evidence: `tests/amr-result-lineage.test.ts` — WF-007 to WF-008 exact result lineage |
| Upstream | WF-014 — Reconcile grant finance | supplies | Reconciled grant finance | mapped-local | Reconciled expenditure and co-financing values enter the snapshot. WF-014 produces REC-FINANCE and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-028 — Prepare and lock a country annual work plan | supplies | Locked annual work plan | mapped-local | Approved plan context supports variance and narrative checks. WF-028 produces REC-AWP and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | corrects | Authorized correction and impact manifest | mapped-local | Locked reports remain immutable while affected baskets are recalculated or superseded. WF-012 produces REC-CORRECTION and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking report findings prevent validation or locking. WF-029 produces REC-QA and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-031 — Publish an official reporting period and projection | supplies | Locked annual monitoring report | runtime-enforced | Locked country reports contribute to the official period. Evidence: `tests/gms-package-integration.test.ts` — WF-008→WF-031 publishes only from reconciled imports and locked checksummed AMR output manifests with programme-period coverage |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | supplies | Locked annual monitoring report | mapped-local | The locked country report proves the terminal reporting outcome. WF-008 produces REC-AMR and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Institutionally approved report templates and terminology; Production document conversion and distribution services

### Completion evidence

- **Terminal outcome:** Locked report with a four-format reconciled output manifest
- **Persisted artifacts:** Candidate evaluation; frozen snapshot; endorsement; validation; lock; output versions
- **Generated exports:** DOCX annual report; XLSX reconciliation; PDF annual report; JSON manifest
- **Failure paths:** Word limits, coverage failures or unsupported results block submission.; The preparer cannot validate their own report.; Outputs cannot be generated from an unlocked report.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/operational-domain.test.ts` | WF-008 WF-019 AMR-013 produces valid DOCX, XLSX, PDF and JSON bytes from one locked canonical country-report snapshot |
| browser | `tests/e2e/amr-lifecycle-connected.spec.ts` | WF-008 visibly completes preparation, NC endorsement, independent CPMT validation, lock, generation and download verification for all four outputs |
| api | `tests/e2e/backend-connected.spec.ts` | WF-008 idempotently replays freeze, endorsement, validation, lock and output requests without duplicate terminal artifacts |
| browser | `tests/e2e/operational-ui-completion.spec.ts` | WF-008 enters representative-example source, evidence, consent, safety and publication decisions in the AMR workspace |

## WF-009 — Govern and publish a knowledge record

Make independent classification, rights, publication, AI and API decisions for a governed document.

**Actors:** Programme Assistant; National Coordinator; CPMT

**Routes:** `/workspace/knowledge`, `/workspace/knowledge/:documentId`

### Preconditions

- A versioned source document and rights evidence exist.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Programme team | Nominate the document and set its access classification. | The source remains versioned and linked to its host record. |
| 2 | Rights reviewer | Record rights and consent status. | Uncleared rights prevent publication. |
| 3 | Publication owner | Approve publication, restrict internally or withhold. | Publication status is independent of storage classification. |
| 4 | Knowledge owner | Decide AI-corpus and API eligibility. | The record reaches AI/API decided with separate decisions. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-009 Start"])
  AUTH["Accountable: National Coordinator; CPMT"] --> START
  DOC["Governed document types: D01 · D03 · D04 · D05 · D06 · D07 · D08 · D09 · D10 · D11 · D12 · D13 · D14 · D15 · D16 ·…"] --> START
  S1["1. Programme team<br/>Nominate the document and set its access classification."]
  START --> S1
  S2["2. Rights reviewer<br/>Record rights and consent status."]
  S1 --> S2
  S3["3. Publication owner<br/>Approve publication, restrict internally or withhold."]
  S2 --> S3
  S4["4. Knowledge owner<br/>Decide AI-corpus and API eligibility."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["AI/API decided"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Scoped knowledge queue JSON"]
  END --> NEXT["Linked downstream: WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; record; country-programme; global
- **Initiation / repeatability / control:** request; per-version; multi-stage-approval
- **Completion semantics:** Explicit storage, publication and AI/API eligibility decisions
- **Rework policy:** Revise or withhold before publication; publish a new cleared version after material change.
- **Sensitivity:** Mixed
- **Workflow subprocesses:** WF-009-RIGHTS Rights clearance; WF-009-PUBLISH Publication decision; WF-009-ACCESS API and AI eligibility; WF-009-UPTAKE Knowledge uptake
- **Phase activities:** P10-RIGHTS primary; P10-PUBLISH primary; P10-UPTAKE primary
- **Document components:** D06-CONSENT input; D07-CONSENT input; D25-RIGHTS input+output; D25-PUBLISH input+output
- **Stakeholder roles:** ST11-KM Knowledge management specialist; ST11-PUBLISH Publication owner
- **Structured inputs:** Published official reporting period; Locked annual monitoring report
- **Structured outputs:** Governed knowledge record
- **Evidence gate:** Classification, rights, publication, API and AI decisions must each be explicit against an immutable document version.
- **Separation rule:** Storage classification, publication authority and AI/API eligibility are independent decisions.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P10 — Knowledge Capture, Products & Replication | primary | Rights-cleared knowledge or uptake product version | publish, restrict, revise or withhold |
| P11 — Global Reporting, PIR / AMR & RMF QA | downstream-use | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D01 — Country Programme Strategy / Country Programme Record | input / governing-source | strategy / living-record | Internal / after-clearance | same-phase (P11) |
| D03 — Applicant Guidance and Template Pack | input / governing-source | guidance-template / configuration | Public / public-by-design | prior-phase-source |
| D04 — Project Proponent / Grantee Partner Profile | input / governing-source | master-record / living-record | Confidential / metadata-only | prior-phase-source |
| D05 — Concept Paper Package | input / evidence-source | submission-package / versioned-package | Restricted / after-clearance | prior-phase-source |
| D06 — Community Consultation and Consent Record — Design | input / evidence-source | consent-evidence / versioned-package | Confidential / restricted-only | prior-phase-source |
| D07 — Community Feedback and Beneficiary Evidence Record — Implementation | input / evidence-source | monitoring-evidence / versioned-package | Confidential / after-clearance | same-phase (P10) |
| D08 — Site and Baseline Assessment | input / evidence-source | assessment / living-record | Restricted / after-clearance | prior-phase-source |
| D09 — NC Concept Paper Screening Record | input / decision-source | screening-decision / immutable-record | Restricted / restricted-only | prior-phase-source |
| D10 — Planning Grant Application and Support Record | input / evidence-source | support-case / versioned-package | Internal / internal-only | prior-phase-source |
| D11 — Full Project Proposal Package | input / evidence-source | design-package / versioned-package | Restricted / after-clearance | prior-phase-source |
| D12 — Workplan, Results Framework and M&E Plan | input / evidence-source | living-plan / living-record | Internal / internal-only | same-phase (P10, P11) |
| D13 — Safeguards Review / SES Screening Record | input / evidence-source | assurance-record / living-record | Confidential / after-clearance | prior-phase-source |
| D14 — Gender, Inclusion and Stakeholder Analysis Record | input / evidence-source | analysis-record / living-record | Restricted / after-clearance | prior-phase-source |
| D15 — Technical Review / TAG Appraisal Record | input / decision-source | review-record / immutable-record | Restricted / restricted-only | prior-phase-source |
| D16 — NSC / Country Governance Decision Record | input / decision-source | governance-decision / immutable-record | Restricted / after-clearance | prior-phase-source |
| D17 — MOA / Grant Agreement Package | input / decision-source | legal-instrument / immutable-record | Confidential / metadata-only | prior-phase-source |
| D18 — First Disbursement and Tranche Release Record | input / evidence-source | financial-event / event-ledger | Confidential / aggregate-only | prior-phase-source |
| D19 — Progress Report Package | input / evidence-source | periodic-report / versioned-package | Restricted / after-clearance | prior-phase-source |
| D20 — Field Monitoring and Corrective Action Record | input / evidence-source | corrective-action / living-record | Restricted / after-clearance | prior-phase-source |
| D21 — Co-financing Evidence and Actuals Record | input / evidence-source | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P10, P11) |
| D22 — Final Technical and Financial Report Package | input / evidence-source | closure-package / versioned-package | Confidential / after-clearance | same-phase (P10) |
| D23 — Final Results / Indicator Verification Table | input / evidence-source | verified-dataset / snapshot | Internal / aggregate-only | same-phase (P10, P11) |
| D24 — Closure, Sustainability and Asset Record | input / evidence-source | asset-register / living-record | Restricted / after-clearance | same-phase (P10) |
| D25 — Knowledge Product / KM Product Package | input+output / evidence-source+published-output | knowledge-product / versioned-package | Public / after-clearance | same-phase (P10) |
| D26 — Policy Uptake and Replication Evidence Record | input+output / evidence-source+published-output | uptake-evidence / living-record | Internal / after-clearance | same-phase (P10, P11) |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P10, P11) |
| D28 — AMR / PIR Country Reporting Submission | input / evidence-source | statutory-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D29 — Evaluation and Audit Evidence Package | input / evidence-source | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P10, P11) |
| D30 — Grant Modality / SGP 2.0 Special Initiative Record | input / governing-source | modality-record / configuration | Internal / after-clearance | cross-cutting (P10, P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P10, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Nominates and classifies a versioned source. | Hands the source and classification to rights review. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Confirms country ownership, context and publication recommendation. | Hands the rights-cleared record to the publication owner. |
| Accountable / authorizes | CPMT | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Makes publication and knowledge-use decisions. | Hands approved records to API/AI eligibility review. |
| Consulted / contributes | UNDP programme assurance user | ST07 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function | Confirms UNDP rights or restrictions. | Supplies conditions without changing storage classification. |
| Informed / receives | Public consumer | ST20 | anonymous public access; Cleared public classification only.; Public; scope public | Receives only public-safe cleared material. | Has no access to restricted source versions. |
| Informed / receives | External governance consumer | ST15 | curated aggregate recipient; Publication/recipient classification only; no operational workflow authority.; Internal; scope global/reporting-period | Receives approved governance/reporting products. | Uses published versions rather than working records. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-031 — Publish an official reporting period and projection | publishes | Published official reporting period | mapped-local | Cleared official outputs may enter knowledge governance. WF-031 produces REC-REPORTING and WF-009 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | supplies | Governed knowledge record | mapped-local | Governed supporting documents preserve the lifecycle evidence graph. WF-009 produces REC-KNOWLEDGE and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Approved secure object storage; Malware scanning and institutional rights/retention policy

### Completion evidence

- **Terminal outcome:** AI/API decided
- **Persisted artifacts:** Document version; classification; rights evidence; publication decision; AI/API decision
- **Generated exports:** Scoped knowledge queue JSON
- **Failure paths:** Missing rights evidence blocks public release.; Restricted content is denied to unauthorized readers.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-009 completes document-governance decisions |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-009 downloads and parses its assignment-scoped queue export manifest |

## WF-010 — Authorize a scoped analytics export

Apply data-quality and access scope before permitting an analytical export.

**Actors:** National Coordinator; NSC; CPMT

**Routes:** `/workspace/analytics`, `/workspace/analytics/:viewId`

### Preconditions

- The source dataset is current and the user has an active assignment.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Name the view and select geography and metrics. | The source-current view is saved. |
| 2 | National Coordinator or CPMT | Record data-quality findings. | Known limitations travel with the view. |
| 3 | Authorized user | Apply assignment scope and filters. | Hidden records never enter the export set. |
| 4 | National Coordinator or CPMT | Confirm export authorization and download. | The export manifest records role, scope, filters and count. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-010 Start"])
  AUTH["Accountable: CPMT"] --> START
  DOC["Governed document types: D27 · D28 · D29"] --> START
  S1["1. National Coordinator<br/>Name the view and select geography and metrics."]
  START --> S1
  S2["2. National Coordinator or CPMT<br/>Record data-quality findings."]
  S1 --> S2
  S3["3. Authorized user<br/>Apply assignment scope and filters."]
  S2 --> S3
  S4["4. National Coordinator or CPMT<br/>Confirm export authorization and download."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Export authorized"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Scoped analytics/queue JSON"]
  END --> NEXT["Linked downstream: WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** reporting; country-programme; regional; global
- **Initiation / repeatability / control:** request; ad-hoc; scope-and-policy
- **Completion semantics:** Authorized scoped export with lineage manifest
- **Rework policy:** Change filters or request authority; exported manifests remain immutable evidence.
- **Sensitivity:** Mixed
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST11-QA Quality assurance specialist; ST17-EVALUATOR Independent evaluator
- **Structured inputs:** Published official reporting period; Locked annual monitoring report; Reconciled grant finance; Versioned QA issue/resolution/waiver
- **Structured outputs:** Authorized analytical view/export; Scope, filter, source, rule and version lineage manifest
- **Evidence gate:** Current source period, active assignment, field classification, filters and export authorization must reconcile.
- **Separation rule:** Scope is applied before export construction; hidden rows are never exported for later redaction.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D28 — AMR / PIR Country Reporting Submission | input / evidence-source | statutory-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D29 — Evaluation and Audit Evidence Package | input / evidence-source | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Defines the scoped view and records known data-quality limitations. | Hands the filtered view to export authorization. |
| Consulted / contributes | NSC | ST05 | effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item | Reviews country-level governance interpretation. | Receives approved summaries rather than restricted rows. |
| Accountable / authorizes | CPMT | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Confirms dataset currency, quality and export authority. | Hands the scope/filter/count manifest to the requester. |
| Informed / receives | Independent evaluator or auditor | ST17 | time-bound purpose-limited assignment; Approved evidence scope, purpose, expiry and export controls.; Restricted; scope country/grant/reporting-period/purpose | Uses time-bound authorized exports for review. | Cannot widen scope or modify the source dataset. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-031 — Publish an official reporting period and projection | publishes | Published official reporting period | mapped-local | Analytics reads the immutable official period and definitions. WF-031 produces REC-REPORTING and WF-010 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | supplies | Authorized analytical view/export | mapped-local | Scoped analytics confirm portfolio-level lifecycle reconciliation. WF-010 produces REC-ANALYTICS and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Export authorized
- **Persisted artifacts:** Saved analytical view; quality note; scope; authorization history
- **Generated exports:** Scoped analytics/queue JSON
- **Failure paths:** An unconfirmed export authorization blocks terminal status.; Out-of-scope records are omitted rather than redacted after export.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-010 authorizes a fully scoped export record |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-010 downloads and parses its assignment-scoped queue export manifest |

## WF-011 — Approve and maintain a country programme

Maintain the effective programme strategy, calls, governance, assurance, templates and readiness signals.

**Actors:** National Coordinator; CPMT; CPMT assurance user; Platform administrator

**Routes:** `/workspace/programmes`, `/workspace/programmes/:programmeId`

### Preconditions

- The country, UNDP programme, phase and effective period are governed.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Prepare programme identity, strategy, landscape rationale and prior lessons. | The source-connected version is retained. |
| 2 | CPMT | Independently validate and approve the strategy version. | Self-publication is prevented. |
| 3 | CPMT assurance user | Record assigned UNDP assurance. | Assurance does not overwrite canonical fields. |
| 4 | Programme team | Resolve appointments, committees, calls and required templates. | Readiness is computed from independent prerequisites. |
| 5 | Authorized user | Export the programme profile and manifest. | The export reconciles scope, source date, counts and governed documents. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-011 Start"])
  AUTH["Accountable: CPMT; Platform administrator"] --> START
  DOC["Governed document types: D01 · D30 · D31 · D02 · D03 · D27"] --> START
  S1["1. National Coordinator<br/>Prepare programme identity, strategy, landscape rationale and prior lessons."]
  START --> S1
  S2["2. CPMT<br/>Independently validate and approve the strategy version."]
  S1 --> S2
  S3["3. CPMT assurance user<br/>Record assigned UNDP assurance."]
  S2 --> S3
  S4["4. Programme team<br/>Resolve appointments, committees, calls and required templates."]
  S3 --> S4
  S5["5. Authorized user<br/>Export the programme profile and manifest."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Current and ready for configured calls"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Country programme profile JSON"]
  END --> NEXT["Linked downstream: WF-001 · WF-002 · WF-019 · WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; country-programme; platform
- **Initiation / repeatability / control:** user; per-version; multi-stage-approval
- **Completion semantics:** Effective programme/call configuration ready for operations
- **Rework policy:** Create successor programme/configuration versions; preserve prior effective periods.
- **Sensitivity:** Internal
- **Workflow subprocesses:** WF-011-PROGRAMME Country programme approval; WF-011-CALL Call configuration and launch
- **Phase activities:** P00-STRATEGY primary; P01-CALL primary; P01-LAUNCH primary
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST03-NC National Coordinator; ST10-REGIONAL Regional adviser; ST10-LEAD Programme lead; ST07-PROGRAMME UNDP programme assurance user; ST21-PRODUCT Platform product owner
- **Structured inputs:** Versioned policy, mapping and reference configuration; Effective person, appointment, delegation and committee authority; Published human transition decision
- **Structured outputs:** Country programme and call configuration; Versioned call
- **Evidence gate:** Effective country, phase, UNDP authority, approved D01 strategy, templates and assurance must resolve before calls open.
- **Separation rule:** Strategy preparation, independent approval, UNDP assurance and global configuration remain separate.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | primary | Effective country-programme strategy and governance version | programme-readiness approval |
| P01 — Call for Proposals Design & Launch | primary | Versioned call and applicant guidance set | launch clearance |
| P11 — Global Reporting, PIR / AMR & RMF QA | downstream-use | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D01 — Country Programme Strategy / Country Programme Record | input+output / governing-source+updated-living-record | strategy / living-record | Internal / after-clearance | same-phase (P00, P01, P11) |
| D30 — Grant Modality / SGP 2.0 Special Initiative Record | input+output / governing-source+created-record | modality-record / configuration | Internal / after-clearance | cross-cutting (P00, P01, P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P00, P01, P11) |
| D02 — Call for Proposals Design Package | output / created-record | configuration / configuration | Internal / after-clearance | same-phase (P01) |
| D03 — Applicant Guidance and Template Pack | output / created-record | guidance-template / configuration | Public / public-by-design | same-phase (P01) |
| D27 — Country Programme Results Report | output / published-output | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Prepares strategy, landscape rationale, lessons and readiness evidence. | Hands the version to CPMT approval. |
| Accountable / authorizes | CPMT | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Independently approves strategy and country readiness. | Hands the effective programme to call and reporting administration. |
| Consulted / contributes | CPMT assurance user | ST07 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function | Records UNDP assurance status and exceptions. | Hands resolved assurance to readiness validation. |
| Accountable / authorizes | Platform administrator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Maintains canonical configuration and controlled corrections. | Publishes effective programme/template policy without editing business approvals. |
| Consulted / contributes | Programme stakeholder | ST16 | affiliation plus explicit configured engagement; Affiliation supplies context only; an appointment, assignment or evidence-bound approval is required for authority.; Internal; scope country/programme/policy | Provides programme context and governance evidence. | Has no implicit operational edit role. |
| Consulted / contributes | Special initiative partner | ST18 | organization relationship and modality; Approved D30 modality plus effective organization/grant relationship.; Restricted; scope country/programme/grant/modality | Provides modality and initiative-specific scope. | Relationships are stored through D30, not new global roles. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-030 — Calculate and decide a programme transition assessment | supplies | Published human transition decision | mapped-local | The effective human decision informs the next programme version. WF-030 produces REC-TRANSITION and WF-011 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-001 — Accept an intake into the country process | supplies | Versioned call | mapped-local | An active governed call opens intake. WF-011 produces REC-CALL and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-002 — Prepare and submit a complete grant application | supplies | Country programme and call configuration | mapped-local | Programme rules and templates govern application validation. WF-011 produces REC-PROGRAMME and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-019 — Configure, activate and amend a reporting cycle | supplies | Country programme and call configuration | mapped-local | Effective programmes determine cycle scope and assignments. WF-011 produces REC-PROGRAMME and WF-019 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | supplies | Country programme and call configuration | mapped-local | Programme readiness anchors the lifecycle source. WF-011 produces REC-PROGRAMME and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Current and ready for configured calls
- **Persisted artifacts:** Effective programme version; approved strategy; UNDP assurance; readiness evidence
- **Generated exports:** Country programme profile JSON
- **Failure paths:** Overlapping effective periods are rejected.; Missing governance or templates keep readiness blocked.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/operational-domain.test.ts` | WF-011 CPR-001 CPR-007 CPR-008 CPR-012 preserves effective canonical programme versions and computes independent readiness signals |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-011 validates the canonical programme workspace and downloads its profile manifest |
| browser | `tests/e2e/operational-master-data-tabs.spec.ts` | WF-011 verifies every country-programme tab and its governed maintenance boundaries |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-011 creates a non-overlapping programme through the visible connected form and verifies persistence after reload |

## WF-012 — Correct protected data and reconcile downstream impact

Request, evidence, independently authorize and atomically apply a protected-field correction.

**Actors:** Requester; Independent approver; Second approver for high risk; Platform Admin operator

**Routes:** `/workspace/corrections`, `/workspace/corrections/:correctionId`, `/platform-admin/data/corrections`, `/platform-admin/data/corrections/:correctionId`

### Preconditions

- The target version is frozen and the field policy permits correction.
- Governed correction evidence exists.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Requester | Identify target, original value, proposed value, reason and evidence. | A Requested correction is bound to the original version. |
| 2 | Independent approver | Verify the evidence and downstream impact. | Separation of duties prevents self-approval. |
| 3 | Second approver | Authorize a high-risk protected-field change. | The required approval chain is immutable. |
| 4 | Authorized operator | Apply the correction atomically and trigger recalculation or supersession. | Target, derived impacts and reconciliation state update together. |
| 5 | Authorized user | Export the filtered correction queue. | The export records applied filters, scope, SLA and counts. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-012 Start"])
  AUTH["Accountable: Independent approver; Second approver for high risk"] --> START
  DOC["Governed document types: D20"] --> START
  S1["1. Requester<br/>Identify target, original value, proposed value, reason and evidence."]
  START --> S1
  S2["2. Independent approver<br/>Verify the evidence and downstream impact."]
  S1 --> S2
  S3["3. Second approver<br/>Authorize a high-risk protected-field change."]
  S2 --> S3
  S4["4. Authorized operator<br/>Apply the correction atomically and trigger recalculation or supersession."]
  S3 --> S4
  S5["5. Authorized user<br/>Export the filtered correction queue."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Recalculated and reconciled"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Filtered correction queue JSON"]
  END --> NEXT["Linked downstream: WF-002 · WF-005 · WF-008 · WF-014 · WF-017 · WF-029 · WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; record; grant; country-programme; platform
- **Initiation / repeatability / control:** request; ad-hoc; four-eyes
- **Completion semantics:** Authorized correction with complete downstream impact manifest
- **Rework policy:** Withdraw before apply; applied corrections are idempotent and reversed only by a new authorized correction.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-012-REQUEST Correction request; WF-012-APPROVE Independent correction approval; WF-012-APPLY Atomic correction application; WF-012-RECONCILE Downstream reconciliation
- **Phase activities:** P08-CORRECT cross-cutting-control
- **Document components:** D20-ACTION input
- **Stakeholder roles:** None — stakeholder parents remain atomic for this workflow
- **Structured inputs:** Versioned QA issue/resolution/waiver; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Authorized correction and impact manifest; Append-only audit evidence
- **Evidence gate:** Target version, permitted field policy, immutable evidence, required approvals and complete impact manifest must resolve.
- **Separation rule:** Requester, approver(s) and applying operator are separately attributable; frozen history is superseded, never rewritten.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P04 — NC Screening & Full Proposal Development | cross-cutting-control | Screening decision plus full-proposal version | advance, return or decline |
| P08 — Implementation, Progress Reporting & Field Monitoring | cross-cutting-control | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | cross-cutting-control | Technical, financial and asset closure package | closure or return for evidence/adjustment |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D20 — Field Monitoring and Corrective Action Record | input / evidence-source | corrective-action / living-record | Restricted / after-clearance | same-phase (P08) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Requester | ST03, ST04, ST07 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function<br/>UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function | Identifies the protected value, reason and governed evidence. | Hands the immutable before/proposed comparison to approval. |
| Accountable / authorizes | Independent approver | ST10, ST12, ST21 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function<br/>privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Confirms policy, evidence and downstream impact. | Authorizes or rejects the correction without editing source evidence. |
| Accountable / authorizes | Second approver for high risk | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Provides the additional independent decision required by severity. | Hands an authorized request to the operator. |
| Responsible / performs | Platform Admin operator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Applies the approved change and reconciles downstream systems. | Hands recalculation and acknowledgement results to audit and affected workflows. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-002 — Prepare and submit a complete grant application | corrects | Authorized correction and impact manifest | mapped-local | Authorized application corrections create a new traceable version. WF-012 produces REC-CORRECTION and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-005 — Activate, deliver and close a grant | corrects | Authorized correction and impact manifest | mapped-local | Protected grant corrections recalculate delivery impacts. WF-012 produces REC-CORRECTION and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | corrects | Authorized correction and impact manifest | mapped-local | Locked reports remain immutable while affected baskets are recalculated or superseded. WF-012 produces REC-CORRECTION and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-014 — Reconcile grant finance | corrects | Authorized correction and impact manifest | mapped-local | Approved source-reference corrections require finance acknowledgement. WF-012 produces REC-CORRECTION and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-017 — Register, assess and maintain a grantee organization | corrects | Authorized correction and impact manifest | mapped-local | Protected organization changes preserve prior identity history. WF-012 produces REC-CORRECTION and WF-017 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-029 — Resolve or govern a data-quality issue | supplies | Authorized correction and impact manifest | mapped-local | Correction impact and reconciliation findings may open or resolve a traceable QA issue. WF-012 produces REC-CORRECTION and WF-029 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | corrects | Authorized correction and impact manifest | mapped-local | Correction lineage preserves before/after lifecycle provenance. WF-012 produces REC-CORRECTION and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Recalculated and reconciled
- **Persisted artifacts:** Correction request; evidence; approval chain; before/after values; impact and audit events
- **Generated exports:** Filtered correction queue JSON
- **Failure paths:** Stale targets, missing evidence and self-approval are rejected.; Locked reports are superseded rather than overwritten.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/operational-domain.test.ts` | WF-012 ACR-006 ACR-007 applies one authorized canonical correction atomically and records every derived impact |
| browser | `tests/e2e/cpmt-operational-tabs.spec.ts` | WF-012 exports the canonical correction evidence package and verifies authority boundaries |
| browser | `tests/e2e/operational-ui-completion.spec.ts` | WF-012 derives target version and original value through the visible correction workspace while withholding server-owned controls |

## WF-013 — Assure and activate an agreement

Verify the decision, agreement terms, signatures and activation evidence for a UNDP-managed award.

**Actors:** National Coordinator; CPMT assurance user

**Routes:** `/workspace/agreements`, `/workspace/agreements/:agreementId`

### Preconditions

- A provenance-linked grant is in Agreement preparation.
- Its approved decision is terminal and attested.
- A grant-linked governed D17 version is available.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Reconcile parties, workplan and tranches, freeze the approved grant baseline, and link the exact D17 version. | Agreement preparation is open against one canonical grant and attested decision baseline. |
| 2 | CPMT assurance user | Create one grant-linked assurance record and verify decision version/checksum, approved amount, D17 checksum and findings. | The agreement reaches Agreement checked without changing the grant or NSC outcome. |
| 3 | National Coordinator | Move the governed grant to Sent for signature. | Signature assurance cannot occur out of sequence. |
| 4 | CPMT assurance user | Confirm the fully signed version, effective signatory authority and activation conditions. | The exact assurance version is frozen at Activated and projected to the grant. |
| 5 | National Coordinator | Record the grant as Signed and then Active using the terminal assurance projection. | Country delivery state advances without typing over CPMT assurance evidence. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-013 Start"])
  AUTH["Accountable: CPMT assurance user"] --> START
  DOC["Governed document types: D16 · D31 · D17"] --> START
  S1["1. National Coordinator<br/>Reconcile parties, workplan and tranches, freeze the approved grant baseline, and link the exac…"]
  START --> S1
  S2["2. CPMT assurance user<br/>Create one grant-linked assurance record and verify decision version/checksum, approved amount,…"]
  S1 --> S2
  S3["3. National Coordinator<br/>Move the governed grant to Sent for signature."]
  S2 --> S3
  S4["4. CPMT assurance user<br/>Confirm the fully signed version, effective signatory authority and activation conditions."]
  S3 --> S4
  S5["5. National Coordinator<br/>Record the grant as Signed and then Active using the terminal assurance projection."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Activated"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Scoped agreement queue JSON"]
  END --> NEXT["Linked downstream: WF-005"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; grant; country-programme
- **Initiation / repeatability / control:** event; per-version; four-eyes
- **Completion semantics:** Assured fully signed agreement version
- **Rework policy:** Return signature/authority gaps; signed instruments are superseded rather than edited.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-013-ASSURE Agreement assurance; WF-013-SIGN Agreement signature
- **Phase activities:** P06-VERIFY primary; P06-CONTRACT primary; P07-SIGN primary
- **Document components:** D16-DECISION input; D17-SIGN output; D17-CONDITION output
- **Stakeholder roles:** ST07-PROGRAMME UNDP programme assurance user; ST09-ORG Organization signatory; ST09-UNDP UNDP signatory; ST09-DELEGATE Delegated signatory
- **Structured inputs:** Attested committee decision; Provenance-linked grant; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Assured agreement
- **Evidence gate:** Attested decision, approved amount, agreement version, all required signatures and assurance conditions must match.
- **Separation rule:** Agreement assurance cannot change the NSC outcome or approved baseline.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | primary | Clearance and agreement package | assurance and signature readiness |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D16 — NSC / Country Governance Decision Record | input / decision-source | governance-decision / immutable-record | Restricted / after-clearance | prior-phase-source |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P06, P07) |
| D17 — MOA / Grant Agreement Package | output / frozen-output | legal-instrument / immutable-record | Confidential / metadata-only | same-phase (P06, P07) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | CPMT assurance user | ST07, ST10 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Assures the agreement package, signatures and activation conditions. | Hands the fully signed D17 version to grant delivery. |
| Responsible / performs | Authorized signatory | ST09 | effective appointment; Appointment, signature mandate and any decision-specific constraint or recusal.; Restricted; scope country/institution/grant/agenda-item | Signs under an effective appointment. | Signature authority is frozen with the agreement version. |
| Consulted / contributes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Confirms the agreement matches the attested decision baseline. | Returns discrepancies before activation. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-004 — Attest a committee decision and create the grant | precedes | Attested committee decision | runtime-enforced | The attested decision becomes the agreement baseline. Evidence: `tests/end-to-end-workflows.test.ts` — WF-013 activates one canonical CPMT agreement assurance before grant signing |
| Downstream | WF-005 — Activate, deliver and close a grant | supplies | Assured agreement | runtime-enforced | A fully signed assured agreement unlocks activation. Evidence: `tests/end-to-end-workflows.test.ts` — WF-013 activates one canonical CPMT agreement assurance before grant signing |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Approved e-signature service

### Completion evidence

- **Terminal outcome:** Activated
- **Persisted artifacts:** Decision link; agreement version; signature status; assurance and activation evidence
- **Generated exports:** Scoped agreement queue JSON
- **Failure paths:** Duplicate, out-of-sequence or cross-scope assurance is rejected.; Missing signatures, mismatched authority or an unrelated D17 version blocks activation.; An agreement cannot change the approved decision, amount or underlying authority source.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-013 submits agreement test data through Activated |
| browser | `tests/e2e/decision-grant-lifecycle-connected.spec.ts` | WF-013 visibly opens agreement preparation, uploads and links an exact D17 version, completes independent CPMT assurance, records Signed and activates the durable grant after reload |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-013 downloads and parses its assignment-scoped queue export manifest |

## WF-014 — Reconcile grant finance

Match authoritative commitment and payment data, resolve variances and preserve reconciliation evidence.

**Actors:** CPMT finance user; UNDP finance source owner; CPMT reporting reviewer

**Routes:** `/workspace/finance`, `/workspace/finance/:financeId`

### Preconditions

- The grant exists in the active CPMT assignment.
- The UNDP finance source owner has supplied an authoritative versioned finance reference through the approved external source boundary.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | UNDP finance source owner | Supply the authoritative transaction snapshot, source version and freshness evidence through the approved external integration. | The local workflow records the external source identity without granting the source owner programme or platform-administration authority. |
| 2 | CPMT finance user | Match grant, commitment, payment, currency and source reference. | The source-matched local version is retained. |
| 3 | CPMT finance user | Review the variance and record its explanation. | Unresolved variance remains visible. |
| 4 | CPMT finance user | Apply the authorized local resolution and confirm reconciliation. | The record reaches Reconciled with source and decision history. |
| 5 | CPMT reporting reviewer | Review the country/programme exception and reporting impact. | Accepted control totals are available to reporting without changing authoritative source transactions. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-014 Start"])
  AUTH["Accountable: CPMT finance user"] --> START
  DOC["Governed document types: D18 · D19 · D21 · D23"] --> START
  S1["1. UNDP finance source owner<br/>Supply the authoritative transaction snapshot, source version and freshness evidence through th…"]
  START --> S1
  S2["2. CPMT finance user<br/>Match grant, commitment, payment, currency and source reference."]
  S1 --> S2
  S3["3. CPMT finance user<br/>Review the variance and record its explanation."]
  S2 --> S3
  S4["4. CPMT finance user<br/>Apply the authorized local resolution and confirm reconciliation."]
  S3 --> S4
  S5["5. CPMT reporting reviewer<br/>Review the country/programme exception and reporting impact."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Reconciled"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Scoped finance queue JSON"]
  END --> NEXT["Linked downstream: WF-008 · WF-031"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; grant; global
- **Initiation / repeatability / control:** source-import; recurring; preparer-approver
- **Completion semantics:** Reconciled authoritative finance status
- **Rework policy:** Resolve variances or correct source references; never collect banking credentials.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-014-IMPORT Authoritative finance import; WF-014-RECONCILE Transaction reconciliation; WF-014-SIGNOFF Finance sign-off
- **Phase activities:** P07-DISBURSE primary; P08-TRANCHE primary; P09-FINANCE primary
- **Document components:** D18-PAYMENT input; D18-RECONCILE input; D21-ACTUAL input
- **Stakeholder roles:** ST07-FINANCE UNDP finance liaison; ST12-FINADMIN UNDP finance source owner
- **Structured inputs:** Provenance-linked grant; Reconciled authoritative import; Approved allocation/recoding event; Authorized correction and impact manifest
- **Structured outputs:** Reconciled grant finance
- **Evidence gate:** Stable source identities, project matching, currency/date basis, dispositions and control totals must reconcile.
- **Separation rule:** Source ingestion, matching approval and reconciliation sign-off are separately attributable.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | primary | Technical, financial and asset closure package | closure or return for evidence/adjustment |
| P11 — Global Reporting, PIR / AMR & RMF QA | downstream-use | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D18 — First Disbursement and Tranche Release Record | input / evidence-source | financial-event / event-ledger | Confidential / aggregate-only | same-phase (P07, P08) |
| D19 — Progress Report Package | input / evidence-source | periodic-report / versioned-package | Restricted / after-clearance | same-phase (P08) |
| D21 — Co-financing Evidence and Actuals Record | input / evidence-source | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P07, P08, P09, P11) |
| D23 — Final Results / Indicator Verification Table | input / evidence-source | verified-dataset / snapshot | Internal / aggregate-only | same-phase (P09, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | CPMT finance user | ST07, ST10 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Matches imported authoritative transactions, resolves local variances and records reconciliation sign-off. | Hands reconciled local control totals to grant, AMR and official reporting. |
| Consulted / contributes | UNDP finance source owner | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Owns the authoritative external transaction source and supplies source-version and freshness evidence. | Provides source evidence without receiving local programme or platform-administration authority. |
| Consulted / contributes | CPMT reporting reviewer | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Reviews country/programme exceptions and reporting impact. | Receives reconciled values without changing source transactions. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-005 — Activate, deliver and close a grant | supplies | Provenance-linked grant | mapped-local | Grant identity and approved baseline anchor reconciliation. WF-005 produces REC-GRANT and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-027 — Import and reconcile authoritative financial data | supplies | Reconciled authoritative import | mapped-local | Applied authoritative rows become finance reconciliation inputs. WF-027 produces REC-IMPORT and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-026 — Approve an allocation and balanced recoding | supplies | Approved allocation/recoding event | mapped-local | Approved allocations provide financial control ceilings. WF-026 produces REC-ALLOCATION and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | corrects | Authorized correction and impact manifest | mapped-local | Approved source-reference corrections require finance acknowledgement. WF-012 produces REC-CORRECTION and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | supplies | Reconciled grant finance | mapped-local | Reconciled expenditure and co-financing values enter the snapshot. WF-014 produces REC-FINANCE and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-031 — Publish an official reporting period and projection | supplies | Reconciled grant finance | mapped-local | Finance sign-off supplies official control totals. WF-014 produces REC-FINANCE and WF-031 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Authoritative UNDP finance feed; Approved reconciliation tolerances

### Completion evidence

- **Terminal outcome:** Reconciled
- **Persisted artifacts:** Source values; variance; resolution; reconciliation history
- **Generated exports:** Scoped finance queue JSON
- **Failure paths:** Incomplete source values or reconciliation notes block progression.; Banking credentials are never collected.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-014 submits complete finance data through Reconciled |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-014 downloads and parses its assignment-scoped queue export manifest |

## WF-015 — Resolve safeguards and risk conditions

Screen a risk, assign a condition, review evidence and close only when criteria are met.

**Actors:** CPMT safeguards user

**Routes:** `/workspace/safeguards`, `/workspace/safeguards/:caseId`

### Preconditions

- The grant and relevant risk or incident evidence are in assignment scope.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | CPMT safeguards user | Classify the risk type and severity. | The screened risk is versioned. |
| 2 | CPMT safeguards user | Assign the required condition and owner. | The condition remains visible until resolved. |
| 3 | CPMT safeguards user | Assess the governed evidence. | The record reaches Evidence reviewed. |
| 4 | CPMT safeguards user | Confirm the closure criteria. | The case reaches Closed. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-015 Start"])
  AUTH["Accountable: CPMT safeguards user"] --> START
  DOC["Governed document types: D06 · D09 · D13 · D20"] --> START
  S1["1. CPMT safeguards user<br/>Classify the risk type and severity."]
  START --> S1
  S2["2. CPMT safeguards user<br/>Assign the required condition and owner."]
  S1 --> S2
  S3["3. CPMT safeguards user<br/>Assess the governed evidence."]
  S2 --> S3
  S4["4. CPMT safeguards user<br/>Confirm the closure criteria."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Closed"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Scoped safeguards queue JSON"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; record; grant; country-programme
- **Initiation / repeatability / control:** event; recurring; four-eyes
- **Completion semantics:** Closed safeguards/risk case with verified evidence
- **Rework policy:** Return missing evidence; reopen only through a governed successor/follow-up case.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-015-SCREEN Safeguards screening; WF-015-CONDITION Condition lifecycle; WF-015-INCIDENT Incident lifecycle
- **Phase activities:** P06-SAFE primary
- **Document components:** D13-SCREEN input+output; D13-CONDITION input+output; D13-INCIDENT input+output
- **Stakeholder roles:** ST07-SAFE UNDP safeguards reviewer
- **Structured inputs:** Frozen grant application; Provenance-linked grant; Attested monitoring visit
- **Structured outputs:** Safeguards/risk case
- **Evidence gate:** Screening, condition ownership, consent-governed evidence and independent closure confirmation must resolve.
- **Separation rule:** The condition owner cannot close their own unresolved safeguard without assurance.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | primary | Clearance and agreement package | assurance and signature readiness |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P03 — Concept Paper, Community Problem & Planning Support | prerequisite | Concept and planning-support version | concept submission |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D06 — Community Consultation and Consent Record — Design | input / evidence-source | consent-evidence / versioned-package | Confidential / restricted-only | same-phase (P03, P06) |
| D09 — NC Concept Paper Screening Record | input / decision-source | screening-decision / immutable-record | Restricted / restricted-only | prior-phase-source |
| D13 — Safeguards Review / SES Screening Record | input+output / evidence-source+updated-living-record | assurance-record / living-record | Confidential / after-clearance | same-phase (P06, P08) |
| D20 — Field Monitoring and Corrective Action Record | input+output / evidence-source+updated-living-record | corrective-action / living-record | Restricted / after-clearance | same-phase (P08) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | CPMT safeguards user | ST07, ST10 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Assesses risk, conditions, incidents and closure evidence. | Hands unresolved conditions to grant and reporting blockers. |
| Responsible / performs | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Implements conditions and supplies country evidence. | Hands completion evidence to independent assurance. |
| Consulted / contributes | Community evidence contributors | ST02 | consent-governed evidence link; no login by default; Consent, purpose and evidence visibility—not affiliation—govern use.; Confidential; scope community/grant/evidence | Provide consent-governed impact and incident evidence. | Sensitive evidence remains restricted. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-002 — Prepare and submit a complete grant application | supplies | Frozen grant application | mapped-local | Screening and safeguards commitments form the assurance baseline. WF-002 produces REC-APPLICATION-SNAPSHOT and WF-015 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-005 — Activate, deliver and close a grant | supplies | Provenance-linked grant | mapped-local | Delivery risks and incidents remain tied to the award. WF-005 produces REC-GRANT and WF-015 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Closed
- **Persisted artifacts:** Risk screen; condition; evidence assessment; closure confirmation
- **Generated exports:** Scoped safeguards queue JSON
- **Failure paths:** Unconfirmed closure criteria or missing evidence block closure.; Out-of-scope or unassigned cases remain unavailable to the assigned UNDP user.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-015 submits safeguards evidence through Closed |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-015 downloads and parses its assignment-scoped queue export manifest |

## WF-016 — Validate and acknowledge a UNDP data exchange

Receive a versioned authoritative feed, validate schema, reconcile exceptions and retain acknowledgement.

**Actors:** CPMT data-exchange user; UNDP source-system owner

**Routes:** `/workspace/data-exchange`, `/workspace/data-exchange/:exchangeId`

### Preconditions

- The source system, source version and exchange schema are identified.
- The approved source-system connection and service identity remain an external production integration.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | UNDP source-system owner | Supply the authorized immutable source payload and versioned schema contract through the approved external boundary. | The source identity and checksum are available for governed local validation without granting platform-administration authority. |
| 2 | CPMT data-exchange user | Register the received source and immutable source version. | The exchange reaches Received. |
| 3 | CPMT data-exchange user | Run schema validation and record warnings or rejection. | Validation status is preserved. |
| 4 | CPMT data-exchange user | Resolve mapping and reconciliation exceptions. | The exchange reaches Reconciled. |
| 5 | CPMT data-exchange user | Record the governed local acknowledgement after source and completeness checks pass. | The exchange reaches Acknowledged; this does not claim a live production source connection. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-016 Start"])
  AUTH["Accountable: CPMT data-exchange user"] --> START
  S1["1. UNDP source-system owner<br/>Supply the authorized immutable source payload and versioned schema contract through the approv…"]
  START --> S1
  S2["2. CPMT data-exchange user<br/>Register the received source and immutable source version."]
  S1 --> S2
  S3["3. CPMT data-exchange user<br/>Run schema validation and record warnings or rejection."]
  S2 --> S3
  S4["4. CPMT data-exchange user<br/>Resolve mapping and reconciliation exceptions."]
  S3 --> S4
  S5["5. CPMT data-exchange user<br/>Record the governed local acknowledgement after source and completeness checks pass."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Acknowledged"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Scoped data-exchange queue JSON"]
  END --> NEXT["Linked downstream: WF-027"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; global
- **Initiation / repeatability / control:** source-import; recurring; preparer-approver
- **Completion semantics:** Acknowledged versioned UNDP data exchange with complete exceptions
- **Rework policy:** Reject/quarantine invalid schemas; replay is idempotent against source identity.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-016-VALIDATE Source exchange validation; WF-016-ACK UNDP source acknowledgement
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST07-PROGRAMME UNDP programme assurance user; ST07-FINANCE UNDP finance liaison; ST12-INTEGRATE UNDP source-system owner
- **Structured inputs:** Immutable UNDP source file or payload; Versioned source schema and mapping contract
- **Structured outputs:** Acknowledged UNDP data exchange; Immutable financial source snapshot and query manifest
- **Evidence gate:** Source identity, checksum, schema result, completeness, exceptions and acknowledgement must all be recorded.
- **Separation rule:** Technical validation cannot substitute for UNDP source acknowledgement or finance reconciliation.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| None | Structured records only | n/a | n/a | n/a |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | CPMT data-exchange user | ST07, ST10 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Validates the received source version, schema result, completeness and local processing acknowledgement. | Hands validated canonical rows and exceptions to finance import. |
| Consulted / contributes | UNDP source-system owner | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Owns the external source contract and supplies the authorized source payload or snapshot. | Provides source authorization and acknowledgement without receiving local platform-administration authority. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-027 — Import and reconcile authoritative financial data | precedes | Acknowledged UNDP data exchange | external-integration | Acknowledged source exchange enters controlled financial import. The local exchange contract is modeled, but the authoritative UNDP source-system connection and service identity remain a production integration. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Approved source-system connection and service identity

### Completion evidence

- **Terminal outcome:** Acknowledged
- **Persisted artifacts:** Source/version; schema result; exceptions; reconciliation; acknowledgement
- **Generated exports:** Scoped data-exchange queue JSON
- **Failure paths:** Rejected schemas or unresolved exceptions prevent acknowledgement.; A missing immutable source version or source identity prevents governed processing.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-016 submits exchange test data through Acknowledged |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-016 downloads and parses its assignment-scoped queue export manifest |

## WF-017 — Register, assess and maintain a grantee organization

Maintain canonical identity, eligibility, contacts, relationships, duplicate disposition and status history.

**Actors:** Programme Assistant; National Coordinator; Platform administrator

**Routes:** `/workspace/organizations`, `/workspace/organizations/:organizationId`, `/platform-admin/data/organizations`, `/platform-admin/data/organizations/:organizationId`

### Preconditions

- Legal identity and registration evidence are available.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Programme team | Create or locate the canonical organization and record legal identity, aliases, contacts and relationships. | Duplicate candidates are explained before creation or merge. |
| 2 | National Coordinator | Record a governed eligibility assessment with rule and evidence versions. | Eligibility history is effective-dated. |
| 3 | Programme team | Link applications, grants, people and programme relationships. | The grantee graph remains navigable and scoped. |
| 4 | Platform administrator | If confirmed, merge a duplicate and retain the reversible manifest. | Relationships repoint transactionally and rollback remains available. |
| 5 | Authorized user | Export the applied organization view. | Only filtered, in-scope directory rows are present. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-017 Start"])
  AUTH["Accountable: National Coordinator; Platform administrator"] --> START
  DOC["Governed document types: D04"] --> START
  S1["1. Programme team<br/>Create or locate the canonical organization and record legal identity, aliases, contacts and re…"]
  START --> S1
  S2["2. National Coordinator<br/>Record a governed eligibility assessment with rule and evidence versions."]
  S1 --> S2
  S3["3. Programme team<br/>Link applications, grants, people and programme relationships."]
  S2 --> S3
  S4["4. Platform administrator<br/>If confirmed, merge a duplicate and retain the reversible manifest."]
  S3 --> S4
  S5["5. Authorized user<br/>Export the applied organization view."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Canonical active or historically resolved organization record"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Applied organization directory CSV"]
  END --> NEXT["Linked downstream: WF-001 · WF-002 · WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** master-data; record; country-programme
- **Initiation / repeatability / control:** user; per-version; four-eyes
- **Completion semantics:** Canonical organization with eligibility and continuity history
- **Rework policy:** Merge/rollback and protected changes use governed correction with retained aliases.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-017-IDENTITY Canonical organization identity; WF-017-ELIG Eligibility decision; WF-017-MERGE Governed merge or separation
- **Phase activities:** P02-ORG primary; P02-ELIG primary
- **Document components:** D04-IDENTITY input+output; D04-ELIG input+output; D04-BANK input+output
- **Stakeholder roles:** ST03-NC National Coordinator
- **Structured inputs:** Versioned policy, mapping and reference configuration; Authorized correction and impact manifest
- **Structured outputs:** Canonical organization/grantee
- **Evidence gate:** Legal identity, registration evidence, scoped eligibility version and duplicate disposition must resolve.
- **Separation rule:** Matching suggests candidates only; a distinct administrator confirms merge and rollback evidence.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P02 — Project Proponent Profile & Eligibility | primary | Canonical organization and dated eligibility assessment | eligibility decision |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D04 — Project Proponent / Grantee Partner Profile | input+output / governing-source+updated-living-record | master-record / living-record | Confidential / metadata-only | same-phase (P02) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Captures legal identity, aliases, contacts and evidence. | Hands the candidate record to eligibility assessment. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Assesses country eligibility and relationships. | Hands the canonical organization to intake and application. |
| Accountable / authorizes | Platform administrator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Confirms merges, rollback manifests and protected corrections. | Publishes the surviving canonical identity without rewriting history. |
| Consulted / contributes | Applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Provides legal identity and registration evidence. | Receives requests for correction or eligibility evidence. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | corrects | Authorized correction and impact manifest | mapped-local | Protected organization changes preserve prior identity history. WF-012 produces REC-CORRECTION and WF-017 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-001 — Accept an intake into the country process | supplies | Canonical organization/grantee | mapped-local | Canonical organization identity is matched during intake. WF-017 produces REC-ORGANIZATION and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-002 — Prepare and submit a complete grant application | supplies | Canonical organization/grantee | mapped-local | The canonical applicant is linked, not copied. WF-017 produces REC-ORGANIZATION and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | supplies | Canonical organization/grantee | mapped-local | Canonical grantee identity persists across the lifecycle. WF-017 produces REC-ORGANIZATION and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Business-owner decision on authoritative organization registry

### Completion evidence

- **Terminal outcome:** Canonical active or historically resolved organization record
- **Persisted artifacts:** Organization identity; eligibility history; relationships; quality issues; merge/rollback manifest
- **Generated exports:** Applied organization directory CSV
- **Failure paths:** Potential duplicates require human disposition.; Out-of-scope records return not found.; Unsafe financial credentials are rejected.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/operational-domain.test.ts` | WF-017 validates identity, eligibility, merge and rollback |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-017 downloads and validates the applied directory CSV |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-017 creates canonical organization data through the visible connected form and verifies persistence after reload |

## WF-018 — Govern people, appointments and committees

Maintain person identity, effective authority, delegation, recusal, committee membership and quorum evidence.

**Actors:** Programme Assistant; National Coordinator; Committee secretariat; Platform administrator

**Routes:** `/workspace/people`, `/workspace/people/:personId`, `/workspace/committees`, `/workspace/committees/:committeeId`

### Preconditions

- Person and organization identity records exist.
- Appointment evidence and effective dates are known.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Programme team | Create or update the person with affiliations and protected contact details. | Role-scoped views redact contact fields where required. |
| 2 | Authorized owner | Create and approve an effective appointment with authority and scope. | Access resolves from active appointments, not nominal role alone. |
| 3 | Committee secretariat | Add effective membership and record seat, voting status and evidence. | The roster resolves for the meeting date. |
| 4 | Member | Declare conflicts, delegation or recusal. | Protected records and quorum update immediately. |
| 5 | Authorized user | Export the effective-date roster. | The CSV contains governed roster fields and omits private contact data. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-018 Start"])
  AUTH["Accountable: National Coordinator; Platform administrator"] --> START
  DOC["Governed document types: D31"] --> START
  S1["1. Programme team<br/>Create or update the person with affiliations and protected contact details."]
  START --> S1
  S2["2. Authorized owner<br/>Create and approve an effective appointment with authority and scope."]
  S1 --> S2
  S3["3. Committee secretariat<br/>Add effective membership and record seat, voting status and evidence."]
  S2 --> S3
  S4["4. Member<br/>Declare conflicts, delegation or recusal."]
  S3 --> S4
  S5["5. Authorized user<br/>Export the effective-date roster."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Effective authority and committee roster available for governed decisions"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Effective-date committee roster CSV"]
  END --> NEXT["Linked downstream: WF-001 · WF-002 · WF-003 · WF-004 · WF-025 · WF-024"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** master-data; record; country-programme; regional; global
- **Initiation / repeatability / control:** user; recurring; four-eyes
- **Completion semantics:** Effective person, appointment, delegation and committee authority
- **Rework policy:** End-date/revoke authority; never rewrite historical attribution or infer authority from affiliation.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-018-APPOINT Appointment authority; WF-018-DELEGATE Delegated authority; WF-018-COMMITTEE Committee membership authority; WF-018-CONFLICT Conflict and recusal decision
- **Phase activities:** P00-GOV primary
- **Document components:** D31-PERSON input+output; D31-APPOINT input+output; D31-DELEGATE input+output; D31-COMMITTEE input+output; D31-MEMBER input+output; D31-CONFLICT input+output; D31-RECUSE input+output; D31-ASSIGN input+output
- **Stakeholder roles:** ST03-NC National Coordinator; ST05-CHAIR Committee chair; ST05-SECRETARY Committee secretariat; ST21-IAM Platform appointment administrator
- **Structured inputs:** Canonical organization/grantee; Versioned policy, mapping and reference configuration
- **Structured outputs:** Effective person, appointment, delegation and committee authority
- **Evidence gate:** Person identity, appointment evidence, effective dates, authority, membership, conflict and quorum records must resolve.
- **Separation rule:** People, user accounts, appointments, delegations and committee membership remain separate versioned concepts.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | primary | Effective country-programme strategy and governance version | programme-readiness approval |
| P05 — Technical Review, Country Governance Decision & Revision | primary | Independent review and agenda-item decision | committee decision with quorum and conflict controls |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D31 — Responsible Person / Role Assignment Record | input+output / governing-source+updated-living-record | authority-record / register | Confidential / restricted-only | cross-cutting (P00, P05) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme Assistant | ST04 | effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Maintains person and affiliation details under delegation. | Hands appointment evidence to country approval. |
| Accountable / authorizes | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Confirms country appointments, delegations and committee terms. | Hands effective authority to workflows and quorum evaluation. |
| Responsible / performs | Committee secretariat | ST05 | effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item | Maintains membership, seats, conflicts and meeting rosters. | Hands the effective non-recused roster to decision-making. |
| Accountable / authorizes | Platform administrator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Approves/revokes governed appointments and access links. | Propagates authority changes without rewriting historical attribution. |
| Consulted / contributes | Programme stakeholder | ST16 | affiliation plus explicit configured engagement; Affiliation supplies context only; an appointment, assignment or evidence-bound approval is required for authority.; Internal; scope country/programme/policy | Provides appointing-body or representation evidence. | No system role is inferred from affiliation alone. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-001 — Accept an intake into the country process | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective country assignments authorize acceptance. WF-018 produces REC-AUTHORITY and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-002 — Prepare and submit a complete grant application | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective appointments control submission authority. WF-018 produces REC-AUTHORITY and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-003 — Complete an independent application review | governs | Effective person, appointment, delegation and committee authority | mapped-local | Reviewer appointment and record assignment control access. WF-018 produces REC-AUTHORITY and WF-003 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-004 — Attest a committee decision and create the grant | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective membership, conflicts and quorum authorize the outcome. WF-018 produces REC-AUTHORITY and WF-004 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | governs | Effective person, appointment, delegation and committee authority | mapped-local | Authority snapshots explain every protected action. WF-018 produces REC-AUTHORITY and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-024 — Inspect platform health and route governed administration | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective appointment evidence bounds Platform Admin access to diagnostics and audit. WF-018 produces REC-AUTHORITY and WF-024 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Enterprise identity and access recertification integration

### Completion evidence

- **Terminal outcome:** Effective authority and committee roster available for governed decisions
- **Persisted artifacts:** Person; appointment; delegation; membership; conflict declaration; quorum evidence
- **Generated exports:** Effective-date committee roster CSV
- **Failure paths:** Expired or revoked authority is removed immediately.; A person with dependent appointments cannot be silently deactivated.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/operational-domain.test.ts` | WF-018 validates effective authority, conflicts, dependencies and quorum |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-018 downloads and validates the redacted roster CSV |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-018 visibly creates person, committee and pending appointment records, reloads them and completes independent approval |

## WF-019 — Configure, activate and amend a reporting cycle

Govern schedule, eligibility, indicators, templates, sections and validation rules with four-eyes activation and safe amendment.

**Actors:** Platform administrator; Independent second approver

**Routes:** `/platform-admin/reporting-cycles`, `/platform-admin/reporting-cycles/:cycleId`, `/platform-admin/reporting-cycles/:cycleId/reports/:reportId`

### Preconditions

- The reporting calendar, template set, indicator set and country assignments are defined.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Platform administrator | Create the draft cycle and enter ordered schedule, eligibility, sections, word limits and validations. | Configuration is stored as a versioned draft. |
| 2 | Platform administrator | Preview assignment and downstream impact. | Countries and reports affected are explicit. |
| 3 | Independent second approver | Approve activation under four-eyes control. | The cycle moves through Scheduled to Open. |
| 4 | Platform administrator | For a material change, clone a superseding draft and choose report disposition. | The original remains immutable and recipients receive deduplicated events. |
| 5 | Platform administrator | Close the cycle after reports are locked or dispositioned. | The reporting cycle reaches its controlled terminal state. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-019 Start"])
  AUTH["Accountable: Independent second approver"] --> START
  DOC["Governed document types: D27 · D28 · D31"] --> START
  S1["1. Platform administrator<br/>Create the draft cycle and enter ordered schedule, eligibility, sections, word limits and valid…"]
  START --> S1
  S2["2. Platform administrator<br/>Preview assignment and downstream impact."]
  S1 --> S2
  S3["3. Independent second approver<br/>Approve activation under four-eyes control."]
  S2 --> S3
  S4["4. Platform administrator<br/>For a material change, clone a superseding draft and choose report disposition."]
  S3 --> S4
  S5["5. Platform administrator<br/>Close the cycle after reports are locked or dispositioned."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Closed cycle or approved superseding amendment"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: AMR outputs governed by the cycle"]
  END --> NEXT["Linked downstream: WF-008"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** administrative; country-programme; regional; global; platform
- **Initiation / repeatability / control:** scheduled; recurring; four-eyes
- **Completion semantics:** Effective reporting-cycle configuration
- **Rework policy:** Amend before activation; active cycles change through approved successor configuration.
- **Sensitivity:** Internal
- **Workflow subprocesses:** WF-019-CONFIG Reporting-cycle configuration; WF-019-APPROVE Independent configuration approval; WF-019-ACTIVATE Cycle activation; WF-019-AMEND Governed cycle amendment
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** D31-APPOINT input; D31-ASSIGN input
- **Stakeholder roles:** ST21-META Metadata steward; ST03-NC National Coordinator; ST11-QA Quality assurance specialist
- **Structured inputs:** Country programme and call configuration; Versioned policy, mapping and reference configuration; Effective person, appointment, delegation and committee authority
- **Structured outputs:** Active reporting-cycle configuration
- **Evidence gate:** Calendar, scope, templates, indicators, validation rules, assignments, impact preview and two-person approval must resolve.
- **Separation rule:** The configuration author cannot be the sole approver of a material activation or amendment.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D28 — AMR / PIR Country Reporting Submission | input / evidence-source | statutory-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Platform administrator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Configures scope, schedule, templates, rules and recipient events. | Hands the independently approved cycle to country reporting. |
| Accountable / authorizes | Independent second approver | ST12, ST21 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function<br/>privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Reviews material impact and authorizes activation/amendment. | Freezes the approved configuration version. |
| Informed / receives | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Receives country assignments, dates and reminders. | Uses only the active configuration version. |
| Consulted / contributes | CPMT | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Confirms indicator, validation and escalation policy. | Supplies rule versions without self-approving a material configuration change. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-011 — Approve and maintain a country programme | supplies | Country programme and call configuration | mapped-local | Effective programmes determine cycle scope and assignments. WF-011 produces REC-PROGRAMME and WF-019 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | governs | Active reporting-cycle configuration | mapped-local | The active cycle fixes dates, rules, templates and authorities. WF-019 produces REC-REPORTING-CYCLE and WF-008 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Institutional notification delivery; Business-owner approval of reporting calendar and templates

### Completion evidence

- **Terminal outcome:** Closed cycle or approved superseding amendment
- **Persisted artifacts:** Versioned configuration; approval chain; assignment impact; predecessor/successor links; recipient events
- **Generated exports:** AMR outputs governed by the cycle
- **Failure paths:** Overlapping identity scopes and unordered dates are rejected.; One actor cannot complete both approvals.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/operational-domain.test.ts` | WF-019 validates four-eyes activation and generates the governed four-format output set |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-019 visibly creates and opens a cycle, then clones a material amendment and verifies successor impact and recipient events |

## WF-020 — Open and resolve an account-scoped support case

Give a signed-in user a durable support request with status and case history.

**Actors:** Signed-in user

**Routes:** `/workspace/support`, `/workspace/support/:requestId`

### Preconditions

- The user is signed in.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | User | Choose a category and enter subject and description. | A durable Open case and reference are created. |
| 2 | User | Reopen the case and add a progress update. | The history records the actor and timestamp. |
| 3 | User | Set the case to Resolved with a resolution note. | Resolved is retained after reload. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-020 Start"])
  AUTH["Accountable: Signed-in user"] --> START
  S1["1. User<br/>Choose a category and enter subject and description."]
  START --> S1
  S2["2. User<br/>Reopen the case and add a progress update."]
  S1 --> S2
  S3["3. User<br/>Set the case to Resolved with a resolution note."]
  S2 --> S3
  S3 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Resolved"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S3
  END --> NEXT["Linked downstream: WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** administrative; account; record
- **Initiation / repeatability / control:** request; ad-hoc; single-owner
- **Completion semantics:** Durable scoped support case and resolution
- **Rework policy:** Reopen with a new event; support never bypasses business authorization.
- **Sensitivity:** Restricted
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** None — stakeholder parents remain atomic for this workflow
- **Structured inputs:** Effective person, appointment, delegation and committee authority
- **Structured outputs:** Resolved account-scoped support case
- **Evidence gate:** Category, subject, description, account scope, status history and resolution note must persist.
- **Separation rule:** Support ownership does not grant access to unrelated business records.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | cross-cutting-control | Effective country-programme strategy and governance version | programme-readiness approval |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| None | Structured records only | n/a | n/a | n/a |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | Signed-in user | ST03, ST04, ST05, ST06, ST07, ST10, ST11, ST12 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function<br/>effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item<br/>time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review<br/>UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function<br/>UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Creates the account-scoped case and confirms resolution. | Hands reproducible context to the institutional service desk when escalation is required. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | enables | Resolved account-scoped support case | mapped-local | Account-scoped support resolves blockers without bypassing workflow controls. WF-020 produces REC-SUPPORT and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Institutional service-desk and notification integration

### Completion evidence

- **Terminal outcome:** Resolved
- **Persisted artifacts:** Support case; account scope; status history
- **Generated exports:** None
- **Failure paths:** Missing category, subject or description is rejected.; Another account cannot access the case.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-020 creates, updates and resolves an isolated support case |
| browser | `tests/e2e/principal-journeys.spec.ts` | WF-020 resolves a case and verifies persistence after reload |

## WF-021 — Complete role-aware learning

Retain lesson completion against only the courses and lessons assigned to the active role.

**Actors:** Signed-in learner

**Routes:** `/workspace/learning`

### Preconditions

- The user is signed in and has a role-aware course catalogue.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Learner | Open an assigned course and lesson. | Only role-eligible learning content is shown. |
| 2 | Learner | Mark each lesson complete. | Progress is saved with optimistic version control. |
| 3 | Learner | Reload or return later. | Course percentage and completed lessons are restored. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-021 Start"])
  AUTH["Accountable: Signed-in learner"] --> START
  DOC["Governed document types: D25"] --> START
  S1["1. Learner<br/>Open an assigned course and lesson."]
  START --> S1
  S2["2. Learner<br/>Mark each lesson complete."]
  S1 --> S2
  S3["3. Learner<br/>Reload or return later."]
  S2 --> S3
  S3 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["All selected course lessons complete"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S3
  END --> NEXT["Linked downstream: WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** administrative; account; platform
- **Initiation / repeatability / control:** user; recurring; single-owner
- **Completion semantics:** Durable role-aware learning progress
- **Rework policy:** Resume or reset account progress without changing operational authority.
- **Sensitivity:** Internal
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** None — stakeholder parents remain atomic for this workflow
- **Structured inputs:** Effective person, appointment, delegation and committee authority; Role-aware course catalogue
- **Structured outputs:** Role-aware learning completion
- **Evidence gate:** Every recorded course and lesson must belong to the active role catalogue and current content version.
- **Separation rule:** Learning completion never grants business authority or broader record scope.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | cross-cutting-control | Effective country-programme strategy and governance version | programme-readiness approval |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D25 — Knowledge Product / KM Product Package | input / evidence-source | knowledge-product / versioned-package | Public / after-clearance | cross-phase-reference |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | Signed-in learner | ST03, ST04, ST05, ST06, ST07, ST10, ST11, ST12 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function<br/>effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item<br/>time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review<br/>UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function<br/>UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Completes lessons assigned to the active role. | Hands completion status to the learner profile. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | enables | Role-aware learning completion | mapped-local | Role-aware learning supports correct execution without granting authority. WF-021 produces REC-LEARNING and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** All selected course lessons complete
- **Persisted artifacts:** Account/role-scoped course progress; version and update time
- **Generated exports:** None
- **Failure paths:** Unknown courses or lessons are rejected.; Stale progress updates return a conflict.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-021 completes valid lessons and rejects cross-role or stale updates |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-021 saves and reloads backend learning progress |

## WF-022 — Save work and retain assistant history

Persist account-isolated saved resources and scoped assistant conversations.

**Actors:** Signed-in user

**Routes:** `/workspace/saved`

### Preconditions

- The user is signed in.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | User | Save a resource or workflow item. | The item ID is added to the account collection. |
| 2 | User | Use the assistant in a named workspace scope. | Messages, sources and ideas are stored under that role and scope. |
| 3 | User | Open Saved items or AI Chat History after reload. | The collection is restored without exposing another account's history. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-022 Start"])
  AUTH["Accountable: Signed-in user"] --> START
  DOC["Governed document types: D25"] --> START
  S1["1. User<br/>Save a resource or workflow item."]
  START --> S1
  S2["2. User<br/>Use the assistant in a named workspace scope."]
  S1 --> S2
  S3["3. User<br/>Open Saved items or AI Chat History after reload."]
  S2 --> S3
  S3 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Saved collection and scoped conversation restored"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S3
  END --> NEXT["Linked downstream: WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** administrative; account; record
- **Initiation / repeatability / control:** user; recurring; single-owner
- **Completion semantics:** Durable assignment-scoped saved work and assistant history
- **Rework policy:** Remove or replace account artifacts; scope changes never widen underlying access.
- **Sensitivity:** Restricted
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** None — stakeholder parents remain atomic for this workflow
- **Structured inputs:** Effective person, appointment, delegation and committee authority; Assignment-scoped workspace record
- **Structured outputs:** Saved items and scoped assistant history
- **Evidence gate:** Saved IDs must resolve in current scope and assistant history must retain role/assignment isolation.
- **Separation rule:** Saving a link or conversation never bypasses current access checks.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | cross-cutting-control | Effective country-programme strategy and governance version | programme-readiness approval |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D25 — Knowledge Product / KM Product Package | input / evidence-source | knowledge-product / versioned-package | Public / after-clearance | cross-phase-reference |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | Signed-in user | ST03, ST04, ST05, ST06, ST07, ST10, ST11, ST12 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function<br/>effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item<br/>time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review<br/>UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function<br/>UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Saves authorized items and role/scope assistant context. | Restores only the same role-assignment collection and conversation. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | enables | Saved items and scoped assistant history | mapped-local | Saved work and assistant context preserve scoped continuity. WF-022 produces REC-SAVED and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** None beyond the common production boundary.

### Completion evidence

- **Terminal outcome:** Saved collection and scoped conversation restored
- **Persisted artifacts:** Saved item IDs; role/scope assistant snapshot
- **Generated exports:** None
- **Failure paths:** Public users cannot persist account collections.; Cross-role reads return an empty isolated history.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-022 saves items and restores isolated assistant history |
| browser | `tests/e2e/principal-journeys.spec.ts` | WF-022 restores saved items and scoped assistant history after reload |

## WF-023 — Save preferences and export lifecycle evidence

Persist account preferences and export a read-only, role-scoped lifecycle evidence package without creating an authoritative restore path.

**Actors:** Signed-in operational user; Privileged user

**Routes:** `/workspace/profile`

### Preconditions

- The user is signed in.
- Lifecycle records and evidence remain within the active role assignment.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | User | Choose language and notification preferences and save. | Account preferences persist after reload. |
| 2 | Operational user | Export the lifecycle evidence package. | Role-scoped records, cases, preferences and available evidence bytes are included in versioned JSON. |
| 3 | Operational user | Inspect or retain the downloaded package. | The package identifies itself as read-only evidence and cannot replace governed records. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-023 Start"])
  AUTH["Accountable: Privileged user"] --> START
  S1["1. User<br/>Choose language and notification preferences and save."]
  START --> S1
  S2["2. Operational user<br/>Export the lifecycle evidence package."]
  S1 --> S2
  S3["3. Operational user<br/>Inspect or retain the downloaded package."]
  S2 --> S3
  S3 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Preferences retained and read-only lifecycle evidence exported"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S3
  END --> EXPORT["Generate/test: Read-only lifecycle evidence JSON with embedded evidence bytes"]
  END --> NEXT["Linked downstream: WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** administrative; account; platform
- **Initiation / repeatability / control:** user; ad-hoc; scope-and-policy
- **Completion semantics:** Read-only role-scoped lifecycle evidence export
- **Rework policy:** Exclude out-of-scope data and provide no authoritative import path.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST21-OPERATOR Platform operator
- **Structured inputs:** Effective person, appointment, delegation and committee authority; Assignment-scoped workspace record
- **Structured outputs:** Read-only role-scoped lifecycle evidence export; Append-only audit evidence
- **Evidence gate:** Schema version, embedded evidence bytes and assignment scope must reconcile.
- **Separation rule:** The export cannot be imported to replace records, stages, frozen versions or audit history.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | cross-cutting-control | Effective country-programme strategy and governance version | programme-readiness approval |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| None | Structured records only | n/a | n/a | n/a |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Signed-in operational user | ST03, ST04, ST06, ST07, ST10, ST11 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function<br/>time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review<br/>UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Exports preferences, records and evidence within the active assignment. | Retains the package as read-only evidence outside the governed write path. |
| Accountable / authorizes | Privileged user | ST12, ST21 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function<br/>privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Maintains production backup and disaster-recovery controls outside user-importable workflow state. | Receives no operational-record import authority from the Profile page. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | enables | Read-only role-scoped lifecycle evidence export | mapped-local | Read-only lifecycle evidence supports audit without mutating the governed workflow graph. WF-023 produces REC-EVIDENCE-EXPORT and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Encrypted production backup custody and tested disaster recovery

### Completion evidence

- **Terminal outcome:** Preferences retained and read-only lifecycle evidence exported
- **Persisted artifacts:** Preferences
- **Generated exports:** Read-only lifecycle evidence JSON with embedded evidence bytes
- **Failure paths:** Out-of-scope records and evidence are excluded from the package.; No UI, client action or backend endpoint accepts the package as authoritative workflow state.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-023 persists preferences and exposes no authoritative lifecycle import method |
| browser | `tests/e2e/principal-journeys.spec.ts` | WF-023 exports and parses read-only role-scoped evidence while exposing no import control |
| api | `server/smoke.ts` | WF-023 rejects the retired workspace-import endpoint without changing governed records |

## WF-024 — Inspect platform health and route governed administration

Give the Platform Admin one truthful cross-system view while every business change remains in its canonical governed workspace.

**Actors:** Platform administrator

**Routes:** `/platform-admin`, `/platform-admin/reporting-cycles`, `/platform-admin/reporting-cycles/:cycleId`, `/platform-admin/reporting-cycles/:cycleId/reports/:reportId`, `/platform-admin/data`, `/platform-admin/data/organizations`, `/platform-admin/data/organizations/:organizationId`, `/platform-admin/data/corrections`, `/platform-admin/data/corrections/:correctionId`, `/platform-admin/access`, `/platform-admin/operations`

### Preconditions

- The user has an active Platform Admin session.
- The local backend is available for live counts, diagnostics and retained audit.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Platform administrator | Open the overview and refresh live status. | Counts are derived from current workflow, operational, document, session and prepared-content data. |
| 2 | Platform administrator | Open Data & Documents or Access & Audit and choose the relevant record family. | The hub links to the canonical programme, organization, people, committee, correction or reporting-cycle workspace without a duplicate queue. |
| 3 | Platform administrator | Complete any authorized business change in that owning workspace. | The owning workflow applies its native scope, version, evidence and audit controls. |
| 4 | Platform administrator | Open System Operations and refresh diagnostics and audit. | Only actual local services and retained backend/domain events are shown; unavailable enterprise controls are explicitly not represented. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-024 Start"])
  AUTH["Accountable: Platform administrator"] --> START
  DOC["Governed document types: D31"] --> START
  S1["1. Platform administrator<br/>Open the overview and refresh live status."]
  START --> S1
  S2["2. Platform administrator<br/>Open Data & Documents or Access & Audit and choose the relevant record family."]
  S1 --> S2
  S3["3. Platform administrator<br/>Complete any authorized business change in that owning workspace."]
  S2 --> S3
  S4["4. Platform administrator<br/>Open System Operations and refresh diagnostics and audit."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Current platform status reviewed and any required change routed to its governed owner"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** administrative; global; platform
- **Initiation / repeatability / control:** user; recurring; scope-and-policy
- **Completion semantics:** Current platform status with governed-workspace routing and retained audit
- **Rework policy:** Refresh diagnostics or continue the required change in its owning workflow; the administration view creates no parallel state.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST21-OPERATOR Platform operator; ST17-AUDITOR Independent auditor
- **Structured inputs:** Effective person, appointment, delegation and committee authority
- **Structured outputs:** Append-only audit evidence
- **Evidence gate:** Live counts and diagnostics must reconcile to current records, and displayed audit events must come from retained backend or domain actions.
- **Separation rule:** Platform administration is read-oriented and routes changes to their owning workflow; it neither replaces programme authority nor creates a parallel approval state.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | cross-cutting-control | Effective country-programme strategy and governance version | programme-readiness approval |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P00, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Accountable / authorizes | Platform administrator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Reviews live reporting, data, access, audit and essential local-service status. | Routes each required business change to its canonical governed workspace. |
| Informed / receives | Independent evaluator or auditor | ST17 | time-bound purpose-limited assignment; Approved evidence scope, purpose, expiry and export controls.; Restricted; scope country/grant/reporting-period/purpose | Reviews append-only administrative evidence. | Cannot update or delete source audit events. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-018 — Govern people, appointments and committees | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective appointment evidence bounds Platform Admin access to diagnostics and audit. WF-018 produces REC-AUTHORITY and WF-024 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Enterprise identity/MFA; Immutable external audit retention and security monitoring

### Completion evidence

- **Terminal outcome:** Current platform status reviewed and any required change routed to its governed owner
- **Persisted artifacts:** Canonical record version and audit event when a governed change is made; retained administrative and domain audit trail
- **Generated exports:** None
- **Failure paths:** Non-administrative roles are denied.; Backend unavailability shows an explicit unavailable state rather than demo counts.; Enterprise identity, incident, job and deployment controls are not offered without authoritative systems.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/end-to-end-workflows.test.ts` | WF-024 keeps five bounded administration destinations and routes changes to governed systems |
| api | `server/smoke.ts` | WF-024 returns real overview, diagnostics and audit while retired synthetic endpoints remain absent |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-024 exposes live diagnostics and canonical administration links without synthetic actions |

## WF-025 — Run the complete grant lifecycle golden path

Prove that canonical organization and programme data flow through application, review, decision, grant delivery, results, AMR and correction without broken lineage.

**Actors:** Programme team; Reviewer; NSC; CPMT programme user; CPMT; Platform administrator

**Routes:** `/workspace`, `/workspace/intake`, `/workspace/intake/:intakeId`, `/workspace/proposals`, `/workspace/proposals/:proposalId`, `/workspace/reviews`, `/workspace/reviews/:reviewId`, `/workspace/decisions`, `/workspace/decisions/:decisionId`, `/workspace/grants`, `/workspace/grants/:grantId`, `/workspace/monitoring`, `/workspace/monitoring/:monitoringId`, `/workspace/results`, `/workspace/results/audit`, `/workspace/results/:resultId`, `/workspace/amr`, `/workspace/amr/:amrId`, `/workspace/knowledge`, `/workspace/knowledge/:documentId`, `/workspace/analytics`, `/workspace/analytics/:viewId`, `/workspace/programmes`, `/workspace/programmes/:programmeId`, `/workspace/organizations`, `/workspace/organizations/:organizationId`, `/workspace/people`, `/workspace/people/:personId`, `/workspace/committees`, `/workspace/committees/:committeeId`, `/workspace/corrections`, `/workspace/corrections/:correctionId`, `/workspace/allocations`, `/workspace/allocations/:allocationId`, `/workspace/imports`, `/workspace/imports/:importId`, `/workspace/budgets`, `/workspace/budgets/:planId`, `/workspace/qa`, `/workspace/qa/:issueId`, `/workspace/transitions`, `/workspace/transitions/:assessmentId`, `/workspace/reporting`, `/workspace/reporting/:periodId`, `/workspace/agreements`, `/workspace/agreements/:agreementId`, `/workspace/finance`, `/workspace/finance/:financeId`, `/workspace/safeguards`, `/workspace/safeguards/:caseId`, `/workspace/data-exchange`, `/workspace/data-exchange/:exchangeId`, `/workspace/support`, `/workspace/support/:requestId`, `/workspace/learning`, `/workspace/saved`, `/workspace/profile`

### Preconditions

- Programme readiness, effective authority, templates and controlled vocabularies resolve.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Programme team | Validate the programme, organization and intake, then submit a complete application. | The frozen application cites canonical master data and documents. |
| 2 | Reviewer | Complete the independent evidence review. | The locked recommendation cites the frozen application. |
| 3 | NSC and governed attestation authority | Record the committee outcome, then separately attest the saved package under NC or eligible NSC authority. | Quorum, conflicts, minutes, outcome and attestation remain separately attributable. |
| 4 | National Coordinator and CPMT assurance user | Create the provenance-linked grant, complete D17 assurance, activate delivery, and retain monitoring, results and closure links. | Agreement and country delivery state remain distinct but canonically connected. |
| 5 | National Coordinator or delegated Programme Assistant, then CPMT | Freeze and endorse the country report, then independently validate, lock and generate outputs. | Only eligible validated results enter one reconciled snapshot; NSC oversight remains read-only. |
| 6 | CPMT or Platform Admin | Apply an independently authorized correction when needed. | Derived reporting impact recalculates without overwriting locked history. |
| 7 | CPMT | Generate the final output set. | DOCX, XLSX, PDF and JSON reconcile to the locked snapshot. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-025 Start"])
  AUTH["Accountable: NSC; CPMT; Platform administrator"] --> START
  DOC["Governed document types: D01 · D02 · D03 · D04 · D05 · D06 · D07 · D08 · D09 · D10 · D11 · D12 · D13 · D14 · D15 ·…"] --> START
  S1["1. Programme team<br/>Validate the programme, organization and intake, then submit a complete application."]
  START --> S1
  S2["2. Reviewer<br/>Complete the independent evidence review."]
  S1 --> S2
  S3["3. NSC and governed attestation autho…<br/>Record the committee outcome, then separately attest the saved package under NC or eligible NSC…"]
  S2 --> S3
  S4["4. National Coordinator and CPMT assu…<br/>Create the provenance-linked grant, complete D17 assurance, activate delivery, and retain monit…"]
  S3 --> S4
  S5["5. National Coordinator or delegated…<br/>Freeze and endorse the country report, then independently validate, lock and generate outputs."]
  S4 --> S5
  S6["6. CPMT or Platform Admin<br/>Apply an independently authorized correction when needed."]
  S5 --> S6
  S7["7. CPMT<br/>Generate the final output set."]
  S6 --> S7
  S7 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Closed grant represented in a locked, exportable annual report with complete provenance"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S7
  END --> EXPORT["Generate/test: Application JSON; programme manifest; queue exports; AMR DOCX/XLSX/PDF/JSON"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** composite; record; grant; country-programme; regional; global; platform
- **Initiation / repeatability / control:** system; composite; multi-stage-approval
- **Completion semantics:** Reconciled provenance graph from programme setup to official reporting
- **Rework policy:** Failures remain at their owning workflow; correction links preserve every superseded state.
- **Sensitivity:** Mixed
- **Workflow subprocesses:** None — workflow parent remains atomic
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST21-PRODUCT Platform product owner
- **Structured inputs:** Country programme and call configuration; Canonical organization/grantee; Effective person, appointment, delegation and committee authority; Accepted intake; Frozen grant application; Locked independent review; Attested committee decision; Provenance-linked grant; Grant delivery ledgers and obligations; Country-validated result; Locked annual monitoring report; Published official reporting period; Governed knowledge record; Authorized analytical view/export; Authorized correction and impact manifest; Resolved account-scoped support case; Role-aware learning completion; Saved items and scoped assistant history; Read-only role-scoped lifecycle evidence export
- **Structured outputs:** Complete grant-lifecycle relationship graph; Reconciled DOCX/XLSX/PDF/JSON annual-report package; Scope, filter, source, rule and version lineage manifest
- **Evidence gate:** Every D01-D31 requirement, authority snapshot, frozen boundary, downstream relationship and reconciled output must remain traceable.
- **Separation rule:** No actor may prepare, independently approve and publish the same protected decision alone.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | primary | Effective country-programme strategy and governance version | programme-readiness approval |
| P01 — Call for Proposals Design & Launch | primary | Versioned call and applicant guidance set | launch clearance |
| P02 — Project Proponent Profile & Eligibility | primary | Canonical organization and dated eligibility assessment | eligibility decision |
| P03 — Concept Paper, Community Problem & Planning Support | primary | Concept and planning-support version | concept submission |
| P04 — NC Screening & Full Proposal Development | primary | Screening decision plus full-proposal version | advance, return or decline |
| P05 — Technical Review, Country Governance Decision & Revision | primary | Independent review and agenda-item decision | committee decision with quorum and conflict controls |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | primary | Clearance and agreement package | assurance and signature readiness |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | primary | Technical, financial and asset closure package | closure or return for evidence/adjustment |
| P10 — Knowledge Capture, Products & Replication | primary | Rights-cleared knowledge or uptake product version | publish, restrict, revise or withhold |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D01 — Country Programme Strategy / Country Programme Record | input / governing-source | strategy / living-record | Internal / after-clearance | same-phase (P00, P01, P11) |
| D02 — Call for Proposals Design Package | input / governing-source | configuration / configuration | Internal / after-clearance | same-phase (P01) |
| D03 — Applicant Guidance and Template Pack | input / governing-source | guidance-template / configuration | Public / public-by-design | same-phase (P01, P02, P03, P04) |
| D04 — Project Proponent / Grantee Partner Profile | input / governing-source | master-record / living-record | Confidential / metadata-only | same-phase (P02, P03, P04, P05, P06, P09) |
| D05 — Concept Paper Package | input / evidence-source | submission-package / versioned-package | Restricted / after-clearance | same-phase (P03, P04, P05) |
| D06 — Community Consultation and Consent Record — Design | input / evidence-source | consent-evidence / versioned-package | Confidential / restricted-only | same-phase (P03, P04, P06) |
| D07 — Community Feedback and Beneficiary Evidence Record — Implementation | input / evidence-source | monitoring-evidence / versioned-package | Confidential / after-clearance | same-phase (P08, P09, P10) |
| D08 — Site and Baseline Assessment | input / evidence-source | assessment / living-record | Restricted / after-clearance | same-phase (P03, P04, P05, P07, P08, P09) |
| D09 — NC Concept Paper Screening Record | input / decision-source | screening-decision / immutable-record | Restricted / restricted-only | same-phase (P04, P05) |
| D10 — Planning Grant Application and Support Record | input / evidence-source | support-case / versioned-package | Internal / internal-only | same-phase (P03, P04) |
| D11 — Full Project Proposal Package | input / evidence-source | design-package / versioned-package | Restricted / after-clearance | same-phase (P04, P05, P06) |
| D12 — Workplan, Results Framework and M&E Plan | input / evidence-source | living-plan / living-record | Internal / internal-only | same-phase (P04, P05, P06, P07, P08, P09, P10, P11) |
| D13 — Safeguards Review / SES Screening Record | input / evidence-source | assurance-record / living-record | Confidential / after-clearance | same-phase (P04, P05, P06, P07, P08, P09) |
| D14 — Gender, Inclusion and Stakeholder Analysis Record | input / evidence-source | analysis-record / living-record | Restricted / after-clearance | same-phase (P04, P05, P06, P07, P08, P09) |
| D15 — Technical Review / TAG Appraisal Record | input / decision-source | review-record / immutable-record | Restricted / restricted-only | same-phase (P05) |
| D16 — NSC / Country Governance Decision Record | input / decision-source | governance-decision / immutable-record | Restricted / after-clearance | same-phase (P05) |
| D17 — MOA / Grant Agreement Package | input / decision-source | legal-instrument / immutable-record | Confidential / metadata-only | same-phase (P06, P07) |
| D18 — First Disbursement and Tranche Release Record | input / evidence-source | financial-event / event-ledger | Confidential / aggregate-only | same-phase (P07, P08) |
| D19 — Progress Report Package | input / evidence-source | periodic-report / versioned-package | Restricted / after-clearance | same-phase (P08) |
| D20 — Field Monitoring and Corrective Action Record | input / evidence-source | corrective-action / living-record | Restricted / after-clearance | same-phase (P08) |
| D21 — Co-financing Evidence and Actuals Record | input / evidence-source | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P04, P05, P06, P07, P08, P09, P10, P11) |
| D22 — Final Technical and Financial Report Package | input / evidence-source | closure-package / versioned-package | Confidential / after-clearance | same-phase (P09, P10) |
| D23 — Final Results / Indicator Verification Table | input / evidence-source | verified-dataset / snapshot | Internal / aggregate-only | same-phase (P09, P10, P11) |
| D24 — Closure, Sustainability and Asset Record | input / evidence-source | asset-register / living-record | Restricted / after-clearance | same-phase (P09, P10) |
| D25 — Knowledge Product / KM Product Package | input / evidence-source | knowledge-product / versioned-package | Public / after-clearance | same-phase (P10) |
| D26 — Policy Uptake and Replication Evidence Record | input / evidence-source | uptake-evidence / living-record | Internal / after-clearance | same-phase (P10, P11) |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P09, P10, P11) |
| D28 — AMR / PIR Country Reporting Submission | input+output / evidence-source+published-output | statutory-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D29 — Evaluation and Audit Evidence Package | input+output / evidence-source+created-record | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P09, P10, P11) |
| D30 — Grant Modality / SGP 2.0 Special Initiative Record | input / governing-source | modality-record / configuration | Internal / after-clearance | cross-cutting (P00, P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P00, P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Programme team | ST03, ST04 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function | Prepares programme, applicant, application, delivery and reporting records. | Hands each frozen boundary to its independent owner. |
| Responsible / performs | Reviewer | ST06 | time-bound record assignment; Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; scope country/application/review | Provides the independent application recommendation. | Hands immutable D15 to the committee. |
| Accountable / authorizes | NSC | ST05 | effective committee membership; Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; scope country/programme/agenda-item | Records grant decisions and may separately attest only under eligible committee authority; country-report endorsement remains with the NC or an actively delegated Programme Assistant. | Hands the approved decision to country delivery and reads endorsed reporting only for oversight. |
| Responsible / performs | CPMT programme user | ST07, ST10 | UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Assures agreement, safeguards, finance and UNDP data exchange. | Hands authoritative source references to governed records. |
| Accountable / authorizes | CPMT | ST10, ST11 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Approves programme readiness, validates reporting and manages exceptions. | Hands locked outputs to publication governance. |
| Accountable / authorizes | Platform administrator | ST21 | privileged platform role with high-risk approvals; Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; scope platform/global/configuration/audit | Maintains global policy, high-risk corrections, publication and audit controls. | Preserves provenance across the complete lifecycle. |
| Consulted / contributes | Applicant, grantee and community | ST01, ST02 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant<br/>consent-governed evidence link; no login by default; Consent, purpose and evidence visibility—not affiliation—govern use.; Confidential; scope community/grant/evidence | Provide application, delivery, consultation and results evidence. | Receive decisions and requests within consent and access rules. |
| Informed / receives | External governance recipients | ST13, ST14, ST15, ST20 | governance membership or curated recipient; Approved committee membership and agenda scope; no grant-level authority is inferred.; Internal; scope global/programme/agenda-item<br/>approved reporting recipient or integration; Approved output contract and purpose; no operational edit authority by default.; Internal; scope global/reporting-period<br/>curated aggregate recipient; Publication/recipient classification only; no operational workflow authority.; Internal; scope global/reporting-period<br/>anonymous public access; Cleared public classification only.; Public; scope public | Receive approved reports or public-safe knowledge products. | Have no operational edit authority by default. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-009 — Govern and publish a knowledge record | supplies | Governed knowledge record | mapped-local | Governed supporting documents preserve the lifecycle evidence graph. WF-009 produces REC-KNOWLEDGE and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-010 — Authorize a scoped analytics export | supplies | Authorized analytical view/export | mapped-local | Scoped analytics confirm portfolio-level lifecycle reconciliation. WF-010 produces REC-ANALYTICS and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-008 — Complete annual reporting and generate the output set | supplies | Locked annual monitoring report | mapped-local | The locked country report proves the terminal reporting outcome. WF-008 produces REC-AMR and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-011 — Approve and maintain a country programme | supplies | Country programme and call configuration | mapped-local | Programme readiness anchors the lifecycle source. WF-011 produces REC-PROGRAMME and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-017 — Register, assess and maintain a grantee organization | supplies | Canonical organization/grantee | mapped-local | Canonical grantee identity persists across the lifecycle. WF-017 produces REC-ORGANIZATION and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-018 — Govern people, appointments and committees | governs | Effective person, appointment, delegation and committee authority | mapped-local | Authority snapshots explain every protected action. WF-018 produces REC-AUTHORITY and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | corrects | Authorized correction and impact manifest | mapped-local | Correction lineage preserves before/after lifecycle provenance. WF-012 produces REC-CORRECTION and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-031 — Publish an official reporting period and projection | publishes | Published official reporting period | mapped-local | The official reporting period closes the portfolio reporting chain. WF-031 produces REC-REPORTING and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-020 — Open and resolve an account-scoped support case | enables | Resolved account-scoped support case | mapped-local | Account-scoped support resolves blockers without bypassing workflow controls. WF-020 produces REC-SUPPORT and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-021 — Complete role-aware learning | enables | Role-aware learning completion | mapped-local | Role-aware learning supports correct execution without granting authority. WF-021 produces REC-LEARNING and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-022 — Save work and retain assistant history | enables | Saved items and scoped assistant history | mapped-local | Saved work and assistant context preserve scoped continuity. WF-022 produces REC-SAVED and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-023 — Save preferences and export lifecycle evidence | enables | Read-only role-scoped lifecycle evidence export | mapped-local | Read-only lifecycle evidence supports audit without mutating the governed workflow graph. WF-023 produces REC-EVIDENCE-EXPORT and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** All production integrations and institutional sign-offs named by the component workflows

### Completion evidence

- **Terminal outcome:** Closed grant represented in a locked, exportable annual report with complete provenance
- **Persisted artifacts:** Full organization-to-report relationship graph; frozen versions; authority snapshots; audit trail; correction lineage
- **Generated exports:** Application JSON; programme manifest; queue exports; AMR DOCX/XLSX/PDF/JSON
- **Failure paths:** Every lifecycle boundary retains its own validation and role gate.; Corrections supersede or recalculate; they never erase frozen evidence.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| contract | `tests/operational-domain.test.ts` | WF-025 verifies the golden relationship, correction graph and reconciled output bytes |
| browser | `tests/e2e/decision-grant-lifecycle-connected.spec.ts` | WF-025 visibly carries a frozen application through independent review, decision governance, separate attestation, provenance-linked grant creation, D17 assurance and grant activation |
| browser | `tests/e2e/monitoring-lifecycle-connected.spec.ts` | WF-025 visibly creates and closes an assigned monitoring record with exact governed evidence and an inverse grant link |
| browser | `tests/e2e/amr-lifecycle-connected.spec.ts` | WF-025 visibly carries governed country results through NC or delegated-PA endorsement, CPMT validation, lock and verified output downloads |
| api | `tests/e2e/backend-connected.spec.ts` | WF-025 safely retries AMR terminal transactions and output generation without duplicate artifacts |

## WF-026 — Approve an allocation and balanced recoding

Turn a governed funding envelope decision into an approved tranche, transfer, amendment, reversal or close-out event without losing double-entry evidence.

**Actors:** CPMT allocation preparer; Independent CPMT allocation reviewer

**Routes:** `/workspace/allocations`, `/workspace/allocations/:allocationId`

### Preconditions

- The funding envelope, programme and decision authority are in assignment scope.
- Evidence versions and effective date are recorded.
- Until enterprise SSO is connected, the preparer account ID is retained as local identity evidence and must differ from the authenticated CPMT reviewer.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | CPMT allocation preparer | Enter the allocation event, envelope, amount, effective date, decision authority, evidence versions and stable preparer account ID. | A versioned Draft event is retained against the governed envelope. |
| 2 | CPMT allocation preparer | Submit the event for approval. | Currency, amount, evidence, QA blockers and balanced adjustment entries are validated. |
| 3 | Independent CPMT allocation reviewer | Review and approve the submitted event. | The authenticated reviewer must differ from the recorded preparer. |
| 4 | Authorized user | Download the applied allocation view and lineage manifest. | The file contains only authorized records, filters, source metadata and counts. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-026 Start"])
  AUTH["Accountable: Independent CPMT allocation reviewer"] --> START
  DOC["Governed document types: D16 · D31 · D18"] --> START
  S1["1. CPMT allocation preparer<br/>Enter the allocation event, envelope, amount, effective date, decision authority, evidence vers…"]
  START --> S1
  S2["2. CPMT allocation preparer<br/>Submit the event for approval."]
  S1 --> S2
  S3["3. Independent CPMT allocation review…<br/>Review and approve the submitted event."]
  S2 --> S3
  S4["4. Authorized user<br/>Download the applied allocation view and lineage manifest."]
  S3 --> S4
  S4 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Approved allocation event with balanced recoding evidence"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S4
  END --> EXPORT["Generate/test: Allocation JSON lineage manifest"]
  END --> NEXT["Linked downstream: WF-005 · WF-014 · WF-031"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; country-programme; global
- **Initiation / repeatability / control:** event; per-version; four-eyes
- **Completion semantics:** Approved balanced allocation or recoding event
- **Rework policy:** Reject unbalanced/stale entries; reversal is a new balanced event.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-026-ALLOCATE Allocation event; WF-026-RECODE Balanced recoding; WF-026-REVERSE Governed reversal
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST10-PORTFOLIO Portfolio manager; ST12-FINADMIN UNDP finance source owner
- **Structured inputs:** Country programme and call configuration; Versioned policy, mapping and reference configuration; Effective person, appointment, delegation and committee authority; Versioned QA issue/resolution/waiver
- **Structured outputs:** Approved allocation/recoding event
- **Evidence gate:** Envelope classification, effective date, decision authority/evidence, no blocking QA and balanced debit/credit entries are required.
- **Separation rule:** The submitter cannot approve their own allocation or recoding.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | primary | Clearance and agreement package | assurance and signature readiness |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P01 — Call for Proposals Design & Launch | prerequisite | Versioned call and applicant guidance set | launch clearance |
| P11 — Global Reporting, PIR / AMR & RMF QA | downstream-use | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D16 — NSC / Country Governance Decision Record | input / decision-source | governance-decision / immutable-record | Restricted / after-clearance | prior-phase-source |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P01, P06, P07, P11) |
| D18 — First Disbursement and Tranche Release Record | output / created-record | financial-event / event-ledger | Confidential / aggregate-only | same-phase (P07) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | CPMT allocation preparer | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Classifies the envelope, records a stable preparer ID and prepares dated allocation/recoding entries. | Hands balanced entries and decision evidence to a different authenticated CPMT reviewer. |
| Accountable / authorizes | Independent CPMT allocation reviewer | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Independently approves the allocation event within the CPMT workspace authority boundary. | Hands the immutable approved event to grant, finance and reporting. |
| Consulted / contributes | UNDP finance source owner | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Confirms funding source and recoding interpretation. | Receives the approved event for authoritative reconciliation. |
| Informed / receives | Special initiative partner | ST18 | organization relationship and modality; Approved D30 modality plus effective organization/grant relationship.; Restricted; scope country/programme/grant/modality | Receives only the allocation scope applicable to its modality. | Has no global allocation authority by relationship alone. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Allocation approval waits for issue resolution or waiver. WF-029 produces REC-QA and WF-026 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-005 — Activate, deliver and close a grant | supplies | Approved allocation/recoding event | mapped-local | Approved funding authority constrains grant delivery. WF-026 produces REC-ALLOCATION and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-014 — Reconcile grant finance | supplies | Approved allocation/recoding event | mapped-local | Approved allocations provide financial control ceilings. WF-026 produces REC-ALLOCATION and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-031 — Publish an official reporting period and projection | supplies | Approved allocation/recoding event | mapped-local | Approved allocation events supply official allocation measures. WF-026 produces REC-ALLOCATION and WF-031 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Authoritative allocation-source ownership and approved fund mappings

### Completion evidence

- **Terminal outcome:** Approved allocation event with balanced recoding evidence
- **Persisted artifacts:** Funding envelope link; allocation event version; balanced entries; evidence versions; approval and audit history
- **Generated exports:** Allocation JSON lineage manifest
- **Failure paths:** Unbalanced entries, missing evidence, blocked QA or stale versions are rejected.; The submitting actor cannot approve the same event.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/gms-package-integration.test.ts` | WF-026 submits and independently approves allocations and recodings |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-026 is exercised through the visible structured allocation and recoding UI |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-026 downloads and parses its assignment-scoped queue export manifest |

## WF-027 — Import and reconcile authoritative financial data

Ingest an immutable source snapshot, classify every row, approve its control totals and atomically apply a complete, explainable financial import.

**Actors:** UNDP finance source preparer; CPMT import validator; Independent CPMT apply authority

**Routes:** `/workspace/imports`, `/workspace/imports/:importId`

### Preconditions

- A versioned source contract and immutable extract metadata exist.
- Every source row has a stable source transaction and line identity or an explicit disposition.
- Until enterprise SSO is connected, the source-preparer account ID is retained as local identity evidence and must differ from the authenticated CPMT apply authority.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | UNDP finance source preparer | Register the source snapshot, query/job identifier, extraction time, parameters, schema, row count and amount. | The received import is traceable to one immutable source snapshot. |
| 2 | UNDP finance source preparer | Validate fields, mappings, duplicates, credits, dates, currency and expenditure classifications. | Every row becomes Accepted, Quarantined, Duplicate or Ignored and row/amount controls reconcile. |
| 3 | UNDP finance source preparer | Submit the validated import. | Unresolved validation or control-total differences block submission. |
| 4 | CPMT import validator | Validate the submitted import and its complete controls. | The source preparer cannot supply the independent apply identity and the ready version is frozen. |
| 5 | Independent CPMT apply authority | Apply and reconcile the validated import atomically. | Accepted ledger rows and dispositions persist once, with an idempotent audit trail. |
| 6 | Authorized user | Export the import and source-health manifest. | Parsed output reconciles source rows, source amount and all four disposition totals. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-027 Start"])
  AUTH["Accountable: Independent CPMT apply authority"] --> START
  S1["1. UNDP finance source preparer<br/>Register the source snapshot, query/job identifier, extraction time, parameters, schema, row co…"]
  START --> S1
  S2["2. UNDP finance source preparer<br/>Validate fields, mappings, duplicates, credits, dates, currency and expenditure classifications."]
  S1 --> S2
  S3["3. UNDP finance source preparer<br/>Submit the validated import."]
  S2 --> S3
  S4["4. CPMT import validator<br/>Validate the submitted import and its complete controls."]
  S3 --> S4
  S5["5. Independent CPMT apply authority<br/>Apply and reconcile the validated import atomically."]
  S4 --> S5
  S6["6. Authorized user<br/>Export the import and source-health manifest."]
  S5 --> S6
  S6 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Reconciled authoritative import with complete row and amount controls"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S6
  END --> EXPORT["Generate/test: Financial import JSON lineage manifest"]
  END --> NEXT["Linked downstream: WF-014 · WF-031"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; global
- **Initiation / repeatability / control:** source-import; idempotent-replay; four-eyes
- **Completion semantics:** Applied and reconciled row-complete financial import
- **Rework policy:** Quarantine exceptions; replay cannot duplicate applied ledger effects.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-027-VALIDATE Row-complete validation; WF-027-QUARANTINE Exception quarantine; WF-027-APPLY Atomic ledger apply; WF-027-RECONCILE Control-total reconciliation
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST12-FINADMIN UNDP finance source owner; ST12-INTEGRATE UNDP source-system owner
- **Structured inputs:** Acknowledged UNDP data exchange; Immutable financial source snapshot and query manifest; Versioned source schema and mapping contract; Versioned policy, mapping and reference configuration; Versioned QA issue/resolution/waiver
- **Structured outputs:** Reconciled authoritative import
- **Evidence gate:** Checksum, query manifest, stable source keys, row dispositions, amount identities, classifications and independent approval must all pass.
- **Separation rule:** A service can validate rows but cannot provide the human apply or reconciliation decision.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | primary | Technical, financial and asset closure package | closure or return for evidence/adjustment |
| P11 — Global Reporting, PIR / AMR & RMF QA | downstream-use | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| None | Structured records only | n/a | n/a | n/a |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | UNDP finance source preparer | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Registers immutable extract metadata and resolves row dispositions. | Hands a complete ready-to-apply run to independent review. |
| Responsible / performs | CPMT import validator | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Reviews classifications, duplicates, exceptions and control totals. | Hands accepted controls to an independent CPMT apply authority. |
| Accountable / authorizes | Independent CPMT apply authority | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Applies the import atomically under version, identity-separation and idempotency controls. | Hands the applied run to UNDP finance reconciliation. |
| Consulted / contributes | External source/integration owner | ST14 | approved reporting recipient or integration; Approved output contract and purpose; no operational edit authority by default.; Internal; scope global/reporting-period | Supplies query/job identity, extract filters and source contract. | Receives quarantine and freshness exceptions for source correction. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-016 — Validate and acknowledge a UNDP data exchange | precedes | Acknowledged UNDP data exchange | external-integration | Acknowledged source exchange enters controlled financial import. The local exchange contract is modeled, but the authoritative UNDP source-system connection and service identity remain a production integration. |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Quarantine and blocking controls prevent apply. WF-029 produces REC-QA and WF-027 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-014 — Reconcile grant finance | supplies | Reconciled authoritative import | mapped-local | Applied authoritative rows become finance reconciliation inputs. WF-027 produces REC-IMPORT and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-031 — Publish an official reporting period and projection | supplies | Reconciled authoritative import | mapped-local | Reconciled source runs are bound to the official period. WF-027 produces REC-IMPORT and WF-031 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Approved UNDP oneUNOPS feed; Managed service identity; Secure immutable source-file storage

### Completion evidence

- **Terminal outcome:** Reconciled authoritative import with complete row and amount controls
- **Persisted artifacts:** Source contract/version; immutable snapshot metadata; stable ledger identities; row dispositions; approval; reconciliation audit
- **Generated exports:** Financial import JSON lineage manifest
- **Failure paths:** Missing stable keys, duplicate ambiguity, unclassified expenditure or incomplete controls block apply.; A replay cannot create a second applied ledger result.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/gms-package-integration.test.ts` | WF-027 validates, approves, applies and reconciles every import row |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-027 is exercised through the visible structured import and reconciliation UI |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-027 downloads and parses its assignment-scoped queue export manifest |

## WF-028 — Prepare and lock a country annual work plan

Build a normalized annual or close-down plan, compare prior budget and actuals, and complete the country, CPMT and required GM approval chain.

**Actors:** National Coordinator; CPMT budget reviewer; GM approver

**Routes:** `/workspace/budgets`, `/workspace/budgets/:planId`

### Preconditions

- The budget cycle, cost-category version and programme are open and in scope.
- Each line identifies activity, category, request, co-financing, prior amount, actual and explanation.
- When GM approval is required, its stable account ID is retained as local identity evidence pending enterprise SSO and must differ from the submitter and CPMT clearer.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | National Coordinator | Prepare normalized plan lines and review calculated request, co-financing and variance totals. | The Draft preserves every line and comparison value. |
| 2 | National Coordinator | Submit the complete plan. | Required lines, explanations, eligibility and blocking QA rules are validated. |
| 3 | CPMT reviewer | Record eligibility decision and rationale, then clear the plan. | The country submission and independent clearance are retained separately. |
| 4 | GM approver | Approve the cleared plan when the configured cycle requires it. | The current approved version is frozen. |
| 5 | CPMT reviewer | Lock the approved plan for the cycle. | The terminal plan remains exportable with its approval chain and totals. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-028 Start"])
  AUTH["Accountable: CPMT budget reviewer; GM approver"] --> START
  DOC["Governed document types: D12 · D19 · D21 · D27 · D31"] --> START
  S1["1. National Coordinator<br/>Prepare normalized plan lines and review calculated request, co-financing and variance totals."]
  START --> S1
  S2["2. National Coordinator<br/>Submit the complete plan."]
  S1 --> S2
  S3["3. CPMT reviewer<br/>Record eligibility decision and rationale, then clear the plan."]
  S2 --> S3
  S4["4. GM approver<br/>Approve the cleared plan when the configured cycle requires it."]
  S3 --> S4
  S5["5. CPMT reviewer<br/>Lock the approved plan for the cycle."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Locked annual work plan with reconciled comparison totals"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Annual work plan JSON lineage manifest"]
  END --> NEXT["Linked downstream: WF-005 · WF-008"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; country-programme; global
- **Initiation / repeatability / control:** scheduled; recurring; multi-stage-approval
- **Completion semantics:** Locked annual work plan and budget version
- **Rework policy:** Return incomplete plans; locked versions change only by an approved successor.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-028-PLAN Annual work plan version; WF-028-REVIEW Independent budget review; WF-028-LOCK Approved plan lock
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST03-NC National Coordinator; ST10-PORTFOLIO Portfolio manager; ST13-RMF RMF owner; ST13-STEWARD Results data steward; ST12-FINADMIN UNDP finance source owner
- **Structured inputs:** Country programme and call configuration; Active reporting-cycle configuration; Reconciled grant finance; Effective person, appointment, delegation and committee authority; Versioned policy, mapping and reference configuration; Versioned QA issue/resolution/waiver
- **Structured outputs:** Locked annual work plan
- **Evidence gate:** All lines, categories, funding splits, prior/actual comparisons, explanations, eligibility and configured approvals must reconcile.
- **Separation rule:** Country preparation, CPMT eligibility clearance and conditional GM approval remain separate.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P07 — MOA Signing & First Disbursement | primary | Effective agreement and tranche event | signature and first-disbursement authorization |
| P08 — Implementation, Progress Reporting & Field Monitoring | primary | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P00 — Country Programme Strategy & Portfolio Setup | prerequisite | Effective country-programme strategy and governance version | programme-readiness approval |
| P11 — Global Reporting, PIR / AMR & RMF QA | downstream-use | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D12 — Workplan, Results Framework and M&E Plan | input+output / evidence-source+updated-living-record | living-plan / living-record | Internal / internal-only | same-phase (P07, P08, P11) |
| D19 — Progress Report Package | input / evidence-source | periodic-report / versioned-package | Restricted / after-clearance | same-phase (P08) |
| D21 — Co-financing Evidence and Actuals Record | input / evidence-source | financial-evidence / event-ledger | Restricted / aggregate-only | same-phase (P07, P08, P11) |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P00, P07, P08, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | National Coordinator | ST03 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function | Prepares normalized annual/close-down plan lines and explanations. | Hands reconciled totals to CPMT eligibility review. |
| Accountable / authorizes | CPMT budget reviewer | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Records eligibility and independently clears the plan. | Hands the cleared version to GM approval when configured. |
| Accountable / authorizes | GM approver | ST13 | governance membership or curated recipient; Approved committee membership and agenda scope; no grant-level authority is inferred.; Internal; scope global/programme/agenda-item | Approves when required by the cycle policy. | Hands the approved version back for locking. |
| Consulted / contributes | UNDP finance source owner | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Confirms prior actuals and eligible cost policy. | Supplies source references without editing country request lines. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Budget submission/locking waits for required issue resolution. WF-029 produces REC-QA and WF-028 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-005 — Activate, deliver and close a grant | supplies | Locked annual work plan | mapped-local | Locked annual work plans provide delivery planning context. WF-028 produces REC-AWP and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | supplies | Locked annual work plan | mapped-local | Approved plan context supports variance and narrative checks. WF-028 produces REC-AWP and WF-008 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Budget-owner approval of cost categories, eligibility and GM route

### Completion evidence

- **Terminal outcome:** Locked annual work plan with reconciled comparison totals
- **Persisted artifacts:** Budget cycle; normalized plan lines; calculated totals; eligibility rationale; clearance and approval chain; locked version
- **Generated exports:** Annual work plan JSON lineage manifest
- **Failure paths:** Missing lines, explanations, eligibility or required approval block locking.; Stale or out-of-order actions do not change the approved version.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/gms-package-integration.test.ts` | WF-028 takes a complete annual work plan through its approval chain |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-028 is exercised through the visible structured annual-work-plan UI |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-028 downloads and parses its assignment-scoped queue export manifest |

## WF-029 — Resolve or govern a data-quality issue

Turn a versioned rule finding into an assigned, evidenced and independently verified resolution or a time-bound approved waiver.

**Actors:** Issue owner; Independent CPMT verifier; National Coordinator or CPMT waiver authority

**Routes:** `/workspace/qa`, `/workspace/qa/:issueId`

### Preconditions

- The finding cites an active rule/version, entity and reproducible evidence.
- The issue is visible in the active assignment.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | Issue owner | Assign the open issue and due date. | Ownership and SLA remain visible in the QA inbox. |
| 2 | Issue owner | Correct the source or propose an evidenced resolution. | The proposed resolution does not erase the original finding. |
| 3 | Independent CPMT verifier | Re-run or inspect the rule evidence and verify the resolution. | Verification identity and rule version are audited. |
| 4 | Independent CPMT verifier | Close the verified issue. | The authenticated closer must differ from the resolution proposer, and dependent blockers are released. |
| 5 | National Coordinator or CPMT waiver authority | When correction is not possible, approve a reasoned, review-dated waiver. | The waiver is explicit, time-bound and reportable. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-029 Start"])
  AUTH["Accountable: Independent CPMT verifier; National Coordinator or CPMT waiver authority"] --> START
  DOC["Governed document types: D20 · D29"] --> START
  S1["1. Issue owner<br/>Assign the open issue and due date."]
  START --> S1
  S2["2. Issue owner<br/>Correct the source or propose an evidenced resolution."]
  S1 --> S2
  S3["3. Independent CPMT verifier<br/>Re-run or inspect the rule evidence and verify the resolution."]
  S2 --> S3
  S4["4. Independent CPMT verifier<br/>Close the verified issue."]
  S3 --> S4
  S5["5. National Coordinator or CPMT waive…<br/>When correction is not possible, approve a reasoned, review-dated waiver."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Closed verified issue or governed time-bound waiver"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: QA inbox JSON lineage manifest"]
  END --> NEXT["Linked downstream: WF-031 · WF-002 · WF-005 · WF-008 · WF-026 · WF-027 · WF-028 · WF-030"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** assurance; record; grant; country-programme; global
- **Initiation / repeatability / control:** event; recurring; four-eyes
- **Completion semantics:** Resolved, independently verified or governed-waived QA issue
- **Rework policy:** Reopen with new evidence; waivers expire and never erase the original issue.
- **Sensitivity:** Confidential
- **Workflow subprocesses:** WF-029-REMEDIATE Issue remediation; WF-029-VERIFY Independent verification; WF-029-WAIVE Time-bound waiver
- **Phase activities:** P08-CORRECT cross-cutting-control; P11-QA cross-cutting-control
- **Document components:** D20-ACTION input; D20-VERIFY input
- **Stakeholder roles:** ST10-PORTFOLIO Portfolio manager; ST11-QA Quality assurance specialist
- **Structured inputs:** Versioned policy, mapping and reference configuration; Assignment-scoped workspace record; Authorized correction and impact manifest
- **Structured outputs:** Versioned QA issue/resolution/waiver
- **Evidence gate:** Rule/version, reproducible finding, owner, due date, resolution evidence and independent verification or complete waiver must persist.
- **Separation rule:** Issue owner cannot self-verify; waivers require separate authority, reason and expiry/review date.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P02 — Project Proponent Profile & Eligibility | cross-cutting-control | Canonical organization and dated eligibility assessment | eligibility decision |
| P04 — NC Screening & Full Proposal Development | cross-cutting-control | Screening decision plus full-proposal version | advance, return or decline |
| P08 — Implementation, Progress Reporting & Field Monitoring | cross-cutting-control | Reporting period, monitoring visit or tranche cycle | continue, release, correct or escalate |
| P09 — Final Results, Financial Closure & Acquittal | cross-cutting-control | Technical, financial and asset closure package | closure or return for evidence/adjustment |
| P11 — Global Reporting, PIR / AMR & RMF QA | cross-cutting-control | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D20 — Field Monitoring and Corrective Action Record | input / evidence-source | corrective-action / living-record | Restricted / after-clearance | same-phase (P08) |
| D29 — Evaluation and Audit Evidence Package | input / evidence-source | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P09, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | Issue owner | ST03, ST04, ST07, ST10, ST11, ST12 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective appointment or delegation; Country-scoped appointment/delegation limited to preparation and data support.; Restricted; scope country/programme/grant/function<br/>UNDP country-office and country assignment; UNDP mandate plus effective programme/assurance assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function<br/>UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Corrects the source or proposes a reasoned resolution. | Hands unchanged finding evidence plus the resolution to verification. |
| Accountable / authorizes | Independent CPMT verifier | ST10, ST11 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Re-evaluates the rule and closes only a resolution proposed by another identity. | Releases dependent workflow gates only after independent verification. |
| Accountable / authorizes | National Coordinator or CPMT waiver authority | ST03, ST10, ST11 | effective appointment; Country-scoped appointment and explicit workflow assignment.; Confidential; scope country/programme/grant/function<br/>effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Approves eligible time-bound waivers with a review date within the operational assignment. | Hands the waiver status to every dependent gate. |
| Informed / receives | Affected applicant or grantee | ST01 | external account or delegated country-team entry; Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; scope country/programme/application/grant | Receives actionable remediation where appropriate. | Has no authority to waive a blocking rule. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-012 — Correct protected data and reconcile downstream impact | supplies | Authorized correction and impact manifest | mapped-local | Correction impact and reconciliation findings may open or resolve a traceable QA issue. WF-012 produces REC-CORRECTION and WF-029 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-031 — Publish an official reporting period and projection | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking issues or waivers control publication readiness. WF-029 produces REC-QA and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-002 — Prepare and submit a complete grant application | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking application findings prevent submission. WF-029 produces REC-QA and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-005 — Activate, deliver and close a grant | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking delivery findings prevent activation or closure. WF-029 produces REC-QA and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-008 — Complete annual reporting and generate the output set | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking report findings prevent validation or locking. WF-029 produces REC-QA and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-026 — Approve an allocation and balanced recoding | governs | Versioned QA issue/resolution/waiver | mapped-local | Allocation approval waits for issue resolution or waiver. WF-029 produces REC-QA and WF-026 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-027 — Import and reconcile authoritative financial data | governs | Versioned QA issue/resolution/waiver | mapped-local | Quarantine and blocking controls prevent apply. WF-029 produces REC-QA and WF-027 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-028 — Prepare and lock a country annual work plan | governs | Versioned QA issue/resolution/waiver | mapped-local | Budget submission/locking waits for required issue resolution. WF-029 produces REC-QA and WF-028 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-030 — Calculate and decide a programme transition assessment | governs | Versioned QA issue/resolution/waiver | mapped-local | Missing or stale source findings block calculation/publication. WF-029 produces REC-QA and WF-030 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Business-owner activation of rules, thresholds and waiver policy

### Completion evidence

- **Terminal outcome:** Closed verified issue or governed time-bound waiver
- **Persisted artifacts:** Rule/version; finding evidence; assignment; resolution; verification; waiver and review date; audit history
- **Generated exports:** QA inbox JSON lineage manifest
- **Failure paths:** An issue cannot close before independent verification.; Missing waiver reason or review date blocks waiver.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/gms-package-integration.test.ts` | WF-029 assigns, resolves, verifies and closes a QA issue |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-029 is exercised through the visible structured QA remediation and verification UI |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-029 downloads and parses its assignment-scoped queue export manifest |

## WF-030 — Calculate and decide a programme transition assessment

Calculate a versioned readiness assessment from traceable source components while reserving the final decision for an authorized human reviewer.

**Actors:** CPMT assessment lead; Regional reviewer; CPMT reviewer; CPMT decision maker; Independent CPMT publisher

**Routes:** `/workspace/transitions`, `/workspace/transitions/:assessmentId`

### Preconditions

- The programme, candidate rule set and all required source snapshots are identified.
- Source freshness has been confirmed.
- Regional review, CPMT review, decision and publication use distinct stable account IDs recorded as local identity evidence pending enterprise SSO.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | CPMT assessment lead | Prepare the assessment inputs and source snapshot references, then calculate the candidate score. | A Draft retains every component, raw value, score and rule-set version; missing or stale components block calculation. |
| 2 | Regional reviewer | Provide the stable reviewer identity recorded when the assessment enters regional review. | The regional review identity is retained separately from later reviewers and decision makers. |
| 3 | CPMT reviewer | Review the evidence and calculated result and record the review note under a distinct account ID. | The assessment enters CPMT review without collapsing regional and CPMT identities. |
| 4 | CPMT decision maker | Record the final decision, effective date and any override rationale under a third distinct account ID. | The human decision is distinct from the computed recommendation and both reviews. |
| 5 | Independent CPMT publisher | Record a fourth distinct publication identity and publish the decided assessment. | The published version and source lineage become immutable and exportable. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-030 Start"])
  AUTH["Accountable: CPMT decision maker; Independent CPMT publisher"] --> START
  DOC["Governed document types: D27 · D29 · D30 · D31"] --> START
  S1["1. CPMT assessment lead<br/>Prepare the assessment inputs and source snapshot references, then calculate the candidate scor…"]
  START --> S1
  S2["2. Regional reviewer<br/>Provide the stable reviewer identity recorded when the assessment enters regional review."]
  S1 --> S2
  S3["3. CPMT reviewer<br/>Review the evidence and calculated result and record the review note under a distinct account I…"]
  S2 --> S3
  S4["4. CPMT decision maker<br/>Record the final decision, effective date and any override rationale under a third distinct acc…"]
  S3 --> S4
  S5["5. Independent CPMT publisher<br/>Record a fourth distinct publication identity and publish the decided assessment."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Published transition assessment with human decision and reproducible score"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Transition assessment JSON lineage manifest"]
  END --> NEXT["Linked downstream: WF-031 · WF-011"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** governance; country-programme; regional; global
- **Initiation / repeatability / control:** scheduled; per-version; multi-stage-approval
- **Completion semantics:** Published human-decided transition assessment
- **Rework policy:** Recalculate on a new source version; published decisions are superseded, not overwritten.
- **Sensitivity:** Internal
- **Workflow subprocesses:** WF-030-CALCULATE Versioned readiness calculation; WF-030-DECIDE Independent human decision; WF-030-PUBLISH Transition assessment publication
- **Phase activities:** None — phase parents remain atomic for this workflow
- **Document components:** None — document parents remain atomic for this workflow
- **Stakeholder roles:** ST10-REGIONAL Regional adviser; ST10-PORTFOLIO Portfolio manager; ST13-RMF RMF owner; ST13-STEWARD Results data steward
- **Structured inputs:** Country programme and call configuration; Reconciled grant finance; Published official reporting period; Effective person, appointment, delegation and committee authority; Versioned policy, mapping and reference configuration; Versioned QA issue/resolution/waiver
- **Structured outputs:** Published human transition decision
- **Evidence gate:** Rule version, all component values, source snapshots, freshness, review, final decision and override fields must resolve.
- **Separation rule:** The calculation cannot make or publish the human decision automatically.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |
| P00 — Country Programme Strategy & Portfolio Setup | downstream-use | Effective country-programme strategy and governance version | programme-readiness approval |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D29 — Evaluation and Audit Evidence Package | input / evidence-source | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P11) |
| D30 — Grant Modality / SGP 2.0 Special Initiative Record | input+output / governing-source+created-record | modality-record / configuration | Internal / after-clearance | cross-cutting (P00, P11) |
| D31 — Responsible Person / Role Assignment Record | input / governing-source | authority-record / register | Confidential / restricted-only | cross-cutting (P00, P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | CPMT assessment lead | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Prepares source snapshot references and calculates the candidate score. | Hands the reproducible assessment to regional review. |
| Responsible / performs | Regional reviewer | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Reviews source evidence under a stable locally evidenced account ID pending SSO. | Hands a separately attributable review to CPMT. |
| Responsible / performs | CPMT reviewer | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Reviews evidence, freshness and the computed recommendation under an identity distinct from the regional reviewer. | Hands the reviewed assessment to the human decision maker. |
| Accountable / authorizes | CPMT decision maker | ST10, ST13 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function<br/>governance membership or curated recipient; Approved committee membership and agenda scope; no grant-level authority is inferred.; Internal; scope global/programme/agenda-item | Records final decision, date and any override rationale under a third distinct identity. | The human decision remains distinct from the calculation and reviews. |
| Accountable / authorizes | Independent CPMT publisher | ST10 | effective function-scoped appointment; Regional appointment constrained by geography and function.; Internal; scope region/country/programme/function | Publishes under an identity different from both reviewers and the decision maker. | Hands the effective transition result to programme administration and reporting. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Missing or stale source findings block calculation/publication. WF-029 produces REC-QA and WF-030 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-031 — Publish an official reporting period and projection | supplies | Published human transition decision | mapped-local | Published transition decisions provide portfolio status context. WF-030 produces REC-TRANSITION and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-011 — Approve and maintain a country programme | supplies | Published human transition decision | mapped-local | The effective human decision informs the next programme version. WF-030 produces REC-TRANSITION and WF-011 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Transition-owner approval of score bands, dates and decision authority

### Completion evidence

- **Terminal outcome:** Published transition assessment with human decision and reproducible score
- **Persisted artifacts:** Rule-set version; component values and scores; source snapshots; review; final decision; override rationale; published version
- **Generated exports:** Transition assessment JSON lineage manifest
- **Failure paths:** Incomplete or stale evidence blocks calculation.; The system cannot publish a computed score without a human decision.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/gms-package-integration.test.ts` | WF-030 calculates, reviews, decides and publishes a transition assessment |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-030 is exercised through the visible structured transition assessment UI |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-030 downloads and parses its assignment-scoped queue export manifest |

## WF-031 — Publish an official reporting period and projection

Freeze an official reporting period only after authoritative source, QA, reconciliation and approval gates pass, then generate a scoped lineage-complete output.

**Actors:** CPMT reporting lead; Reconciliation signatory; Publication approver; Independent CPMT publisher

**Routes:** `/workspace/reporting`, `/workspace/reporting/:periodId`

### Preconditions

- Period dates, source snapshots, rules and parameter versions are fixed.
- Required projection assumptions and outputs are versioned.
- Reconciliation and publication-approval account IDs are distinct local identity evidence pending enterprise SSO and both differ from the authenticated publisher.

### User steps and system confirmations

| Step | User/actor | Action | Required system confirmation |
| ---: | --- | --- | --- |
| 1 | CPMT reporting lead | Prepare the working period and attach authoritative source snapshots, rules and parameters. | The working view records all source and calculation versions. |
| 2 | Reconciliation signatory | Provide the accountable reconciliation sign-off identity after source controls reconcile. | Unreconciled sources or unresolved quality gates remain explicit and block readiness. |
| 3 | Publication approver | Provide a distinct publication and projection approval identity. | The working period can advance to Ready for sign-off only after both governed approvals and all source gates resolve. |
| 4 | Independent CPMT publisher | Publish the ready period as an authenticated actor distinct from both sign-off identities. | An immutable official version is available within authorized scope. |
| 5 | Authorized user | Download and parse the reporting and projection manifest. | The export reconciles record count, filters, scope, source snapshots, rule and parameter versions. |

### Workflow diagram

```mermaid
flowchart TD
  START(["WF-031 Start"])
  AUTH["Accountable: Reconciliation signatory; Publication approver; Independent CPMT publisher"] --> START
  DOC["Governed document types: D27 · D28 · D29 · D30"] --> START
  S1["1. CPMT reporting lead<br/>Prepare the working period and attach authoritative source snapshots, rules and parameters."]
  START --> S1
  S2["2. Reconciliation signatory<br/>Provide the accountable reconciliation sign-off identity after source controls reconcile."]
  S1 --> S2
  S3["3. Publication approver<br/>Provide a distinct publication and projection approval identity."]
  S2 --> S3
  S4["4. Independent CPMT publisher<br/>Publish the ready period as an authenticated actor distinct from both sign-off identities."]
  S3 --> S4
  S5["5. Authorized user<br/>Download and parse the reporting and projection manifest."]
  S4 --> S5
  S5 --> VALID{"Required data, scope and authority valid?"}
  VALID -- "Yes" --> END(["Published official period with approved projection and lineage-complete export"])
  VALID -- "No" --> FIX["Remain at current step<br/>Show exact issues; do not write terminal state"]
  FIX -. "Correct and resubmit" .-> S5
  END --> EXPORT["Generate/test: Official reporting JSON lineage manifest"]
  END --> NEXT["Linked downstream: WF-010 · WF-009 · WF-025"]
```

### Document, record and stakeholder intersections

- **Workflow class and scope:** reporting; regional; global
- **Initiation / repeatability / control:** scheduled; recurring; multi-stage-approval
- **Completion semantics:** Published reconciled official reporting period and lineage manifest
- **Rework policy:** Resolve gates before freeze; republish only through a successor/corrected period.
- **Sensitivity:** Internal
- **Workflow subprocesses:** WF-031-REPORT Official reporting publication; WF-031-PROJECT Governed projection scenario
- **Phase activities:** P11-LOCK primary; P11-AGGREGATE primary; P11-EVAL primary
- **Document components:** D29-EVAL input; D29-AUDIT input; D29-RESPONSE input
- **Stakeholder roles:** ST11-QA Quality assurance specialist; ST11-REPORT Reporting specialist; ST11-PUBLISH Publication owner; ST12-FINADMIN UNDP finance source owner
- **Structured inputs:** Active reporting-cycle configuration; Locked annual monitoring report; Reconciled authoritative import; Reconciled grant finance; Approved allocation/recoding event; Versioned QA issue/resolution/waiver; Published human transition decision; Versioned policy, mapping and reference configuration
- **Structured outputs:** Published official reporting period; Scope, filter, source, rule and version lineage manifest
- **Evidence gate:** Period dates, source snapshots, definitions, QA dispositions, reconciliation, projection approval, scope and lineage manifest must reconcile.
- **Separation rule:** The reporting preparer cannot alone freeze and publish an official period.

| Phase | Use | Unit of work | Gate |
| --- | --- | --- | --- |
| P11 — Global Reporting, PIR / AMR & RMF QA | primary | Country reporting snapshot and official reporting period | independent validation, lock and publication |

| Document | Direction / role | Business form / record mode | Classification / publication | Phase relationship |
| --- | --- | --- | --- | --- |
| D27 — Country Programme Results Report | input / evidence-source | portfolio-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D28 — AMR / PIR Country Reporting Submission | input+output / evidence-source+published-output | statutory-report / snapshot | Internal / after-clearance | same-phase (P11) |
| D29 — Evaluation and Audit Evidence Package | input / evidence-source | evaluation-audit-package / versioned-package | Restricted / after-clearance | same-phase (P11) |
| D30 — Grant Modality / SGP 2.0 Special Initiative Record | input / governing-source | modality-record / configuration | Internal / after-clearance | cross-cutting (P11) |

| RACI / function | Participant | Stakeholder code(s) | Identity, authority and access | Contribution | Handoff |
| --- | --- | --- | --- | --- | --- |
| Responsible / performs | CPMT reporting lead | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Prepares the period, source snapshots, governed definitions and projection assumptions. | Hands a fully reconciled working period to publication. |
| Accountable / authorizes | Reconciliation signatory | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Provides a stable finance-reconciliation sign-off identity recorded locally pending SSO. | Hands accepted control totals and source freshness to publication approval. |
| Accountable / authorizes | Publication approver | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Provides a distinct stable publication and projection approval identity. | Hands the fully approved period to an independent CPMT publisher. |
| Accountable / authorizes | Independent CPMT publisher | ST11 | effective function-scoped appointment; Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; scope global/region/country/function | Publishes as an authenticated CPMT actor different from both signatories. | Hands immutable outputs to analytics, knowledge and approved recipients. |
| Consulted / contributes | UNDP finance source owner | ST12 | UNDP headquarters assignment; UNDP mandate and function-scoped programme/data responsibility.; Internal; scope global/country/function | Signs off authoritative finance reconciliation. | Supplies accepted control totals and source freshness. |
| Informed / receives | External reporting recipient | ST14 | approved reporting recipient or integration; Approved output contract and purpose; no operational edit authority by default.; Internal; scope global/reporting-period | Receives approved scope-filtered outputs and manifest. | Cannot access working or restricted records. |
| Informed / receives | External governance consumer | ST15 | curated aggregate recipient; Publication/recipient classification only; no operational workflow authority.; Internal; scope global/reporting-period | Receives approved board/governance outputs. | Uses published definitions and reporting date. |
| Informed / receives | Public consumer | ST20 | anonymous public access; Cleared public classification only.; Public; scope public | Receives only cleared public-safe derivatives. | No operational or restricted fields are exposed. |

| Direction | Linked workflow | Relationship | Shared artifact | Enforcement | Handoff evidence |
| --- | --- | --- | --- | --- | --- |
| Upstream | WF-008 — Complete annual reporting and generate the output set | supplies | Locked annual monitoring report | runtime-enforced | Locked country reports contribute to the official period. Evidence: `tests/gms-package-integration.test.ts` — WF-008→WF-031 publishes only from reconciled imports and locked checksummed AMR output manifests with programme-period coverage |
| Upstream | WF-027 — Import and reconcile authoritative financial data | supplies | Reconciled authoritative import | mapped-local | Reconciled source runs are bound to the official period. WF-027 produces REC-IMPORT and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-014 — Reconcile grant finance | supplies | Reconciled grant finance | mapped-local | Finance sign-off supplies official control totals. WF-014 produces REC-FINANCE and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-026 — Approve an allocation and balanced recoding | supplies | Approved allocation/recoding event | mapped-local | Approved allocation events supply official allocation measures. WF-026 produces REC-ALLOCATION and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-029 — Resolve or govern a data-quality issue | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking issues or waivers control publication readiness. WF-029 produces REC-QA and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Upstream | WF-030 — Calculate and decide a programme transition assessment | supplies | Published human transition decision | mapped-local | Published transition decisions provide portfolio status context. WF-030 produces REC-TRANSITION and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-010 — Authorize a scoped analytics export | publishes | Published official reporting period | mapped-local | Analytics reads the immutable official period and definitions. WF-031 produces REC-REPORTING and WF-010 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-009 — Govern and publish a knowledge record | publishes | Published official reporting period | mapped-local | Cleared official outputs may enter knowledge governance. WF-031 produces REC-REPORTING and WF-009 declares it as an input; no target-state runtime gate is claimed. |
| Downstream | WF-025 — Run the complete grant lifecycle golden path | publishes | Published official reporting period | mapped-local | The official reporting period closes the portfolio reporting chain. WF-031 produces REC-REPORTING and WF-025 declares it as an input; no target-state runtime gate is claimed. |

- **Local completion assessment:** Complete for the bounded local reference; document/version, authority, terminal persistence, negative-path and export controls are covered by the named executable evidence.
- **Production dependencies:** Reporting-owner sign-off; Production-scale XLSX/PDF generation and distribution; Authoritative source connections

### Completion evidence

- **Terminal outcome:** Published official period with approved projection and lineage-complete export
- **Persisted artifacts:** Period identity; source snapshots; rule/parameter versions; QA dispositions; accountable sign-off identities; published version and audit history
- **Generated exports:** Official reporting JSON lineage manifest
- **Failure paths:** Unreconciled sources, blocking QA, missing or duplicate sign-off identities prevent publication.; Unauthorized roles and a publisher matching either signatory cannot publish or retrieve out-of-scope periods.

| Test level | Executable evidence | What it confirms |
| --- | --- | --- |
| domain | `tests/gms-package-integration.test.ts` | WF-031 resolves publication gates and produces a reconciled reporting manifest |
| browser | `tests/e2e/backend-connected.spec.ts` | WF-031 is exercised through the visible structured official-reporting UI |
| browser | `tests/e2e/operational-expansion.spec.ts` | WF-031 downloads and parses its assignment-scoped queue export manifest |

## Route-to-workflow appendix

| Route | Function | Confirming workflow(s) |
| --- | --- | --- |
| `/workspace` | Overview | WF-025 |
| `/workspace/intake` | Intake | WF-001, WF-025 |
| `/workspace/intake/:intakeId` | Intake Record | WF-001, WF-025 |
| `/workspace/proposals` | Grant Applications | WF-002, WF-025 |
| `/workspace/proposals/:proposalId` | Grant Application | WF-002, WF-025 |
| `/workspace/reviews` | Reviews | WF-003, WF-025 |
| `/workspace/reviews/:reviewId` | Review | WF-003, WF-025 |
| `/workspace/decisions` | Meetings and Decisions | WF-004, WF-025 |
| `/workspace/decisions/:decisionId` | Decision Package | WF-004, WF-025 |
| `/workspace/grants` | Grants | WF-005, WF-025 |
| `/workspace/grants/:grantId` | Grant | WF-005, WF-025 |
| `/workspace/monitoring` | Monitoring and Field Visits | WF-006, WF-025 |
| `/workspace/monitoring/:monitoringId` | Monitoring Record | WF-006, WF-025 |
| `/workspace/results` | Results | WF-007, WF-025 |
| `/workspace/results/audit` | Indicator Completeness Audit | WF-007, WF-025 |
| `/workspace/results/:resultId` | Result Record | WF-007, WF-025 |
| `/workspace/amr` | Results and AMR | WF-008, WF-025 |
| `/workspace/amr/:amrId` | AMR Submission | WF-008, WF-025 |
| `/workspace/knowledge` | Documents and Knowledge | WF-009, WF-025 |
| `/workspace/knowledge/:documentId` | Document and Knowledge Record | WF-009, WF-025 |
| `/workspace/analytics` | Analytics and Exports | WF-010, WF-025 |
| `/workspace/analytics/:viewId` | Analytics View | WF-010, WF-025 |
| `/workspace/programmes` | Country Programmes | WF-011, WF-025 |
| `/workspace/programmes/:programmeId` | Programme Record | WF-011, WF-025 |
| `/workspace/organizations` | Organization and Grantee Directory | WF-017, WF-025 |
| `/workspace/organizations/:organizationId` | Organization Record | WF-017, WF-025 |
| `/workspace/people` | People and Appointments | WF-018, WF-025 |
| `/workspace/people/:personId` | Person Record | WF-018, WF-025 |
| `/workspace/committees` | Committees | WF-018, WF-025 |
| `/workspace/committees/:committeeId` | Committee Record | WF-018, WF-025 |
| `/workspace/corrections` | Data Quality and Corrections | WF-012, WF-025 |
| `/workspace/corrections/:correctionId` | Correction Request | WF-012, WF-025 |
| `/workspace/allocations` | Allocations and Recodings | WF-025, WF-026 |
| `/workspace/allocations/:allocationId` | Allocation Event | WF-025, WF-026 |
| `/workspace/imports` | Import Center and Source Health | WF-025, WF-027 |
| `/workspace/imports/:importId` | Import Run | WF-025, WF-027 |
| `/workspace/budgets` | COB and Annual Work Plans | WF-025, WF-028 |
| `/workspace/budgets/:planId` | Annual Work Plan | WF-025, WF-028 |
| `/workspace/qa` | QA Inbox | WF-025, WF-029 |
| `/workspace/qa/:issueId` | QA Issue | WF-025, WF-029 |
| `/workspace/transitions` | Transition Assessments | WF-025, WF-030 |
| `/workspace/transitions/:assessmentId` | Transition Assessment | WF-025, WF-030 |
| `/workspace/reporting` | Official Reporting and Projections | WF-025, WF-031 |
| `/workspace/reporting/:periodId` | Reporting Period | WF-025, WF-031 |
| `/workspace/agreements` | Agreements and Assurance | WF-013, WF-025 |
| `/workspace/agreements/:agreementId` | Agreement Record | WF-013, WF-025 |
| `/workspace/finance` | Finance and Reconciliation | WF-014, WF-025 |
| `/workspace/finance/:financeId` | Finance Exception | WF-014, WF-025 |
| `/workspace/safeguards` | Safeguards and Risk | WF-015, WF-025 |
| `/workspace/safeguards/:caseId` | Safeguards Case | WF-015, WF-025 |
| `/workspace/data-exchange` | Reporting and Data Exchange | WF-016, WF-025 |
| `/workspace/data-exchange/:exchangeId` | Data Exchange Record | WF-016, WF-025 |
| `/workspace/support` | Support | WF-020, WF-025 |
| `/workspace/support/:requestId` | Support Request | WF-020, WF-025 |
| `/workspace/learning` | Learning | WF-021, WF-025 |
| `/workspace/saved` | Saved and AI History | WF-022, WF-025 |
| `/workspace/profile` | Profile | WF-023, WF-025 |
| `/platform-admin` | Platform Admin Overview | WF-024 |
| `/platform-admin/reporting-cycles` | Reporting Cycles | WF-019, WF-024 |
| `/platform-admin/reporting-cycles/:cycleId` | Reporting Cycle | WF-019, WF-024 |
| `/platform-admin/reporting-cycles/:cycleId/reports/:reportId` | Country Report Governance | WF-019, WF-024 |
| `/platform-admin/data` | Data and Documents | WF-024 |
| `/platform-admin/data/organizations` | Organization Quality | WF-017, WF-024 |
| `/platform-admin/data/organizations/:organizationId` | Organization Quality Record | WF-017, WF-024 |
| `/platform-admin/data/corrections` | Protected Corrections | WF-012, WF-024 |
| `/platform-admin/data/corrections/:correctionId` | Protected Correction | WF-012, WF-024 |
| `/platform-admin/access` | Access and Audit | WF-024 |
| `/platform-admin/operations` | System Operations | WF-024 |

## Production boundary

These tests confirm the complete local application and backend contract. Enterprise identity, approved object storage and scanning, institutional messaging, authoritative UNDP finance/source/e-signature integrations, migration owner sign-off, production workers/observability and formal institutional assurance remain external production gates documented in `INTERNAL_SYSTEM_WORKFLOW_MAP.md`.
