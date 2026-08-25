# SGP Platform — UNDP-Only KLP with Embedded Grant Management System

**Product and technical specification:** 1.1.0  
**Specification snapshot:** 2026-08-22  
**Target:** one UNDP-operated SGP platform in which knowledge/publication functions and the complete GMS
are a single product, identity boundary and data platform.

## 1. Executive decision

Replace the linked workbook estate with a transactional grant-management application. The SGP platform
becomes the only working interface; KLP is treated as UNDP-only and the GMS is embedded as authenticated
modules, not a separate site or a collection of linked sheets. PostgreSQL is the system of record,
a versioned REST API is the application boundary, workflow transitions control changes, and reports are
reproducible from immutable reporting periods and source snapshots.

The system must preserve every necessary workbook capability while removing spreadsheet failure modes:
fixed import ranges, copied formulas, hidden recodings, broken external links, mixed live/stale values,
duplicate identifiers, silent `IFERROR`, and unowned QA messages. Operational users work from task queues,
compact forms and review screens. Portfolio users see the same governed facts through dashboards and
exports. Public knowledge views consume only approved publication projections.

## 2. Scope and system boundary

In scope: country programmes; grantees; projects and revisions; focal areas and classifications;
allocations; commitments; expenditures; purchase orders; financial matching; recodings and reversals;
COB/AWP preparation and approval; QA rules and issue resolution; transition assessments; projections;
dashboards; standard exports; documents; source imports; reference data; identity, authorization, audit,
retention and operations.

Out of scope for the first release: procurement execution inside oneUNOPS, payment approval, general-ledger
posting, donor CRM, and unrestricted public access to operational or personal data. Those systems remain
authoritative for their transactions; the GMS stores versioned extracts and reviewed links.

## 3. Product principles

1. One record, one canonical ID and one visible owner.
2. Draft work is editable; approved history is immutable and amended by a new revision.
3. Every number exposes its definition, reporting date, included funds and source freshness.
4. Missing or failed source data is unavailable, never silently zero.
5. Errors block the relevant transition; warnings require acknowledgement or resolution.
6. Every import row is Accepted, Quarantined, Duplicate or Ignored, and row and amount totals reconcile to the source snapshot.
7. Country and region scopes are enforced in PostgreSQL as well as the API.
8. Synthetic data only in non-production environments.
9. Accessibility, low-bandwidth use, saved views and export are core requirements.
10. Rules, mappings, thresholds and score bands are versioned policy data, not report formulas.

## 4. Target experience

The signed-in shell uses one global navigation: **Home, Portfolio, Projects, QA, Allocations, Finance,
COB/AWP, Transition, Reporting, Administration**. A global country/region/phase/fund/reporting-date filter
persists through portfolio pages. The command center opens on assigned work, blocking issues, stale sources
and approaching dates. A country programme workspace unifies all records that were spread across workbook
tabs. A project workspace uses progressive disclosure and displays workflow state, operational status,
financial position, QA and history in the header.

The interface must meet WCAG 2.2 AA; be usable at 320 CSS pixels; support keyboard-only operation; never use
color as the only status signal; provide a data-table alternative for every chart; and return a useful page
on a 1.5 Mbps connection. All irreversible business actions require a review step and explicit confirmation.

## 5. Functional modules

### 5.1 Projects and grantees

Create and maintain grantee profiles and grant records. Project-number uniqueness is global after
normalization. The record-approval state is separate from the operational status. A new approval produces
an immutable revision; an approved record can only be superseded. Primary and secondary focal areas,
co-financing, dates, documents and status history are normalized. Search, saved filters and governed exports
replace the legacy project-list sheet.

### 5.2 QA and controlled correction

The QA engine evaluates on save, transition, import, financial refresh and scheduled jobs. It opens or
refreshes a single issue per rule version and entity, assigns the appropriate owner queue, and stores the
observed evidence. Issue states are Open, Assigned, In Progress, Resolution Proposed, Closed, Waived or
Invalidated. A waiver requires an authorized role, rationale, expiry and audit event. Rule administration
supports draft, peer review, test fixtures, impact preview, activation and retirement.

This package contains 85 rules: 15 legacy-exact, 12 legacy-reconstructed and
58 new controls. Reconstructed rules are deliberately marked for policy-owner confirmation.

### 5.3 Allocations and recodings

Funding envelopes are defined by country programme, operational phase and funding source. Amounts change
only through approved allocation events: tranche, amendment, transfer, reversal or close-out. Recoding uses
balanced debit/credit entries; the sum of an adjustment batch must equal zero. Evidence, submitter,
independent approver, effective date and reason are mandatory. No user edits a historical amount in place.

### 5.4 Financial integration and reconciliation

Expenditure and PO data arrive as immutable snapshots. A production expenditure line retains the voucher or
source transaction key plus a source-native distribution/ledger line key, posting date, signed source amount,
ISO currency, USD basis, supplier, engagement, invoice and project-reference lineage. Row order, PO line `1`,
`PO-Line CONCAT` and `PO-Amount CONCAT` are never identifiers. Exact external-reference matches are automatic
only when unambiguous; free-text or fuzzy matches are suggestions requiring review.

Expenditure type is governed reference data: **Grant delivery, Management fee, Other in scope, Excluded, or
Unknown**. Only approved grant-delivery types enter project disbursement KPIs; management fees are reported
separately. Credits and reversals retain their sign and, when known, link to the original transaction. Exact
duplicate groups are visible with amount impact and receive a Duplicate disposition; they are never silently
dropped or loaded. A financial period cannot publish while critical sources are stale, a query manifest is
incomplete, source/control totals differ, Unknown accepted classifications exist, blockers remain, or
separation-of-duty approval is missing.

### 5.5 COB/AWP

A budget cycle defines year, deadlines, eligible programme types, comparison years, clearance steps and
approval route. Country users prepare normalized activity lines across personnel, training/workshops,
travel/M&E, premises, office supplies, technical assistance, equipment/maintenance, outreach/knowledge and
sundry costs. Each line can split SGP and co-financing. The review compares current non-staff totals with the
prior approved COB and mapped actuals, captures explanations, and supports a close-down-plan route.

### 5.6 Transition assessment

The legacy four-component score is retained as a candidate rule version: commitment rate, projected
expenditure rate, active-project count and estimated latest completion date. Scores range from 4 to 12 and
higher means more readiness under the legacy convention. The date thresholds are parameters of a cycle,
not permanent constants. Missing inputs keep the calculation incomplete. A human records the final decision,
rationale and any override; calculation never makes the decision automatically.

### 5.7 Reporting and embedded KLP publication

Working dashboards query current governed views. Official reports bind to a published reporting period and
retain the source snapshot IDs, rule versions and parameters. The embedded knowledge/publication layer reads
a dedicated projection containing only records approved for publication. It cannot query raw operational,
audit or finance tables. Report downloads include an adjacent lineage manifest.

## 6. Architecture

```mermaid
flowchart TB
  U["UNDP users"] --> W["SGP web application"]
  P["Public/knowledge audience"] --> K["Embedded KLP views"]
  W --> A["Versioned API /api/v1"]
  K --> A
  A --> D[("PostgreSQL")]
  A --> B["Document storage"]
  I["oneUNOPS and legacy sources"] --> Q["Staging, validation and quarantine"]
  Q --> D
  D --> R["Reporting and publication projections"]
  R --> A
```

Reference deployment: TypeScript/React web application, modular service API, PostgreSQL 15 or later,
object storage for documents and source files, background workers for imports and rules, OpenID Connect with
Microsoft Entra ID, managed secrets, centralized telemetry and a web application firewall. Components are
independently deployable but remain one product and one database transaction boundary for core workflows.

The API is stateless. Long-running imports and exports return a job resource. Every request carries a
correlation ID. Write endpoints accept an `Idempotency-Key`; update endpoints use `If-Match`/ETags. All dates
are ISO 8601, all money stores amount plus currency, and USD reporting values record the conversion source.

## 7. PostgreSQL design

Schemas separate `reference`, `identity`, `core`, `allocation`, `finance`, `budget`, `qa`, `workflow`,
`transition`, `integration`, `reporting`, `audit` and `publication`. UUID primary keys and source-system
alternate keys make imports idempotent. Effective-dated reference rows allow historical reproduction.
Approved business revisions and audit events are append-only. Currency amounts use `numeric(20,2)` and rates
use `numeric(20,8)`. Timestamps are `timestamptz` in UTC.

Row-level security uses the signed-in user's active role/scope assignments. The API sets transaction-local
session claims after validating the token. Country users see assigned country programmes; regional users see
descendants of assigned regions; global roles are explicit. Service accounts receive narrow API scopes and
cannot inherit interactive business approvals. The DDL, policies, seed data and governed views are in the
`database` directory.

## 8. Workflow and concurrency

Each controlled object has a workflow instance and immutable events. A transition executes in one database
transaction: lock current revision, verify ETag, evaluate authorization and guards, apply state change, write
domain event, append audit event, and enqueue notifications. Two people cannot approve the same stale
revision. Allocation, adjustment, budget and transition policies enforce separation of duties. Notifications
are convenience signals; task state remains authoritative in the platform.

## 9. API contract

The first contract is `/api/v1`; breaking changes require `/api/v2`, while additive fields remain backward
compatible. Problem responses use RFC 9457-compatible `application/problem+json` with a stable code,
correlation ID and field errors. Pagination is cursor-based. List endpoints expose authorization-filtered
results only. Bulk exports are asynchronous and time-limited. API schemas, examples and security requirements
are in `api/openapi-v1.yaml`.

## 10. Data ingestion pattern

```mermaid
flowchart LR
  S["Source snapshot"] --> V["Schema and control validation"]
  V -->|valid| T["Standardize and match"]
  V -->|invalid| X["Quarantine"]
  T --> G["Business QA"]
  G -->|approved apply| C["Canonical data"]
  G -->|blocking| X
```

A source snapshot records origin, contract/schema version, query/job ID, extraction and retrieval times,
filters, checksum, row count, amount total, currency basis and minimum/maximum posting dates. Raw records are
immutable. Validation verifies required columns and types; stable transaction/distribution keys; accepted
currencies; dates; duplicate groups; expenditure type and scope; row counts; and signed amount totals.
Transformation uses versioned mappings. Each raw row receives exactly one disposition: Accepted,
Quarantined, Duplicate or Ignored. Both identities must hold before apply:

`source rows = accepted + quarantined + duplicate + ignored rows`

`source amount = accepted + quarantined + duplicate + ignored amount`

Apply is atomic and repeatable; an already-applied checksum cannot duplicate facts. Source failure prevents
publication and is visible in the command center. The supplied 500-row trial-balance CSV is source evidence,
not a production-loadable contract: it omits a stable distribution key, posting date, currency, explicit
delivery/fee classification, country/account dimensions and a query manifest. Its structural profile and
field mapping are included without redistributing its operational rows.

## 11. KPI governance

The authoritative KPI catalogue defines allocation, commitment, balance, grant expenditure, management fees, source controls, PO balance,
projections, counts, dates, completion, disbursement, QA and budget comparisons. Every widget must display
its reporting period, scope and freshness. Count measures use canonical project IDs; they are never averaged
across the DB and PO source. CBA or other fund exclusions are explicit parameters. Negative balances and
rates above 100 percent remain visible and generate exceptions.

## 12. Security, privacy and audit

Use Entra ID MFA/conditional access, least privilege and time-bounded elevated assignments. Production data
is encrypted in transit and at rest; documents have malware scanning and classification metadata. Logs redact
tokens and sensitive payloads. Audit events capture actor, delegated identity, action, entity, revision,
before/after hashes, correlation ID, client and timestamp. Audit tables are append-only and exported to
tamper-resistant retention. Access reviews, backup restores, dependency scanning and incident exercises are
scheduled controls.

## 13. Availability and performance targets

- 99.9% monthly availability for authenticated GMS functions, excluding announced maintenance.
- p95 API response under 500 ms for indexed record reads and under 1.5 s for standard aggregate dashboards.
- First useful page under 3 s on the agreed low-bandwidth profile.
- Normal daily source ingestion completes within 30 minutes; control failure is visible within 5 minutes.
- Point-in-time recovery of at least 35 days; quarterly restore test; documented RPO of 15 minutes and RTO of 4 hours.
- Exports up to 100,000 rows complete asynchronously within 10 minutes under normal load.

## 14. Environments and delivery controls

Development uses synthetic fixtures. Test uses synthetic plus masked, formally approved samples only where
necessary. Staging mirrors production topology. Infrastructure is code; database changes use forward-only
migrations; images are signed and scanned; deployment uses staged rollout with automatic health rollback.
Feature flags cannot bypass authorization or QA. Production support has runbooks for source failure,
reconciliation variance, security incident, restore and failed deployment.

## 15. Migration and cutover

1. Approve reference mappings, identifier grammar, QA thresholds and system-of-record ownership.
2. Inventory all source snapshots and freeze the workbook formula baseline.
3. Load raw records with source lineage; never edit the raw layer.
4. Standardize aliases and quarantine duplicates, impossible amounts and orphan finance rows.
5. Reconcile allocation, commitment, expenditure and PO control totals by country/phase/fund.
6. Run at least two parallel reporting cycles and compare every governed KPI.
7. Obtain business, finance, data-protection, security and operations sign-off.
8. Freeze workbook writes, perform final delta load, publish an opening reporting period and switch users.
9. Retain workbooks read-only as evidence; remove their operational edit access after stabilization.

Rollback is a traffic and write-authority decision, not a database overwrite. During the agreed hypercare
window, retain the ability to reopen the legacy process from the final frozen snapshot. Do not reverse applied
financial or allocation events; issue compensating events.

## 16. Acceptance gates

The build is accepted only when: all 95 requirements are traced to tests; every active QA rule has positive
and negative automated fixtures; all workflow transitions pass authorization, guard, concurrency and audit
tests; migration accounts for 100% of source rows and amounts as Accepted, Quarantined, Duplicate or Ignored; control totals reconcile within
approved tolerance; no critical accessibility defects remain; performance and restore targets pass; a
penetration test has no unresolved critical/high finding; and report owners sign the parallel-run variance
register.

## 17. Decisions requiring named-owner confirmation

Before production configuration, owners must approve: the planning-grant ceiling and exception logic;
closure prerequisites; co-financing outlier policy; final-paid reconciliation tolerance; the grant ceiling by
phase/fund/category; project-number token grammar; fund inclusion/exclusion profiles; COB eligibility and
clearance route; transition date bands for each cycle; publication classifications; financial source access;
records retention; the source-native expenditure distribution key; delivery/fee/other/excluded mapping;
currency and USD basis; query-manifest/control fields; duplicate-group disposition policy; and final role/scope assignments. The package keeps these as configurable, versioned data
and marks reconstructed legacy rules with `confirmation_required=true`.

## 18. Workbook retirement criteria

A legacy sheet is retired when its function is mapped in the coverage matrix, target behavior has passed
UAT, figures reconcile for two cycles, users have been trained, support ownership is assigned, and the sheet
is stored read-only with checksum and retention metadata. Linked workbooks must not remain a hidden fallback
source after cutover.

## 19. Package map

- `catalogues/`: requirements, QA, data dictionary, workflows, permissions, KPIs, screens, source evidence/profile and coverage.
- `database/`: PostgreSQL DDL, policies, seeds and governed reporting views.
- `api/`: OpenAPI v1 contract and examples.
- `workflows/`: machine-readable workflow definitions.
- `config/`: QA, transition, environment and source contracts.
- `data/`: aggregate legacy mapping candidates and synthetic placeholder datasets.
- `imports/templates/`: empty CSV contracts for migration and contingency imports.
- `tests/`: QA fixtures, acceptance matrix and release gates.
- `deployment/`: reference architecture, local composition and operations runbook.

The spreadsheet catalogue is the operational review surface for rules and mappings. This Markdown document
and its Word rendering are the normative narrative. PostgreSQL DDL and OpenAPI are executable reference
contracts; teams may split services internally only if behavior, audit and transaction boundaries remain
equivalent.
