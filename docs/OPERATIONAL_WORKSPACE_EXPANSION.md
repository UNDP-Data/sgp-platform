# Operational workspace expansion

## Status and scope

This is the repository contract for phases 1–4 of the approved operational
workspace expansion specification. It implements the bounded local reference
for:

- grant application, review, decision, grant and delivery workspaces;
- AMR and annual reporting;
- administration and correction workflows;
- the Organization and Grantee Directory;
- People, Appointments and Committees;
- the canonical Country Programme Record; and
- Reporting-Cycle Administration.

The later operational-spreadsheet build package extends this same bounded
reference with allocations/recodings, immutable financial imports and source
health, COB/AWP, QA issues, transition assessments and official
reporting/projections. These are integrated through `src/gms/` and `/api/gms`;
they reuse the canonical project, programme, organization, people, document,
correction, AMR, role/scope and audit services rather than introducing a
parallel system. See [Integrated GMS build-package crosswalk](GMS_BUILD_PACKAGE_INTEGRATION.md).

The implementation is executable against the temporary Node/SQLite backend and
the labelled browser fallback. It is not production identity, authoritative
programme data, secure document custody, payment execution, or an approved
migration of legacy records.

Every signed-in operational and administrative surface displays its active
persistence mode: temporary backend, local browser fallback or unavailable.
The banner explicitly states that demonstrator actions do not change a
production UNDP or SGP record.

## Canonical domain and trust boundaries

`src/operations/operationalData.ts` defines stable, versioned, scoped records
for country programmes, organizations, people, appointments, committees,
memberships, reporting cycles, country reports, corrections, documents,
templates and document-to-record links. Every record carries stable identity,
code, version, timestamps, scope and source provenance.

Access is the intersection of role, active appointment/assignment, purpose,
country, programme and explicit record scope. Platform system operations do
not imply business-record access. Reviewer and committee visibility is purpose-bound.
Ordinal access level never widens record scope. Confidential document metadata
is excluded unless the assignment permits it.

The organization directory deliberately stores only bank-readiness status,
verifier, date and evidence reference. Account numbers, routing data and
credentials are rejected by both schema-facing APIs and fixtures.

## Implemented user surfaces

- `/workspace/proposals/:proposalId` keeps ten structured application content
  sections plus the History tab, controlled submission versions and frozen
  checksums.
- `/workspace/grants/:grantId` provides Summary, Agreement, Parties, Workplan,
  Tranches, Progress reports, Monitoring, Results, Risks and actions,
  Documents and History tabs.
- `/workspace/programmes/:programmeId` provides programme identity, strategy,
  readiness, governance, portfolio, reporting, documents, quality and history.
- `/workspace/organizations` and its detail route provide identity, aliases,
  eligibility versions, contacts, relationships, duplicate review, governed
  merge and evidence.
- `/workspace/people` and its detail route keep people separate from accounts
  and expose affiliations, appointments, authority and memberships.
- `/workspace/committees` and its detail route provide mandate, effective
  roster, term evidence, recusal and reproducible quorum.
- `/workspace/amr/:amrId` provides the eligible source basket, validation
  issues, deterministic aggregation, narratives, co-financing, examples,
  evidence, separate endorsement/validation, outputs and history.
- `/workspace/corrections/:correctionId` provides preserved before/proposed
  values, evidence, separation of duties, downstream impact, application,
  recalculation and source reconciliation.
- `/platform-admin/reporting-cycles/:cycleId` provides versioned scope,
  schedule, reminders, rules, templates, readiness, impact and state control.

Generic review, decision, monitoring and result records retain their own
identities and now show stable relationships, immutable source versions,
precise document-version links and audit history. The system does not introduce
a monolithic legacy Project wizard or a second workspace shell.

## State and authority controls

- Country reports move through Projects selected, Aggregated, Country
  endorsed, CPMT validated and Locked. The NC endorsement and CPMT validation
  retain the effective person/appointment, attestation or findings and exact
  snapshot. CPMT or platform administration locks. Locked snapshots generate a
  versioned DOCX/XLSX/PDF manifest with checksums and reconciliation totals.
- Reporting-cycle configuration is platform-admin-only. Opening resolves
  indicator, template and validation-rule versions and requires approvals from
  two distinct actors.
- Correction authorization and application require an independent CPMT or
  Platform Admin approver. A requester cannot authorize their own protected-field
  change. Application updates the expected target version in the same database
  transaction; original values, evidence, approval and applied target version
  remain in the correction record.
- Appointment approval/revocation is a Platform Admin action.
  Person, affiliation and historical action attribution are not rewritten.
- Organization matching only creates candidates. Platform administration must
  confirm a merge; the survivor keeps its ID and dependent affiliations and
  evidence links are repointed atomically with an audit manifest.
- Programme Assistant and National Coordinator assignments may prepare only
  delegated country-programme fields. CPMT publishes Approved/Superseded
  strategy versions and records UNDP assurance; Platform
  administration owns canonical corrections.
- High-risk project-status corrections require two distinct approvers and
  enqueue AMR, portfolio and export recalculation. One approval is retained but
  does not move the correction out of Evidence verified.
- Workflow and operational mutations use optimistic versions. Stale writes
  return conflict rather than silently overwriting newer work.

## Temporary backend API

The temporary backend exposes assignment-scoped list/detail/create/update
contracts under `/api/operations/*` and the bounded aliases documented in
`/api/openapi.json`. Principal families include:

- `/api/master-data/organizations`, `/people`, `/appointments`, `/committees`;
- organization eligibility and merge actions;
- appointment approve/revoke and committee membership actions;
- `/api/programmes` and strategy-version actions;
- `/api/reporting-cycles` and controlled transitions;
- `/api/country-reports`, idempotent snapshot, endorsement, validation, lock
  and reconciled output-manifest generation;
- `/api/corrections` and governed action transitions;
- `/api/documents`, immutable file-version metadata, templates and record links.

Mutations require a correlation ID or receive one, high-risk actions require a
reason, stale versions return HTTP 409, invalid required metadata returns 422,
out-of-scope records are indistinguishable from missing records, and system
audit events are not client-creatable.

Operational list endpoints accept `page`, `pageSize`/`limit`, `q`, `status`,
`countryCode`, `programmeId` and `agencyId`. Page size is capped at 100; list
projections omit document versions, eligibility/status histories, report
snapshots, outputs, events and other detail-only payloads. Workspace directories
and queues page at 25 rows. The temporary backend filters the canonical state
directly; it does not rebuild the same records into a second SQLite index layer.

## Persistence and migration readiness

Backend state is schema version 11. SQLite persists one versioned state envelope;
unchanged administration rows are derived from the committed catalogue and only
mutated status/history overrides are stored. Forward migration retains prior
workflow values, evidence metadata, assignments, links, frozen versions and
administration decisions while removing redundant mirror tables. Browser workflow
persistence is schema v2 and the local operational domain has an explicit
persisted schema and migration function. The separate Profile evidence export
is read-only and has no lifecycle-import path.

`scripts/operational-migration-dry-run.mjs` is a deterministic golden migration
rehearsal. It normalizes canonical IDs, preserves legacy aliases, classifies an
exact duplicate, resolves relationships, retains an unavailable-file exception,
blocks promotion, reconciles every source row and emits rollback IDs. The
committed result is `docs/operational-migration-dry-run.json`.

## Requirement and acceptance evidence

`docs/operational-workspace-traceability.json` is generated from the approved
specification source. It accounts for:

- 152 target requirements;
- 96 legacy requirements: 83 direct/cross-cutting, 3 dependency/interface and
  10 explicitly deferred;
- lifecycle phases P00–P11;
- document/record codes D01–D31; and
- stakeholder codes ST01–ST21.

Every target item names source, implementation components and acceptance-test
IDs. `npm run validate:operations` fails on missing totals, duplicate or orphan
IDs, absent implementation files, incomplete dispositions, nondeterministic
migration output or unreconciled source rows. Unit, backend smoke and browser
journey tests cover scope denial, stale writes, duplicate matching, effective
authority, quorum, programme readiness, deterministic AMR aggregation,
state-owner separation, correction separation of duties, document coverage,
route coverage and migration reconciliation.

The generated register currently reconciles all 152 target requirements as
implemented in the bounded local reference, with zero partial or unverified
items. `docs/operational-phase-completion-checklist.json` keeps code,
migrations, fixtures, tests, documentation, routes, role/navigation and
acceptance evidence together while separately naming production gates, owners,
reasons and follow-up actions.

## Production gates that remain

Production use still requires enterprise identity and MFA, authoritative source
ownership decisions, field-level policy, secure object storage and malware
scanning, e-signature and finance integrations where applicable, notification
delivery, immutable external audit retention, privacy/security assessment,
performance testing on representative volumes, business-owner migration
reconciliation and production operating ownership. These gates do not reduce
the implemented local contract; they prevent the demonstrator from implying
production authority.
