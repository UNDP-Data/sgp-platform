# Workflow, document and stakeholder completion review

Generated 2026-08-23T04:05:37.896Z. The review reconciles all 31 workflows, 31 D-coded document types, 21 stakeholder types, 130 named engagements and 66 cross-workflow graph edges (8 runtime-enforced, 2 linked read models, 55 mapped local and 1 external integration). Only materially independent distinctions are resolved to child records: 37 phase activities, 46 document components, 31 stakeholder roles and 63 subprocesses.

## Review conclusion

All 31 workflows are complete for their stated bounded local behavior and are connected to at least one upstream or downstream graph edge. Graph membership alone is not runtime enforcement: each edge is classified separately. Every named actor has an explicit RACI/function, identity mode, authority basis, access tier, scope and handoff. D01-D31 preserve their business-package meaning independently from the technical entities used to implement them. The six spreadsheet-derived GMS workflows are linked into—not parallel to—the existing programme, grant, finance, AMR, QA, document, authority and reporting services.

A workflow is not treated as production-authoritative merely because it is locally complete. External identity, authoritative source connections, secure document custody/scanning, e-signature, notification, institutional policy approval, production reporting services and operating assurance remain named dependencies below.

## Completion criteria applied

1. Inputs and prerequisites resolve to canonical versioned records.
2. Every named actor is represented in the stakeholder/RACI register.
3. Required document types and structured records have an explicit evidence gate.
4. Preparation, independent review/approval and publication boundaries are stated.
5. Terminal outputs are persisted and linked to downstream consumers.
6. Negative paths, stale writes, scope denial and advertised exports have executable evidence.
7. External production dependencies are named rather than simulated.

## Handoff enforcement result

The 66 graph edges comprise 8 target-side runtime gates, 2 governed linked read models, 55 mapped local relationships and 1 external integration. Only runtime-enforced rows claim target-state coupling.

## Lifecycle phase differentiation

| Phase | Unit of work | Scope / cadence | Gate | Re-entry policy | Accountable stakeholder types |
| --- | --- | --- | --- | --- | --- |
| P00 — Country Programme Strategy & Portfolio Setup | Effective country-programme strategy and governance version | programme / once-per-version | programme-readiness approval | Create a successor strategy version; never rewrite an approved predecessor. | ST05, ST10, ST21 |
| P01 — Call for Proposals Design & Launch | Versioned call and applicant guidance set | call / per-call | launch clearance | Amend through a new call/template version; preserve submissions against their original version. | ST03, ST05 |
| P02 — Project Proponent Profile & Eligibility | Canonical organization and dated eligibility assessment | organization / per-organization-assessment | eligibility decision | Reassess on expiry or material change while retaining earlier outcomes. | ST03 |
| P03 — Concept Paper, Community Problem & Planning Support | Concept and planning-support version | application / per-application | concept submission | Revise until submitted; freeze each submitted version and link planning-support iterations. | ST03 |
| P04 — NC Screening & Full Proposal Development | Screening decision plus full-proposal version | application / per-application | advance, return or decline | Returned applications create a traceable revision; screened versions remain immutable. | ST03 |
| P05 — Technical Review, Country Governance Decision & Revision | Independent review and agenda-item decision | application / per-application | committee decision with quorum and conflict controls | Revisions create a new proposal/review package; attested decisions are corrected or superseded. | ST05, ST06 |
| P06 — Safeguards Review, Verification & MOA / Grant Agreement | Clearance and agreement package | grant / per-grant | assurance and signature readiness | Unmet conditions return to their owner; signed versions are superseded, not overwritten. | ST07 |
| P07 — MOA Signing & First Disbursement | Effective agreement and tranche event | grant / per-grant | signature and first-disbursement authorization | Each tranche is an append-only event; failed conditions remain open until resolved. | ST07 |
| P08 — Implementation, Progress Reporting & Field Monitoring | Reporting period, monitoring visit or tranche cycle | grant / recurring | continue, release, correct or escalate | Recurring cycles append new reports, visits and corrective actions; attested evidence is immutable. | ST03, ST05, ST07 |
| P09 — Final Results, Financial Closure & Acquittal | Technical, financial and asset closure package | grant / per-grant | closure or return for evidence/adjustment | A locked closure is corrected by governed supersession with preserved before/after lineage. | ST03, ST07 |
| P10 — Knowledge Capture, Products & Replication | Rights-cleared knowledge or uptake product version | portfolio / on-demand | publish, restrict, revise or withhold | Publication changes create a new cleared version; source evidence and earlier rights decisions remain retained. | ST03, ST11 |
| P11 — Global Reporting, PIR / AMR & RMF QA | Country reporting snapshot and official reporting period | portfolio / recurring | independent validation, lock and publication | Locked periods are superseded or corrected through governed workflows; they are never edited in place. | ST11, ST13 |

## Workflow completion matrix

| Workflow | Class / scope | Phase uses | Control / completion | Document inputs → outputs | Accountable stakeholder(s) | Links | Local status |
| --- | --- | --- | --- | --- | --- | ---: | --- |
| WF-001 — Accept an intake into the country process | transactional / record, country-programme | P02 primary; P01 prerequisite | preparer-approver / Accepted intake with canonical applicant and call linkage | D02, D04 → structured | National Coordinator | 3 / 1 | Complete locally |
| WF-002 — Prepare and submit a complete grant application | transactional / record, country-programme | P03 primary; P04 primary; P02 prerequisite | preparer-approver / Frozen complete application version | D03, D04, D05, D06, D08, D09, D10, D12, D13, D14 → D05, D06, D08, D09, D10, D11, D12, D13, D14 | National Coordinator | 6 / 2 | Complete locally |
| WF-003 — Complete an independent application review | assurance / record, country-programme | P05 primary; P04 prerequisite | independent-review / Locked independent review recommendation | D09, D11, D31 → D15 | National Coordinator | 2 / 1 | Complete locally |
| WF-004 — Attest a committee decision and create the grant | governance / record, country-programme | P05 primary | committee-quorum / Attested agenda-item decision and idempotent grant creation | D11, D15, D31 → D16 | NSC member | 2 / 2 | Complete locally |
| WF-005 — Activate, deliver and close a grant | transactional / grant, country-programme | P06 primary; P07 primary; P08 primary; P09 primary | multi-stage-approval / Closed grant with reconciled delivery, result and closure ledgers | D12, D16, D17, D18 → D12, D18, D19, D21, D22, D23, D24 | National Coordinator; Authorized signatory | 6 / 5 | Complete locally |
| WF-006 — Plan, attest and close a monitoring visit | assurance / grant, country-programme | P08 primary | four-eyes / Attested monitoring visit and independently verified actions | D06, D07, D08 → D20 | National Coordinator | 1 / 1 | Complete locally |
| WF-007 — Validate results for reporting | assurance / grant, country-programme | P08 primary; P09 primary | preparer-approver / Country-validated evidence-linked result | D12, D19, D20, D21 → D23 | National Coordinator | 2 / 1 | Complete locally |
| WF-008 — Complete annual reporting and generate the output set | reporting / country-programme, regional, global | P11 primary | multi-stage-approval / Locked AMR/PIR snapshot with reconciled DOCX/XLSX/PDF/JSON outputs | D19, D21, D23, D27, D31 → D27, D28, D29 | National Coordinator; CPMT | 7 / 2 | Complete locally |
| WF-009 — Govern and publish a knowledge record | governance / record, country-programme, global | P10 primary; P11 downstream-use | multi-stage-approval / Explicit storage, publication and AI/API eligibility decisions | D01, D03, D04, D05, D06, D07, D08, D09, D10, D11, D12, D13, D14, D15, D16, D17, D18, D19, D20, D21, D22, D23, D24, D25, D26, D27, D28, D29, D30, D31 → D25, D26 | National Coordinator; CPMT | 1 / 1 | Complete locally |
| WF-010 — Authorize a scoped analytics export | reporting / country-programme, regional, global | P11 primary | scope-and-policy / Authorized scoped export with lineage manifest | D27, D28, D29 → structured | CPMT | 1 / 1 | Complete locally |
| WF-011 — Approve and maintain a country programme | governance / country-programme, platform | P00 primary; P01 primary; P11 downstream-use | multi-stage-approval / Effective programme/call configuration ready for operations | D01, D30, D31 → D01, D02, D03, D27, D30 | CPMT; Platform administrator | 1 / 4 | Complete locally |
| WF-012 — Correct protected data and reconcile downstream impact | governance / record, grant, country-programme, platform | P04 cross-cutting-control; P08 cross-cutting-control; P09 cross-cutting-control; P11 cross-cutting-control | four-eyes / Authorized correction with complete downstream impact manifest | D20 → structured | Independent approver; Second approver for high risk | 0 / 7 | Complete locally |
| WF-013 — Assure and activate an agreement | assurance / grant, country-programme | P06 primary; P07 primary | four-eyes / Assured fully signed agreement version | D16, D31 → D17 | CPMT assurance user | 1 / 1 | Complete locally |
| WF-014 — Reconcile grant finance | assurance / grant, global | P07 primary; P08 primary; P09 primary; P11 downstream-use | preparer-approver / Reconciled authoritative finance status | D18, D19, D21, D23 → structured | CPMT finance user | 4 / 2 | Complete locally |
| WF-015 — Resolve safeguards and risk conditions | assurance / record, grant, country-programme | P06 primary; P08 primary; P03 prerequisite | four-eyes / Closed safeguards/risk case with verified evidence | D06, D09, D13, D20 → D13, D20 | CPMT safeguards user | 2 / 0 | Complete locally |
| WF-016 — Validate and acknowledge a UNDP data exchange | assurance / global | P07 primary; P11 primary | preparer-approver / Acknowledged versioned UNDP data exchange with complete exceptions | structured → structured | CPMT data-exchange user | 0 / 1 | Complete locally |
| WF-017 — Register, assess and maintain a grantee organization | master-data / record, country-programme | P02 primary | four-eyes / Canonical organization with eligibility and continuity history | D04 → D04 | National Coordinator; Platform administrator | 1 / 3 | Complete locally |
| WF-018 — Govern people, appointments and committees | master-data / record, country-programme, regional, global | P00 primary; P05 primary | four-eyes / Effective person, appointment, delegation and committee authority | D31 → D31 | National Coordinator; Platform administrator | 0 / 6 | Complete locally |
| WF-019 — Configure, activate and amend a reporting cycle | administrative / country-programme, regional, global, platform | P11 primary | four-eyes / Effective reporting-cycle configuration | D27, D28, D31 → structured | Independent second approver | 1 / 1 | Complete locally |
| WF-020 — Open and resolve an account-scoped support case | administrative / account, record | P00 cross-cutting-control; P11 cross-cutting-control | single-owner / Durable scoped support case and resolution | structured → structured | Signed-in user | 0 / 1 | Complete locally |
| WF-021 — Complete role-aware learning | administrative / account, platform | P00 cross-cutting-control; P11 cross-cutting-control | single-owner / Durable role-aware learning progress | D25 → structured | Signed-in learner | 0 / 1 | Complete locally |
| WF-022 — Save work and retain assistant history | administrative / account, record | P00 cross-cutting-control; P11 cross-cutting-control | single-owner / Durable assignment-scoped saved work and assistant history | D25 → structured | Signed-in user | 0 / 1 | Complete locally |
| WF-023 — Save preferences and export lifecycle evidence | administrative / account, platform | P00 cross-cutting-control; P11 cross-cutting-control | scope-and-policy / Read-only role-scoped lifecycle evidence export | structured → structured | Privileged user | 0 / 1 | Complete locally |
| WF-024 — Inspect platform health and route governed administration | administrative / global, platform | P00 cross-cutting-control; P11 cross-cutting-control | scope-and-policy / Current platform status with governed-workspace routing and retained audit | D31 → structured | Platform administrator | 1 / 0 | Complete locally |
| WF-025 — Run the complete grant lifecycle golden path | composite / record, grant, country-programme, regional, global, platform | P00 primary; P01 primary; P02 primary; P03 primary; P04 primary; P05 primary; P06 primary; P07 primary; P08 primary; P09 primary; P10 primary; P11 primary | multi-stage-approval / Reconciled provenance graph from programme setup to official reporting | D01, D02, D03, D04, D05, D06, D07, D08, D09, D10, D11, D12, D13, D14, D15, D16, D17, D18, D19, D20, D21, D22, D23, D24, D25, D26, D27, D28, D29, D30, D31 → D28, D29 | NSC; CPMT; Platform administrator | 12 / 0 | Complete locally |
| WF-026 — Approve an allocation and balanced recoding | governance / country-programme, global | P06 primary; P07 primary; P01 prerequisite; P11 downstream-use | four-eyes / Approved balanced allocation or recoding event | D16, D31 → D18 | Independent CPMT allocation reviewer | 1 / 3 | Complete locally |
| WF-027 — Import and reconcile authoritative financial data | assurance / global | P07 primary; P08 primary; P09 primary; P11 downstream-use | four-eyes / Applied and reconciled row-complete financial import | structured → structured | Independent CPMT apply authority | 2 / 2 | Complete locally |
| WF-028 — Prepare and lock a country annual work plan | governance / country-programme, global | P07 primary; P08 primary; P00 prerequisite; P11 downstream-use | multi-stage-approval / Locked annual work plan and budget version | D12, D19, D21, D27, D31 → D12 | CPMT budget reviewer; GM approver | 1 / 2 | Complete locally |
| WF-029 — Resolve or govern a data-quality issue | assurance / record, grant, country-programme, global | P02 cross-cutting-control; P04 cross-cutting-control; P08 cross-cutting-control; P09 cross-cutting-control; P11 cross-cutting-control | four-eyes / Resolved, independently verified or governed-waived QA issue | D20, D29 → structured | Independent CPMT verifier; National Coordinator or CPMT waiver authority | 1 / 8 | Complete locally |
| WF-030 — Calculate and decide a programme transition assessment | governance / country-programme, regional, global | P11 primary; P00 downstream-use | multi-stage-approval / Published human-decided transition assessment | D27, D29, D30, D31 → D30 | CPMT decision maker; Independent CPMT publisher | 1 / 2 | Complete locally |
| WF-031 — Publish an official reporting period and projection | reporting / regional, global | P11 primary | multi-stage-approval / Published reconciled official reporting period and lineage manifest | D27, D28, D29, D30 → D28 | Reconciliation signatory; Publication approver; Independent CPMT publisher | 6 / 3 | Complete locally |

## Canonical document-type coverage

| Code | Business package | Implementation entity | Form / record mode | Classification / publication | Phases | Producer(s) | Consumer(s) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D01 | Country Programme Strategy / Country Programme Record | Programme/strategy version | strategy / living-record | Internal / after-clearance | P00, P01, P11 | WF-011 | WF-009, WF-011, WF-025 |
| D02 | Call for Proposals Design Package | Call version | configuration / configuration | Internal / after-clearance | P01 | WF-011 | WF-001, WF-025 |
| D03 | Applicant Guidance and Template Pack | Call/template set | guidance-template / configuration | Public / public-by-design | P01, P02, P03, P04 | WF-011 | WF-002, WF-009, WF-025 |
| D04 | Project Proponent / Grantee Partner Profile | Organization/eligibility | master-record / living-record | Confidential / metadata-only | P02, P03, P04, P05, P06, P09 | WF-017 | WF-001, WF-002, WF-009, WF-017, WF-025 |
| D05 | Concept Paper Package | ApplicationVersion | submission-package / versioned-package | Restricted / after-clearance | P03, P04, P05 | WF-002 | WF-002, WF-009, WF-025 |
| D06 | Community Consultation and Consent Record — Design | ApplicationVersion/community evidence | consent-evidence / versioned-package | Confidential / restricted-only | P03, P04, P06 | WF-002 | WF-002, WF-006, WF-009, WF-015, WF-025 |
| D07 | Community Feedback and Beneficiary Evidence Record — Implementation | Progress report/monitoring | monitoring-evidence / versioned-package | Confidential / after-clearance | P08, P09, P10 | External/template source | WF-006, WF-009, WF-025 |
| D08 | Site and Baseline Assessment | Baseline/site record | assessment / living-record | Restricted / after-clearance | P03, P04, P05, P07, P08, P09 | WF-002 | WF-002, WF-006, WF-009, WF-025 |
| D09 | NC Concept Paper Screening Record | Screening record | screening-decision / immutable-record | Restricted / restricted-only | P04, P05 | WF-002 | WF-002, WF-003, WF-009, WF-015, WF-025 |
| D10 | Planning Grant Application and Support Record | Planning support record | support-case / versioned-package | Internal / internal-only | P03, P04 | WF-002 | WF-002, WF-009, WF-025 |
| D11 | Full Project Proposal Package | ApplicationVersion | design-package / versioned-package | Restricted / after-clearance | P04, P05, P06 | WF-002 | WF-003, WF-004, WF-009, WF-025 |
| D12 | Workplan, Results Framework and M&E Plan | Results/workplan version | living-plan / living-record | Internal / internal-only | P04, P05, P06, P07, P08, P09, P10, P11 | WF-002, WF-005, WF-028 | WF-002, WF-005, WF-007, WF-009, WF-025, WF-028 |
| D13 | Safeguards Review / SES Screening Record | Safeguards case | assurance-record / living-record | Confidential / after-clearance | P04, P05, P06, P07, P08, P09 | WF-002, WF-015 | WF-002, WF-009, WF-015, WF-025 |
| D14 | Gender, Inclusion and Stakeholder Analysis Record | Inclusion/stakeholder record | analysis-record / living-record | Restricted / after-clearance | P04, P05, P06, P07, P08, P09 | WF-002 | WF-002, WF-009, WF-025 |
| D15 | Technical Review / TAG Appraisal Record | Review record | review-record / immutable-record | Restricted / restricted-only | P05 | WF-003 | WF-004, WF-009, WF-025 |
| D16 | NSC / Country Governance Decision Record | Decision item/package | governance-decision / immutable-record | Restricted / after-clearance | P05 | WF-004 | WF-005, WF-009, WF-013, WF-025, WF-026 |
| D17 | MOA / Grant Agreement Package | Agreement version | legal-instrument / immutable-record | Confidential / metadata-only | P06, P07 | WF-013 | WF-005, WF-009, WF-025 |
| D18 | First Disbursement and Tranche Release Record | Tranche status/evidence | financial-event / event-ledger | Confidential / aggregate-only | P07, P08 | WF-005, WF-026 | WF-005, WF-009, WF-014, WF-025 |
| D19 | Progress Report Package | ProgressReport | periodic-report / versioned-package | Restricted / after-clearance | P08 | WF-005 | WF-007, WF-008, WF-009, WF-014, WF-025, WF-028 |
| D20 | Field Monitoring and Corrective Action Record | MonitoringVisit/CorrectiveAction | corrective-action / living-record | Restricted / after-clearance | P08 | WF-006, WF-015 | WF-007, WF-009, WF-012, WF-015, WF-025, WF-029 |
| D21 | Co-financing Evidence and Actuals Record | Co-financing commitment/actual | financial-evidence / event-ledger | Restricted / aggregate-only | P04, P05, P06, P07, P08, P09, P10, P11 | WF-005 | WF-007, WF-008, WF-009, WF-014, WF-025, WF-028 |
| D22 | Final Technical and Financial Report Package | Closure package | closure-package / versioned-package | Confidential / after-clearance | P09, P10 | WF-005 | WF-009, WF-025 |
| D23 | Final Results / Indicator Verification Table | ResultObservation verification | verified-dataset / snapshot | Internal / aggregate-only | P09, P10, P11 | WF-005, WF-007 | WF-008, WF-009, WF-014, WF-025 |
| D24 | Closure, Sustainability and Asset Record | Asset/sustainability record | asset-register / living-record | Restricted / after-clearance | P09, P10 | WF-005 | WF-009, WF-025 |
| D25 | Knowledge Product / KM Product Package | DocumentRecord/Version | knowledge-product / versioned-package | Public / after-clearance | P10 | WF-009 | WF-009, WF-021, WF-022, WF-025 |
| D26 | Policy Uptake and Replication Evidence Record | RecordLink to evidence | uptake-evidence / living-record | Internal / after-clearance | P10, P11 | WF-009 | WF-009, WF-025 |
| D27 | Country Programme Results Report | Country results report | portfolio-report / snapshot | Internal / after-clearance | P09, P10, P11 | WF-008, WF-011 | WF-008, WF-009, WF-010, WF-019, WF-025, WF-028, WF-030, WF-031 |
| D28 | AMR / PIR Country Reporting Submission | CountryReport/AmrSnapshot | statutory-report / snapshot | Internal / after-clearance | P11 | WF-008, WF-025, WF-031 | WF-009, WF-010, WF-019, WF-025, WF-031 |
| D29 | Evaluation and Audit Evidence Package | Evaluation/audit evidence | evaluation-audit-package / versioned-package | Restricted / after-clearance | P09, P10, P11 | WF-008, WF-025 | WF-009, WF-010, WF-025, WF-029, WF-030, WF-031 |
| D30 | Grant Modality / SGP 2.0 Special Initiative Record | Programme/grant modality record | modality-record / configuration | Internal / after-clearance | P00, P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11 | WF-011, WF-030 | WF-009, WF-011, WF-025, WF-030, WF-031 |
| D31 | Responsible Person / Role Assignment Record | Appointment/membership | authority-record / register | Confidential / restricted-only | P00, P01, P02, P03, P04, P05, P06, P07, P08, P09, P10, P11 | WF-018 | WF-003, WF-004, WF-008, WF-009, WF-011, WF-013, WF-018, WF-019, WF-024, WF-025, WF-026, WF-028, WF-030 |

## Stakeholder involvement coverage

| Code | Canonical stakeholder | Identity mode | Authority / access / scope | Workflow engagements | Implementation boundary |
| --- | --- | --- | --- | --- | --- |
| ST01 | Project Proponent / Grantee Partner | external account or delegated country-team entry | Submission ownership plus an effective organization/person relationship; status alone grants no approval authority.; Restricted; country, programme, application, grant | WF-001 Consulted/contributes; WF-002 Consulted/contributes; WF-003 Informed/receives; WF-004 Informed/receives; WF-005 Responsible/performs; WF-006 Consulted/contributes; WF-007 Consulted/contributes; WF-017 Consulted/contributes; WF-025 Consulted/contributes; WF-029 Informed/receives | Organization + person contributor; PA/NC operational entry in phases 1–4; External applicant/grantee self-service is a future identity/interface decision; never alias it to NC in production. |
| ST02 | Community Members / Beneficiaries | consent-governed evidence link; no login by default | Consent, purpose and evidence visibility—not affiliation—govern use.; Confidential; community, grant, evidence | WF-002 Consulted/contributes; WF-006 Consulted/contributes; WF-007 Consulted/contributes; WF-015 Consulted/contributes; WF-025 Consulted/contributes | Evidence subject/contributor linked to consultation, monitoring and results; No directory/login by default; consent and visibility govern personal evidence. |
| ST03 | National Coordinator / National Project Management Team | effective appointment | Country-scoped appointment and explicit workflow assignment.; Confidential; country, programme, grant, function | WF-001 Accountable/authorizes; WF-002 Accountable/authorizes; WF-003 Accountable/authorizes; WF-004 Responsible/performs; WF-005 Accountable/authorizes; WF-006 Accountable/authorizes; WF-007 Accountable/authorizes; WF-008 Accountable/authorizes; WF-009 Accountable/authorizes; WF-010 Responsible/performs; WF-011 Responsible/performs; WF-012 Responsible/performs; WF-013 Consulted/contributes; WF-015 Responsible/performs; WF-017 Accountable/authorizes; WF-018 Accountable/authorizes; WF-019 Informed/receives; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Responsible/performs; WF-025 Responsible/performs; WF-028 Responsible/performs; WF-029 Responsible/performs; WF-029 Accountable/authorizes | National Coordinator appointment and workspace; Country lifecycle owner; cannot substitute independent review/NSC/CPMT authority. |
| ST04 | Programme Assistant / Country Data Support | effective appointment or delegation | Country-scoped appointment/delegation limited to preparation and data support.; Restricted; country, programme, grant, function | WF-001 Responsible/performs; WF-002 Responsible/performs; WF-005 Responsible/performs; WF-006 Responsible/performs; WF-007 Responsible/performs; WF-008 Responsible/performs; WF-009 Responsible/performs; WF-012 Responsible/performs; WF-017 Responsible/performs; WF-018 Responsible/performs; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Responsible/performs; WF-025 Responsible/performs; WF-029 Responsible/performs | Programme Assistant appointment and workspace; Delegated preparation and data support; no approval escalation by role level. |
| ST05 | National Steering Committee / Country-Level Governance Structure | effective committee membership | Voting membership, conflict disposition, recusal and quorum at the decision date.; Restricted; country, programme, agenda-item | WF-004 Accountable/authorizes; WF-008 Informed/receives; WF-010 Consulted/contributes; WF-018 Responsible/performs; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-025 Accountable/authorizes | Committee + membership + NSC workspace; COI, recusal, quorum, decision and term controls. |
| ST06 | Technical Reviewers / TAG | time-bound record assignment | Eligible reviewer appointment, record assignment and conflict declaration.; Restricted; country, application, review | WF-002 Informed/receives; WF-003 Responsible/performs; WF-004 Consulted/contributes; WF-006 Responsible/performs; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Responsible/performs; WF-025 Responsible/performs | Reviewer appointment/assignment; Record-bound access to immutable evidence and independent recommendation. |
| ST07 | UNDP Country Office / SGP Country Assurance Team | UNDP country-office and country assignment | UNDP mandate plus effective programme/assurance assignment.; Confidential; country, programme, grant, function | WF-005 Consulted/contributes; WF-008 Consulted/contributes; WF-009 Consulted/contributes; WF-011 Consulted/contributes; WF-012 Responsible/performs; WF-013 Accountable/authorizes; WF-014 Accountable/authorizes; WF-015 Accountable/authorizes; WF-016 Accountable/authorizes; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Responsible/performs; WF-025 Responsible/performs; WF-029 Responsible/performs | UNDP programme-assurance assignment; Agreement, safeguards, finance status and UNDP source-system interface. |
| ST08 | National Host Institution / Responsible Party | effective organization relationship and appointment | Implementation-route relationship plus assigned obligations.; Restricted; country, programme, grant | WF-005 Responsible/performs | Organization relationship + responsible-party appointment; Effective-dated role and agreement/tranche evidence. |
| ST09 | National Host Institution Director | effective appointment | Appointment, signature mandate and any decision-specific constraint or recusal.; Restricted; country, institution, grant, agenda-item | WF-005 Accountable/authorizes; WF-013 Responsible/performs | Person/appointment linked to host institution; Signature/authority evidence; not a new global role. |
| ST10 | CPMT Regional Focal Point | effective function-scoped appointment | Regional appointment constrained by geography and function.; Internal; region, country, programme, function | WF-005 Consulted/contributes; WF-011 Accountable/authorizes; WF-012 Accountable/authorizes; WF-013 Accountable/authorizes; WF-014 Accountable/authorizes; WF-014 Consulted/contributes; WF-015 Accountable/authorizes; WF-016 Accountable/authorizes; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Responsible/performs; WF-025 Responsible/performs; WF-025 Accountable/authorizes; WF-026 Responsible/performs; WF-026 Accountable/authorizes; WF-027 Responsible/performs; WF-027 Accountable/authorizes; WF-028 Accountable/authorizes; WF-029 Responsible/performs; WF-029 Accountable/authorizes; WF-029 Accountable/authorizes; WF-030 Responsible/performs; WF-030 Responsible/performs; WF-030 Responsible/performs; WF-030 Accountable/authorizes; WF-030 Accountable/authorizes | CPMT regional appointment; Geography/function-scoped programme, AMR and correction access. |
| ST11 | CPMT Global M&E / KM Team | effective function-scoped appointment | Global M&E/KM appointment plus explicit validation, aggregation or publication assignment.; Internal; global, region, country, function | WF-005 Consulted/contributes; WF-007 Consulted/contributes; WF-008 Accountable/authorizes; WF-009 Accountable/authorizes; WF-010 Accountable/authorizes; WF-019 Consulted/contributes; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Responsible/performs; WF-025 Accountable/authorizes; WF-029 Responsible/performs; WF-029 Accountable/authorizes; WF-029 Accountable/authorizes; WF-031 Responsible/performs; WF-031 Accountable/authorizes; WF-031 Accountable/authorizes | CPMT M&E/KM appointment; Function-scoped validation/aggregation; knowledge interface only in this scope. |
| ST12 | UNDP Global / Headquarters Team | UNDP headquarters assignment | UNDP mandate and function-scoped programme/data responsibility.; Internal; global, country, function | WF-012 Accountable/authorizes; WF-014 Consulted/contributes; WF-016 Consulted/contributes; WF-019 Accountable/authorizes; WF-020 Accountable/authorizes; WF-021 Accountable/authorizes; WF-022 Accountable/authorizes; WF-023 Accountable/authorizes; WF-026 Consulted/contributes; WF-027 Responsible/performs; WF-028 Consulted/contributes; WF-029 Responsible/performs; WF-031 Accountable/authorizes; WF-031 Consulted/contributes | UNDP headquarters function assignment; UNDP source ownership, finance reconciliation and governed source exchange. |
| ST13 | SGP Global Steering Committee | governance membership or curated recipient | Approved committee membership and agenda scope; no grant-level authority is inferred.; Internal; global, programme, agenda-item | WF-025 Informed/receives; WF-028 Accountable/authorizes; WF-030 Accountable/authorizes | Committee/oversight record or read-only report consumer; No new workspace role until authority and actions are approved. |
| ST14 | GEF Secretariat | approved reporting recipient or integration | Approved output contract and purpose; no operational edit authority by default.; Internal; global, reporting-period | WF-008 Informed/receives; WF-025 Informed/receives; WF-027 Consulted/contributes; WF-031 Informed/receives | External reporting recipient/integration; Receive approved exports; no operational edit authority by default. |
| ST15 | GEF Council | curated aggregate recipient | Publication/recipient classification only; no operational workflow authority.; Internal; global, reporting-period | WF-009 Informed/receives; WF-025 Informed/receives; WF-031 Informed/receives | External governance/report consumer; Public/cleared outputs only unless a future identity decision is approved. |
| ST16 | Government / GEF OFP / MEA Focal Points | affiliation plus explicit configured engagement | Affiliation supplies context only; an appointment, assignment or evidence-bound approval is required for authority.; Internal; country, programme, policy | WF-011 Consulted/contributes; WF-018 Consulted/contributes | Person/organization affiliation and programme stakeholder; Input/approval evidence as configured; no implicit system role. |
| ST17 | Evaluators / Auditors | time-bound purpose-limited assignment | Approved evidence scope, purpose, expiry and export controls.; Restricted; country, grant, reporting-period, purpose | WF-006 Consulted/contributes; WF-010 Informed/receives; WF-024 Informed/receives | Time-bounded evaluator/auditor assignment; Restricted read/export purpose; no source edit authority. |
| ST18 | Grantmaker+ / Strategic Grantee Partner | organization relationship and modality | Approved D30 modality plus effective organization/grant relationship.; Restricted; country, programme, grant, modality | WF-011 Consulted/contributes; WF-026 Informed/receives | Organization relationship / special initiative; Grant modality and programme scope through D30. |
| ST19 | Partners / Co-financiers / CSO Networks | record-linked contributor | Evidence-bound partnership or co-financing relationship; no implied platform account or approval right.; Restricted; country, grant, commitment, knowledge-product | WF-002 Consulted/contributes; WF-005 Consulted/contributes; WF-008 Consulted/contributes | Organization/co-financier relationship; Commitment and actual evidence; no implied platform account. |
| ST20 | Public / External Users | anonymous public access | Cleared public classification only.; Public; public | WF-009 Informed/receives; WF-025 Informed/receives; WF-031 Informed/receives | Public consumer; Only cleared/public-safe outputs; public experience redesign deferred. |
| ST21 | Platform Administrators / KLP System Owner | privileged platform role with high-risk approvals | Platform role, purpose and separation-of-duties controls; the platform itself is not a stakeholder.; Confidential; platform, global, configuration, audit | WF-011 Accountable/authorizes; WF-012 Accountable/authorizes; WF-012 Accountable/authorizes; WF-012 Responsible/performs; WF-017 Accountable/authorizes; WF-018 Accountable/authorizes; WF-019 Responsible/performs; WF-019 Accountable/authorizes; WF-023 Accountable/authorizes; WF-024 Accountable/authorizes; WF-025 Accountable/authorizes | Platform administrator/system owner; Global configuration, cycle, policy, merge and audit controls; high-risk approvals. |

## Cross-workflow handoff register

| From | To | Relationship | Shared artifact | Enforcement | Evidence |
| --- | --- | --- | --- | --- | --- |
| WF-011 | WF-001 | supplies | Versioned call | mapped-local | An active governed call opens intake. WF-011 produces REC-CALL and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| WF-017 | WF-001 | supplies | Canonical organization/grantee | mapped-local | Canonical organization identity is matched during intake. WF-017 produces REC-ORGANIZATION and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| WF-018 | WF-001 | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective country assignments authorize acceptance. WF-018 produces REC-AUTHORITY and WF-001 declares it as an input; no target-state runtime gate is claimed. |
| WF-001 | WF-002 | precedes | Accepted intake | runtime-enforced | Accepted intake becomes the application starting point. Evidence: `tests/workflow-reconciliation.test.ts` — converts one accepted frozen intake into one provenance-linked application on safe replay |
| WF-011 | WF-002 | supplies | Country programme and call configuration | mapped-local | Programme rules and templates govern application validation. WF-011 produces REC-PROGRAMME and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| WF-017 | WF-002 | supplies | Canonical organization/grantee | mapped-local | The canonical applicant is linked, not copied. WF-017 produces REC-ORGANIZATION and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| WF-018 | WF-002 | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective appointments control submission authority. WF-018 produces REC-AUTHORITY and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| WF-002 | WF-003 | precedes | Frozen grant application | runtime-enforced | The reviewer receives the frozen application checksum/version. Evidence: `tests/end-to-end-workflows.test.ts` — WF-003 segregates NC assignment from reviewer evidence and produces a decision-ready locked version |
| WF-018 | WF-003 | governs | Effective person, appointment, delegation and committee authority | mapped-local | Reviewer appointment and record assignment control access. WF-018 produces REC-AUTHORITY and WF-003 declares it as an input; no target-state runtime gate is claimed. |
| WF-003 | WF-004 | precedes | Locked independent review | runtime-enforced | The locked recommendation enters the decision pack. Evidence: `tests/workflow-reconciliation.test.ts` — decision blocks stale frozen inputs and below-quorum rosters, then attests a referentially complete D16 package |
| WF-018 | WF-004 | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective membership, conflicts and quorum authorize the outcome. WF-018 produces REC-AUTHORITY and WF-004 declares it as an input; no target-state runtime gate is claimed. |
| WF-004 | WF-013 | precedes | Attested committee decision | runtime-enforced | The attested decision becomes the agreement baseline. Evidence: `tests/end-to-end-workflows.test.ts` — WF-013 activates one canonical CPMT agreement assurance before grant signing |
| WF-004 | WF-005 | precedes | Provenance-linked grant | runtime-enforced | Exactly one provenance-linked grant enters delivery. Evidence: `tests/end-to-end-workflows.test.ts` — WF-004 GPD-011 GPD-012 separates decision authority and creates one idempotent immutable-source grant |
| WF-013 | WF-005 | supplies | Assured agreement | runtime-enforced | A fully signed assured agreement unlocks activation. Evidence: `tests/end-to-end-workflows.test.ts` — WF-013 activates one canonical CPMT agreement assurance before grant signing |
| WF-026 | WF-005 | supplies | Approved allocation/recoding event | mapped-local | Approved funding authority constrains grant delivery. WF-026 produces REC-ALLOCATION and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| WF-028 | WF-005 | supplies | Locked annual work plan | mapped-local | Locked annual work plans provide delivery planning context. WF-028 produces REC-AWP and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| WF-005 | WF-006 | precedes | Provenance-linked grant | linked-read-model | A canonical in-scope grant anchors the monitoring record and its governed inverse link; Active grant state is not a target gate. Evidence: `tests/lifecycle-workspace.test.ts` — resolves monitoring and result records through governed inverse links |
| WF-005 | WF-007 | supplies | Grant delivery ledgers and obligations | linked-read-model | A canonical in-scope grant anchors the result read model; delivery-stage state is not a target gate. Evidence: `tests/lifecycle-workspace.test.ts` — resolves monitoring and result records through governed inverse links |
| WF-006 | WF-007 | supplies | Attested monitoring visit | mapped-local | Governed D20 evidence may support result validation; no monitoring-record state gate is claimed. WF-006 produces REC-MONITORING and WF-007 declares it as an input; no target-state runtime gate is claimed. |
| WF-005 | WF-014 | supplies | Provenance-linked grant | mapped-local | Grant identity and approved baseline anchor reconciliation. WF-005 produces REC-GRANT and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| WF-027 | WF-014 | supplies | Reconciled authoritative import | mapped-local | Applied authoritative rows become finance reconciliation inputs. WF-027 produces REC-IMPORT and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| WF-026 | WF-014 | supplies | Approved allocation/recoding event | mapped-local | Approved allocations provide financial control ceilings. WF-026 produces REC-ALLOCATION and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| WF-002 | WF-015 | supplies | Frozen grant application | mapped-local | Screening and safeguards commitments form the assurance baseline. WF-002 produces REC-APPLICATION-SNAPSHOT and WF-015 declares it as an input; no target-state runtime gate is claimed. |
| WF-005 | WF-015 | supplies | Provenance-linked grant | mapped-local | Delivery risks and incidents remain tied to the award. WF-005 produces REC-GRANT and WF-015 declares it as an input; no target-state runtime gate is claimed. |
| WF-011 | WF-019 | supplies | Country programme and call configuration | mapped-local | Effective programmes determine cycle scope and assignments. WF-011 produces REC-PROGRAMME and WF-019 declares it as an input; no target-state runtime gate is claimed. |
| WF-019 | WF-008 | governs | Active reporting-cycle configuration | mapped-local | The active cycle fixes dates, rules, templates and authorities. WF-019 produces REC-REPORTING-CYCLE and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| WF-005 | WF-008 | supplies | Grant delivery ledgers and obligations | mapped-local | Eligible delivery records enter annual reporting. WF-005 produces REC-DELIVERY and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| WF-007 | WF-008 | supplies | Country-validated result | runtime-enforced | Only reporting-ready validated results enter the basket. Evidence: `tests/amr-result-lineage.test.ts` — WF-007 to WF-008 exact result lineage |
| WF-014 | WF-008 | supplies | Reconciled grant finance | mapped-local | Reconciled expenditure and co-financing values enter the snapshot. WF-014 produces REC-FINANCE and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| WF-028 | WF-008 | supplies | Locked annual work plan | mapped-local | Approved plan context supports variance and narrative checks. WF-028 produces REC-AWP and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| WF-016 | WF-027 | precedes | Acknowledged UNDP data exchange | external-integration | Acknowledged source exchange enters controlled financial import. The local exchange contract is modeled, but the authoritative UNDP source-system connection and service identity remain a production integration. |
| WF-008 | WF-031 | supplies | Locked annual monitoring report | runtime-enforced | Locked country reports contribute to the official period. Evidence: `tests/gms-package-integration.test.ts` — WF-008→WF-031 publishes only from reconciled imports and locked checksummed AMR output manifests with programme-period coverage |
| WF-027 | WF-031 | supplies | Reconciled authoritative import | mapped-local | Reconciled source runs are bound to the official period. WF-027 produces REC-IMPORT and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| WF-014 | WF-031 | supplies | Reconciled grant finance | mapped-local | Finance sign-off supplies official control totals. WF-014 produces REC-FINANCE and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| WF-026 | WF-031 | supplies | Approved allocation/recoding event | mapped-local | Approved allocation events supply official allocation measures. WF-026 produces REC-ALLOCATION and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-031 | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking issues or waivers control publication readiness. WF-029 produces REC-QA and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| WF-030 | WF-031 | supplies | Published human transition decision | mapped-local | Published transition decisions provide portfolio status context. WF-030 produces REC-TRANSITION and WF-031 declares it as an input; no target-state runtime gate is claimed. |
| WF-031 | WF-010 | publishes | Published official reporting period | mapped-local | Analytics reads the immutable official period and definitions. WF-031 produces REC-REPORTING and WF-010 declares it as an input; no target-state runtime gate is claimed. |
| WF-031 | WF-009 | publishes | Published official reporting period | mapped-local | Cleared official outputs may enter knowledge governance. WF-031 produces REC-REPORTING and WF-009 declares it as an input; no target-state runtime gate is claimed. |
| WF-030 | WF-011 | supplies | Published human transition decision | mapped-local | The effective human decision informs the next programme version. WF-030 produces REC-TRANSITION and WF-011 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-002 | corrects | Authorized correction and impact manifest | mapped-local | Authorized application corrections create a new traceable version. WF-012 produces REC-CORRECTION and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-005 | corrects | Authorized correction and impact manifest | mapped-local | Protected grant corrections recalculate delivery impacts. WF-012 produces REC-CORRECTION and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-008 | corrects | Authorized correction and impact manifest | mapped-local | Locked reports remain immutable while affected baskets are recalculated or superseded. WF-012 produces REC-CORRECTION and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-014 | corrects | Authorized correction and impact manifest | mapped-local | Approved source-reference corrections require finance acknowledgement. WF-012 produces REC-CORRECTION and WF-014 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-017 | corrects | Authorized correction and impact manifest | mapped-local | Protected organization changes preserve prior identity history. WF-012 produces REC-CORRECTION and WF-017 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-029 | supplies | Authorized correction and impact manifest | mapped-local | Correction impact and reconciliation findings may open or resolve a traceable QA issue. WF-012 produces REC-CORRECTION and WF-029 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-002 | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking application findings prevent submission. WF-029 produces REC-QA and WF-002 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-005 | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking delivery findings prevent activation or closure. WF-029 produces REC-QA and WF-005 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-008 | governs | Versioned QA issue/resolution/waiver | mapped-local | Blocking report findings prevent validation or locking. WF-029 produces REC-QA and WF-008 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-026 | governs | Versioned QA issue/resolution/waiver | mapped-local | Allocation approval waits for issue resolution or waiver. WF-029 produces REC-QA and WF-026 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-027 | governs | Versioned QA issue/resolution/waiver | mapped-local | Quarantine and blocking controls prevent apply. WF-029 produces REC-QA and WF-027 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-028 | governs | Versioned QA issue/resolution/waiver | mapped-local | Budget submission/locking waits for required issue resolution. WF-029 produces REC-QA and WF-028 declares it as an input; no target-state runtime gate is claimed. |
| WF-029 | WF-030 | governs | Versioned QA issue/resolution/waiver | mapped-local | Missing or stale source findings block calculation/publication. WF-029 produces REC-QA and WF-030 declares it as an input; no target-state runtime gate is claimed. |
| WF-009 | WF-025 | supplies | Governed knowledge record | mapped-local | Governed supporting documents preserve the lifecycle evidence graph. WF-009 produces REC-KNOWLEDGE and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-010 | WF-025 | supplies | Authorized analytical view/export | mapped-local | Scoped analytics confirm portfolio-level lifecycle reconciliation. WF-010 produces REC-ANALYTICS and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-008 | WF-025 | supplies | Locked annual monitoring report | mapped-local | The locked country report proves the terminal reporting outcome. WF-008 produces REC-AMR and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-011 | WF-025 | supplies | Country programme and call configuration | mapped-local | Programme readiness anchors the lifecycle source. WF-011 produces REC-PROGRAMME and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-017 | WF-025 | supplies | Canonical organization/grantee | mapped-local | Canonical grantee identity persists across the lifecycle. WF-017 produces REC-ORGANIZATION and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-018 | WF-025 | governs | Effective person, appointment, delegation and committee authority | mapped-local | Authority snapshots explain every protected action. WF-018 produces REC-AUTHORITY and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-012 | WF-025 | corrects | Authorized correction and impact manifest | mapped-local | Correction lineage preserves before/after lifecycle provenance. WF-012 produces REC-CORRECTION and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-031 | WF-025 | publishes | Published official reporting period | mapped-local | The official reporting period closes the portfolio reporting chain. WF-031 produces REC-REPORTING and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-020 | WF-025 | enables | Resolved account-scoped support case | mapped-local | Account-scoped support resolves blockers without bypassing workflow controls. WF-020 produces REC-SUPPORT and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-021 | WF-025 | enables | Role-aware learning completion | mapped-local | Role-aware learning supports correct execution without granting authority. WF-021 produces REC-LEARNING and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-022 | WF-025 | enables | Saved items and scoped assistant history | mapped-local | Saved work and assistant context preserve scoped continuity. WF-022 produces REC-SAVED and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-023 | WF-025 | enables | Read-only role-scoped lifecycle evidence export | mapped-local | Read-only lifecycle evidence supports audit without mutating the governed workflow graph. WF-023 produces REC-EVIDENCE-EXPORT and WF-025 declares it as an input; no target-state runtime gate is claimed. |
| WF-018 | WF-024 | governs | Effective person, appointment, delegation and committee authority | mapped-local | Effective appointment evidence bounds Platform Admin access to diagnostics and audit. WF-018 produces REC-AUTHORITY and WF-024 declares it as an input; no target-state runtime gate is claimed. |

## Per-workflow review

### WF-001 — Accept an intake into the country process

- **Workflow metadata:** transactional; scope record/country-programme; user; once-per-record; preparer-approver; Restricted
- **Child metadata:** subprocesses none (atomic); phases P01-LAUNCH; documents none (atomic); stakeholder roles ST03-NC
- **Lifecycle uses:** P02 primary; P01 prerequisite
- **Document inputs:** D02 Call for Proposals Design Package; D04 Project Proponent / Grantee Partner Profile
- **Document outputs:** No new D-coded document
- **Document semantics:** D02 input/governing-source configuration/configuration Internal/after-clearance same-phase; D04 input/governing-source master-record/living-record Confidential/metadata-only same-phase
- **Record inputs:** Country programme and call configuration; Versioned call; Canonical organization/grantee; Effective person, appointment, delegation and committee authority
- **Record outputs:** Accepted intake
- **Evidence gate:** The call, assignment and canonical organization must resolve before acceptance.
- **Authority boundary:** The preparer may capture the intake; accountable acceptance remains with the National Coordinator.
- **Terminal result:** Accepted to country process
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-002 — Prepare and submit a complete grant application

- **Workflow metadata:** transactional; scope record/country-programme; user; per-version; preparer-approver; Confidential
- **Child metadata:** subprocesses WF-002-CONCEPT, WF-002-SCREEN, WF-002-PROPOSAL; phases P03-CONCEPT, P03-PLAN, P04-SCREEN, P04-PROPOSAL, P04-SUBMIT, P02-ELIG; documents D04-ELIG, D06-CONSULT, D06-CONSENT, D12-WORKPLAN, D12-RESULTS, D12-ME, D13-SCREEN; stakeholder roles ST03-NC, ST03-NPMT
- **Lifecycle uses:** P03 primary; P04 primary; P02 prerequisite
- **Document inputs:** D03 Applicant Guidance and Template Pack; D04 Project Proponent / Grantee Partner Profile; D05 Concept Paper Package; D06 Community Consultation and Consent Record — Design; D08 Site and Baseline Assessment; D09 NC Concept Paper Screening Record; D10 Planning Grant Application and Support Record; D12 Workplan, Results Framework and M&E Plan; D13 Safeguards Review / SES Screening Record; D14 Gender, Inclusion and Stakeholder Analysis Record
- **Document outputs:** D05 Concept Paper Package; D06 Community Consultation and Consent Record — Design; D08 Site and Baseline Assessment; D09 NC Concept Paper Screening Record; D10 Planning Grant Application and Support Record; D11 Full Project Proposal Package; D12 Workplan, Results Framework and M&E Plan; D13 Safeguards Review / SES Screening Record; D14 Gender, Inclusion and Stakeholder Analysis Record
- **Document semantics:** D03 input/governing-source guidance-template/configuration Public/public-by-design same-phase; D04 input/governing-source master-record/living-record Confidential/metadata-only same-phase; D05 input+output/evidence-source+created-record submission-package/versioned-package Restricted/after-clearance same-phase; D06 input+output/evidence-source+created-record consent-evidence/versioned-package Confidential/restricted-only same-phase; D08 input+output/evidence-source+updated-living-record assessment/living-record Restricted/after-clearance same-phase; D09 input+output/decision-source+frozen-output screening-decision/immutable-record Restricted/restricted-only same-phase; D10 input+output/evidence-source+created-record support-case/versioned-package Internal/internal-only same-phase; D12 input+output/evidence-source+updated-living-record living-plan/living-record Internal/internal-only same-phase; D13 input+output/evidence-source+updated-living-record assurance-record/living-record Confidential/after-clearance same-phase; D14 input+output/evidence-source+updated-living-record analysis-record/living-record Restricted/after-clearance same-phase; D11 output/created-record design-package/versioned-package Restricted/after-clearance same-phase
- **Record inputs:** Accepted intake; Country programme and call configuration; Canonical organization/grantee; Effective person, appointment, delegation and committee authority; Authorized correction and impact manifest; Versioned QA issue/resolution/waiver
- **Record outputs:** Frozen grant application
- **Evidence gate:** All required D03-D14 items, typed sections, authority confirmation and programme readiness must pass before D11 is frozen.
- **Authority boundary:** The submitter cannot review or silently replace the submitted source version.
- **Terminal result:** Decision package
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/principal-journeys.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-003 — Complete an independent application review

- **Workflow metadata:** assurance; scope record/country-programme; event; per-version; independent-review; Restricted
- **Child metadata:** subprocesses none (atomic); phases P05-TECH, P05-REVISE; documents D31-APPOINT, D31-CONFLICT, D31-ASSIGN; stakeholder roles ST03-NC
- **Lifecycle uses:** P05 primary; P04 prerequisite
- **Document inputs:** D09 NC Concept Paper Screening Record; D11 Full Project Proposal Package; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D15 Technical Review / TAG Appraisal Record
- **Document semantics:** D09 input/decision-source screening-decision/immutable-record Restricted/restricted-only same-phase; D11 input/evidence-source design-package/versioned-package Restricted/after-clearance same-phase; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting; D15 output/frozen-output review-record/immutable-record Restricted/restricted-only same-phase
- **Record inputs:** Frozen grant application; Effective person, appointment, delegation and committee authority
- **Record outputs:** Locked independent review
- **Evidence gate:** A current appointment, explicit assignment, conflict declaration, criteria version and frozen application checksum are required.
- **Authority boundary:** The reviewer owns scores and recommendations; the coordinator cannot edit reviewer-owned fields.
- **Terminal result:** Recommendation locked
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-004 — Attest a committee decision and create the grant

- **Workflow metadata:** governance; scope record/country-programme; scheduled; once-per-record; committee-quorum; Restricted
- **Child metadata:** subprocesses none (atomic); phases P05-GOV, P05-REVISE; documents D31-COMMITTEE, D31-MEMBER, D31-CONFLICT, D31-RECUSE, D16-QUORUM, D16-CONFLICT, D16-DECISION, D16-MINUTES; stakeholder roles ST03-NC, ST05-BODY, ST05-MEMBER, ST05-CHAIR, ST05-SECRETARY
- **Lifecycle uses:** P05 primary
- **Document inputs:** D11 Full Project Proposal Package; D15 Technical Review / TAG Appraisal Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D16 NSC / Country Governance Decision Record
- **Document semantics:** D11 input/evidence-source design-package/versioned-package Restricted/after-clearance same-phase; D15 input/decision-source review-record/immutable-record Restricted/restricted-only same-phase; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting; D16 output/frozen-output governance-decision/immutable-record Restricted/after-clearance same-phase
- **Record inputs:** Frozen grant application; Locked independent review; Effective person, appointment, delegation and committee authority
- **Record outputs:** Attested committee decision; Provenance-linked grant
- **Evidence gate:** Quorum, effective membership, conflict dispositions, frozen application/review sources and minutes must reconcile.
- **Authority boundary:** Recused members do not count toward the agenda-item decision; grant creation is idempotent and cannot precede attestation.
- **Terminal result:** Outcome attested and one grant created
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/decision-grant-lifecycle-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-005 — Activate, deliver and close a grant

- **Workflow metadata:** transactional; scope grant/country-programme; event; recurring; multi-stage-approval; Confidential
- **Child metadata:** subprocesses WF-005-ACTIVATE, WF-005-TRANCHE, WF-005-PROGRESS, WF-005-CLOSE; phases P06-CONTRACT, P07-ACTIVATE, P07-DISBURSE, P08-PROGRESS, P08-TRANCHE, P09-TECH, P09-FINANCE, P09-ASSET, P09-CLOSE; documents D12-WORKPLAN, D17-SIGN, D17-CONDITION, D18-PAYMENT, D19-TECH, D19-FINANCE, D21-COMMIT, D21-ACTUAL, D22-TECH, D22-FINANCE, D24-ASSET, D24-ACTION; stakeholder roles ST03-NC, ST03-NPMT, ST10-PORTFOLIO, ST09-ORG, ST09-DELEGATE, ST07-PROGRAMME, ST07-FINANCE
- **Lifecycle uses:** P06 primary; P07 primary; P08 primary; P09 primary
- **Document inputs:** D12 Workplan, Results Framework and M&E Plan; D16 NSC / Country Governance Decision Record; D17 MOA / Grant Agreement Package; D18 First Disbursement and Tranche Release Record
- **Document outputs:** D12 Workplan, Results Framework and M&E Plan; D18 First Disbursement and Tranche Release Record; D19 Progress Report Package; D21 Co-financing Evidence and Actuals Record; D22 Final Technical and Financial Report Package; D23 Final Results / Indicator Verification Table; D24 Closure, Sustainability and Asset Record
- **Document semantics:** D12 input+output/evidence-source+updated-living-record living-plan/living-record Internal/internal-only same-phase; D16 input/decision-source governance-decision/immutable-record Restricted/after-clearance prior-phase-source; D17 input/decision-source legal-instrument/immutable-record Confidential/metadata-only same-phase; D18 input+output/evidence-source+created-record financial-event/event-ledger Confidential/aggregate-only same-phase; D19 output/created-record periodic-report/versioned-package Restricted/after-clearance same-phase; D21 output/created-record financial-evidence/event-ledger Restricted/aggregate-only same-phase; D22 output/created-record closure-package/versioned-package Confidential/after-clearance same-phase; D23 output/frozen-output verified-dataset/snapshot Internal/aggregate-only same-phase; D24 output/updated-living-record asset-register/living-record Restricted/after-clearance same-phase
- **Record inputs:** Provenance-linked grant; Attested committee decision; Assured agreement; Approved allocation/recoding event; Locked annual work plan; Authorized correction and impact manifest; Versioned QA issue/resolution/waiver
- **Record outputs:** Provenance-linked grant; Grant delivery ledgers and obligations; Closed grant
- **Evidence gate:** D17 signature authority, activation conditions, D19-D24 closure coverage, finance status and corrective actions must be complete.
- **Authority boundary:** Decision, signature, delivery verification and final closure remain separately attributable.
- **Terminal result:** Closed
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Approved e-signature service; Authoritative payment and finance integration.

### WF-006 — Plan, attest and close a monitoring visit

- **Workflow metadata:** assurance; scope grant/country-programme; scheduled; recurring; four-eyes; Confidential
- **Child metadata:** subprocesses WF-006-VISIT, WF-006-REMEDIATE, WF-006-VERIFY; phases P08-MONITOR; documents D06-CONSULT, D06-CONSENT, D07-BENEFICIARY, D07-GRIEVANCE, D07-CONSENT, D20-VISIT, D20-ACTION, D20-VERIFY; stakeholder roles ST03-NC, ST03-NPMT, ST17-MONITOR
- **Lifecycle uses:** P08 primary
- **Document inputs:** D06 Community Consultation and Consent Record — Design; D07 Community Feedback and Beneficiary Evidence Record — Implementation; D08 Site and Baseline Assessment
- **Document outputs:** D20 Field Monitoring and Corrective Action Record
- **Document semantics:** D06 input/evidence-source consent-evidence/versioned-package Confidential/restricted-only prior-phase-source; D07 input/evidence-source monitoring-evidence/versioned-package Confidential/after-clearance same-phase; D08 input/evidence-source assessment/living-record Restricted/after-clearance same-phase; D20 output/updated-living-record corrective-action/living-record Restricted/after-clearance same-phase
- **Record inputs:** Provenance-linked grant; Effective person, appointment, delegation and committee authority
- **Record outputs:** Attested monitoring visit
- **Evidence gate:** Visit authority, participant consent, immutable observations and independent closure evidence are required.
- **Authority boundary:** The attestor cannot self-verify closure and frozen field evidence cannot be overwritten.
- **Terminal result:** Closed
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/monitoring-lifecycle-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-007 — Validate results for reporting

- **Workflow metadata:** assurance; scope grant/country-programme; event; recurring; preparer-approver; Restricted
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents D12-RESULTS, D12-ME, D21-COMMIT, D21-ACTUAL; stakeholder roles ST03-NC, ST03-NPMT, ST11-ME
- **Lifecycle uses:** P08 primary; P09 primary
- **Document inputs:** D12 Workplan, Results Framework and M&E Plan; D19 Progress Report Package; D20 Field Monitoring and Corrective Action Record; D21 Co-financing Evidence and Actuals Record
- **Document outputs:** D23 Final Results / Indicator Verification Table
- **Document semantics:** D12 input/evidence-source living-plan/living-record Internal/internal-only same-phase; D19 input/evidence-source periodic-report/versioned-package Restricted/after-clearance same-phase; D20 input/evidence-source corrective-action/living-record Restricted/after-clearance same-phase; D21 input/evidence-source financial-evidence/event-ledger Restricted/aggregate-only same-phase; D23 output/frozen-output verified-dataset/snapshot Internal/aggregate-only same-phase
- **Record inputs:** Provenance-linked grant; Grant delivery ledgers and obligations; Attested monitoring visit; Effective person, appointment, delegation and committee authority
- **Record outputs:** Country-validated result
- **Evidence gate:** Indicator version, reporting period, typed value, unit, disaggregation, D20/D23 evidence and effective verifier must resolve.
- **Authority boundary:** Entry, country validation and portfolio use remain distinct authorities.
- **Terminal result:** Reporting ready
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-008 — Complete annual reporting and generate the output set

- **Workflow metadata:** reporting; scope country-programme/regional/global; scheduled; recurring; multi-stage-approval; Internal
- **Child metadata:** subprocesses WF-008-PREPARE, WF-008-ENDORSE, WF-008-VALIDATE, WF-008-LOCK; phases P11-PREPARE, P11-QA, P11-ENDORSE, P11-LOCK; documents D19-TECH, D19-FINANCE, D21-COMMIT, D21-ACTUAL; stakeholder roles ST03-NC, ST03-NPMT, ST11-ME, ST11-QA, ST11-REPORT, ST07-PROGRAMME
- **Lifecycle uses:** P11 primary
- **Document inputs:** D19 Progress Report Package; D21 Co-financing Evidence and Actuals Record; D23 Final Results / Indicator Verification Table; D27 Country Programme Results Report; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D27 Country Programme Results Report; D28 AMR / PIR Country Reporting Submission; D29 Evaluation and Audit Evidence Package
- **Document semantics:** D19 input/evidence-source periodic-report/versioned-package Restricted/after-clearance prior-phase-source; D21 input/evidence-source financial-evidence/event-ledger Restricted/aggregate-only same-phase; D23 input/evidence-source verified-dataset/snapshot Internal/aggregate-only same-phase; D27 input+output/evidence-source+published-output portfolio-report/snapshot Internal/after-clearance same-phase; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting; D28 output/published-output statutory-report/snapshot Internal/after-clearance same-phase; D29 output/created-record evaluation-audit-package/versioned-package Restricted/after-clearance same-phase
- **Record inputs:** Active reporting-cycle configuration; Grant delivery ledgers and obligations; Closed grant; Country-validated result; Reconciled grant finance; Locked annual work plan; Authorized correction and impact manifest; Versioned QA issue/resolution/waiver
- **Record outputs:** Locked annual monitoring report; Reconciled DOCX/XLSX/PDF/JSON annual-report package
- **Evidence gate:** Eligibility, evidence coverage, word limits, independent validation and locked-snapshot reconciliation must pass for all four outputs.
- **Authority boundary:** NC endorsement (or a PA's active report.endorse delegation), read-only NSC oversight and independent CPMT validation remain distinct; every output is generated only from the same locked snapshot.
- **Terminal result:** Locked report with a four-format reconciled output manifest
- **Executable evidence:** domain: tests/operational-domain.test.ts; browser: tests/e2e/amr-lifecycle-connected.spec.ts; api: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-ui-completion.spec.ts
- **Assessment:** Complete locally; production depends on Institutionally approved report templates and terminology; Production document conversion and distribution services.

### WF-009 — Govern and publish a knowledge record

- **Workflow metadata:** governance; scope record/country-programme/global; request; per-version; multi-stage-approval; Mixed
- **Child metadata:** subprocesses WF-009-RIGHTS, WF-009-PUBLISH, WF-009-ACCESS, WF-009-UPTAKE; phases P10-RIGHTS, P10-PUBLISH, P10-UPTAKE; documents D06-CONSENT, D07-CONSENT, D25-RIGHTS, D25-PUBLISH; stakeholder roles ST11-KM, ST11-PUBLISH
- **Lifecycle uses:** P10 primary; P11 downstream-use
- **Document inputs:** D01 Country Programme Strategy / Country Programme Record; D03 Applicant Guidance and Template Pack; D04 Project Proponent / Grantee Partner Profile; D05 Concept Paper Package; D06 Community Consultation and Consent Record — Design; D07 Community Feedback and Beneficiary Evidence Record — Implementation; D08 Site and Baseline Assessment; D09 NC Concept Paper Screening Record; D10 Planning Grant Application and Support Record; D11 Full Project Proposal Package; D12 Workplan, Results Framework and M&E Plan; D13 Safeguards Review / SES Screening Record; D14 Gender, Inclusion and Stakeholder Analysis Record; D15 Technical Review / TAG Appraisal Record; D16 NSC / Country Governance Decision Record; D17 MOA / Grant Agreement Package; D18 First Disbursement and Tranche Release Record; D19 Progress Report Package; D20 Field Monitoring and Corrective Action Record; D21 Co-financing Evidence and Actuals Record; D22 Final Technical and Financial Report Package; D23 Final Results / Indicator Verification Table; D24 Closure, Sustainability and Asset Record; D25 Knowledge Product / KM Product Package; D26 Policy Uptake and Replication Evidence Record; D27 Country Programme Results Report; D28 AMR / PIR Country Reporting Submission; D29 Evaluation and Audit Evidence Package; D30 Grant Modality / SGP 2.0 Special Initiative Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D25 Knowledge Product / KM Product Package; D26 Policy Uptake and Replication Evidence Record
- **Document semantics:** D01 input/governing-source strategy/living-record Internal/after-clearance same-phase; D03 input/governing-source guidance-template/configuration Public/public-by-design prior-phase-source; D04 input/governing-source master-record/living-record Confidential/metadata-only prior-phase-source; D05 input/evidence-source submission-package/versioned-package Restricted/after-clearance prior-phase-source; D06 input/evidence-source consent-evidence/versioned-package Confidential/restricted-only prior-phase-source; D07 input/evidence-source monitoring-evidence/versioned-package Confidential/after-clearance same-phase; D08 input/evidence-source assessment/living-record Restricted/after-clearance prior-phase-source; D09 input/decision-source screening-decision/immutable-record Restricted/restricted-only prior-phase-source; D10 input/evidence-source support-case/versioned-package Internal/internal-only prior-phase-source; D11 input/evidence-source design-package/versioned-package Restricted/after-clearance prior-phase-source; D12 input/evidence-source living-plan/living-record Internal/internal-only same-phase; D13 input/evidence-source assurance-record/living-record Confidential/after-clearance prior-phase-source; D14 input/evidence-source analysis-record/living-record Restricted/after-clearance prior-phase-source; D15 input/decision-source review-record/immutable-record Restricted/restricted-only prior-phase-source; D16 input/decision-source governance-decision/immutable-record Restricted/after-clearance prior-phase-source; D17 input/decision-source legal-instrument/immutable-record Confidential/metadata-only prior-phase-source; D18 input/evidence-source financial-event/event-ledger Confidential/aggregate-only prior-phase-source; D19 input/evidence-source periodic-report/versioned-package Restricted/after-clearance prior-phase-source; D20 input/evidence-source corrective-action/living-record Restricted/after-clearance prior-phase-source; D21 input/evidence-source financial-evidence/event-ledger Restricted/aggregate-only same-phase; D22 input/evidence-source closure-package/versioned-package Confidential/after-clearance same-phase; D23 input/evidence-source verified-dataset/snapshot Internal/aggregate-only same-phase; D24 input/evidence-source asset-register/living-record Restricted/after-clearance same-phase; D25 input+output/evidence-source+published-output knowledge-product/versioned-package Public/after-clearance same-phase; D26 input+output/evidence-source+published-output uptake-evidence/living-record Internal/after-clearance same-phase; D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D28 input/evidence-source statutory-report/snapshot Internal/after-clearance same-phase; D29 input/evidence-source evaluation-audit-package/versioned-package Restricted/after-clearance same-phase; D30 input/governing-source modality-record/configuration Internal/after-clearance cross-cutting; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Published official reporting period; Locked annual monitoring report
- **Record outputs:** Governed knowledge record
- **Evidence gate:** Classification, rights, publication, API and AI decisions must each be explicit against an immutable document version.
- **Authority boundary:** Storage classification, publication authority and AI/API eligibility are independent decisions.
- **Terminal result:** AI/API decided
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Approved secure object storage; Malware scanning and institutional rights/retention policy.

### WF-010 — Authorize a scoped analytics export

- **Workflow metadata:** reporting; scope country-programme/regional/global; request; ad-hoc; scope-and-policy; Mixed
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles ST11-QA, ST17-EVALUATOR
- **Lifecycle uses:** P11 primary
- **Document inputs:** D27 Country Programme Results Report; D28 AMR / PIR Country Reporting Submission; D29 Evaluation and Audit Evidence Package
- **Document outputs:** No new D-coded document
- **Document semantics:** D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D28 input/evidence-source statutory-report/snapshot Internal/after-clearance same-phase; D29 input/evidence-source evaluation-audit-package/versioned-package Restricted/after-clearance same-phase
- **Record inputs:** Published official reporting period; Locked annual monitoring report; Reconciled grant finance; Versioned QA issue/resolution/waiver
- **Record outputs:** Authorized analytical view/export; Scope, filter, source, rule and version lineage manifest
- **Evidence gate:** Current source period, active assignment, field classification, filters and export authorization must reconcile.
- **Authority boundary:** Scope is applied before export construction; hidden rows are never exported for later redaction.
- **Terminal result:** Export authorized
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-011 — Approve and maintain a country programme

- **Workflow metadata:** governance; scope country-programme/platform; user; per-version; multi-stage-approval; Internal
- **Child metadata:** subprocesses WF-011-PROGRAMME, WF-011-CALL; phases P00-STRATEGY, P01-CALL, P01-LAUNCH; documents none (atomic); stakeholder roles ST03-NC, ST10-REGIONAL, ST10-LEAD, ST07-PROGRAMME, ST21-PRODUCT
- **Lifecycle uses:** P00 primary; P01 primary; P11 downstream-use
- **Document inputs:** D01 Country Programme Strategy / Country Programme Record; D30 Grant Modality / SGP 2.0 Special Initiative Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D01 Country Programme Strategy / Country Programme Record; D02 Call for Proposals Design Package; D03 Applicant Guidance and Template Pack; D27 Country Programme Results Report; D30 Grant Modality / SGP 2.0 Special Initiative Record
- **Document semantics:** D01 input+output/governing-source+updated-living-record strategy/living-record Internal/after-clearance same-phase; D30 input+output/governing-source+created-record modality-record/configuration Internal/after-clearance cross-cutting; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting; D02 output/created-record configuration/configuration Internal/after-clearance same-phase; D03 output/created-record guidance-template/configuration Public/public-by-design same-phase; D27 output/published-output portfolio-report/snapshot Internal/after-clearance same-phase
- **Record inputs:** Versioned policy, mapping and reference configuration; Effective person, appointment, delegation and committee authority; Published human transition decision
- **Record outputs:** Country programme and call configuration; Versioned call
- **Evidence gate:** Effective country, phase, UNDP authority, approved D01 strategy, templates and assurance must resolve before calls open.
- **Authority boundary:** Strategy preparation, independent approval, UNDP assurance and global configuration remain separate.
- **Terminal result:** Current and ready for configured calls
- **Executable evidence:** domain: tests/operational-domain.test.ts; browser: tests/e2e/operational-expansion.spec.ts; browser: tests/e2e/operational-master-data-tabs.spec.ts; browser: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-012 — Correct protected data and reconcile downstream impact

- **Workflow metadata:** governance; scope record/grant/country-programme/platform; request; ad-hoc; four-eyes; Confidential
- **Child metadata:** subprocesses WF-012-REQUEST, WF-012-APPROVE, WF-012-APPLY, WF-012-RECONCILE; phases P08-CORRECT; documents D20-ACTION; stakeholder roles none (atomic)
- **Lifecycle uses:** P04 cross-cutting-control; P08 cross-cutting-control; P09 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** D20 Field Monitoring and Corrective Action Record
- **Document outputs:** No new D-coded document
- **Document semantics:** D20 input/evidence-source corrective-action/living-record Restricted/after-clearance same-phase
- **Record inputs:** Versioned QA issue/resolution/waiver; Effective person, appointment, delegation and committee authority
- **Record outputs:** Authorized correction and impact manifest; Append-only audit evidence
- **Evidence gate:** Target version, permitted field policy, immutable evidence, required approvals and complete impact manifest must resolve.
- **Authority boundary:** Requester, approver(s) and applying operator are separately attributable; frozen history is superseded, never rewritten.
- **Terminal result:** Recalculated and reconciled
- **Executable evidence:** domain: tests/operational-domain.test.ts; browser: tests/e2e/cpmt-operational-tabs.spec.ts; browser: tests/e2e/operational-ui-completion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-013 — Assure and activate an agreement

- **Workflow metadata:** assurance; scope grant/country-programme; event; per-version; four-eyes; Confidential
- **Child metadata:** subprocesses WF-013-ASSURE, WF-013-SIGN; phases P06-VERIFY, P06-CONTRACT, P07-SIGN; documents D16-DECISION, D17-SIGN, D17-CONDITION; stakeholder roles ST07-PROGRAMME, ST09-ORG, ST09-UNDP, ST09-DELEGATE
- **Lifecycle uses:** P06 primary; P07 primary
- **Document inputs:** D16 NSC / Country Governance Decision Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D17 MOA / Grant Agreement Package
- **Document semantics:** D16 input/decision-source governance-decision/immutable-record Restricted/after-clearance prior-phase-source; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting; D17 output/frozen-output legal-instrument/immutable-record Confidential/metadata-only same-phase
- **Record inputs:** Attested committee decision; Provenance-linked grant; Effective person, appointment, delegation and committee authority
- **Record outputs:** Assured agreement
- **Evidence gate:** Attested decision, approved amount, agreement version, all required signatures and assurance conditions must match.
- **Authority boundary:** Agreement assurance cannot change the NSC outcome or approved baseline.
- **Terminal result:** Activated
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/decision-grant-lifecycle-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Approved e-signature service.

### WF-014 — Reconcile grant finance

- **Workflow metadata:** assurance; scope grant/global; source-import; recurring; preparer-approver; Confidential
- **Child metadata:** subprocesses WF-014-IMPORT, WF-014-RECONCILE, WF-014-SIGNOFF; phases P07-DISBURSE, P08-TRANCHE, P09-FINANCE; documents D18-PAYMENT, D18-RECONCILE, D21-ACTUAL; stakeholder roles ST07-FINANCE, ST12-FINADMIN
- **Lifecycle uses:** P07 primary; P08 primary; P09 primary; P11 downstream-use
- **Document inputs:** D18 First Disbursement and Tranche Release Record; D19 Progress Report Package; D21 Co-financing Evidence and Actuals Record; D23 Final Results / Indicator Verification Table
- **Document outputs:** No new D-coded document
- **Document semantics:** D18 input/evidence-source financial-event/event-ledger Confidential/aggregate-only same-phase; D19 input/evidence-source periodic-report/versioned-package Restricted/after-clearance same-phase; D21 input/evidence-source financial-evidence/event-ledger Restricted/aggregate-only same-phase; D23 input/evidence-source verified-dataset/snapshot Internal/aggregate-only same-phase
- **Record inputs:** Provenance-linked grant; Reconciled authoritative import; Approved allocation/recoding event; Authorized correction and impact manifest
- **Record outputs:** Reconciled grant finance
- **Evidence gate:** Stable source identities, project matching, currency/date basis, dispositions and control totals must reconcile.
- **Authority boundary:** Source ingestion, matching approval and reconciliation sign-off are separately attributable.
- **Terminal result:** Reconciled
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Authoritative UNDP finance feed; Approved reconciliation tolerances.

### WF-015 — Resolve safeguards and risk conditions

- **Workflow metadata:** assurance; scope record/grant/country-programme; event; recurring; four-eyes; Confidential
- **Child metadata:** subprocesses WF-015-SCREEN, WF-015-CONDITION, WF-015-INCIDENT; phases P06-SAFE; documents D13-SCREEN, D13-CONDITION, D13-INCIDENT; stakeholder roles ST07-SAFE
- **Lifecycle uses:** P06 primary; P08 primary; P03 prerequisite
- **Document inputs:** D06 Community Consultation and Consent Record — Design; D09 NC Concept Paper Screening Record; D13 Safeguards Review / SES Screening Record; D20 Field Monitoring and Corrective Action Record
- **Document outputs:** D13 Safeguards Review / SES Screening Record; D20 Field Monitoring and Corrective Action Record
- **Document semantics:** D06 input/evidence-source consent-evidence/versioned-package Confidential/restricted-only same-phase; D09 input/decision-source screening-decision/immutable-record Restricted/restricted-only prior-phase-source; D13 input+output/evidence-source+updated-living-record assurance-record/living-record Confidential/after-clearance same-phase; D20 input+output/evidence-source+updated-living-record corrective-action/living-record Restricted/after-clearance same-phase
- **Record inputs:** Frozen grant application; Provenance-linked grant; Attested monitoring visit
- **Record outputs:** Safeguards/risk case
- **Evidence gate:** Screening, condition ownership, consent-governed evidence and independent closure confirmation must resolve.
- **Authority boundary:** The condition owner cannot close their own unresolved safeguard without assurance.
- **Terminal result:** Closed
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-016 — Validate and acknowledge a UNDP data exchange

- **Workflow metadata:** assurance; scope global; source-import; recurring; preparer-approver; Confidential
- **Child metadata:** subprocesses WF-016-VALIDATE, WF-016-ACK; phases none (atomic); documents none (atomic); stakeholder roles ST07-PROGRAMME, ST07-FINANCE, ST12-INTEGRATE
- **Lifecycle uses:** P07 primary; P11 primary
- **Document inputs:** Structured records only
- **Document outputs:** No new D-coded document
- **Document semantics:** Structured records only
- **Record inputs:** Immutable UNDP source file or payload; Versioned source schema and mapping contract
- **Record outputs:** Acknowledged UNDP data exchange; Immutable financial source snapshot and query manifest
- **Evidence gate:** Source identity, checksum, schema result, completeness, exceptions and acknowledgement must all be recorded.
- **Authority boundary:** Technical validation cannot substitute for UNDP source acknowledgement or finance reconciliation.
- **Terminal result:** Acknowledged
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Approved source-system connection and service identity.

### WF-017 — Register, assess and maintain a grantee organization

- **Workflow metadata:** master-data; scope record/country-programme; user; per-version; four-eyes; Confidential
- **Child metadata:** subprocesses WF-017-IDENTITY, WF-017-ELIG, WF-017-MERGE; phases P02-ORG, P02-ELIG; documents D04-IDENTITY, D04-ELIG, D04-BANK; stakeholder roles ST03-NC
- **Lifecycle uses:** P02 primary
- **Document inputs:** D04 Project Proponent / Grantee Partner Profile
- **Document outputs:** D04 Project Proponent / Grantee Partner Profile
- **Document semantics:** D04 input+output/governing-source+updated-living-record master-record/living-record Confidential/metadata-only same-phase
- **Record inputs:** Versioned policy, mapping and reference configuration; Authorized correction and impact manifest
- **Record outputs:** Canonical organization/grantee
- **Evidence gate:** Legal identity, registration evidence, scoped eligibility version and duplicate disposition must resolve.
- **Authority boundary:** Matching suggests candidates only; a distinct administrator confirms merge and rollback evidence.
- **Terminal result:** Canonical active or historically resolved organization record
- **Executable evidence:** domain: tests/operational-domain.test.ts; browser: tests/e2e/operational-expansion.spec.ts; browser: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; production depends on Business-owner decision on authoritative organization registry.

### WF-018 — Govern people, appointments and committees

- **Workflow metadata:** master-data; scope record/country-programme/regional/global; user; recurring; four-eyes; Confidential
- **Child metadata:** subprocesses WF-018-APPOINT, WF-018-DELEGATE, WF-018-COMMITTEE, WF-018-CONFLICT; phases P00-GOV; documents D31-PERSON, D31-APPOINT, D31-DELEGATE, D31-COMMITTEE, D31-MEMBER, D31-CONFLICT, D31-RECUSE, D31-ASSIGN; stakeholder roles ST03-NC, ST05-CHAIR, ST05-SECRETARY, ST21-IAM
- **Lifecycle uses:** P00 primary; P05 primary
- **Document inputs:** D31 Responsible Person / Role Assignment Record
- **Document outputs:** D31 Responsible Person / Role Assignment Record
- **Document semantics:** D31 input+output/governing-source+updated-living-record authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Canonical organization/grantee; Versioned policy, mapping and reference configuration
- **Record outputs:** Effective person, appointment, delegation and committee authority
- **Evidence gate:** Person identity, appointment evidence, effective dates, authority, membership, conflict and quorum records must resolve.
- **Authority boundary:** People, user accounts, appointments, delegations and committee membership remain separate versioned concepts.
- **Terminal result:** Effective authority and committee roster available for governed decisions
- **Executable evidence:** domain: tests/operational-domain.test.ts; browser: tests/e2e/operational-expansion.spec.ts; browser: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; production depends on Enterprise identity and access recertification integration.

### WF-019 — Configure, activate and amend a reporting cycle

- **Workflow metadata:** administrative; scope country-programme/regional/global/platform; scheduled; recurring; four-eyes; Internal
- **Child metadata:** subprocesses WF-019-CONFIG, WF-019-APPROVE, WF-019-ACTIVATE, WF-019-AMEND; phases none (atomic); documents D31-APPOINT, D31-ASSIGN; stakeholder roles ST21-META, ST03-NC, ST11-QA
- **Lifecycle uses:** P11 primary
- **Document inputs:** D27 Country Programme Results Report; D28 AMR / PIR Country Reporting Submission; D31 Responsible Person / Role Assignment Record
- **Document outputs:** No new D-coded document
- **Document semantics:** D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D28 input/evidence-source statutory-report/snapshot Internal/after-clearance same-phase; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Country programme and call configuration; Versioned policy, mapping and reference configuration; Effective person, appointment, delegation and committee authority
- **Record outputs:** Active reporting-cycle configuration
- **Evidence gate:** Calendar, scope, templates, indicators, validation rules, assignments, impact preview and two-person approval must resolve.
- **Authority boundary:** The configuration author cannot be the sole approver of a material activation or amendment.
- **Terminal result:** Closed cycle or approved superseding amendment
- **Executable evidence:** domain: tests/operational-domain.test.ts; browser: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; production depends on Institutional notification delivery; Business-owner approval of reporting calendar and templates.

### WF-020 — Open and resolve an account-scoped support case

- **Workflow metadata:** administrative; scope account/record; request; ad-hoc; single-owner; Restricted
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles none (atomic)
- **Lifecycle uses:** P00 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** Structured records only
- **Document outputs:** No new D-coded document
- **Document semantics:** Structured records only
- **Record inputs:** Effective person, appointment, delegation and committee authority
- **Record outputs:** Resolved account-scoped support case
- **Evidence gate:** Category, subject, description, account scope, status history and resolution note must persist.
- **Authority boundary:** Support ownership does not grant access to unrelated business records.
- **Terminal result:** Resolved
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/principal-journeys.spec.ts
- **Assessment:** Complete locally; production depends on Institutional service-desk and notification integration.

### WF-021 — Complete role-aware learning

- **Workflow metadata:** administrative; scope account/platform; user; recurring; single-owner; Internal
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles none (atomic)
- **Lifecycle uses:** P00 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** D25 Knowledge Product / KM Product Package
- **Document outputs:** No new D-coded document
- **Document semantics:** D25 input/evidence-source knowledge-product/versioned-package Public/after-clearance cross-phase-reference
- **Record inputs:** Effective person, appointment, delegation and committee authority; Role-aware course catalogue
- **Record outputs:** Role-aware learning completion
- **Evidence gate:** Every recorded course and lesson must belong to the active role catalogue and current content version.
- **Authority boundary:** Learning completion never grants business authority or broader record scope.
- **Terminal result:** All selected course lessons complete
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-022 — Save work and retain assistant history

- **Workflow metadata:** administrative; scope account/record; user; recurring; single-owner; Restricted
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles none (atomic)
- **Lifecycle uses:** P00 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** D25 Knowledge Product / KM Product Package
- **Document outputs:** No new D-coded document
- **Document semantics:** D25 input/evidence-source knowledge-product/versioned-package Public/after-clearance cross-phase-reference
- **Record inputs:** Effective person, appointment, delegation and committee authority; Assignment-scoped workspace record
- **Record outputs:** Saved items and scoped assistant history
- **Evidence gate:** Saved IDs must resolve in current scope and assistant history must retain role/assignment isolation.
- **Authority boundary:** Saving a link or conversation never bypasses current access checks.
- **Terminal result:** Saved collection and scoped conversation restored
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/principal-journeys.spec.ts
- **Assessment:** Complete locally; only the common production boundary remains.

### WF-023 — Save preferences and export lifecycle evidence

- **Workflow metadata:** administrative; scope account/platform; user; ad-hoc; scope-and-policy; Confidential
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles ST21-OPERATOR
- **Lifecycle uses:** P00 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** Structured records only
- **Document outputs:** No new D-coded document
- **Document semantics:** Structured records only
- **Record inputs:** Effective person, appointment, delegation and committee authority; Assignment-scoped workspace record
- **Record outputs:** Read-only role-scoped lifecycle evidence export; Append-only audit evidence
- **Evidence gate:** Schema version, embedded evidence bytes and assignment scope must reconcile.
- **Authority boundary:** The export cannot be imported to replace records, stages, frozen versions or audit history.
- **Terminal result:** Preferences retained and read-only lifecycle evidence exported
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; browser: tests/e2e/principal-journeys.spec.ts; api: server/smoke.ts
- **Assessment:** Complete locally; production depends on Encrypted production backup custody and tested disaster recovery.

### WF-024 — Inspect platform health and route governed administration

- **Workflow metadata:** administrative; scope global/platform; user; recurring; scope-and-policy; Confidential
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles ST21-OPERATOR, ST17-AUDITOR
- **Lifecycle uses:** P00 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** D31 Responsible Person / Role Assignment Record
- **Document outputs:** No new D-coded document
- **Document semantics:** D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Effective person, appointment, delegation and committee authority
- **Record outputs:** Append-only audit evidence
- **Evidence gate:** Live counts and diagnostics must reconcile to current records, and displayed audit events must come from retained backend or domain actions.
- **Authority boundary:** Platform administration is read-oriented and routes changes to their owning workflow; it neither replaces programme authority nor creates a parallel approval state.
- **Terminal result:** Current platform status reviewed and any required change routed to its governed owner
- **Executable evidence:** domain: tests/end-to-end-workflows.test.ts; api: server/smoke.ts; browser: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; production depends on Enterprise identity/MFA; Immutable external audit retention and security monitoring.

### WF-025 — Run the complete grant lifecycle golden path

- **Workflow metadata:** composite; scope record/grant/country-programme/regional/global/platform; system; composite; multi-stage-approval; Mixed
- **Child metadata:** subprocesses none (atomic); phases none (atomic); documents none (atomic); stakeholder roles ST21-PRODUCT
- **Lifecycle uses:** P00 primary; P01 primary; P02 primary; P03 primary; P04 primary; P05 primary; P06 primary; P07 primary; P08 primary; P09 primary; P10 primary; P11 primary
- **Document inputs:** D01 Country Programme Strategy / Country Programme Record; D02 Call for Proposals Design Package; D03 Applicant Guidance and Template Pack; D04 Project Proponent / Grantee Partner Profile; D05 Concept Paper Package; D06 Community Consultation and Consent Record — Design; D07 Community Feedback and Beneficiary Evidence Record — Implementation; D08 Site and Baseline Assessment; D09 NC Concept Paper Screening Record; D10 Planning Grant Application and Support Record; D11 Full Project Proposal Package; D12 Workplan, Results Framework and M&E Plan; D13 Safeguards Review / SES Screening Record; D14 Gender, Inclusion and Stakeholder Analysis Record; D15 Technical Review / TAG Appraisal Record; D16 NSC / Country Governance Decision Record; D17 MOA / Grant Agreement Package; D18 First Disbursement and Tranche Release Record; D19 Progress Report Package; D20 Field Monitoring and Corrective Action Record; D21 Co-financing Evidence and Actuals Record; D22 Final Technical and Financial Report Package; D23 Final Results / Indicator Verification Table; D24 Closure, Sustainability and Asset Record; D25 Knowledge Product / KM Product Package; D26 Policy Uptake and Replication Evidence Record; D27 Country Programme Results Report; D28 AMR / PIR Country Reporting Submission; D29 Evaluation and Audit Evidence Package; D30 Grant Modality / SGP 2.0 Special Initiative Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D28 AMR / PIR Country Reporting Submission; D29 Evaluation and Audit Evidence Package
- **Document semantics:** D01 input/governing-source strategy/living-record Internal/after-clearance same-phase; D02 input/governing-source configuration/configuration Internal/after-clearance same-phase; D03 input/governing-source guidance-template/configuration Public/public-by-design same-phase; D04 input/governing-source master-record/living-record Confidential/metadata-only same-phase; D05 input/evidence-source submission-package/versioned-package Restricted/after-clearance same-phase; D06 input/evidence-source consent-evidence/versioned-package Confidential/restricted-only same-phase; D07 input/evidence-source monitoring-evidence/versioned-package Confidential/after-clearance same-phase; D08 input/evidence-source assessment/living-record Restricted/after-clearance same-phase; D09 input/decision-source screening-decision/immutable-record Restricted/restricted-only same-phase; D10 input/evidence-source support-case/versioned-package Internal/internal-only same-phase; D11 input/evidence-source design-package/versioned-package Restricted/after-clearance same-phase; D12 input/evidence-source living-plan/living-record Internal/internal-only same-phase; D13 input/evidence-source assurance-record/living-record Confidential/after-clearance same-phase; D14 input/evidence-source analysis-record/living-record Restricted/after-clearance same-phase; D15 input/decision-source review-record/immutable-record Restricted/restricted-only same-phase; D16 input/decision-source governance-decision/immutable-record Restricted/after-clearance same-phase; D17 input/decision-source legal-instrument/immutable-record Confidential/metadata-only same-phase; D18 input/evidence-source financial-event/event-ledger Confidential/aggregate-only same-phase; D19 input/evidence-source periodic-report/versioned-package Restricted/after-clearance same-phase; D20 input/evidence-source corrective-action/living-record Restricted/after-clearance same-phase; D21 input/evidence-source financial-evidence/event-ledger Restricted/aggregate-only same-phase; D22 input/evidence-source closure-package/versioned-package Confidential/after-clearance same-phase; D23 input/evidence-source verified-dataset/snapshot Internal/aggregate-only same-phase; D24 input/evidence-source asset-register/living-record Restricted/after-clearance same-phase; D25 input/evidence-source knowledge-product/versioned-package Public/after-clearance same-phase; D26 input/evidence-source uptake-evidence/living-record Internal/after-clearance same-phase; D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D28 input+output/evidence-source+published-output statutory-report/snapshot Internal/after-clearance same-phase; D29 input+output/evidence-source+created-record evaluation-audit-package/versioned-package Restricted/after-clearance same-phase; D30 input/governing-source modality-record/configuration Internal/after-clearance cross-cutting; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Country programme and call configuration; Canonical organization/grantee; Effective person, appointment, delegation and committee authority; Accepted intake; Frozen grant application; Locked independent review; Attested committee decision; Provenance-linked grant; Grant delivery ledgers and obligations; Country-validated result; Locked annual monitoring report; Published official reporting period; Governed knowledge record; Authorized analytical view/export; Authorized correction and impact manifest; Resolved account-scoped support case; Role-aware learning completion; Saved items and scoped assistant history; Read-only role-scoped lifecycle evidence export
- **Record outputs:** Complete grant-lifecycle relationship graph; Reconciled DOCX/XLSX/PDF/JSON annual-report package; Scope, filter, source, rule and version lineage manifest
- **Evidence gate:** Every D01-D31 requirement, authority snapshot, frozen boundary, downstream relationship and reconciled output must remain traceable.
- **Authority boundary:** No actor may prepare, independently approve and publish the same protected decision alone.
- **Terminal result:** Closed grant represented in a locked, exportable annual report with complete provenance
- **Executable evidence:** contract: tests/operational-domain.test.ts; browser: tests/e2e/decision-grant-lifecycle-connected.spec.ts; browser: tests/e2e/monitoring-lifecycle-connected.spec.ts; browser: tests/e2e/amr-lifecycle-connected.spec.ts; api: tests/e2e/backend-connected.spec.ts
- **Assessment:** Complete locally; production depends on All production integrations and institutional sign-offs named by the component workflows.

### WF-026 — Approve an allocation and balanced recoding

- **Workflow metadata:** governance; scope country-programme/global; event; per-version; four-eyes; Confidential
- **Child metadata:** subprocesses WF-026-ALLOCATE, WF-026-RECODE, WF-026-REVERSE; phases none (atomic); documents none (atomic); stakeholder roles ST10-PORTFOLIO, ST12-FINADMIN
- **Lifecycle uses:** P06 primary; P07 primary; P01 prerequisite; P11 downstream-use
- **Document inputs:** D16 NSC / Country Governance Decision Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D18 First Disbursement and Tranche Release Record
- **Document semantics:** D16 input/decision-source governance-decision/immutable-record Restricted/after-clearance prior-phase-source; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting; D18 output/created-record financial-event/event-ledger Confidential/aggregate-only same-phase
- **Record inputs:** Country programme and call configuration; Versioned policy, mapping and reference configuration; Effective person, appointment, delegation and committee authority; Versioned QA issue/resolution/waiver
- **Record outputs:** Approved allocation/recoding event
- **Evidence gate:** Envelope classification, effective date, decision authority/evidence, no blocking QA and balanced debit/credit entries are required.
- **Authority boundary:** The submitter cannot approve their own allocation or recoding.
- **Terminal result:** Approved allocation event with balanced recoding evidence
- **Executable evidence:** domain: tests/gms-package-integration.test.ts; browser: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Authoritative allocation-source ownership and approved fund mappings.

### WF-027 — Import and reconcile authoritative financial data

- **Workflow metadata:** assurance; scope global; source-import; idempotent-replay; four-eyes; Confidential
- **Child metadata:** subprocesses WF-027-VALIDATE, WF-027-QUARANTINE, WF-027-APPLY, WF-027-RECONCILE; phases none (atomic); documents none (atomic); stakeholder roles ST12-FINADMIN, ST12-INTEGRATE
- **Lifecycle uses:** P07 primary; P08 primary; P09 primary; P11 downstream-use
- **Document inputs:** Structured records only
- **Document outputs:** No new D-coded document
- **Document semantics:** Structured records only
- **Record inputs:** Acknowledged UNDP data exchange; Immutable financial source snapshot and query manifest; Versioned source schema and mapping contract; Versioned policy, mapping and reference configuration; Versioned QA issue/resolution/waiver
- **Record outputs:** Reconciled authoritative import
- **Evidence gate:** Checksum, query manifest, stable source keys, row dispositions, amount identities, classifications and independent approval must all pass.
- **Authority boundary:** A service can validate rows but cannot provide the human apply or reconciliation decision.
- **Terminal result:** Reconciled authoritative import with complete row and amount controls
- **Executable evidence:** domain: tests/gms-package-integration.test.ts; browser: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Approved UNDP oneUNOPS feed; Managed service identity; Secure immutable source-file storage.

### WF-028 — Prepare and lock a country annual work plan

- **Workflow metadata:** governance; scope country-programme/global; scheduled; recurring; multi-stage-approval; Confidential
- **Child metadata:** subprocesses WF-028-PLAN, WF-028-REVIEW, WF-028-LOCK; phases none (atomic); documents none (atomic); stakeholder roles ST03-NC, ST10-PORTFOLIO, ST13-RMF, ST13-STEWARD, ST12-FINADMIN
- **Lifecycle uses:** P07 primary; P08 primary; P00 prerequisite; P11 downstream-use
- **Document inputs:** D12 Workplan, Results Framework and M&E Plan; D19 Progress Report Package; D21 Co-financing Evidence and Actuals Record; D27 Country Programme Results Report; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D12 Workplan, Results Framework and M&E Plan
- **Document semantics:** D12 input+output/evidence-source+updated-living-record living-plan/living-record Internal/internal-only same-phase; D19 input/evidence-source periodic-report/versioned-package Restricted/after-clearance same-phase; D21 input/evidence-source financial-evidence/event-ledger Restricted/aggregate-only same-phase; D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Country programme and call configuration; Active reporting-cycle configuration; Reconciled grant finance; Effective person, appointment, delegation and committee authority; Versioned policy, mapping and reference configuration; Versioned QA issue/resolution/waiver
- **Record outputs:** Locked annual work plan
- **Evidence gate:** All lines, categories, funding splits, prior/actual comparisons, explanations, eligibility and configured approvals must reconcile.
- **Authority boundary:** Country preparation, CPMT eligibility clearance and conditional GM approval remain separate.
- **Terminal result:** Locked annual work plan with reconciled comparison totals
- **Executable evidence:** domain: tests/gms-package-integration.test.ts; browser: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Budget-owner approval of cost categories, eligibility and GM route.

### WF-029 — Resolve or govern a data-quality issue

- **Workflow metadata:** assurance; scope record/grant/country-programme/global; event; recurring; four-eyes; Confidential
- **Child metadata:** subprocesses WF-029-REMEDIATE, WF-029-VERIFY, WF-029-WAIVE; phases P08-CORRECT, P11-QA; documents D20-ACTION, D20-VERIFY; stakeholder roles ST10-PORTFOLIO, ST11-QA
- **Lifecycle uses:** P02 cross-cutting-control; P04 cross-cutting-control; P08 cross-cutting-control; P09 cross-cutting-control; P11 cross-cutting-control
- **Document inputs:** D20 Field Monitoring and Corrective Action Record; D29 Evaluation and Audit Evidence Package
- **Document outputs:** No new D-coded document
- **Document semantics:** D20 input/evidence-source corrective-action/living-record Restricted/after-clearance same-phase; D29 input/evidence-source evaluation-audit-package/versioned-package Restricted/after-clearance same-phase
- **Record inputs:** Versioned policy, mapping and reference configuration; Assignment-scoped workspace record; Authorized correction and impact manifest
- **Record outputs:** Versioned QA issue/resolution/waiver
- **Evidence gate:** Rule/version, reproducible finding, owner, due date, resolution evidence and independent verification or complete waiver must persist.
- **Authority boundary:** Issue owner cannot self-verify; waivers require separate authority, reason and expiry/review date.
- **Terminal result:** Closed verified issue or governed time-bound waiver
- **Executable evidence:** domain: tests/gms-package-integration.test.ts; browser: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Business-owner activation of rules, thresholds and waiver policy.

### WF-030 — Calculate and decide a programme transition assessment

- **Workflow metadata:** governance; scope country-programme/regional/global; scheduled; per-version; multi-stage-approval; Internal
- **Child metadata:** subprocesses WF-030-CALCULATE, WF-030-DECIDE, WF-030-PUBLISH; phases none (atomic); documents none (atomic); stakeholder roles ST10-REGIONAL, ST10-PORTFOLIO, ST13-RMF, ST13-STEWARD
- **Lifecycle uses:** P11 primary; P00 downstream-use
- **Document inputs:** D27 Country Programme Results Report; D29 Evaluation and Audit Evidence Package; D30 Grant Modality / SGP 2.0 Special Initiative Record; D31 Responsible Person / Role Assignment Record
- **Document outputs:** D30 Grant Modality / SGP 2.0 Special Initiative Record
- **Document semantics:** D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D29 input/evidence-source evaluation-audit-package/versioned-package Restricted/after-clearance same-phase; D30 input+output/governing-source+created-record modality-record/configuration Internal/after-clearance cross-cutting; D31 input/governing-source authority-record/register Confidential/restricted-only cross-cutting
- **Record inputs:** Country programme and call configuration; Reconciled grant finance; Published official reporting period; Effective person, appointment, delegation and committee authority; Versioned policy, mapping and reference configuration; Versioned QA issue/resolution/waiver
- **Record outputs:** Published human transition decision
- **Evidence gate:** Rule version, all component values, source snapshots, freshness, review, final decision and override fields must resolve.
- **Authority boundary:** The calculation cannot make or publish the human decision automatically.
- **Terminal result:** Published transition assessment with human decision and reproducible score
- **Executable evidence:** domain: tests/gms-package-integration.test.ts; browser: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Transition-owner approval of score bands, dates and decision authority.

### WF-031 — Publish an official reporting period and projection

- **Workflow metadata:** reporting; scope regional/global; scheduled; recurring; multi-stage-approval; Internal
- **Child metadata:** subprocesses WF-031-REPORT, WF-031-PROJECT; phases P11-LOCK, P11-AGGREGATE, P11-EVAL; documents D29-EVAL, D29-AUDIT, D29-RESPONSE; stakeholder roles ST11-QA, ST11-REPORT, ST11-PUBLISH, ST12-FINADMIN
- **Lifecycle uses:** P11 primary
- **Document inputs:** D27 Country Programme Results Report; D28 AMR / PIR Country Reporting Submission; D29 Evaluation and Audit Evidence Package; D30 Grant Modality / SGP 2.0 Special Initiative Record
- **Document outputs:** D28 AMR / PIR Country Reporting Submission
- **Document semantics:** D27 input/evidence-source portfolio-report/snapshot Internal/after-clearance same-phase; D28 input+output/evidence-source+published-output statutory-report/snapshot Internal/after-clearance same-phase; D29 input/evidence-source evaluation-audit-package/versioned-package Restricted/after-clearance same-phase; D30 input/governing-source modality-record/configuration Internal/after-clearance cross-cutting
- **Record inputs:** Active reporting-cycle configuration; Locked annual monitoring report; Reconciled authoritative import; Reconciled grant finance; Approved allocation/recoding event; Versioned QA issue/resolution/waiver; Published human transition decision; Versioned policy, mapping and reference configuration
- **Record outputs:** Published official reporting period; Scope, filter, source, rule and version lineage manifest
- **Evidence gate:** Period dates, source snapshots, definitions, QA dispositions, reconciliation, projection approval, scope and lineage manifest must reconcile.
- **Authority boundary:** The reporting preparer cannot alone freeze and publish an official period.
- **Terminal result:** Published official period with approved projection and lineage-complete export
- **Executable evidence:** domain: tests/gms-package-integration.test.ts; browser: tests/e2e/backend-connected.spec.ts; browser: tests/e2e/operational-expansion.spec.ts
- **Assessment:** Complete locally; production depends on Reporting-owner sign-off; Production-scale XLSX/PDF generation and distribution; Authoritative source connections.

## Source evidence

- Grant-lifecycle business semantics and phase/document/stakeholder matrices: `/Users/ben/Downloads/SGP Grant Lifecycle Metadata.xlsx`.
- Operational lifecycle D01-D31 and ST01-ST21 mappings: `docs/operational-workspace-traceability.json`.
- Spreadsheet-derived GMS requirements, roles, workflow states and source files: `SGP_UNDP_Integrated_GMS_Build_Package/`.
- Executable journey definitions and evidence: `src/workspace/endToEndWorkflows.ts` and the test files named above.
