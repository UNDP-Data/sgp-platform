# SGP Core rebuild

The replacement workspace is implemented separately in `rebuild/`. It uses the consultation workbook's 87 feature IDs and role assignments, with Projects, Applications, Portfolio and Documents as its main working areas. The original implementation is preserved at Git commit `0f8c064`; it is a reference, not an alternate signed-in workspace.

The active authority is the [updated register received 22 October](../../SGP_Rebuild_Handover/inputs/SGP_Feature_Register.xlsx). All 62 Core features are in scope, including newsletters and publishing. The 25 KLP features and cross-agency development are excluded. Read [WORKPLAN.md](WORKPLAN.md) for delivery order and the updated requirements, [repair progress](../../rebuild/planning/progress.json) for current evidence, and [AUDIT.md](AUDIT.md) for the historical assessment. `DESIGN.md` describes screens and structure; `features.json` links requirements and evidence; `routes.json` records route dispositions.

The historical audit found **3 features with no identified gaps, 47 partial, 8 broken, 16 missing and 13 with external dependencies** against the previous register. Subsequent repairs and the ten changed Core requirements require fresh evidence. The updated plan preserves all 209 historical criteria and adds 25 dated checks; it does not label planned work as complete.

The complete Core visual redesign was implemented after generating and inspecting [17 design boards](../../rebuild/design/visual-2026-10-22/index.html). It covers the shell, projects, applications, portfolio, media, publishing, setup, access, operations, help and mobile forms. [The screen review gallery](../../rebuild/testing/visual-2026-10-22/index.html) contains 429 captures from **321 passing desktop/mobile/tablet checks**, with automated accessibility results and manual advisories retained. The previous client is archived at `.local/rebuild/backups/client-before-visual-redesign-2026-10-22.tgz`.

Current repair verification: **203 unit/API tests and 31 browser journeys pass**, and the production build succeeds. This covers the recorded search, application, visit, follow-up, bulk-correction, newsletter-preview and source-authority repairs. Full Core acceptance remains in progress. The review database is preserved with 30 projects, 65 applications and 22 accounts.

## Run and check

From the repository root, with Node.js 22 or 24 and dependencies installed:

```sh
npm run dev:full
```

Open the address printed by Vite, then `/core/work`. The local service listens on `127.0.0.1:8787` by default. The account menu selects synthetic named accounts for programme, grantee, reviewer, content, administration, IT and combined-role checks. Selection creates a server session; it does not grant permissions through a URL or browser role value.

```sh
npm run test:core
npm run typecheck:core
npm run build
npm run test:e2e
npm run register:check
npm run plan:check
npm run progress:check
```

`npm run audit:check` checks the frozen historical audit against its recorded code and evidence; later repairs deliberately invalidate its implementation fingerprint. Use current test results and repair progress for the changed build.

The built application can be served by `npm run dev:backend` from `dist/`. `SGP_BACKEND_PORT` changes the service port; set `SGP_BACKEND_URL` to the matching address for Vite's proxy. `SGP_CORE_DATABASE` selects an alternative database path for an isolated run. These Core commands do not regenerate the old prototype's source files.

## Architecture and data

| Part | Responsibility |
| --- | --- |
| `rebuild/client` | New React shell, project workspace, applications, reporting, documents, publishing and role-specific utilities |
| `rebuild/shared/model.ts` | Explicit project, application, asset, report and publication records |
| `rebuild/shared/policy.ts` | Independently scoped role assignments and separate approval authorities |
| `rebuild/shared/routes.ts` | Safe legacy navigation mapping; record identifiers are retained or explicitly unavailable |
| `rebuild/server/domain.ts` | Validated domain actions, scoped response projections and audit |
| `rebuild/server/reporting.ts` | Frozen report snapshots, aggregation rules, CSV and XLSX output |
| `rebuild/server/publishing.ts` | Editorial review, exact-version approval and a public allowlist |
| `rebuild/server/governance.ts` | Reviewed identity mappings and immutable reference-data revisions |
| `rebuild/server/store.ts` | SQLite persistence, sessions, binary file versions and atomic updates |

The default database is `.local/rebuild/review-complete-v1.sqlite`, separate from previous databases. It holds a versioned JSON domain aggregate, sessions, binary file versions and the review dataset manifest. A write runs within a SQLite transaction and either saves the entire validated change or rolls back. Mutable records require their current version. Existing databases are never automatically reseeded. Set `SGP_CORE_DATASET=compact` to use the smaller original test fixture in a separate database.

Authorization is checked against a single matching role assignment. A wide portfolio-viewer assignment cannot extend a narrower editing assignment. Programme administration and technical operations are separate; neither silently grants grant decisions, report approval or publication authority. Server responses redact restricted assets, protected locations and financial fields when the relevant permission is absent. Download and frozen-report requests repeat record-level checks.

Reports preserve their source cutoff, captured definitions, checksum and submission versions. Missing data remains missing, currencies remain separate, and overlapping/non-additive measures are not totalled. CSV escapes formula-like strings; XLSX uses literal string cells and numeric cells. The supplied workbook is an explicitly identified sample template (`illustrative-local-v1`). It is not represented as an approved donor form.

Publication preparation, approval and release are separate actions. A live public projection stays unchanged while its next version is drafted. Release includes only selected content and approved asset versions with rights, consent and credit. Public portfolio updates come from an approved report and retain its date and checksum; they exclude protected project payloads. Newsletter source summaries are frozen at approval. The local distribution adapter prepares an audience, excludes opt-outs and records **zero sent**.

## Working interfaces

All operational endpoints begin `/api/core`. Requests after local session creation use the returned bearer token.

| Interface | Main paths |
| --- | --- |
| Session and scoped data | `POST /session`, `DELETE /session`, `GET /bootstrap` |
| Projects and files | `/projects`, `/projects/:id`, `/projects/:id/:section`, `/assets/upload`, `/assets/:id/download` |
| Applications | `/applications`, `/applications/:id`, `/applications/:id/:action` |
| Report preparation/review | `/reports`, `/reports/:id`, `/reports/:id/submit`, `/return`, `/approve` |
| Report outputs | `GET /reports/:id/export` for CSV; `?format=xlsx` for workbook |
| Publishing | `/publishing`, `/publishing/:id`, `/publishing/:id/submit`, `/return`, `/approve`, `/publish` |
| Newsletter | `GET /publishing/:id/preview`, `POST /publishing/:id/delivery`, `PATCH /subscriptions` |
| Public release | `GET /public/publications`, `GET /public/portfolio`, `/public/assets/:id/download?version=…` |

Updates and state transitions require `expectedVersion`. Report return requires a note. Approving a report with missing values requires both `acceptMissing: true` and a reason. Publishing requires approval of the exact current content version. A new public portfolio draft uses `sourceReportId` on `POST /publishing`.

`/publications` is an equivalent publishing endpoint alias used by the client. Setup, quality, account administration, support and technical operations endpoints are listed in `routes.json`.

Public KLP paths such as `/funding`, `/portfolio`, `/knowledge`, `/stories`, `/community` and `/help` remain isolated. `/updates` shows newly released local content. Old signed-in `/workspace`, `/platform-admin`, `/admin` and `/it-admin` navigation either maps to a meaningful scoped Core destination or shows unavailable. Unknown child record IDs are never discarded into a wider list. The new service does not serve the old operational API.

## Migration and rollback

The normal workspace starts with the six-country synthetic review dataset described below. A separate migration rehearsal reads the legacy schema-13 fixture without opening the old database constructor, writes a fresh SQLite database and keeps a complete original source archive. The recorded rehearsal reconciles one grant, three organizations, USD 48,000 and both source grant identifiers. Missing approved end date and unconfirmed legacy stage remain explicit exceptions. See `migration-evidence.json`; run `npm run migration:rehearse` to repeat it. No production records are imported, rewritten or deleted. Organization merge records retain source identifiers and source links; immutable strategy and indicator versions preserve historical references. A real import must preserve those mappings and reconcile representative source rows, attachments, finance meanings and authorized audiences before promotion.

For an independent clean run, select a new `SGP_CORE_DATABASE` path rather than removing existing data. To retain work before switching versions, stop the local server and copy the complete `.local/rebuild/` directory, including any SQLite journal files. Keep that copy private because it can include uploaded files and sessions.

To inspect the old implementation, create a separate checkout at `0f8c064`; do not overwrite the rebuilt directory or point the old server at the new database. Returning to the rebuild means using its branch and original Core database. There is no destructive database down-migration.

## Review dataset

Version **2026-10-21.1**, reference date **21 October 2026**. All people, organizations, awards and evidence are synthetic. The dataset represents the implemented Core workflows and feeds approved content to `/updates`; retained public KLP catalogues stay separate.

| Records | Count |
| --- | ---: |
| Countries / agencies / grant currencies | 6 / 2 / 3 |
| Accounts / role types | 22 / 8 |
| Projects / grant applications | 30 / 65 |
| Calls / organizations | 31 / 32 |
| Activities / indicator observations / field visits | 120 / 150 / 24 |
| Finance transactions / payment requests | 169 / 42 |
| Reports / editorial records | 25 / 19 |
| Document and media records / stored file versions | 47 / 46 |

Open `/core/work`, then use the account menu at the upper right. Its search accepts a name, role or account ID. Start with Daniel for the six-country portfolio, Amina for delivery and grants, Grace for grantee work, and Maya for publishing. Daniel sees 29 UNDP projects; Ravi's separate UNOPS project is intentionally excluded.

| Account IDs | Names | Review scope |
| --- | --- | --- |
| `amina`, `nino` | Amina Hassan; Nino Beridze | Kenya and Georgia programme editors, respectively |
| `npl-editor`, `per-editor` | Mira Adhikari; Lucía Salazar | Nepal and Peru programme editors |
| `sen-editor`, `fji-editor` | Moussa Diarra; Litia Vakalala | Senegal and Fiji programme editors |
| `grantee`, `grantee2` | Grace Wanjiku; Peter Mwangi | Two separate Kenya organizations |
| `npl-grantee`, `fji-grantee` | Sita Rana; Ana Bale | Nepal and Fiji grantee organizations |
| `reviewer` | Sofia Martins | Assigned Kenya project and application only |
| `regional-reviewer` | Elena Marin | Review and approval across the six UNDP country portfolios |
| `viewer` | Daniel Okoro | Six-country UNDP portfolio, read only |
| `content` | Maya Costa | Editorial preparation, approval and public release |
| `combined` | Leila Haddad | Six-country viewing; editorial authority limited to Kenya |
| `admin` | Owen Bennett | Programme administration and reference data |
| `it` | Alex Chen | Technical operations without business-record access |
| `public` | Public visitor | Released public content; no operational records |
| `editor-no-approval` | Lena Otieno | Kenya editing without award/report/plan approval authority |
| `expired`, `revoked` | Irene Muli; Samuel Kato | Expired and revoked access scenarios |
| `agency` | Ravi Sen | Separate UNOPS project `FJI-005` |

Every country has five projects: suffix `001` Active, `002` Closing, `003` On hold, `004` Starting and `005` Closed. Every country also has current applications in all seven states; Kenya's `APP-KEN-001` through `007` cover Submitted, Draft, In review, Changes requested, Approved, Unsuccessful and Withdrawn. Historical awards retain their submitted versions and link to projects. `PER-005` deliberately represents a legacy project whose original application is unavailable.

Useful review paths:

- **Delivery:** `KEN-001` has draft, submitted, returned and accepted activities, measurable results, monitoring notes, evidence and payment follow-up.
- **Finance and closure:** `KEN-002` has stale source finance; `KEN-003` has unavailable source finance and a protected location. `GEO-002` is fully paid but still awaiting technical closure. `KEN-005` is closed with its required acceptance history.
- **Plan governance:** `KEN-004` has an approved grant adjustment effective 1 November 2026. `NPL-003` has a proposed extension; `PER-003` has a rejected adjustment. Original values remain available for earlier reporting cutoffs.
- **Reports:** Portfolio contains draft, submitted, returned and approved reports, across Interim, Final, AMR, Donor and Factsheet forms. Stored snapshots retain their cutoff, definitions and checksum. Missing values, verified zeros, overlapping participant counts and separate currencies are represented.
- **Evidence:** Documents contains readable PDFs, formula workbooks, CSV registers, text notes, diagrams, playable audio and video. Kenya's agreement has earlier versions. Missing originals and external-only files have explicit availability. Select a project export's files to retrieve their stored versions together.
- **Publishing:** Maya can review all five editorial stages, approved newsletters and a report-based portfolio update. A live Kenya story also has unpublished draft edits, so the approved public version can be compared with its next draft. Local newsletter delivery records zero sent.
- **Administration:** Owen can inspect unconfirmed Kenya organization matches and a confirmed Georgia alias, reference-data revisions and role assignments. Alex sees healthy, degraded and failed service/job examples. Help contains open and resolved support requests.

Independent acceptance totals are **USD 1,157,000**, **EUR 73,000** and **FJD 95,000**. They are never added across currencies. The FJD award belongs to the isolated agency. These literals are checked separately from the generator.

`rebuild/testing/review.ts` produces the same state and original bytes for the app and browser tests. Its manifest records the version, reference date, counts, coverage and checksums. `npm run data:prepare -- <new-database-path>` creates an independent SQLite database plus an adjacent manifest and refuses to overwrite an existing database. Your review changes persist across restarts. Browser tests use a temporary database and reset only that database before each journey, with a fixed clock for deadlines and effective dates. They never reset the app's review database.

The journey inventory in `rebuild/testing/journeys.ts` maps J01–J22 to actual test names, actors, records and expected outcomes. Browser execution results are written to `rebuild/test-results/core-results.json`; traces and screenshots are retained for failures. Dataset integrity tests additionally check reproducibility, independent totals, cross-record links, frozen reports, byte hashes, valid file formats and persistence.

## External integration boundary

Quantum, production identity, approved report templates, mailing service, CMS deployment, PIMS+ access and legacy transfer still require their actual contracts or credentials. Local adapters and fixtures demonstrate their bounded behavior; no synthetic job, delivery or approval is proof that an external system accepted it. Azure deployment/approval evidence is not generated by this build. Feature records distinguish verified local behavior from these dependencies and from any acceptance gaps.

## Verification and scope

The regression run reviewed on 22 October 2026 passed **109 automated Core tests**, **22 browser tests**, strict TypeScript checking and the production build. All J01–J22 journeys pass against the review dataset, with no skips or retries. Coverage includes grant application entry and award, project creation and audit, draft/session persistence across restart, upload interruption and idempotent retry, activity review, dated plan changes and indicators, frozen reports, payment reconciliation, closure locks, identity review, eight original file formats, selected exports, public release, role restrictions, IT isolation, mobile field visits and retired routes. J21 separately tests the preserved legacy migration fixture. Automated WCAG 2 A/AA checks passed on five main views; the field-visit journey also checks a 390px viewport. These checks cover the recorded journeys, rather than every possible feature combination or a complete manual accessibility audit. Additional disposable probes found the failures listed in [AUDIT.md](AUDIT.md).

The document and publishing journeys also exercise inclusive date/availability filters, type/topic filters, selectable date ordering, empty results and notification links. The loaded production build was checked at port 8787 with 29 visible UNDP projects, 22 accounts and nine released public items; there were no JavaScript page errors. Desktop and mobile screenshots are stored in `screenshots/review-*.png`. The public production build passed with `/sgp-platform/` as its deployment base path; Chrome smoke checks of the homepage and knowledge page produced no page errors. The backend regression confirms retired API paths return JSON 404 before the application-page fallback.

All **87 feature IDs and 209 acceptance criteria** now have audited dispositions and evidence. The earlier **51 changed and verified** assessment is superseded: the full-register assessment is **3 verified, 47 partial, 8 broken, 16 missing and 13 external dependencies**. The active work comprises the workbook's 55 P1/P2 Core features plus basic administration F006; the 31 previously deferred rows comprise six optional P3 Core features and 25 wider KLP P4 features. Their original scope is preserved separately from their current implementation status.

The audit links **191 actual records**, validates the loaded dataset and original file checksums, and records **134 successful navigation checks** across all 22 accounts and the main public sections. Sixty features link to Core records and three to retained public catalogues, with one overlap; 25 features have no dedicated linked fixture. Retained public KLP catalogues remain separate from Core. There is no complete end-to-end dataset or acceptance coverage for the unbuilt workflows. Run `npm run audit:check` to validate the register links and recorded evidence; passing that check means traceability is intact, not that the outstanding features are complete.

The migration rehearsal separately reconciles source counts, grant amounts and identifiers while preserving the source archive. Report workbook structure was also read independently with an XLSX reader to check sheet names, Unicode, numeric zero and blank missing values. The supplied records and service responses are synthetic local fixtures; the build is ready for local review and does not establish production deployment or external service approval.
