# SGP platform

The consultation-led rebuild lives in `rebuild/`. It provides a fresh programme delivery workspace, eight independently scoped roles, a project workspace with six sections, and a sectioned grant application editor. The existing public Knowledge and Learning Platform remains separate.

## Demonstration build

The rebuild runs the grant workflow of the joint workplan: the seven grant steps, an external-system adapter, a finance feed with reconciliation, a read-only data API and an MCP endpoint, each behind a labelled stand-in. Navigation is the same seven areas for every user type. Open `/core/guide` for the page map, which lists every page against every user type and opens any of them as the user type that uses it.

A preview of this build is published at <https://undp-data.github.io/sgp-platform/v2/>, beside the earlier prototype, which stays at the site address. The preview is the same interface and the same service code, with the service running inside the visitor's browser on synthetic data. See [the demonstration notes](docs/rebuild/DEMO.md) for the stand-ins, the preview and how to host the server.

## Run

Use Node 22–24, then `npm ci` and `npm run dev:full`. Open the Vite address printed in the terminal. The initial account is the Kenya programme editor; the account menu switches between synthetic local personas.

The default review dataset contains 34 grants, 69 applications, 24 accounts across all eight roles, six countries, and every supported workflow stage. Reports, payments, approvals and downloadable evidence are linked to their source records. See the [review guide](docs/rebuild/README.md#review-dataset) for accounts and scenarios.

`npm run build` creates the connected interface. `npm start` serves the built interface and API at `http://127.0.0.1:8787`. `npm run build:preview` creates the static preview, with the service bundled to run in the browser, and `npm run build:pages` creates the whole GitHub Pages site: the earlier prototype at the site address and the preview under `v2/`. The preview is for showing the build on synthetic data; a deployment with real records always runs the service on a server.

## Verify

- `npm run verify` — strict type checking and Core policy, domain and persistence tests.
- `npm run test:e2e` — isolated browser journeys, responsive layouts and accessibility.
- `npm run check` — verification and production build.
- `npm run data:check` — dataset integrity, independent totals, persistence and document/media validation.
- `npm run data:prepare -- .local/rebuild/another-review.sqlite` — prepare another clean review database and checksum manifest; existing databases are preserved.

## Read

- [Demonstration notes](docs/rebuild/DEMO.md)
- [Design specification](docs/rebuild/DESIGN.md)
- [Architecture and acceptance](docs/rebuild/README.md)

Older documentation under `docs/`, `src/workspace/` and `server/` is reference material from the previous prototype, which is recoverable at Git commit `0f8c064` and is not mounted by the rebuilt entry point. The feature register, the build record and the consultation material behind this build are kept outside this repository.

Review data is isolated in `.local/rebuild/review-complete-v1.sqlite`; previous databases are preserved. The same versioned dataset initializes the app and the isolated end-to-end tests. Accounts, source finance, reporting templates and integrations in this build are synthetic local fixtures. Real identity, Azure provisioning, Quantum feeds and approved institutional templates remain adapters requiring their actual owners and configuration. No external publication or mail delivery is performed by the local workspace.
