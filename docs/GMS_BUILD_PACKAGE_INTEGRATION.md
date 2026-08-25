# Integrated GMS build-package crosswalk

Generated 2026-08-23T04:05:38.095Z from package 1.1.0. All 95 catalogue requirements are accounted for individually.

## Architecture decision

Adopt package requirements and controls as a bounded operational GMS domain inside the existing platform; do not adopt its replacement monorepo, duplicate identity model, parallel shell or production topology blindly.

The package is used as requirements evidence. Its source contracts, control totals, workflow states, QA concepts and synthetic fixtures are adopted where they strengthen the current product. Existing grant, grantee, people, programme, document, correction, AMR, identity, role/scope, audit and administration capabilities remain canonical. The package's alternate repository layout, duplicate application shell, duplicate identity model, PostgreSQL schema and proposed deployment topology are not copied into the local product.

## Result

- 77 requirements are verified in the local reference implementation.
- 8 requirements are implemented as governed/versioned controls but require the named business owner to activate final thresholds or mappings.
- 10 requirements depend on enterprise or production infrastructure and remain promotion gates rather than simulated production completion.
- All 95 package UAT rows are reconciled in a separate local overlay: 77 local automated passes, 8 local passes awaiting owner configuration, and 10 external production gates.
- Six integrated workspace families were added: allocations, financial imports/source health, COB/AWP, QA, transition assessments, and official reporting/projections.
- The complete system catalogue contains 31 end-to-end workflows and maps all 68 focused signed-in routes.
- The package workflows are linked to the existing lifecycle through the validated D01-D31 document, ST01-ST21 stakeholder/RACI and cross-workflow handoff register in `WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md`; every linked WF code also resolves to coded subprocess, phase-activity, document-component and stakeholder-role children.

## Module fit

| Package module | Requirements | Product decision | Current product area |
| --- | ---: | --- | --- |
| Common | 8 | Refine existing | Shared record envelope; operational search and saved views; lineage exports |
| Projects | 10 | Keep existing | Grant application and project workspaces; organization directory; documents; corrections |
| Allocations | 6 | Added bounded domain | Allocations and Recodings workspace |
| Financials | 13 | Refine existing | Import Center and Source Health; transaction explorer; existing finance workspace |
| QA | 8 | Added bounded domain | QA Inbox; corrections |
| COB/AWP | 9 | Added bounded domain | COB and Annual Work Plans workspace |
| Transition | 5 | Added bounded domain | Transition Assessments workspace |
| Reporting | 6 | Refine existing | Official Reporting and Projections; AMR; portfolio analytics |
| Integration | 8 | Added bounded domain | Import Center and Source Health; temporary backend |
| API | 6 | Refine existing | temporary backend API; KLP publication boundary |
| Security | 6 | Refine existing | identity and assignment scope; access and audit; document control |
| Non-functional | 10 | Refine existing | responsive application shell; localization; health and recovery; production gates |

## Requirement-by-requirement traceability

| Requirement | Module | Capability | Disposition | Local status | Workflow evidence |
| --- | --- | --- | --- | --- | --- |
| FR-COM-001 | Common | Canonical identifiers | Refine existing | Verified locally | WF-025 |
| FR-COM-002 | Common | Revision history | Refine existing | Verified locally | WF-025 |
| FR-COM-003 | Common | Source lineage | Refine existing | Verified locally | WF-025 |
| FR-COM-004 | Common | Global search | Refine existing | Verified locally | WF-025 |
| FR-COM-005 | Common | Saved views | Refine existing | Verified locally | WF-025 |
| FR-COM-006 | Common | Data freshness | Refine existing | Verified locally | WF-025 |
| FR-COM-007 | Common | Explicit unknowns | Refine existing | Verified locally | WF-025 |
| FR-COM-008 | Common | Export lineage | Refine existing | Verified locally | WF-025 |
| FR-PRJ-001 | Projects | Project register | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-002 | Projects | Guided project form | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-003 | Projects | Operational status | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-004 | Projects | Status history | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-005 | Projects | Multiple focal areas | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-006 | Projects | Co-financing | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-007 | Projects | Grantee registry | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-008 | Projects | Project documents | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-009 | Projects | Amendments | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-PRJ-010 | Projects | Bulk migration review | Keep existing | Verified locally | WF-002, WF-005, WF-017 |
| FR-ALL-001 | Allocations | Allocation events | Added bounded domain | Verified locally | WF-026 |
| FR-ALL-002 | Allocations | Allocation approval | Added bounded domain | Verified locally | WF-026 |
| FR-ALL-003 | Allocations | Decision evidence | Added bounded domain | Verified locally | WF-026 |
| FR-ALL-004 | Allocations | Envelope classification | Added bounded domain | Verified locally | WF-026 |
| FR-ALL-005 | Allocations | Unallocated envelopes | Added bounded domain | Verified locally | WF-026 |
| FR-ALL-006 | Allocations | Balanced recoding | Added bounded domain | Verified locally | WF-026 |
| FR-FIN-001 | Financials | Source ingestion | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-002 | Financials | Transaction history | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-003 | Financials | PO line history | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-004 | Financials | Deterministic matching | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-005 | Financials | Unmatched queue | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-006 | Financials | Control totals | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-007 | Financials | Period publication | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-008 | Financials | Drill-down | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-009 | Financials | Tolerance configuration | Refine existing | Verified; owner configuration required | WF-014, WF-027 |
| FR-FIN-010 | Financials | Stable ledger identity | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-011 | Financials | Delivery and fee classification | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-012 | Financials | Currency and posting date | Refine existing | Verified locally | WF-014, WF-027 |
| FR-FIN-013 | Financials | Duplicate and scope review | Refine existing | Verified locally | WF-014, WF-027 |
| FR-QA-001 | QA | Rule versioning | Added bounded domain | Verified; owner configuration required | WF-012, WF-029 |
| FR-QA-002 | QA | Evaluation events | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-QA-003 | QA | Issue workflow | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-QA-004 | QA | Blocking controls | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-QA-005 | QA | Waivers | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-QA-006 | QA | Assignment and aging | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-QA-007 | QA | Impact preview | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-QA-008 | QA | Quarantine | Added bounded domain | Verified locally | WF-012, WF-029 |
| FR-BUD-001 | COB/AWP | Budget cycles | Added bounded domain | Verified locally | WF-028 |
| FR-BUD-002 | COB/AWP | Reusable budget form | Added bounded domain | Verified locally | WF-028 |
| FR-BUD-003 | COB/AWP | Cost categories | Added bounded domain | Verified; owner configuration required | WF-028 |
| FR-BUD-004 | COB/AWP | Funding split | Added bounded domain | Verified locally | WF-028 |
| FR-BUD-005 | COB/AWP | Prior comparison | Added bounded domain | Verified locally | WF-028 |
| FR-BUD-006 | COB/AWP | Eligibility decision | Added bounded domain | Verified; owner configuration required | WF-028 |
| FR-BUD-007 | COB/AWP | Management approval | Added bounded domain | Verified; owner configuration required | WF-028 |
| FR-BUD-008 | COB/AWP | Close-down plans | Added bounded domain | Verified locally | WF-028 |
| FR-BUD-009 | COB/AWP | Budget actuals | Added bounded domain | Verified locally | WF-028 |
| FR-TRN-001 | Transition | Versioned scoring | Added bounded domain | Verified; owner configuration required | WF-030 |
| FR-TRN-002 | Transition | Input snapshot | Added bounded domain | Verified locally | WF-030 |
| FR-TRN-003 | Transition | Missing-data handling | Added bounded domain | Verified locally | WF-030 |
| FR-TRN-004 | Transition | Human decision | Added bounded domain | Verified locally | WF-030 |
| FR-TRN-005 | Transition | Override governance | Added bounded domain | Verified locally | WF-030 |
| FR-RPT-001 | Reporting | Governed metrics | Refine existing | Verified; owner configuration required | WF-008, WF-010, WF-031 |
| FR-RPT-002 | Reporting | Portfolio filters | Refine existing | Verified locally | WF-008, WF-010, WF-031 |
| FR-RPT-003 | Reporting | Official periods | Refine existing | Verified locally | WF-008, WF-010, WF-031 |
| FR-RPT-004 | Reporting | Board report | Refine existing | Verified locally | WF-008, WF-010, WF-031 |
| FR-RPT-005 | Reporting | Projection scenarios | Refine existing | Verified locally | WF-008, WF-010, WF-031 |
| FR-RPT-006 | Reporting | Data download | Refine existing | Verified locally | WF-008, WF-010, WF-031 |
| FR-INT-001 | Integration | Raw snapshots | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-INT-002 | Integration | Schema contracts | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-INT-003 | Integration | Atomic apply | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-INT-004 | Integration | Completeness controls | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-INT-005 | Integration | Idempotency | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-INT-006 | Integration | Mapping administration | Added bounded domain | Verified; owner configuration required | WF-016, WF-027 |
| FR-INT-007 | Integration | Source alerts | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-INT-008 | Integration | Query manifest | Added bounded domain | Verified locally | WF-016, WF-027 |
| FR-API-001 | API | Versioned REST API | Refine existing | Verified locally | WF-024, WF-031 |
| FR-API-002 | API | Pagination and filtering | Refine existing | Verified locally | WF-024, WF-031 |
| FR-API-003 | API | Concurrency control | Refine existing | Verified locally | WF-024, WF-031 |
| FR-API-004 | API | Idempotent commands | Refine existing | Verified locally | WF-024, WF-031 |
| FR-API-005 | API | Problem responses | Refine existing | Verified locally | WF-024, WF-031 |
| FR-API-006 | API | KLP publication | Refine existing | Verified locally | WF-024, WF-031 |
| FR-SEC-001 | Security | Entra authentication | Production integration gate | External production gate | WF-018, WF-024 |
| FR-SEC-002 | Security | Role and scope authorization | Refine existing | Verified locally | WF-018, WF-024 |
| FR-SEC-003 | Security | Service identities | Production integration gate | External production gate | WF-018, WF-024 |
| FR-SEC-004 | Security | Audit log | Refine existing | Verified locally | WF-018, WF-024 |
| FR-SEC-005 | Security | Document security | Production integration gate | External production gate | WF-018, WF-024 |
| FR-SEC-006 | Security | Access review | Refine existing | Verified locally | WF-018, WF-024 |
| NFR-001 | Non-functional | Availability | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-002 | Non-functional | Performance | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-003 | Non-functional | Capacity | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-004 | Non-functional | Accessibility | Refine existing | Verified locally | WF-023, WF-024 |
| NFR-005 | Non-functional | Responsive design | Refine existing | Verified locally | WF-023, WF-024 |
| NFR-006 | Non-functional | Observability | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-007 | Non-functional | Recovery | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-008 | Non-functional | Environments | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-009 | Non-functional | Deployment | Production integration gate | External production gate | WF-023, WF-024 |
| NFR-010 | Non-functional | Localization readiness | Refine existing | Verified locally | WF-023, WF-024 |

Detailed acceptance text, implementation files, routes and executable tests are retained in `gms-build-package-crosswalk.json`.

## Local acceptance overlay

The package source matrix remains untouched and correctly retains its original `NOT_RUN` and `TO_BE_ASSIGNED` values. `gms-local-acceptance-overlay.csv` reconciles each source UAT row to local automated evidence, owner-configuration work or an external production gate without rewriting source evidence or representing local automation as institutional UAT sign-off.

## Owner decisions retained as configuration gates

Package defaults are never silently promoted into policy. The following decisions remain explicit:

| Decision | Proposed owner | Package default | Required before |
| --- | --- | --- | --- |
| Planning-grant ceiling and exceptions | CPMT programme policy owner | USD 5,000 candidate; warning only | Rule activation |
| Strategic/regular threshold | CPMT programme policy owner | USD 50,000 legacy exact | Rule activation |
| Grant ceilings by phase/fund/type | CPMT and finance | USD 150,000 legacy baseline | Migration apply |
| Closure prerequisites | Programme operations and finance | Report accepted, final payment, no open PO, documents complete | Closure workflow |
| Financial reconciliation tolerance | Finance | Zero unless approved currency/rounding tolerance | Period publication |
| Co-financing outlier policy | Programme and finance | USD 500,000 candidate plus ratio check | Rule activation |
| Identifier grammar and aliases | CPMT data owner | Candidate tokens from legacy outputs | Migration standardization |
| Fund inclusion profiles | Report owners | Explicit per report; no hidden exclusions | Parallel run |
| Transition date bands | Transition decision owner | Legacy 2026 thresholds retained only as version 1 candidate | Assessment cycle |
| COB eligibility and approval route | Budget owner | Configurable by cycle | Budget cycle launch |
| Retention and publication classification | Legal/data protection/records management | Placeholders in security spec | Production readiness |
| Role and geographic scopes | Business owners and security | Matrix in catalogue | UAT access testing |
| Source-native expenditure distribution key | oneUNOPS/finance source owner | Required; no row ordinal or concatenated helper accepted | Contract approval |
| Delivery/fee/other/excluded mappings | Finance and reporting policy owners | Five governed expenditure types; Unknown blocks publication | Mapping activation |
| Currency and USD basis | Finance | ISO currency plus rate/date when non-USD; no filename inference | Contract approval |
| Trial-balance query manifest | oneUNOPS integration owner | Query/job ID, filters, schema, extraction time, rows, amount and date range | Production import |
| Exact-duplicate disposition | Finance and integration owners | Group, quarantine as Duplicate and investigate upstream; never silently drop | Production import |

## Verification boundary

Local evidence confirms typed domain validation, scope filtering, optimistic concurrency, separation of duties, idempotent transitions, complete row/amount reconciliation, terminal persistence, route coverage, browser-connected workflows and parsed JSON lineage exports. Production claims are intentionally limited: Entra ID, service identities, approved object storage and malware scanning, authoritative UNDP oneUNOPS and other approved UNDP source feeds, institutional notification services, performance/capacity/availability targets, production observability, disaster recovery, environment promotion and release automation still require their named external environments and owner sign-off.
