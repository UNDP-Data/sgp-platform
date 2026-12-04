# SGP rebuild — design specification

**Active design reset — 22 October 2026:** The [integrated Core prototype](../../rebuild/design/unified-system-2026-10-22/index.html) and [design rationale](../../rebuild/design/unified-system-2026-10-22/design-notes.html) supersede the three-direction, 20-workflow and dedicated-feature-screen catalogue. One design uses Dashboard, Grants, Programme and Publishing, with three shared layout modes: scope overview, collection and record canvas. Working scope is separate from selected record; opening a grant retains its originating view. A single grant opens directly to its overview. Plan, progress, evidence, results and reports are connected within the grant rather than isolated feature destinations.

All 87 image-study dispositions remain in the [design contract](../../rebuild/design/unified-system-2026-10-22/integrated-spec.json): 62 Core requirements have integrated homes; 25 KLP concepts are deferred. The register checks coverage and does not define navigation. The prototype demonstrates representative connected journeys with local sample state; it is not an implementation of all requirements. [Prototype validation](../../rebuild/design/unified-system-2026-10-22/validation-integrated.json) is separate from the existing application evidence below. The running app and database are unchanged by this design reset. Production implementation remains after the requested design confirmation.

Information architecture and visual alignment, 22 October 2026. This guide describes the current Core interface in `rebuild/client`, with `/api/core` as its service boundary. It is grounded in the consultation principles, handover register, access model and existing workflows. Core publishing and its released `/updates` pages are included; retained KLP interfaces and cross-agency expansion are outside this redesign.

All 17 generated design boards were completed and inspected before the visual-baseline implementation began. The [original design gallery](../../rebuild/design/visual-2026-10-22/index.html) records that process. The subsequent Dashboard redesign also began with **nine separate built-in image-generation boards**, reviewed before implementation: [Dashboard design gallery](../../rebuild/design/dashboard-2026-10-22/index.html). The four-area hierarchy follows the grant lifecycle and workspace-scale model below. Generated boards establish visual direction; their example photographs, metrics and controls are not evidence of available records or implemented capabilities. The interface uses the existing full-color logo, authorized records, retained map boundaries and available asset versions.

The preceding information-architecture milestone passed **243 unit/API tests, 47 browser workflows and 383 unique desktop/mobile/tablet checks across 184 named states**, with a successful production build. Its [interface gallery](../../rebuild/testing/ia-2026-10-22/visual/index.html), [Grants/report follow-up gallery](../../rebuild/testing/ia-2026-10-22/followup-visual/index.html) and [verification evidence](../../rebuild/testing/ia-2026-10-22/verification.json) remain historical evidence for that source revision. Those results combine 362 main checks and 43 follow-up checks, without double-counting 22 repeated report checks; the 20 scope-helper tests are included in the unit total. They record preservation of all 30 projects, 65 applications and 22 review accounts. The [preceding visual baseline](../../rebuild/testing/visual-2026-10-22/index.html) also remains archived.

**Dashboard verification passed:** **295 unit/API tests, 69 browser workflows and 407 unique desktop/mobile/tablet checks across 194 named states**, plus the production build. The 26 final Dashboard/editorial captures repeat existing scenarios after the last hierarchy refinement and are counted once. [Recorded verification](../../rebuild/testing/dashboard-2026-10-22/verification.json), [full interface gallery](../../rebuild/testing/dashboard-2026-10-22/visual/index.html) and [final Dashboard gallery](../../rebuild/testing/dashboard-2026-10-22/followup-visual/index.html) retain the results and source fingerprints. Ten live local checks also pass. All 30 projects, 65 applications, 22 sample accounts and 46 stored file versions are preserved. This Dashboard milestone does not certify the remaining feature-register requirements or external integrations.

## Product design decision

A grant is the continuous working context from application or direct approved registration through implementation and closure. Application and project records retain their separate IDs and authority, while the Grants register pairs reciprocal links into one case. A rejected or withdrawn application remains an application outcome; it does not become an awarded project. Direct registration does not fabricate an application. The grant editor retains structured sections, comments, evidence, save state and submitted versions.

The four working areas are **Dashboard, Grants, Programme and Publishing**, shown only where role capabilities allow them. Dashboard provides a personalized entry into the permitted workspace, with orientation and useful destinations first and attention items secondary. Grants contains the lifecycle register and funding calls. Programme contains work across grants: overview, reporting, finance, follow-up, library and reference management. Publishing contains editorial work and its source library. Administration, System operations, Help, search and notifications are utilities. The retained Knowledge & learning link leaves Core; it does not introduce KLP development.

Files are linked evidence and reusable source records, not a competing business hierarchy. Programme → Library, Publishing → Sources, grant evidence and the existing `/core/documents` bookmark use the same authorized asset records and versions. Reports are cross-grant or grant-specific authored records, not copies created by each navigation entry.

### Workspace scale

A workspace selector changes the view across areas. It never changes the account, assignments, authorities or server projection. Options come from authorized records and active assignments: **My scope**, available regional groups, countries and grants. **Global** is used only when an active business assignment explicitly covers the agency without country, project, organization or content restrictions. A broad six-country sample account is labelled My scope.

The default is a country for a country-wide national assignment, a grant for a genuinely single-grant-only assignment, and the full assigned context otherwise. An exact, fully assigned regional grouping can default to that region. A grantee's organization assignment can include multiple grants and applications; one currently visible project is not proof of a single-project assignment. The sample `reviewer` has one project and a separate pending application, so its default remains My scope.

Regional membership uses 134 unambiguous country/bureau pairs already present in the repository, with source path and checksum in `workspace-scope.ts`. It is a geographic view, not a new regional permission or a claim that current staff responsibilities match historical bureau membership. Unknown countries stay ungrouped. Partial or record-limited country/region choices say “assigned records” in the selector. The selected heading uses the concise geographic name; regional Programme headings also display the number of countries. My scope is presented as Your programmes, Editorial workspace, Your grants, System operations or Your workspace according to the account's capabilities. A single-country region wrapper is omitted.

Country views emphasize their programme; broader views compare countries. Selecting a grant reduces the main navigation to the relevant Grant and other permitted areas, without a Programme rollup. The account's saved workspace and URL `scope` remain separate from record authorization. An authorized direct project/application bookmark outside the selected view adopts that record's grant or country as its effective displayed context; returning to the originating view restores its query and workspace. Mixed-project or mixed-country reports are excluded intact from narrower views, including prior snapshots/history, rather than rewriting their narrative or checksum. Mixed-source publications are treated the same way. No database migration or assignment expansion accompanies this navigation change.

Country/region filtering distinguishes a known outside-country source from a linked row withheld by the server: an authorized publication or report does not disappear merely because its file, project or source record was not returned. Known foreign sources and embedded foreign geography exclude the whole authored record. Grant views remain stricter: a report-derived publication requires the exact accessible approved source snapshot, matching checksum and selected project ID, not just a matching count or country. Frozen content is never rewritten by the view filter.

## Delivered visual system

A modern editorial system uses a midnight navigation rail, strong sans-serif headlines, ultramarine actions, white working surfaces and mineral-gray context areas. Open ruled sections and readable data tables carry the hierarchy. Panels group a coherent form or record; they are not a card for every feature. Status uses text as well as color, and the interface avoids decorative metrics, invented imagery and introductory explanation where the action or field label is sufficient.

| Element | Implemented value |
| --- | --- |
| Working surface / contextual paper | `#FFFFFF` / `#F3F5F7` |
| Navigation / ink | `#142330` / `#17252F` |
| Secondary text / divider | `#526171` / `#DCE2E8` |
| Primary / hover / selected surface | `#3454D1` / `#253DA6` / `#EDF1FF` |
| Success badge | `#14634D` on `#E2F3EC` |
| Attention badge | `#79501A` on `#FFF1D6` |
| Neutral / error badge | `#455565` on `#EDF0F4` / `#A13930` on `#FCECEB` |
| Typography | Avenir Next where available, then native system sans; no serif headline layer |
| Main titles | Approximately 42–48px at desktop, weight 700–750, tight line-height; phone titles approximately 32–34px |
| Body / inputs / tables | 14–15px / 14px desktop and 16px in many phone forms / 13–14px body and 11–12px column labels |
| Metadata | Normally 11–12px; short uppercase overlines can be 10px; numerical values use tabular figures |
| Controls / surfaces | Shared action buttons and text/select controls have a 44px minimum height; 6px shared control corners, restrained 3–8px feature-surface corners |
| Focus / motion | Visible 3px focus outlines with offset; reduced-motion override; short state transitions |

Lucide icons provide action vocabulary, normally 16–20px. Icon-only controls have accessible names. Sea green and ochre are reserved for geographic/data accents, status and editorial quotation treatment. The public article can use larger 40–62px titles; its constrained studio preview scales the same renderer to the available column.

### Design-board coverage

| Boards | Screen families |
| --- | --- |
| 01–02 | Dashboard (labelled My work in the original board) and the searchable project register |
| 03–05 | Project overview/geography, delivery/finance, progress/evidence/history |
| 06–08 | Applications/calls, staged proposal editing, submitted-version review |
| 09–10 | Portfolio geography/measures and finance/reports/follow-up/data quality |
| 11–13 | Document/media library, publishing studio and released public articles |
| 14–16 | Programme setup, scoped administration/operations, help and shared controls |
| 17 | Phone navigation, forms, uploads, publication preview and confirmation states |

The later [Dashboard gallery](../../rebuild/design/dashboard-2026-10-22/index.html) contains nine role/scale boards: global programme viewer, regional reviewer, country coordinator, applicant, single-grant grantee, assigned reviewer, content editor, programme administrator and IT administrator. Its [gallery manifest](../../rebuild/design/dashboard-2026-10-22/gallery.json) links each image to the original [oversight prompts](../../rebuild/design/dashboard-2026-10-22/prompts-oversight.json), [grant-case prompts](../../rebuild/design/dashboard-2026-10-22/prompts-cases.json) or [editorial/administration prompts](../../rebuild/design/dashboard-2026-10-22/prompts-utilities.json), including saved output and inspection records. These extend the existing visual system rather than introducing nine separate products.

### Shell and responsive geometry

The existing full-color GEF SGP logo (`public/brand/sgp-logo-transparent.png`) appears in the navigation, loading screen and Core public masthead. It retains its original proportions and colors; a white backing preserves legibility against midnight navigation.

The desktop shell has a fixed 208px navigation rail and 68px topbar. Main content uses 38px top, 36px horizontal and 80px bottom padding, with a 1680px maximum width. At narrower desktop widths, horizontal padding reduces to 26px; above 1600px it grows to 48px. The header contains area/scope context, workspace search, notifications and account controls. The sidebar opens a searchable workspace selector derived from the active account's authorized data; choices filter that data without editing its assignments.

At 760px and below, navigation opens as a 280px overlay, the topbar is 64px and content padding is 28px 18px 60px. Project and application section navigation becomes horizontally scrollable or wrapping as appropriate. Form grids become single-column, while exact-value tables retain their columns inside keyboard-focusable scrolling regions. Native dialogs contain focus, recover focus after conditional actions, support Escape and restore focus on close.

The application editor uses a 195px desktop section rail. Review instead gives the submitted dossier and authorized review/decision actions separate adjacent columns. Project overview pairs narrative and actions with actual country geography. The publication studio occupies almost the viewport, with a persistent action bar and independently scrolling editor/preview columns; at 800px and below, Details and Preview select one pane at a time. Long mobile forms retain labelled inputs and deliberate action placement rather than shrinking controls.

### Implementation boundaries

| File or layer | Responsibility |
| --- | --- |
| `rebuild/client/styles.css` and `foundation.css` | Shared tokens, typography, shell, controls, dialogs and utility states |
| `rebuild/client/App.tsx` and `ui.tsx` | Area navigation, workspace selection, compatibility routes, shared semantics and focus behavior |
| `Dashboard.tsx` and `dashboard.css` | Personalized entry, scope exploration, contextual records and secondary attention |
| `dashboard-model.ts` and `dashboard-preferences.ts` | Authorized destination catalogue, role defaults, browser-local shortcut choices and actual visit history |
| `Grants.tsx` and `Programme.tsx` | Continuous grant register and cross-grant/editorial area composition |
| `workspace-scope.ts` and `shared/grant-cases.ts` | View-only geographic filtering and reciprocal application/project case grouping |
| `rebuild/client/records-design.css` | Scoped project, application, review, portfolio and record-form layouts |
| `rebuild/client/Geography.tsx` | Country outline/project point and interactive portfolio map using retained boundaries |
| `rebuild/client/workspace-design.css` | Scoped media library, publishing studio, public article, setup/access/help layouts |
| `Workspaces.tsx`, `NewsletterBuilder.tsx`, `PublicationArticle.tsx`, `PublicUpdates.tsx` | Working media/publishing composition and the shared editor/public article tree |

The redesign preserves the existing service contracts, record versions, role scopes and decision authorities. Layout classes do not replace server authorization or introduce new workflow states.

## Delivered screen composition

### Dashboard

Dashboard remains `/core/work` at every workspace level. The heading and optional contextual action lead into a ruled shortcut band, followed by the relevant country, grant, application, publication or system context. **All tools** exposes the remaining authorized destinations. New application, Register grant and content creation use the selected scope's actual creation authority; a broad reader assignment cannot widen a narrower editor assignment.

The default shortcut order is:

| Perspective | Default destinations, where permitted |
| --- | --- |
| Programme viewer/editor | Grants, Reports, Finance, Library |
| Reviewer | Applications, Grants, Reports, Library |
| Applicant/grantee | Applications, Funding calls, Grants, Library |
| Content editor | Stories, Newsletters, Source library, Grants |
| Programme administrator | Access, Organizations, People, Strategy |
| IT administrator | System operations, Help & resources |
| No active business access | Help & resources |
| Selected grant, across roles | Plan, Progress, Finance, Documents |

Up to four available destinations form the initial band; unavailable choices are omitted and other permitted destinations can fill the space. Mixed-role accounts retain their additional authorized tools. Grant-level publishing destinations remain available to content-authorized accounts and carry that exact grant scope. No new role or authority is introduced.

Broader programme views provide regional and country entry links with authorized counts and a retained-boundary map; regional geography fits the assigned countries. Country views provide a short grant/application index. Applicants can continue an editable proposal and reach their organization's other cases. A selected grant shows its identity, actual location context and direct links to its record sections. Content editors see **Your publications** immediately after shortcuts, followed by a compact country index without the globe. IT-only users receive services and processing follow-up. Empty business access provides guidance and support.

Country/grant exploration, ancestor links and the separate workspace selector keep Dashboard as the landing surface. Choosing a grant here opens `/core/work?scope=project:ID`; opening Plan, Progress or another shortcut then enters that record's actual section. Its contextual return link restores the grant Dashboard. Changing scope elsewhere retains the existing area/record navigation behavior. Scope continues to filter the authorized bootstrap projection and never grants access.

**Customize dashboard** selects and reorders up to six shortcuts, with Save, Cancel and Reset to defaults. Choices persist in this browser by account and workspace kind (`all`, `region`, `country`, `project`): country views share their country-level preference, while grant views have a separate preference. Every render filters saved choices through current permissions and scope; a stored destination is not authority. Storage failure leaves a session-only choice with a quiet status message. This is not a server-synced or cross-device preference system.

**Recently opened** contains actual project, application and publication visits, stored locally per account and filtered again against currently authorized, in-scope records. The latest four visible entries appear; no section is fabricated before a visit. **Needs attention** follows the primary content, shows four entries initially and expands on request. It is omitted when empty, allowing upcoming dates and open funding calls to share the available width. Editorial dashboards retain publication attention without unrelated project dates or funding calls. There is no real-time telemetry or generic task-creation module.

### Grants lifecycle register

`/core/grants` is the shared register, with All grants, Applications, Delivery and Closed views. Reciprocal application/project links produce one row; applications with no visible reciprocal project remain separate, and direct grants need no application. Requested and approved amounts retain their meaning and currency. Search, stage, country and status define the visible list; the country filter is omitted when the view has only one country and no explicit country filter. Paging shows 25 cases at a time while counts describe the complete filtered population. Filter changes return to page one. Funding calls, New application and Register grant are entry points according to authority. Existing application/project detail routes remain the working record surfaces, with a return link preserving the originating query, page and workspace.

### Awarded grant and project workspace

The retained `/core/projects` bookmark opens the awarded-project register, with its existing query/country/status state. The primary entry is now Grants. Authorized staff can register a project directly from a source or agreement ID without inventing a prior application. Cross-grant export and analysis live under Programme; project-specific export remains a ZIP from the workspace. This IA does not claim that all revised agreement/signature requirements are implemented.

The project workspace uses a bold identity header, status, organization and a ruled facts strip. An authorized reciprocal application link keeps the grant's origin reachable. Its six sections follow; Finance is shown only with the relevant permission:

- **Overview:** narrative, people and follow-ups sit beside a real country outline and project location. Sensitive precise points are withheld from the overview map. Start-up, changes and closure use clear action sections rather than an array of equal cards. Starting projects show the start-up checklist and available call/coordinator contacts. Project editing includes the country map picker, coordinates and sensitivity choice. A changed point outside the country requires an authorized exception; public projections omit exact sensitive location data.
- **Plan:** activity table and selected activity detail, evidence, threaded comments, review actions and approved project changes. Activity submission and acceptance are separate. Changes preserve the baseline and decision history.
- **Progress:** indicator observations, measurement method, field visits, community feedback and reports. Observation histories retain dates and evidence. Field visit forms provide location, evidence captions, consent and follow-up in a responsive layout. Recovery keeps the form inactive until the user resumes or discards the saved draft, and a server-version conflict remains distinct from a stored-draft problem. Prepare report creates a report for this grant; selecting a report opens the same `ReportDialog` used by Programme, within the grant route. It retains the original snapshot, review actions and permissions.
- **Finance:** source/status/as-of context, separate finance figures, cofinancing, instalments, requests, imported transactions and discrepancies. Instalment revisions retain reasons and prior values. Imported transaction values are read-only; a request cannot mark itself paid.
- **Documents:** grant assets and evidence from the authorized reciprocal application appear together, with their original file IDs, versions and hosts intact. Application-hosted files are labelled. Links open the shared original/version inspector; uploads retain their explicit host. The same records appear in Programme Library and Publishing Sources where permitted.
- **History:** chronological changes with actor/date, expandable stored detail and a text filter over event summary and actor. It is not a separate audit-reporting system.

Closure uses an explicit checklist and decision. Reopening requires an authorized reason. Closed project records remain readable. A final payment alone does not imply technical completion.

### Applications

Applications are a lifecycle view within Grants; Funding calls has its own entry there. The retained `/core/applications` index still provides its Applications/Calls switch and search/status filters. The editor has seven sections: About the project, Organization, Workplan, Results, Budget, Documents, Review & submit. Desktop editing uses a section rail and a readable working canvas; phone navigation scrolls above a single form column. Workplan activities have numbered form groups, while result and budget values retain structured tables. Completion marks supplement submission validation. A reciprocal awarded grant is available from the application header through Open grant.

Drafts save after a short editing pause and can also be saved explicitly. Local recovery retains unsaved input. A version conflict stops saving and offers the latest server draft or a local draft download; it does not silently overwrite. Budget totals stay separate by currency, with the grant-currency subtotal checked against the requested grant.

Comments, replies and resolution sit within each section. Submitted versions, screening, visible organization award history, reviewer assignment, review, recusal, minutes and decisions appear in Review & submit according to authority. Review & submit is a dedicated review desk within the application route: the submitted dossier/version comparison and authorized screening, assessment, minutes and decision controls occupy separate desktop columns. They stack on phones. Version comparison uses legible labelled values and horizontally scrollable exact-value tables; it never relabels draft data as a submitted snapshot. Section navigation remains available, and the submitted content stays distinguishable from the editable draft. Meeting packets export as ZIP. Approved applications can create a project carrying their workplan, results and evidence. Core grant management contains no AI assistant.

### Programme, portfolio and reports

Programme has Overview, Reports, Finance, Follow-up, Library and Manage sections. Data quality sits with Overview; Overdue and Calendar sit within Follow-up. Manage contains Organizations, Indicators, People and Strategy. Country scope shows the country outline and programme facts; broader scope compares countries and links into them. Funding calls belong to Grants. The existing Portfolio interface remains available by bookmark and supplies reporting, finance, quality and calendar components within Programme. Its search, country, theme and start-date filters further narrow the selected workspace. Money stays grouped by currency; Finance preserves source distinctions.

Reports are frozen snapshots with cutoff, template version, narrative, missing values and review status. Preparation, submission, return and approval are separate actions. Programme and grant Progress use the same report record and dialog; navigation does not create a duplicate report. Export uses the available illustrative CSV/XLSX templates; the interface does not certify an official approved reporting template. Data quality supports finding review and previewed batch theme changes. Cross-grant export has a compact column-selection dialog.

### Documents & media

A shared asset grid shows format, country, title, linked project/application, publication status and update date. The main toolbar has search, format and publication-status filters; country filtering appears when useful within the selected workspace and remains available on the standalone compatibility page. **More filters** reveals Updated from/to and Availability. Search covers title, description, tags and project title; dates are inclusive and results sort by latest update.

Image tiles load real supported originals lazily through authenticated requests and temporary blob URLs. Requests are tied to the active account/token and exact asset version, aborted on cleanup, and object URLs are revoked. Other formats use compact file-format treatments; missing/external originals are not fetched or replaced with illustrative photos. Selecting an asset opens a wide inspector with a large original preview/version/download side and a metadata/rights side. The inspector stacks on phones. Text originals and other scrolling regions can receive keyboard focus. Missing originals have a contextual support link. Version upload appears only for an eligible editable project/activity or application. Internal upload, nomination and approval for public use are distinct actions; approval requires explicit content-release authority.

### Publishing

Publishing has Editorial and Sources views. Editorial uses a searchable list with status filtering; Sources reuses the shared asset library. **More filters** reveals Publication type, Publication topic and Sort publications. Search includes titles, summaries, source names and topic tags. Sorting supports updated or published dates, newest or oldest first; records without a publication date appear last in publication-date sorting. Filtered empty results say No matching publications. Creating original or report-derived content in an explicitly selected grant workspace records that grant ID so the saved draft remains in the same context.

Typed entry links connect Dashboard to the existing studio: `kind=Story` or `kind=Newsletter` initializes the list filter and follows browser history; `new=Story`, `new=Newsletter`, `new=Country%20page` or `new=Resource` opens a draft of that type only when creation is authorized in the selected scope. Unknown type values do not create a new record. Closing clears the draft-opening parameter; unsaved edits retain their current editor/URL instead of silently changing type. An `item` link still opens the exact authorized record.

The editor is a composition studio in a viewport-sized native dialog. Desktop keeps the draft and live rendered output side by side, with separate scrolling columns and a persistent Save/review action bar. Details and Preview become pane switches on phones. Desktop/mobile preview controls alter the article width without changing its content. Types are Story, Country page, Newsletter and Resource. Save, submit, return, approve and publish are separate versioned actions. Return requires a note. Approval freezes the public projection and asset versions; publishing releases that approved version. An approved report can seed a Resource or Country page draft. Updating its source does not replace a live publication until approval and publication occur again.

Newsletters support original text, quote and link sections, reordering, removal/undo, templates, subject and preheader, as well as selection of published stories/resources. The preview includes the actual authored sections, frozen source summaries and exact linked-media versions. Editor preview and public output use the same `PublicationArticle` tree; the first supported image can lead the article, and other evidence/media retain accessible playback or download controls. Optional metadata and source selection remain secondary to composing the issue. The audience dry run displays eligible/excluded counts and a truthful zero-sent result. It does not send email. Optional topic, source, external-resource, featured and key-resource fields stay under a disclosure. Released public projections are available at `/updates`, with a searchable editorial archive and responsive article pages. Archive imagery also references only frozen released asset versions. Public pages do not request private bootstrap data.

### Programme setup, administration and help

Programme → Manage contains Organizations, Indicators, People and Strategy; Grants contains Funding calls. Readable reference tables lead to focused modal editors; wide fields span the form, and phone forms stack. Identity comparison shows match evidence and a preview before applying a merge mapping. Indicator and strategy changes create successor versions; previous versions remain available. Calls retain deadline revision history. Directory contacts do not grant access. The old `/core/setup` entry is rendered inside the Programme frame; its calls view preserves the selected call editor and provides a Funding calls link.

Administration uses a people/access register and a clearly separated assignment editor, with operational metrics drawn only from available data. Each assignment has its own role, country/project/organization/content scope, validity and explicit decision authority. Existing rows show their scope and authority independently. Programme administration does not confer automatic project editing or publication approval. System operations is separate: redacted services, jobs and technical access, with authorized failed-job retry.

Help & resources leads with searchable, versioned guidance, owner/status metadata and honest Sample labels where applicable. Support is adjacent on desktop and follows guidance on phones; existing requests and preferences remain separate ruled sections. Contextual support requests and resolution retain their existing actions. Newsletter preferences also live here. Account switching for local sample accounts is in the account menu; there is no account settings page.

## Role-dependent navigation

Public readers use released `/updates` content without private bootstrap access. Signed-in Core menus are deduplicated from active capabilities. Dashboard is common. Grants appears for project/application readers; in grant scope it becomes a direct Grant entry. Programme appears for programme readers outside grant scope. Publishing appears for content readers. Programme views further check report, file, finance and programme capabilities; administrative utilities remain separate. Help & resources and the retained Knowledge & learning link remain utilities.

A content editor works through Publishing and its source library; visible project context does not grant broad project access. A reviewer sees only assigned records, including separate application work. A grantee works with its own organization/cases. Programme viewers compare permitted country/project populations, while editors and administrators receive their own permitted actions. An IT-only account receives technical views rather than business records. A broad viewer plus narrow content editor can browse broadly but edit content only in the latter assignment. Independent scopes remain attached to their assignments; no ninth superuser role or new regional role is introduced. The shared landing route remains Dashboard; role-specific automatic route redirection is not claimed.

## Routes and screen archetypes

The implemented root is `/core`, with `/core/work` as the landing route. In the normal local build `/` also opens Dashboard; the public-only build retains the public root. Record IDs use path parameters. Recognized legacy links redirect through `rebuild/shared/routes.ts` to their current destination: for example, `/workspace` opens `/core/work` and `/platform-admin` opens `/core/admin`. Unmapped retired operational paths lead to `/core/unavailable`. The old operational screens are not reachable through these links, and a redirect never grants record access.

| Route | Delivered archetype |
| --- | --- |
| `/core/work` | Personalized destination band, permitted workspace exploration, actual recent visits and secondary attention |
| `/core/work?scope=project:ID` | Grant Dashboard with contextual identity, geography and direct record-section shortcuts |
| `/core/grants` | Unified lifecycle register; `q`, `stage`, `country` and `status` retain list state |
| `/core/grants/calls` | Funding calls within Grants |
| `/core/programme` | Scope-aware Programme overview; `view=reports`, `finance`, `follow-up`, `calendar`, `quality`, `library`, `organizations`, `indicators`, `people` or `strategies` selects its working view |
| `/core/programme?view=reports&report=:id` | Existing authored report in the Programme frame |
| `/core/programme?view=library&asset=:id` | Shared original/version inspector in Programme |
| `/core/projects` | Project register; `?q=`, `?country=` and `?status=` preserve search/filter state |
| `/core/projects/:id` | Overview with six project section links |
| `/core/projects/:id?tab=plan` | Activity table, selected detail and changes |
| `/core/projects/:id?tab=progress` | Observations, visits and community feedback |
| `/core/projects/:id?tab=progress&report=:id` | The shared report dialog within grant Progress |
| `/core/projects/:id?tab=finance` | Source-aware figures and linked finance tables |
| `/core/projects/:id?tab=documents` | Linked assets and uploads |
| `/core/projects/:id?tab=history` | Change timeline and details |
| `/core/applications` | Application table and Calls view |
| `/core/applications/:id?section=about` | Sectioned editor/review; also `organization`, `plan`, `results`, `budget`, `documents`, `submit` |
| `/core/portfolio` | Filtered overview; `?view=` can initialize `overview`, `follow-up`, `finance`, `reports`, `quality` or `calendar` |
| `/core/portfolio?view=reports&report=:id` | Report list with the selected report dialog open |
| `/core/documents` | Asset grid and original/version detail modal |
| `/core/publishing` | Editorial queue; `?item=:id` opens an authorized record; `view=sources&asset=:id` selects the shared source library |
| `/core/publishing?kind=Newsletter` | Typed editorial list; recognized `kind` follows URL/history |
| `/core/publishing?new=Story` | Authorized typed draft entry; also Newsletter, Country page or Resource, with the current scope retained |
| `/core/setup` | Compatibility entry into Programme management; `section` maps to the corresponding view |
| `/core/setup?section=calls&record=:id` | Compatibility call table/editor inside the shared frame; retains the exact selected call and links to Funding calls |
| `/core/admin` | Programme administration and assignment editor |
| `/core/operations` | Technical service/job and access views |
| `/core/help` | Resources, support and preferences; `?context=` prefills support, `?resource=templates` initializes resource category |
| `/updates` | Released archive; `?item=:id` opens a released article using public-only data |

The `scope` query selects a workspace; a per-account preference supplies it when absent. Area navigation retains scope, while record IDs retain their original authorization checks. Programme and Publishing section links use `view`; their record links use `report`, `asset`, `record` or `item`. Report, asset and publication selection follows the query, and closing removes the corresponding item parameter. Unsaved record edits retain their current draft/URL instead of silently switching to another record. Project section changes write `tab` (the older `section` alias remains accepted); application section changes write `section`. The retained `/core/projects`, `/core/applications`, `/core/portfolio`, `/core/documents` and `/core/setup` bookmarks remain usable without changing record IDs. Grant query, stage, country, status, page and workspace return state remain available after opening a record. Other local list/dialog/scroll state is not a universal saved-view system. Retained KLP routes remain outside Core.

## Form and record states

| State | Delivered treatment |
| --- | --- |
| Initial loading / unavailable local service | Opening-workspace screen; service failure provides Reconnect |
| Draft editing / saving / saved | Quiet live status, explicit Save draft and debounced application save |
| Save failure / version conflict | Persistent error; preserve application input, stop conflicting autosave, offer recovery; visit draft recovery distinguishes stored-data and server-version conflicts |
| Missing submission inputs | Review & submit lists unmet requirements; draft saving remains available |
| Upload active / interrupted | Progress, cancellation/pause and stable-identity retry; no offline-sync claim |
| Submitted / returned | Status and retained submission snapshots; revision/review actions follow authority |
| Read-only | Content remains visible; edit actions are hidden and form controls read-only where shared |
| Missing or unauthorized record | Neutral unavailable state with return link, without hidden record details |
| Empty filtered results | Matching-results message; existing filter values remain |
| Missing finance / source failure | Distinct unavailable, stale and zero values in the relevant view |
| Public release | Shared article renderer, exact approved media versions, explicit approval and separate publication |

## Boundaries and continuing validation

The redesign now includes real authorized image thumbnails, project/portfolio maps, a desktop review desk, responsive composition studio, larger shared controls and persistent project-filter return state. These are implemented, not future blueprint items.

The workspace selector and four-area hierarchy retain the historical IA verification above. Personalized Dashboard composition and local shortcut/visit preferences are implemented, with integrated verification recorded above. Universal saved views/detail drawers, photographic project headers, a table/map toggle for the grant register, adjustable density and a separate account-settings page remain outside this slice. The project history text filter is implemented; advanced audit filtering is not claimed. The account menu and Help retain available account/preferences functions. The mobile navigation drawer is separate from a universal record-detail drawer.

The visual work does not add production identity provisioning, full offline synchronization, official reporting-template certification, outbound newsletter delivery, campaign scheduling or KLP/community features. Those capabilities must be assessed against their own register and integration evidence.

## Visual verification

Use the [original generated design gallery](../../rebuild/design/visual-2026-10-22/index.html) and [nine Dashboard boards](../../rebuild/design/dashboard-2026-10-22/index.html) for intent. The [historical IA interface gallery](../../rebuild/testing/ia-2026-10-22/visual/index.html) and [Grants/report follow-up gallery](../../rebuild/testing/ia-2026-10-22/followup-visual/index.html) preserve their own coverage plans and manifests. Their [combined visual evidence](../../rebuild/testing/ia-2026-10-22/visual-verification.json) counts each viewport/scenario once for that revision.

The new [Dashboard visual catalogue](../../rebuild/visual/dashboard.visual.spec.ts) adds nine role/scale states and customization, captured in 24 desktop/mobile/tablet checks. [Dashboard workflow tests](../../rebuild/e2e/dashboard.spec.ts) cover destination permissions, ancestor/drill/return flow, saved order/reset, account and workspace-level isolation, six-choice limits, scoped creation, attention expansion and actual recent visits. Typed publication-entry tests cover the connected editorial routes. The full-run results and final Dashboard captures are recorded in the verification block above.

Desktop, tablet and 390px phone review covers shell controls, all major record families, forms, dialogs, published articles and representative read-only/review states. Checks include keyboard access to scrolling regions, labelled controls, focus containment/restoration, long content, table scrolling, contrast, page overflow and actual media loading. Visual inspection supplements automated accessibility checks: cramped but technically non-overflowing mobile titles and inherited public-card layout rules required explicit visual correction.

Functional validation remains separate: saved visits must survive reload; draft recovery must preserve input; submitted comparisons must retain version meaning; permissions and independent assignment scopes must remain unchanged; and public releases must contain only approved content and exact released asset versions. A completed visual screenshot or accessibility pass is not a declaration that every feature acceptance criterion has been met.

## Motion and interaction — 22 October 2026

Core and Core public updates share short, interruptible transitions. Area, workspace and record-section navigation uses a 200ms content transition while the shell stays stable. Search and typing remain immediate. Unsupported browsers use normal navigation; reduced-motion preferences disable movement, including when changed during an interaction.

Dialogs enter in 200ms; explicit close, Escape and backdrop dismissal use a 120ms exit while retaining native focus containment and restoration. Cancelling an unsaved-changes confirmation restores the editor. Saving never waits for an animation. Menus become inert during their 130ms exit, the mobile sidebar slides in 240ms, and native disclosures expand or collapse in 200ms with rapid reversal supported.

Shortcut and newsletter-section reordering, and changes to supported record lists, use 180ms position transitions without replacing form controls or losing focus. Buttons, links, cards, inputs and progress indicators provide restrained hover, press, focus and change feedback. This is a shared interaction layer, not additional dashboard content.

The [motion verification](../../rebuild/testing/motion-2026-10-22/verification.json) records 295 unit/API tests, 78 browser workflows and 52 targeted responsive checks. The [live interaction preview](../../rebuild/testing/motion-2026-10-22/live/motion-preview.webm) demonstrates navigation, record sections, dialog dismissal, shortcut reordering and disclosure transitions.

## Original country assets — 22 October 2026

Core reuses the original 249-country GeoJSON and D3 projections; shared programme maps now provide accessible zoom/reset controls and retain assigned-country keyboard drill-down. Country dashboards pair the boundary with existing SGP photography where available. Programme country views show the archived country profile, original funding/project figures, and expandable publication/story links. The compact archive date distinguishes those figures from the live workspace metrics.

The curated catalogue at `public/core/country-reference.json` carries all 132 country profiles from the original `public/generated/portfolio/data/content-profiles.json`, captured 14 July 2026, and references ten existing photographs under `public/media/grants/`. Photography captions link to the original SGP source. `scripts/import-country-reference.py` regenerates the catalogue and records the profile-source checksum. Country boundaries retain their existing authoritative provenance file. No synthetic funding-call deadlines, copied page-navigation text or archived personnel contacts are presented as current country information. Countries without local photographs retain their map and profile.

## Dashboard as a personal landing page — 22 October 2026

The Dashboard now opens with a compact page toolbar and workspace ancestry, followed by a personal welcome and a scope/role-specific headline. Existing authorized primary actions sit in the welcome area. Country photography appears once in this opening panel; country reference metadata remains beside the map below. Where no country photograph applies, a quiet geometric panel identifies the workspace. The same structure serves global/regional oversight, country coordination, project work, applicants, reviewers, publishing and administration.

Customizable tools are presented as clear destination cards immediately beneath the welcome. Geographic exploration and actual work records follow; attention items and dates stay secondary. The page retains the Dashboard name and current scopes, permissions and shortcut preferences.

## Adaptive record cards — 22 October 2026

The unified grant register, standalone applications and awarded grants share a responsive card component. Up to four visible records use expanded cards with summary, organization and contextual metadata; up to twelve filtered records use standard cards with organization and delivery/call context; larger registers use compact cards with country, status, title/reference and amount. The record page retains full detail at every density.

A container-size observer adapts columns to the actual workspace width. Rows are balanced so the last row does not leave a lone oversized card or empty grid cells. The final page uses its visible record count to choose a useful detail tier. Titles wrap; summaries are clamped; phone layouts use one column. Filtering, scope, pagination and record-return URLs retain their existing behavior. Shared list motion follows the card slots without remounting the records.
