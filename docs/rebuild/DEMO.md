# SGP Backend demonstration build

This build runs the grant workflow of the joint workplan (*UNDP SGP Backend and Country Systems*, November 2026) on the synthetic review dataset, with a stand-in wherever a real connection is not yet in place. It was added on top of the 22 October Core rebuild; the earlier screens, service contracts and tests are unchanged.

The site address is the sign-in page: there are no passwords, so a visitor signs in by choosing one of the ten user types, and the account menu signs out or switches. Open `/core/guide` for the page map: every page by user type, each opening as the user type that uses it. The six walkthroughs are on its second tab; each step opens the right screen as the person who performs it.

Since 2 December the build covers every feature of the register at a core level. The build record kept with the working copy (`LOCAL-BUILD.md`) lists what each tranche added, the stand-ins and the samples.

## What was added

| Part | Where | What it does |
| --- | --- | --- |
| Seven grant steps | `rebuild/shared/gms.ts`, `rebuild/client/GrantSteps.tsx` | Every grant and application shows the seven steps of the grant management module as a rail. A step opens a panel with what the record holds for it and the actions that belong to it. The six record sections remain underneath. |
| Record origin | `RecordOrigin` in `rebuild/shared/model.ts` | Each record shows whether it was entered in the frontend, received from an external system, or registered directly. Received records are read-only on the server. |
| Grant page layout | `rebuild/client/ProjectWorkspace.tsx`, `rebuild/client/GrantSteps.tsx`, `rebuild/client/workplan.css` | Overview, the seven steps, Documents and History run down the left of every grant. Each step is one view holding everything that belongs to it: instalments under step 3, activities inside the results matrix under step 4, activity reports with evidence, results and field visits under step 5, reports, plan changes and finance under step 6, closure under step 7. Earlier links to the Plan, Progress and Finance tabs open steps 4, 5 and 6. Steps 5 and 6 show as in progress together. On narrow screens the steps become a horizontal rail. |
| Step 2, NSC review | `rebuild/server/integration/nsc.ts`, `rebuild/client/NscReview.tsx` | Assigned NSC members score an application against five criteria. The country team minutes the session (members present, quorum, votes, outcome) and the member who chaired confirms it; only then does the application's status change. A call can be set to record the decision by minutes alone. The five criteria are an illustrative set. |
| Step 3, agreement | `rebuild/server/integration/gms-actions.ts` | The country team records the signed agreement, NSC approval date and funding code; signature starts the grant. |
| Step 4, results matrix | `rebuild/server/integration/gms-actions.ts`, `rebuild/client/ResultsMatrix.tsx` | Ordered results, each with its indicators and activities; every activity has a means of verification and a budget by funding source (grant, applicant, counterpart). A draft is submitted and approved as the baseline by a second person; afterwards it changes only through a numbered revision, with grant amounts fixed. Grants under way in the review dataset carry an approved matrix; starting grants show a draft drawn from their indicators. |
| Step 5, activity reports | same | One report per activity with an amount claimed and evidence; a reviewer returns or accepts it and records general, gender, risk and lessons-learned observations. |
| Step 6, generated reports | same, `rebuild/client/StructuredReport.tsx` | The interim or final report is drafted in ten sections: tables from the record at the cutoff, and prose sections first drafted from the accepted activity reports and the reviewers' observations, which the author edits before submitting. The section list is an illustrative structure, to be replaced by the official report form. The financial section is withheld from accounts without finance access. |
| Step 7, closure | same | Five requirements are recorded one by one: results verified, final report accepted, financial acquittal, assets resolved, and sustainability with the grantee's closing summary. Administrative closure needs all five. A grant can also be terminated, and follow-up after closure is recorded on closed grants. |
| External system adapter | `rebuild/server/integration/external.ts` | Sample batches in an external system's own field names are validated and mapped to applications, decisions and organizations. A record that cannot be taken is returned with its reasons. |
| Finance feed and reconciliation | `rebuild/server/integration/feed.ts` | Three sample days of transactions are matched to grants by project number and vendor ID; a payment also needs an open request of the same amount. Unmatched rows go to the country team, who assign, set aside or refer them back to source. |
| Data API | `rebuild/server/integration/data-api.ts` | Read-only `/api/data/v1`: reference data, grants, approved plans, payment status, sent applications and exceptions, narrowed to each calling system's scope. OpenAPI at `/api/data/v1/openapi.json`. |
| MCP server | `rebuild/server/integration/mcp.ts` | A working Model Context Protocol endpoint at `/mcp` with six read-only tools, answering from the signed-in person's own scoped projection. |
| Integrations area | `rebuild/client/Integrations.tsx` | Overview of the flow, the external batches, the feed and its exceptions, and live calls to the data API and MCP tools. |
| Hosting | `rebuild/server/integration/http.ts`, `Dockerfile` | A shared passcode gate, same-host origin check, a reset to the starting data, and a scheduled reset. |

Integration records live in an optional `integration` field of the stored state and are created on first use. The review dataset gains two NSC accounts for Kenya (24 accounts in all) and an approved results matrix on each grant under way; its projects, applications and totals are otherwise unchanged.

## The six walkthroughs

1. **Through the SGP frontend.** Grace (grantee) submits an activity report on `KEN-001`; Sofia (reviewer) returns it, then accepts the resubmission with observations; Amina (programme editor) drafts the interim report from it.
2. **From an external country system.** Owen (programme administrator) receives a sample batch; Lucía (Peru programme editor) sees the approved application as read-only and registers the grant; the data API returns the rejected record and refuses another country's grant.
3. **From the finance feed.** Alex (IT administrator) runs the first sample day; `KEN-001`'s open request is settled by its payment; Amina refers an unknown project number back to source; Nino (Georgia) assigns a short payment to its grant.
4. **Steps 2 and 4.** Joseph (NSC member) and Nadia (NSC chair) score `APP-KEN-001`; Amina minutes the session and Nadia confirms the approval. On `KEN-001`, Grace opens revision 2 of the results matrix with a counterpart contribution and Amina approves it.
5. **Step 6 and publishing.** Amina drafts the interim report for `KEN-001` in sections and submits it; Owen approves it; Maya (content editor) publishes an update from the approved figures, which then shows at `/updates`.
6. **Across the seven areas.** Lena (programme assistant) records an enquiry and Amina accepts it into a draft application; Amina signs off a monitoring visit and submits the annual work plan; Owen approves the work plan and validates an annual report.

## Stand-ins

| Part | Here | In the SGP Backend |
| --- | --- | --- |
| Sign-in | Switcher between synthetic accounts | Entra ID and Entra External ID |
| External country system | Sample batches through the adapter | A country system, connected once agreed with its team |
| Finance feed | Three synthetic days, run on demand | The daily PIMS+ copy of Quantum |
| Data API keys | `sgp-demo-external-gms`, `sgp-demo-klp` | Keys issued per system |
| MCP server | Called from the Integrations page | The Microsoft 365 Copilot connection |
| Email | Local outbox under Integrations, with SGP Mexico's messages in Spanish and English | Azure Communication Services |
| Hosting and storage | One service, SQLite file | UNDP Azure |

Nothing in this build establishes Azure deployment, production identity, PIMS+ access or an agreed connection to any country's system.

## Run locally

```sh
npm ci
npm run build
npm start            # http://127.0.0.1:8787/core/guide
```

`npm run dev:full` runs the service with the Vite development server instead.

## Host the demonstration

The service is one Node process that serves the built interface and all endpoints.

```sh
docker build -t sgp-backend-demo .
docker run -p 8787:8787 -e SGP_DEMO_PASSCODE='choose-a-passcode' sgp-backend-demo
```

| Variable | Purpose | Default |
| --- | --- | --- |
| `SGP_DEMO_PASSCODE` | Shared passcode in front of the interface and the application API. Leave unset only for local use. | unset |
| `HOST` | Address to bind. Use `0.0.0.0` when hosted. | `127.0.0.1` (`0.0.0.0` in the image) |
| `PORT` | Port to listen on. | `8787` |
| `SGP_CORE_DATABASE` | SQLite file. | `.local/rebuild/review-complete-v1.sqlite` (`/data/demo.sqlite` in the image) |
| `SGP_DEMO_RESET_HOURS` | Return to the starting data every N hours. | off (`24` in the image) |
| `SGP_PUBLIC_ORIGIN` | Extra allowed origins, comma-separated, if the interface is served from another host. | unset |

On a platform that builds from a Dockerfile (Railway, Render, Azure Container Apps), point it at this repository, set `SGP_DEMO_PASSCODE`, and expose port 8787. Programme administrators and IT administrators can also reset the data from the page map, under About this demonstration. The data API and the MCP endpoint are not behind the passcode: they use their own demonstration keys and the person's session token.

## The preview on GitHub Pages

<https://undp-data.github.io/sgp-platform/v2/> shows this build without a server. The earlier prototype stays where it was, at <https://undp-data.github.io/sgp-platform/>.

GitHub Pages serves files only, so the preview carries the service with it. `npm run build:preview` builds the interface as usual, then `scripts/build-browser-backend.mjs` bundles the request handler of `rebuild/server/app.ts` into one worker script and adds it to the built site. The interface's requests to `/api/core`, `/api/data/v1` and `/mcp` are answered by that worker in the visitor's browser.

| Part | On a server | In the preview |
| --- | --- | --- |
| Request handling, permissions, workflow rules | `rebuild/server` | The same code, run in a web worker (`rebuild/browser/worker.ts`) |
| Store | SQLite (`rebuild/server/store.ts`) | The same record held in memory and kept in the browser's IndexedDB (`rebuild/browser/store.ts`) |
| Node modules the service uses | Node | Small stand-ins for hashing, buffers, paths and files (`rebuild/browser/shims`) |
| Sample documents and media | Read from `rebuild/testing/assets` | Built into the worker script |
| Site address | `/` | `/sgp-platform/v2/`, handled in `rebuild/client/base.ts`; pages keep writing paths from the root |

Each visitor works on a copy of their own. Nothing they save leaves their browser or reaches another visitor, and two tabs of the same browser share one copy. The copy returns to the starting data when a new version is published, after seven days, or when the visitor resets it from the page map, under About this demonstration. The passcode gate does not apply, and the data API and the MCP endpoint answer inside the page only, so another system or an assistant connects to the local or hosted build.

The preview exists to show the build on synthetic data. Access rules run in the visitor's browser there, which is no protection for real records; a deployment that holds real records runs the service on a server as described above.

### How the site is published

Pages replaces the whole site on every deployment, so `scripts/build-pages.mjs` builds both parts and puts them together: the earlier prototype, rebuilt unchanged from the commit it was published from (`0f8c064`) with its own dependencies, and the preview in the folder `v2/`. Pages has one not-found page for the whole site, which is where a reload or a pasted link inside the preview arrives; that page is given a few lines that pass such addresses to the preview. Nothing else of the earlier site changes.

The Pages workflow on GitHub is unchanged. It runs `npm run build` with the site address in `BASE_PATH`, and `scripts/build.mjs` takes that as the signal to build the Pages site; without a site address the same command builds the interface for the server. Pushing to `main` publishes.

## Checks

- `rebuild/tests/browser-backend.test.ts` runs the service on the browser store: the same starting data and table summary as the SQLite store, saving, the audit trail, carrying on from a kept copy, reset, files, exports, the data API and the MCP endpoint, and the stand-ins against Node's own hashing, encoding and paths.
- `rebuild/tests/structure.test.ts` and `rebuild/e2e/structure.spec.ts` cover the seven areas: the navigation of each of the ten user types, enquiries, visits, risks, the work plan, the annual report, allocation changes, results, the country check of stories, the programme set-up and the allocation picture, with accessibility and phone-width checks of the added pages.
- `npm run test:core` includes `rebuild/tests/workplan-integration.test.ts`: 27 tests of the step model, each new action and its permissions (NSC scoring and sessions, the results matrix, sectioned reports), the adapter, the feed and reconciliation, the data API scopes, the MCP protocol and access, the passcode gate and the reset.
- `npm run test:e2e` includes `rebuild/e2e/workplan-paths.spec.ts`: the six walkthroughs through the interface, steps 3 and 7, automated accessibility checks of the new screens, and a phone-width fit.
