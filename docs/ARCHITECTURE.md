# Architecture

## Runtime shape

The repository has two runtime modes. GitHub Pages serves the immutable React
frontend and public prepared data. Local integration testing adds the temporary
Node and SQLite backend; frontend adapters fall back to browser persistence when
that backend is unavailable.

```text
Browser
  ├─ React UI and client-side router
  ├─ committed portfolio and knowledge JSON
  ├─ committed geographic data and optimized media
  ├─ temporary backend adapters with offline browser fallback
  └─ local or external SGP AI adapter

Temporary backend
  ├─ Node HTTP API and server-side role/lifecycle checks
  ├─ SQLite WAL state, sessions, support, audit, versioned settings and overrides
  ├─ schema-v11 canonical state with sparse administration overrides
  ├─ local evidence file storage
  ├─ prepared content and lexical retrieval adapters
  └─ temporary partner and administration APIs
```

## Main code boundaries

- `src/App.tsx` resolves the current path, access policy, shared shell, and page
  family.
- `src/Pages.tsx` composes the public product journeys.
- `src/components/` contains shared and feature-level UI.
- `src/PortfolioDashboard.tsx` and `src/lib/dashboard/` own portfolio analysis.
- `src/components/OpenGrantsExplorer.tsx` and `src/lib/grants/` own the grants
  map, filters, and grant detail behavior.
- `src/routing.ts`, `src/routing/`, and `src/sitemap.json` define route
  matching, redirects, and access policy.
- `src/i18n.tsx` and the generated translation catalogues own UI localization.
- `src/services/ai.ts` is the live AI adapter.
- `src/services/content.ts` and `src/lib/data/` load committed runtime content.
- `src/auth/roles.ts` owns the canonical account-role vocabulary and access
  levels; obsolete role strings fail closed.
- `src/internalProductScope.ts` fixes the protected operational product to UNDP,
  enumerates the six signed-in roles and documents `agencyId` as source lineage
  rather than a tenant or navigation dimension.
- `src/workspace/workspaceConfig.ts` composes the operational PA, TAG Reviewer,
  NSC, NC and CPMT navigation, assignment scope,
  metrics, and action queues.
- `src/workspace/workflowDefinitions.ts` owns the 16 typed workflow families,
  validation rules, creation permissions, and lifecycle stage ownership.
- `src/workspace/workflowModel.ts` owns dependency-free workflow record types,
  canonical links, frozen-version creation and mutation guards shared by the
  browser fallback and server domain.
- `src/workspace/workflowStore.ts` owns browser-persisted records, transitions,
  audit, notes, support cases, preferences, and trusted backend hydration.
- `src/workspace/workflowFiles.ts` owns local IndexedDB evidence storage.
- `src/workspace/OperationalWorkflow.tsx` renders queues, record forms,
  read-only stage boundaries, evidence, support, profile, and read-only
  lifecycle evidence export.
- `src/workspace/GrantApplicationWorkspace.tsx` and
  `src/workspace/GrantDeliveryWorkspace.tsx` own the specialized application
  and grant-delivery records while preserving the shared workflow shell.
- `src/operations/operationalData.ts`, `operationalStore.ts` and
  `operationalBackend.tsx` define canonical master data, reporting,
  corrections, document/version links, assignment filtering and connected
  mutation adapters.
- `src/operations/OperationsWorkspace.tsx` renders Country Programme,
  Organization, People/Appointments, Committee, AMR, Correction and
  Reporting-Cycle Administration page families.
- `src/gms/gmsData.ts`, `gmsStore.ts`, `gmsBackend.tsx` and
  `GmsWorkspace.tsx` form a bounded operational GMS domain inside the same
  shell. They own allocation/recoding, immutable financial imports and source
  health, COB/AWP, QA issues, transition assessments, official reporting
  periods and projections. They do not duplicate project, grantee, programme,
  identity, document, correction or AMR records.
- `src/workspace/operationalWorkspacePresentation.ts` maps every authorized
  role/workflow pair to operating focus, control gates and detailed NC, CPMT,
  and UNDP workbench variants; it also derives live queue metrics.
- `src/workspace/OperationalWorkbench.tsx` renders the shared role-specific
  metric, lifecycle, control and priority-record layer above each queue.
- `src/workspace/roleAreaPresentation.ts` maps account levels to the shared
  role-area presentation tokens.
- `src/admin/adminConfig.ts` owns the single focused UNDP Platform Admin family,
  including reporting, data, access, audit and essential system operations.
- `src/services/backend.ts` and `src/workspace/workflowBackend.ts` own connected
  session, hydration, mutation and offline-fallback behavior.
- `src/i18n-grant-workbench.ts` supplies the seven-locale catalogue for the
  structured grant editor and operational workbench UI.
- `server/app.ts` owns HTTP routing and response boundaries.
- `server/domain.ts` owns server-enforced workflow, canonical operational
  records, optimistic concurrency, state ownership, evidence gates,
  idempotency and account operations.
- `server/database.ts` owns schema-v11 SQLite persistence, append-only setting
  versions and audit. Canonical operational, GMS, learning and idempotency state
  is persisted once rather than rebuilt into write-only mirror tables.
- `server/content.ts` owns read-only prepared content and local retrieval.

## Data flow

Portfolio, map, archive, and editorial data are generated before deployment and
committed under `public/generated/`. Browser loaders fetch those files from the
configured Vite base path. `public/generated/provenance.json` records source
artifact names, record counts, validation state, packaged-artifact SHA-256
hashes, and separate upstream-source hashes.

Images are served locally. Responsive images use generated WebP variants and
`OptimizedImage`; public-directory URLs pass through `publicAssetUrl` at the
browser boundary. This distinction is required for a project site hosted at
`/sgp-platform/`.

During `dev:full`, content and AI requests use the temporary backend through the
Vite proxy. Without additional configuration the assistant streams NDJSON from
local prepared JSON retrieval. When `SGP_AI_BACKEND_URL` and the server-only
`SGP_PROJECT_RAG_API_KEY` are set, the Node backend proxies the same interface
to the LanceDB-backed `/internal/sgp-ai/*` service. It enforces a session before
Projects or All can be selected; public requests remain Innovation Library-only.
The All selector maps to the explicit union of the Library and project source
IDs. A production build can use an externally hosted public Library service
through `VITE_SGP_AI_API_BASE`. Failure of either adapter degrades the assistant
without blocking portfolio, grants, stories or library content.

## State and persistence

The URL owns route, locale prefix, query parameters and hashes. With the
temporary backend available, operational records, notes, audit, support,
preferences, saved items, assistant history and evidence are server persisted.
The browser retains locale, session-token cache and offline versioned Zustand
and IndexedDB fallback. Profile export serializes visible lifecycle state and
available evidence as a detached, read-only package; no browser or backend
lifecycle-import surface can replace governed records.

`docs/operational-workspace-traceability.json` ties all 152 implementation
requirements to code and test evidence. The deterministic migration rehearsal
and reconciliation manifest are validated by `npm run validate:operations`.

The backend makes connected product behavior testable and independently applies
role and lifecycle rules. Its development role selector, SQLite storage and
local files still do not constitute production identity, authoritative records,
secure document custody or immutable audit. The replacement map is maintained
in [Temporary backend](TEMPORARY_BACKEND.md).

The full signed-in architecture is enumerated in
[Internal system workflow map](INTERNAL_SYSTEM_WORKFLOW_MAP.md). All 68 internal
routes resolve to one of the workflow, operational, account, learning or
read-only platform-diagnostics contracts, including the six integrated GMS
families; the map validator prevents a new route
from being introduced without a backend owner.

The [complete end-to-end workflow catalogue](END_TO_END_WORKFLOWS.md) adds the
user-journey layer above the route map. Its 31 workflows define actors,
preconditions, ordered steps, terminal outcomes, persisted artifacts, exports,
failure paths, executable evidence, D01-D31 document intersections, ST01-ST21
stakeholder/RACI handoffs and the cross-workflow artifact graph. The controlled
sources in `src/workspace/lifecycleMetadata.ts` and
`src/workspace/metadataDisaggregation.ts` additionally separate phase use,
business-document form/state, stakeholder identity/authority and workflow
control metadata. The sparse materiality model retains 37 phase activities, 46
document components, 31 stakeholder roles and 63 ordered subprocesses (177
children total) without changing the parent P/D/ST/WF codes. Atomic parents do
not require children; retained children must declare an independent authority,
state, version, classification, evidence/retention, reporting/search/link/export,
relationship or semantic-ambiguity characteristic and exact workflow use. The
same trace is exposed by every signed-in route,
governed JSON exports and `GET /api/metadata/disaggregation`. `npm run
map:e2e` regenerates the documents and machine-readable evidence; `npm run
validate:e2e` rejects missing route coverage, diagrams, workflow families,
actors, documents, unjustified child metadata, invalid workflow declarations,
graph links or named tests.

The browser reads a generated compact trace projection and a dedicated
route-to-`WF` registry. Rich workflow descriptions, RACI intersections and full
catalogues remain generator/server inputs and are not loaded merely to render a
workspace trace. Machine evidence is normalized: cross-workflow links, common
route guarantees and backend contract profiles are stored once and referenced
by code, while the parallel Markdown documents retain the full readable detail.

The package-specific architectural decision and all 95 catalogue requirements
are traced in [Integrated GMS build-package crosswalk](GMS_BUILD_PACKAGE_INTEGRATION.md).
The package remains a requirements source; its alternate shell, repository,
identity model, database topology and deployment proposal are not parallel
runtime components.

## Operational record model

The target services must preserve a continuous, governed record chain:

```text
Country funding cycle and authorized external intake
  -> Organization and proposal record
  -> Immutable review version and recommendations
  -> NSC meeting, conditions, decision, and attestation
  -> Agreement and active grant
  -> Monitoring, evidence, results, and closure
  -> Reconciled finance, allocation, budget and QA controls
  -> Country AMR and CPMT validation
  -> Official reporting period, projection and transition decision
  -> Rights-cleared knowledge, API, and AI eligibility decisions
```

Proponents and grantee organizations are records, not direct account types.
NCs and delegated PAs manage the country chain; TAG Reviewers recommend; NSC
decides; CPMT acts only through applicable programme assignments. The current
product uses a UNDP-native operating model.

Support items and notifications remain linked to their source record. Saved
resources and permitted AI conversations share one account area but do not
become part of an official operational record automatically.

## Static-hosting guarantees

- `BASE_PATH` configures Vite asset and navigation URLs.
- `dist/404.html` is an exact copy of `dist/index.html`, allowing GitHub Pages
  to boot the SPA for deep links.
- English routes are unprefixed; six translated locales use a URL prefix.
- Build auditing rejects legacy repository references and domain-root asset
  URLs in a project-site build.
- Production source maps are off unless explicitly enabled.

## Extension rules

1. Add canonical routes to `src/sitemap.json`, then run `npm run sync:routes`.
2. Use `AppLink` or the browser navigation helpers for internal navigation.
3. Use `publicAssetUrl` or `OptimizedImage` for public-directory files.
4. Update every locale for new user-facing strings and run `npm run audit:i18n`.
5. Keep generated data immutable at runtime and refresh it through the sync
   script.
6. Add tests for policy, parsing, routing, visualization, or data-contract
   changes.
