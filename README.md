# SGP Knowledge and Learning Platform

The integrated frontend for the GEF Small Grants Programme Knowledge and
Learning Platform. This repository contains the public journeys, grants
explorer, portfolio dashboard, Innovation Library, stories, role-aware
workspaces, administration, localized routing, and the shared AI assistant
experience. A temporary SQLite backend supports connected end-to-end testing.

The application is a React and TypeScript single-page application built with
Vite. All data and media required by the static public experience are committed
in this repository. The temporary Node backend is used locally for workflow,
file, account, support, administration, content, search and AI integration
testing; GitHub Pages still deploys the static frontend only.

## Current status

- Repository: `UNDP-Data/sgp-platform`
- Deployment target: `https://undp-data.github.io/sgp-platform/`
- Canonical route catalogue: 91 patterns (68 signed-in, compiled into two protected browser trees)
- Locales: English, Portuguese, French, Spanish, Russian, Chinese, and Arabic
- Node.js: 22 (versions 22 through 24 are accepted)
- Hosting: GitHub Pages through GitHub Actions

This is an MVP and local reference implementation. The operational workspaces
are functionally executable against the temporary backend with durable records,
stage validation, evidence, audit, support and recovery, plus an offline browser
fallback. The local reference now also includes canonical country programmes,
organizations, people, appointments, committees, annual-report snapshots,
corrections, reporting-cycle administration, governed documents/templates and
a tabbed grant-delivery workspace. Role selection and development API keys do not provide production
authentication or authorization. See [Temporary backend](docs/TEMPORARY_BACKEND.md),
[Operational workflow acceptance](docs/OPERATIONAL_WORKFLOW_ACCEPTANCE.md) and
[Operational workspace expansion](docs/OPERATIONAL_WORKSPACE_EXPANSION.md),
[Internal system workflow map](docs/INTERNAL_SYSTEM_WORKFLOW_MAP.md),
[complete end-to-end workflow catalogue](docs/END_TO_END_WORKFLOWS.md),
[workflow, document and stakeholder completion review](docs/WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md),
[integrated GMS build-package crosswalk](docs/GMS_BUILD_PACKAGE_INTEGRATION.md),
[local GMS acceptance overlay](docs/gms-local-acceptance-overlay.csv),
[Access and roles](docs/ACCESS_AND_ROLES.md) before treating any workspace as
protected.

Protected operations are intentionally UNDP-only at this stage. The six
canonical signed-in roles are the complete account vocabulary; public
multi-institution opportunity discovery remains unchanged. The executable
boundary is declared in `src/internalProductScope.ts`, and retired role names
fail closed instead of aliasing to CPMT or Platform Admin.

The stable `P`, `D`, `ST` and `WF` identifiers are enriched by the controlled
catalogue in `src/workspace/lifecycleMetadata.ts`. It keeps business document
meaning separate from implementation entities and records phase use,
stakeholder identity/authority and workflow-control distinctions explicitly.

## Start locally

```bash
npm ci
npm run dev:full
```

Open `http://127.0.0.1:5173/`. Backend health is available at
`http://127.0.0.1:8787/api/health`. Use `npm run dev` only when intentionally
testing the offline browser fallback.

To use the LanceDB-backed SGP assistant instead of the temporary JSON search,
start the AI backend separately and provide these server-side variables before
`npm run dev:full`:

```bash
export SGP_AI_BACKEND_URL=http://127.0.0.1:8000
export SGP_PROJECT_RAG_API_KEY=<shared local server-to-server key>
npm run dev:full
```

`dev:full` also loads ignored `.env` and `.env.local` files, so these values can
be copied from `.env.example` instead of exported on every run.

Innovation Library remains the default. Signed-in development roles can select
Library, Projects, or All; public sessions remain Library-only. The key is used
only by the Node server and must never be placed in a `VITE_*` variable.

Useful commands:

```bash
npm run verify
npm run check
npm run test:backend
npm run test:e2e
npm run build
npm run preview
```

`verify` runs source, translation, documentation, TypeScript, unit-test, and
data-contract checks. `check` also creates and audits a production build.
`test:e2e` rebuilds and exercises that production preview across desktop and
mobile viewports; the connected-backend suite retains its dedicated local
frontend/backend pair.

## GitHub Pages deployment

Every push to `main` runs the complete verification and deployment workflow in
[deploy-pages.yml](.github/workflows/deploy-pages.yml). The build uses
`BASE_PATH=/sgp-platform/`, uploads `dist/`, and deploys only after all checks
pass.

One repository setting must be enabled by an administrator before the first
deployment:

1. Open **Settings → Pages** in `UNDP-Data/sgp-platform`.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push or merge to `main`, or run **Deploy GitHub Pages** manually from the
   Actions tab.

No Pages branch, committed `dist/` directory, secret, or custom domain is
required. For the full release and rollback procedure, see
[Deployment](docs/DEPLOYMENT.md).

## Repository map

| Path | Purpose |
| --- | --- |
| `src/` | React application, routing, translations, role policy, and UI |
| `server/` | Temporary SQLite backend, API, authorization and local retrieval |
| `public/generated/` | Validated portfolio and knowledge runtime artifacts |
| `public/media/` | Local optimized image variants |
| `public/brand/` | Platform and partner brand assets |
| `scripts/` | Data, route, documentation, localization, and build audits |
| `tests/` | Unit, contract, accessibility, responsive, and journey tests |
| `docs/` | Maintained product and operational documentation |
| `.github/workflows/` | Pull-request verification and Pages deployment |

## Data refresh

The deployed app never reads a sibling repository. Runtime data is packaged
under `public/generated/` and includes checksums in
`public/generated/provenance.json`. Each entry distinguishes the packaged
artifact checksum from its upstream source checksum.

To refresh from a compatible pipeline checkout:

```bash
SGP_DATA_PIPELINE_DIR=/absolute/path/to/pipeline npm run sync:data
npm run validate:data
npm run check
```

`SGP_PIPELINE_API` may instead point directly to the pipeline API export
directory. Do not hand-edit generated artifacts. See
[Data and content](docs/DATA_AND_CONTENT.md).

## Documentation

Start with the [central platform reference](docs/PLATFORM_REFERENCE.md). It
consolidates the complete sitemap, implemented and target feature set, users,
programme lifecycle, record families, data scope, metadata strategy, technical
architecture, governance, acceptance, and delivery approach. The
[documentation index](docs/README.md) links the focused implementation and
operating guides:

- [Central platform reference](docs/PLATFORM_REFERENCE.md)
- [Architecture](docs/ARCHITECTURE.md)
- [System simplification and preservation contract](docs/SYSTEM_SIMPLIFICATION.md)
- [Temporary backend](docs/TEMPORARY_BACKEND.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Configuration](docs/CONFIGURATION.md)
- [Routing and localization](docs/ROUTING_AND_LOCALIZATION.md)
- [Data and content](docs/DATA_AND_CONTENT.md)
- [Access and roles](docs/ACCESS_AND_ROLES.md)
- [Operational workflow acceptance](docs/OPERATIONAL_WORKFLOW_ACCEPTANCE.md)
- [Integrated GMS build-package crosswalk](docs/GMS_BUILD_PACKAGE_INTEGRATION.md)
- [Local GMS acceptance overlay](docs/gms-local-acceptance-overlay.csv)
- [Complete end-to-end workflow catalogue](docs/END_TO_END_WORKFLOWS.md)
- [Workflow, document and stakeholder completion review](docs/WORKFLOW_DOCUMENT_STAKEHOLDER_REVIEW.md)
- [Operations](docs/OPERATIONS.md)

Contributors should also read [CONTRIBUTING.md](CONTRIBUTING.md) and
[SECURITY.md](SECURITY.md).

## Licensing

No license file was present in the destination repository at migration time.
Repository owners should add the UNDP-approved license or usage terms before
representing the code or bundled media as licensed for external reuse.
