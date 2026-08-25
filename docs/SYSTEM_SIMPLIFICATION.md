# System simplification and preservation contract

Generated 2026-08-23T04:05:38.634Z.

## Outcome

The signed-in implementation is focused on UNDP grant-management work without removing a public capability or established workspace page. It has six active role profiles over 29 cumulative first-level workspace destinations and 68 signed-in route patterns. Programme users retain role-specific workspaces; administration is one bounded role and route family.

## Non-negotiable preservation boundary

- All 22 established public routes remain in the canonical sitemap, including events, AI Knowledge Studio, grant and portfolio visualization, public exports, stories and knowledge.
- All 57 workspace route patterns and all 29 cumulative first-level workspace destinations remain available to an appropriate active role; UNDP assurance operations are assigned to CPMT.
- No mature page is deleted or replaced with a placeholder. This explicitly includes the full grant application editor, grant delivery, AMR/reporting, organizations, people, committees, country programmes, corrections and the six integrated GMS workspaces.
- Authorization remains role-, assignment-, record-, field-, lifecycle- and purpose-aware. Navigation remains an orientation layer rather than an authorization shortcut.

## Role-specific navigation matrix

Counts include Overview where the role has it and the shared Learning, Saved/AI History and Profile destinations. "Access" means bounded Platform Admin links.

| User type | Work | Access | Account | Total links |
| --- | ---: | ---: | ---: | ---: |
| Programme Assistant | 15 | 0 | 3 | 18 |
| TAG Reviewer | 7 | 0 | 3 | 10 |
| NSC Member / Chair | 7 | 0 | 3 | 10 |
| National Coordinator | 19 | 0 | 3 | 22 |
| CPMT programme user | 23 | 0 | 3 | 26 |
| Platform administrator | 0 | 5 | 1 | 6 |

The cumulative signed-in first-level inventory is 35 distinct destination URLs: 29 under `/workspace/*` (excluding `/workspace` itself), with the remaining destinations in the single UNDP administration area.

## Measured runtime reduction

| Layer | Before | Current | Reduction |
| --- | ---: | ---: | ---: |
| Browser route objects | 91 | 25 | 72.5% |
| Internal browser route objects | 68 | 2 | 97.1% |
| Browser metadata dependency path | 188,768 bytes | 28,706 bytes | 84.8% |
| Primary machine evidence | 705,516 bytes | 364,090 bytes | 48.4% |
| English public entry bundle | 1,600.71 kB | 483.54 kB | 69.8% |

The authored sitemap remains explicit for evidence and durable deep links. The browser compiles 91 canonical patterns into 25 objects, with all signed-in paths held in 2 protected nested route trees. Static children take priority over record parameters, so no unknown URL is accepted.

## Implemented simplifications

| Code | Area | Simplification | Preserved behavior |
| --- | --- | --- | --- |
| SIM-NAV-001 | Signed-in navigation | Use one typed destination catalogue with ordered role profiles and role-specific copy overrides. | Every role-specific link, label, order, page and account boundary. |
| SIM-AUTH-001 | Workspace authorization | Keep route entitlements independent from navigation presentation. | Existing assignment, record, lifecycle and role checks. |
| SIM-NAV-002 | Signed-in navigation rendering | Render workspace and the single UNDP administration rail through one shared component. | Role-specific workspace links, account grouping and nested-route highlighting. |
| SIM-ROUTE-001 | Browser route matching | Compile all signed-in paths into two constrained nested route trees: workspace and UNDP administration. | All 91 focused canonical URL patterns, route metadata, deep links, unknown-route rejection and authorization behavior. |
| SIM-ROUTE-002 | Historic route compatibility | Resolve retained legacy links through one exact map and data-driven prefix rules. | The 26 exact and 9 prefix public/workspace compatibility paths; obsolete administrative aliases are intentionally removed. |
| SIM-DATA-001 | Temporary backend persistence | Persist canonical state once and remove unused write-only SQL mirrors. | SQLite WAL durability, canonical state, sessions, evidence and report-output bytes, audit and public support. |
| SIM-DATA-002 | Platform administration | Read actual status and diagnostics, then route business changes to their canonical governed workspaces. | Five bounded Platform Admin destinations, reporting-cycle and data deep links, real diagnostics and retained audit. |
| SIM-DATA-003 | Unconsumed administrative configuration | Retire opaque notes and content overrides that no runtime feature consumed. | Actual reporting-cycle, programme, metadata and governed-record configuration in their owning workflows. |
| SIM-DATA-004 | Account preferences | Validate and write operational and privileged-account preferences through one canonical role-aware path. | Both compatibility endpoints, browser-local role preferences and divergent legacy values until an explicit user save resolves them. |
| SIM-WF-001 | Workflow rules | Share dependency-free workflow records, links, freezing and immutability rules between browser fallback and server enforcement. | Offline behavior, server authorization, immutable versions, review independence and monitoring evidence controls. |
| SIM-CONFIG-001 | Browser runtime configuration | Resolve backend, AI and partner adapter settings once and reuse the result across browser services. | The production public AI service, connected local proxy, optional approved adapters and static browser fallback. |
| SIM-API-001 | Operational API compatibility | Keep one explicit compatibility-alias registry and remove only the unused, undocumented calls alias. | Every documented programme, master-data, reporting, correction and document compatibility route. |
| SIM-META-001 | Workflow metadata artifacts | Serialize compact code references and resolve semantics from the canonical P/D/ST/WF catalogues. | All 31 WF journeys, 177 material children, RACI, document use, handoffs and validation. |
| SIM-META-002 | Route metadata traces | Store each route's WF code and resolve one shared trace per workflow. | Route-level traceability and metadata API/export evidence. |
| SIM-META-003 | Browser metadata loading | Load one compact route-to-WF index and a generated normalized display trace instead of rich workflow intersections. | All 31 workflows, 177 material children, UI traces, exports and the full authenticated metadata API. |
| SIM-PERF-001 | Public browser entry | Load signed-in pages and the three backend bridges only for roles and routes that use them. | Every public page, every developed workspace, connected persistence and offline fallback behavior. |
| SIM-I18N-001 | Translation delivery | Generate one audited projection per non-English locale and load only the selected language. | All seven interface languages, locale-aware URLs, RTL behavior and translation freshness checks. |
| SIM-CLEAN-001 | Unused runtime surface | Remove two unreferenced prototype modules and their unused search dependency. | Every rendered control, search journey, visualization and AI function. |
| SIM-GMS-001 | Integrated GMS modules | Use one typed registry for the six section, collection and workflow mappings. | Allocations, imports, budgets, QA, transitions, reporting and every tested export. |
| SIM-ARCH-001 | Delivery architecture | Retain one modular application and one temporary local backend; production-only services remain explicit gates. | Offline reference behavior and clean replacement seams for identity, storage, notifications and UNDP source systems. |
| SIM-DEV-001 | Connected test infrastructure | Keep disposable backend browser fixtures in the operating-system temporary directory on isolated default ports. | Durability, reload, migration, file and connected-browser coverage within each test run. |
| SIM-QUALITY-001 | Complexity regression prevention | Make unused locals and parameters compiler errors for browser and server code. | The existing strict type, unit, backend and browser validation pipeline. |

## Further opportunities reviewed and retained

| Area | Decision | Reason |
| --- | --- | --- |
| Canonical URL inventory | Retain 91 focused authored patterns | The 38 obsolete role-specific administration and platform-control patterns were removed. Two protected route trees retain every current public, workspace and Platform Admin deep link. |
| Persistent backend tables | Retain six bounded tables | Canonical state, sessions, evidence files, immutable report outputs, public support and audit have distinct security, retention and query behavior; obsolete settings and content overrides are removed. |
| Material metadata children | Retain 177 child codes | Each retained child meets the independent-characteristic rule and is exercised by a workflow; synthetic Platform Admin proposal/approval/publication children were removed. |
| Developed public and workspace pages | Retain all capabilities and page boundaries | They represent distinct user journeys and are already protected by route, role, export and browser regression tests. Lazy loading addresses startup cost without flattening the interface. |
| Documented API and historic URL compatibility | Retain only public and workspace compatibility surfaces | Obsolete administration aliases were removed; the remaining aliases still support current public or workspace links. |

## Complexity intentionally deferred

- Generic visual workflow/rules design: the current typed workflow families are clearer and fully tested.
- Microservices, event streams and separate read models: the modular monolith already provides appropriate boundaries for this stage.
- Parallel shells or duplicate master data: the existing role-aware shell and canonical operational records remain authoritative.
- Production-only identity, storage, notifications and UNDP system connectors: interfaces and closure gates remain documented until named owners and environments exist.

## Verification

`npm run validate:simplification` checks the public route baseline, all 29 protected workspace destinations, the six active role profiles, route/entitlement consistency and the no-removal invariants. The normal unit, backend, browser, export, metadata and build suites continue to verify behavior end to end.
