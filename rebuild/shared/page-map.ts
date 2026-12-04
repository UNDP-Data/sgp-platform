/** The page map: every page of the portal, the user types that see it, and what each one does there. Shown at /core/guide. */
export const MAP_LEVELS = { E: 'Edits', P: 'Prepares', A: 'Approves', R: 'Reviews', V: 'Views' } as const;
export type MapLevel = keyof typeof MAP_LEVELS;
export const MAP_AREAS: [string, string][] = [['public', 'Public pages'], ['home', 'Home'], ['applications', 'Applications'], ['grants', 'Grants'], ['finance', 'Finance'], ['reporting', 'Reporting'], ['programme', 'Programme'], ['library', 'Library'], ['account', 'Help and administration']];

// id, area, name, what the page holds
const PAGE_ROWS: [string, string, string, string, string?, string?][] = [
  ['landing', 'public', 'Sign-in page', 'Programme figures from the records, and sign-in by user type.', 'now'],
  ['updates', 'public', 'Public updates', 'Published stories and country updates, open without an account.', 'now'],
  ['home', 'home', 'Home', 'What is waiting for the person, key figures, shortcuts and coming dates.', 'moves', 'Tasks now come before the list of records. Each user type has its own heading, figures and shortcuts.'],
  ['tasks', 'home', 'Tasks', 'Everything waiting for the person in one list: late, due soon, and by kind of work.', 'new', 'Replaces the separate waiting lists.'],
  ['search', 'home', 'Search', 'Pages, grants, applications, organisations, people, files, reports and publications.', 'moves', 'Now finds pages, organisations and people as well.'],
  ['notifications', 'home', 'Notifications', 'Decisions and requests addressed to the person, under the bell.', 'now'],
  ['apps', 'applications', 'Applications', 'Applications inside the call they answer, each with its stage, its next step and who it is waiting on.', 'moves', 'Has its own area, and opens on the level each user type works at.'],
  ['enquiries', 'applications', 'Enquiries', 'What arrives by email, phone, WhatsApp or in person before an application exists. Accepted into a draft application, or closed with a reason.', 'new'],
  ['calls', 'applications', 'Funding calls', 'Open and past calls, with criteria, ceiling and closing date.', 'now'],
  ['form', 'applications', 'Application form', 'About, organisation, workplan, results, budget, safeguards and inclusion, monitoring and sustainability, documents, submit.', 'moves', 'Two sections added: safeguards and inclusion, monitoring and sustainability.'],
  ['review', 'applications', 'Review and decision', 'Eligibility screening, the technical review, NSC scorecards, the minuted session and the chair’s confirmation.', 'moves', 'One page for the whole of step 2. The committee’s average counts its members only.'],
  ['register', 'grants', 'Grants', 'Awarded grants by status, with the step each has reached, the share paid and what needs attention.', 'moves', 'Awarded grants only, and opens on the level each user type works at.'],
  ['overview', 'grants', 'Grant overview and steps', 'Summary, the seven steps and the grant’s dates.', 'now'],
  ['agreement', 'grants', 'Agreement and setup', 'Signed agreement, vendor form and the instalment plan.', 'now'],
  ['matrix', 'grants', 'Results matrix and activities', 'Results, indicators, activities and budget lines, with revisions.', 'now'],
  ['activity', 'grants', 'Activity reports', 'Progress, amount claimed and evidence for each activity, with the grant’s visits and risks below.', 'moves', 'Shows the visits shared with the grantee and the conditions that apply to the grant.'],
  ['changes', 'grants', 'Reports, changes and payments', 'Interim and final reports, amendments, payment requests, cofinancing and reconciliation on the grant.', 'now'],
  ['closure', 'grants', 'Closure and after', 'Closure requirements fact by fact, and follow-up visits after the grant has closed.', 'now'],
  ['gdocs', 'grants', 'Grant documents', 'Required documents by stage, uploads, versions and photos.', 'now'],
  ['history', 'grants', 'Grant history', 'Who changed what, and when.', 'now'],
  ['monitoring', 'grants', 'Monitoring', 'Visits across grants: planned, written up, signed off, and the follow-up each one left.', 'new'],
  ['risks', 'grants', 'Risks and safeguards', 'Conditions that protect people and the environment, and risks to delivery, each with an owner and a date.', 'new', 'One record for risks, safeguards and issues. It appears on the grant and across the country.'],
  ['payreq', 'finance', 'Payment requests', 'Requests against instalments across grants, from preparation to payment.', 'new', 'The cross-grant list is new. Each request is still made on its grant.'],
  ['budget', 'finance', 'Budget and allocations', 'Where each allocation stands, changes to allocations, and finance by country and by grant.', 'moves', 'Finance by country and Allocations are one page. A change is recorded by one administrator and decided by another.'],
  ['feed', 'finance', 'Finance feed', 'Daily transactions from Quantum matched to grants. Unmatched ones wait for a decision.', 'moves', 'Moved here from Integrations.'],
  ['workplan', 'finance', 'Annual work plan', 'The country’s operating budget line by line, against last year, submitted and approved.', 'new'],
  ['portfolio', 'reporting', 'Portfolio', 'Grants, amounts, people reached and hectares, by country, theme, phase and donor.', 'now'],
  ['results', 'reporting', 'Results', 'Values reported against indicators, who benefits, and whether each value has been validated.', 'new', 'Validation and the breakdown by women, men, young people and Indigenous Peoples are new.'],
  ['reports', 'reporting', 'Reports', 'Dated country and grant reports, frozen when submitted.', 'now'],
  ['annual', 'reporting', 'Annual report', 'The yearly round: grants covered, the country narrative, endorsement, validation and publication.', 'new'],
  ['dates', 'reporting', 'Dates and overdue', 'What is late or behind, and the calendar of instalments, reports and closures.', 'moves', 'The calendar and the overdue list are one page.'],
  ['quality', 'reporting', 'Data quality', 'Checks that failed, follow-ups and corrections.', 'now'],
  ['programme', 'programme', 'Country programme', 'What the country has in place to run a cycle, its figures, map and profile.', 'moves', 'Opens with the programme set-up: strategy, committee, call, organisations, work plan and annual report.'],
  ['strategy', 'programme', 'Strategy', 'The country programme strategy and its priorities, by version.', 'now'],
  ['orgs', 'programme', 'Organisations', 'Applicants and grantees: registration, contacts and identity checks.', 'now'],
  ['people', 'programme', 'People and committees', 'Coordinators, committee members and their terms, with declarations of interest.', 'moves', 'Declarations of interest added.'],
  ['indicators', 'programme', 'Indicators', 'Indicator definitions and their versions.', 'now'],
  ['library', 'library', 'Documents and media', 'Every file and photo album, with source, credit and consent.', 'now'],
  ['storychecks', 'library', 'Stories to check', 'Stories about a country’s grants, sent to the country team to check before release.', 'new'],
  ['publishing', 'library', 'Publishing', 'Stories, country pages and resources from draft to published, with the country check on each story.', 'moves', 'The content editor asks the country to check a story and sees the answer here.'],
  ['newsletters', 'library', 'Newsletters', 'Editions built from selected stories, with recipients and delivery.', 'now'],
  ['help', 'account', 'Help and resources', 'Guidance and templates for the person’s role, and their support requests.', 'now'],
  ['profile', 'account', 'Profile and preferences', 'Role and scope, language, notifications and declarations of interest.', 'new'],
  ['access', 'account', 'Access', 'Accounts, roles and the countries or grants each role covers, with the audit trail.', 'moves', 'The audit trail of changes was added.'],
  ['languages', 'account', 'Languages', 'Every interface text in Spanish and French, and whether its translation has been reviewed.', 'new'],
  ['system', 'account', 'System', 'Services, scheduled jobs, storage and how the system is used.', 'moves', 'Operations and usage are one page.'],
  ['integrations', 'account', 'Integrations', 'External systems, the data API and assistant tools.', 'now']
];

export const MAP_ORDER = ['pu', 'gr', 'pa', 'nc', 'nm', 'ch', 'tr', 'cp', 'pv', 'ce', 'it'] as const;
export type MapUserId = typeof MAP_ORDER[number];
// One row per page, one letter per user type in the order above. A dash hides the page.
const GRID: Record<string, Partial<Record<MapUserId, MapLevel>>> = `
landing V----------
updates V--------E-
home -VVVVVVVVVV
tasks -VVVVVVVVVV
search -VVVVVVVVVV
notifications -VVVVVVVVVV
apps -EPERRRVV--
enquiries --EA---V---
calls -VPEVV-VV--
form -EEEVVVVV--
review -VPERARVV--
register -VVEVVVVVV-
overview -VVEVVVVVV-
agreement -VPAVV-VV--
matrix -EPAVVVVV--
activity -EPAVVRVV--
changes -PPAVV-AV--
closure -EPAVV-VV--
gdocs -EEEVVVVVV-
history -VVV--VVV--
monitoring -VEAVVRVV--
risks -PEAVVVA---
payreq -PPAVV-VV--
budget --VV---AV--
feed --PE---V--E
workplan --PEVV-AV--
portfolio --VV---VV--
results -EPAVVVVV--
reports -EPAVV-AV--
annual --PEVV-AV--
dates --VV---VV--
quality --EA---A---
programme --VVVV-VV--
strategy --PE---EV--
orgs --EE---EV--
people --PEEE-EV--
indicators --VV---EV--
library --EE---VVE-
storychecks --VA---V---
publishing ---------E-
newsletters ---------E-
help -EEEEEEEEEE
profile -EEEEEEEEEE
access -------E--E
languages -------E--V
system ----------E
integrations --VV---VV-E`.trim().split('\n').reduce((map, line) => { const [id, cells] = line.trim().split(' '); map[id] = {}; MAP_ORDER.forEach((u, i) => { if (cells[i] !== '-') map[id][u] = cells[i] as MapLevel; }); return map; }, {} as Record<string, Partial<Record<MapUserId, MapLevel>>>);

export type MapUser = { id: MapUserId; account?: string; name: string; sub?: string; scope: string; facts: string[]; nav: [string, string[]][] };
const ACCOUNTS: Partial<Record<MapUserId, string>> = { gr: 'grantee', pa: 'editor-no-approval', nc: 'amina', nm: 'nsc-member', ch: 'nsc-chair', tr: 'reviewer', cp: 'admin', pv: 'viewer', ce: 'content', it: 'it' };
const USER_ROWS: (Omit<MapUser, 'account' | 'nav'> & { hash: string; fallback: string; nav: (string | string[])[][] })[] = [
  { id: 'pu' as const, hash: 'public-visitor', name: 'Public visitor', scope: 'Published material only. No account.', fallback: 'Published material.',
    facts: ['Reads programme figures and published stories.', 'Nothing internal is reachable without signing in.'],
    nav: [['Public pages', ['landing', 'updates']]] },
  { id: 'gr' as const, hash: 'grantee', name: 'Grantee', scope: 'Their own organisation’s applications and grants.', fallback: 'Their own records.',
    facts: ['Finance, reporting, visits and risks appear as parts of their grant, not as separate areas.', 'Internal references, committee scores and staff notes are hidden.', 'The pages they use are offered in English, Spanish and French.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'calls', 'form', 'review']], ['My grant', ['register', 'overview', 'agreement', 'matrix', 'activity', 'monitoring', 'risks', 'results', 'changes', 'payreq', 'reports', 'closure', 'gdocs', 'history']], ['Help and account', ['help', 'profile']]] },
  { id: 'pa' as const, hash: 'programme-assistant', name: 'Programme assistant', scope: 'Everything in one country.', fallback: 'Their country.',
    facts: ['Prepares every record. Approve buttons are absent, and the record goes to the National Coordinator.', 'Has a sign-in of its own in the demonstration.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'enquiries', 'calls', 'form', 'review']], ['Grants', ['register', 'overview', 'agreement', 'matrix', 'activity', 'changes', 'closure', 'gdocs', 'history', 'monitoring', 'risks']], ['Finance', ['payreq', 'budget', 'feed', 'workplan']], ['Reporting', ['portfolio', 'results', 'reports', 'annual', 'dates', 'quality']], ['Programme', ['programme', 'strategy', 'orgs', 'people', 'indicators']], ['Library', ['library', 'storychecks']], ['Help and account', ['help', 'profile', 'integrations']]] },
  { id: 'nc' as const, hash: 'national-coordinator', name: 'National Coordinator', scope: 'Everything in one country.', fallback: 'Their country.',
    facts: ['Approves within the country’s authority.', 'Where a second person is required, cannot approve a record they wrote.', 'Other countries appear nowhere.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'enquiries', 'calls', 'form', 'review']], ['Grants', ['register', 'overview', 'agreement', 'matrix', 'activity', 'changes', 'closure', 'gdocs', 'history', 'monitoring', 'risks']], ['Finance', ['payreq', 'budget', 'feed', 'workplan']], ['Reporting', ['portfolio', 'results', 'reports', 'annual', 'dates', 'quality']], ['Programme', ['programme', 'strategy', 'orgs', 'people', 'indicators']], ['Library', ['library', 'storychecks']], ['Help and account', ['help', 'profile', 'integrations']]] },
  { id: 'nm' as const, hash: 'nsc-member', name: 'NSC member', scope: 'Applications before the committee, and their country’s grants read-only.', fallback: 'Their country.',
    facts: ['Scores applications.', 'Cannot record the session or confirm the decision.', 'Declares interests on their own record.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'calls', 'form', 'review']], ['Grants', ['register', 'overview', 'agreement', 'matrix', 'activity', 'changes', 'closure', 'gdocs', 'monitoring', 'risks']], ['Finance', ['payreq', 'workplan']], ['Reporting', ['results', 'reports', 'annual']], ['Programme', ['programme', 'people']], ['Help and account', ['help', 'profile']]] },
  { id: 'ch' as const, hash: 'nsc-chair', name: 'NSC chair', scope: 'Applications before the committee, and their country’s grants read-only.', fallback: 'Their country.',
    facts: ['Everything a member sees.', 'Confirms the committee’s decision once the session is recorded. The demonstration opens with one decision waiting.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'calls', 'form', 'review']], ['Grants', ['register', 'overview', 'agreement', 'matrix', 'activity', 'changes', 'closure', 'gdocs', 'monitoring', 'risks']], ['Finance', ['payreq', 'workplan']], ['Reporting', ['results', 'reports', 'annual']], ['Programme', ['programme', 'people']], ['Help and account', ['help', 'profile']]] },
  { id: 'tr' as const, hash: 'technical-reviewer', name: 'Technical reviewer', scope: 'Only the applications, grants and visits assigned to them.', fallback: 'Assigned records only.',
    facts: ['Files assessments and accepts or returns activity reports.', 'The Applications area is named Reviews for them.', 'No country figures and no finance.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Reviews', ['apps', 'form', 'review']], ['Grants', ['register', 'overview', 'matrix', 'activity', 'gdocs', 'history', 'monitoring', 'risks']], ['Reporting', ['results']], ['Help and account', ['help', 'profile']]] },
  { id: 'cp' as const, hash: 'programme-administrator', name: 'Programme administrator', sub: 'CPMT', scope: 'All countries, with a country filter on every page.', fallback: 'All countries.',
    facts: ['Reads country records and approves what goes beyond country authority: allocations, annual work plans, annual reports, serious safeguard cases and protected corrections.', 'Maintains definitions, access and the review of translations.', 'Is not offered country tasks such as recording an NSC decision.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'enquiries', 'calls', 'form', 'review']], ['Grants', ['register', 'overview', 'agreement', 'matrix', 'activity', 'changes', 'closure', 'gdocs', 'history', 'monitoring', 'risks']], ['Finance', ['budget', 'workplan', 'payreq', 'feed']], ['Reporting', ['portfolio', 'annual', 'results', 'reports', 'dates', 'quality']], ['Programme', ['programme', 'strategy', 'orgs', 'people', 'indicators']], ['Library', ['library', 'storychecks']], ['Administration', ['access', 'languages', 'integrations']], ['Help and account', ['help', 'profile']]] },
  { id: 'pv' as const, hash: 'portfolio-viewer', name: 'Portfolio viewer', scope: 'All countries they are assigned, read-only.', fallback: 'All countries.',
    facts: ['The same areas as a country team, with no tasks and no buttons that change a record.', 'Risks and safeguards, enquiries, the finance feed and data quality are hidden.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Applications', ['apps', 'calls', 'form', 'review']], ['Grants', ['register', 'overview', 'agreement', 'matrix', 'activity', 'changes', 'closure', 'gdocs', 'history', 'monitoring']], ['Finance', ['payreq', 'budget', 'workplan']], ['Reporting', ['portfolio', 'results', 'reports', 'annual', 'dates']], ['Programme', ['programme', 'strategy', 'orgs', 'people', 'indicators']], ['Library', ['library']], ['Help and account', ['help', 'profile', 'integrations']]] },
  { id: 'ce' as const, hash: 'content-editor', name: 'Content editor', scope: 'Published material in all countries, and the records it draws on.', fallback: 'All countries.',
    facts: ['Works on stories, newsletters and country pages.', 'Asks the country team to check a story before it is released.', 'Sees grants as sources, and only media cleared for publication. No applications and no finance.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['Library', ['publishing', 'newsletters', 'library', 'updates']], ['Grants', ['register', 'overview', 'gdocs']], ['Help and account', ['help', 'profile']]] },
  { id: 'it' as const, hash: 'it-administrator', name: 'IT administrator', scope: 'The system itself. No programme records or amounts.', fallback: '',
    facts: ['Sees service health, connections, accounts and the state of translations.', 'Cannot open an application, a grant or a report.'],
    nav: [['Home', ['home', 'tasks', 'search', 'notifications']], ['System', ['system', 'integrations', 'feed', 'access', 'languages']], ['Help and account', ['help', 'profile']]] }
];

const NOTES: Record<string, Partial<Record<MapUserId, string>>> = {
  landing: { pu: 'Sees how many grants and countries the programme holds, then signs in by choosing a user type.' },
  updates: { pu: 'Reads published stories and country updates.', ce: 'Everything they publish appears here.' },
  home: { gr: 'What they owe first: late reports, evidence asked for, the application in progress. Then approved, paid and the next instalment.', pa: 'Records to prepare and follow up, then the country’s figures.', nc: 'Approvals and decisions waiting, then the country’s figures, map and grants.', nm: 'Scorecards to file, then the applications before the committee.', ch: 'Decisions to confirm first, then scorecards to file.', tr: 'Assigned reviews and visits to write up.', cp: 'Work plans, annual reports and allocation changes waiting for a decision, then all-country figures.', pv: 'Figures and the map. No tasks.', ce: 'Corrections asked by a country, items ready to publish, then drafts.', it: 'Service health and failed jobs.' },
  tasks: { gr: 'Reports, evidence and follow-up they owe, with dates.', pa: 'Follow-up to close and records to complete.', nc: 'Enquiries to decide, visits to sign off, results to validate, the work plan and annual report to submit, stories to check.', nm: 'Scorecards to file.', ch: 'Decisions to confirm and scorecards to file.', tr: 'Reviews to file and visits to write up.', cp: 'Work plans to approve, annual reports to validate, allocation changes and serious cases to decide.', pv: 'Empty: a viewer has no tasks.', ce: 'Stories a country asked to correct, and items to review or publish.', it: 'Empty unless a support request is assigned.' },
  search: { gr: 'Their own records and the pages they have.', tr: 'Assigned records only.', it: 'Pages only.' },
  notifications: { gr: 'Decisions on their applications and reports.', ch: 'A decision to confirm.' },
  apps: { gr: 'Their own applications as a simple list. Starts a new one here.', pa: 'The country’s calls with the applications in each. Enters an application on behalf of an organisation.', nc: 'The country’s calls with the applications in each, and which ones are waiting on the country team.', nm: 'Applications before the committee, starting with those they still have to score.', ch: 'Decisions to confirm first, then applications to score.', tr: 'A queue of the assessments assigned to them.', cp: 'Countries side by side. A country opens to its calls and applications.', pv: 'Countries side by side, read-only.' },
  enquiries: { pa: 'Records each enquiry: how it arrived, who asked, and what for.', nc: 'Accepts it, which opens a draft application, or closes it with a reason.', cp: 'Reads them by country.' },
  calls: { gr: 'Open calls in their country. Starts an application from here.', pa: 'Drafts the call for the coordinator.', nc: 'Opens the call and can extend its deadline.' },
  form: { gr: 'Writes and submits. Can work offline. English, Spanish or French.', pa: 'Enters on behalf of an applicant, who is named as the source.', nc: 'Enters on behalf of an applicant. Requests changes.', nm: 'The submitted version.', ch: 'The submitted version.', tr: 'The submitted version.' },
  review: { gr: 'The decision and its conditions.', pa: 'Fills in the screening checks.', nc: 'Completes screening, then records the committee’s session: who was present, each vote, the minutes and the outcome.', nm: 'Scores five criteria. Can revise until the session.', ch: 'Scores as a member, then confirms the minuted decision or sets the record aside.', tr: 'Files the technical assessment. It advises the committee and is not counted in its quorum or average.', pv: 'The outcome.' },
  register: { gr: 'With one grant, the navigation opens it directly.', pa: 'The country’s grants by status, with late items, open risks and follow-up on each.', nc: 'The country’s grants by status, with what needs attention. Registers a grant from an approved application.', tr: 'The grants whose activity reports they review.', cp: 'Countries side by side: status, share paid, late items and open risks. A country opens to its grants.', pv: 'Countries side by side, read-only.', ce: 'To find material for stories.' },
  overview: { gr: 'Internal references are hidden.', nc: 'Edits the grant’s details.', ce: 'Summary only.' },
  agreement: { gr: 'Sees the agreement. Uploads the vendor form.', pa: 'Prepares the agreement record and the instalment plan.', nc: 'Records the signed agreement, which starts the grant.' },
  matrix: { gr: 'Drafts the matrix and proposes revisions.', pa: 'Prepares a revision with the grantee.', nc: 'Approves the baseline and each revision.' },
  activity: { gr: 'Writes and submits. Sees what was returned and why, the visits shared with them and the conditions on the grant.', pa: 'Enters a report on the grantee’s behalf.', nc: 'Accepts or returns.', tr: 'Accepts or returns, on assigned grants.' },
  changes: { gr: 'Requests a change or a payment, with a reason.', pa: 'Prepares the change or the request.', nc: 'Decides within the country’s authority.', cp: 'Decides changes beyond the country’s authority.' },
  closure: { gr: 'Writes the closing summary and final report.', pa: 'Prepares the checklist, and records visits after closure.', nc: 'Confirms each requirement and closes the grant.' },
  gdocs: { gr: 'Uploads and replaces their own files.', pa: 'Files documents received by email, WhatsApp or in person.', nc: 'Clears photos and video for publication.', tr: 'Evidence on assigned grants.', ce: 'Media cleared for publication.' },
  history: { gr: 'Actions and decisions on their own grant.', cp: 'The full record.' },
  monitoring: { gr: 'On their grant: visits shared with them, what was found once signed off, and the actions they owe.', pa: 'Plans visits, writes them up and closes follow-up.', nc: 'Signs off each write-up.', tr: 'Writes up the visits assigned to them.', cp: 'Visits by country.' },
  risks: { gr: 'On their grant: the conditions that apply to them. Adds evidence.', pa: 'Records a risk or safeguard with its owner and date.', nc: 'Closes ordinary cases once the condition is met.', cp: 'Closes serious cases.', tr: 'Cases on assigned grants.' },
  payreq: { gr: 'On their grant: prepares the request.', pa: 'Checks requests and follows them up.', nc: 'Follows each request from preparation to payment.', cp: 'All countries.' },
  budget: { cp: 'Sees every country’s allocation on one scale. One administrator records a change and a second decides it.', nc: 'Their country’s allocation: paid, committed, approved and what is still open.' },
  feed: { pa: 'Proposes a match for each unmatched transaction.', nc: 'Assigns each one or refers it back.', cp: 'Sees what countries referred back.', it: 'Runs and monitors the feed.' },
  workplan: { pa: 'Drafts the lines.', nc: 'Completes and submits.', cp: 'Approves, or returns with a note.', pv: 'Approved plans.' },
  portfolio: { cp: 'All countries, with a country filter and export.' },
  results: { gr: 'On their grant: reports values with evidence.', pa: 'Adds the breakdown of who benefits.', nc: 'Validates values before they count in country and annual reports.', tr: 'Values on assigned grants.', pv: 'Reported and validated values.' },
  reports: { gr: 'On their grant: writes and submits interim and final reports.', pa: 'Drafts from selected grants.', nc: 'Completes and submits. Approves grant reports.', cp: 'Approves country reports. Must be a different person from the author.', pv: 'Approved reports.' },
  annual: { pa: 'Selects the grants and drafts the narrative.', nc: 'Endorses and submits.', cp: 'Validates or returns each country, then publishes the round.', pv: 'Each country’s submission.', nm: 'Their country’s submission.', ch: 'Their country’s submission.' },
  dates: { nc: 'Everything late in the country, with who is responsible.', cp: 'Delivery by country.' },
  quality: { pa: 'Fixes records and answers follow-ups.', nc: 'Confirms or assigns each finding.', cp: 'Approves corrections to protected fields.' },
  programme: { pa: 'The country’s set-up at a glance.', nc: 'Six checks on what the country has in place, each opening the page behind it.', nm: 'Context for decisions.', ch: 'Context for decisions.', cp: 'A grid of countries against the same six checks.' },
  strategy: { pa: 'Drafts updates.', nc: 'Edits the strategy and priorities.', cp: 'Maintains strategies for all countries.' },
  orgs: { pa: 'Adds and updates. Flags duplicates.', nc: 'Confirms merges and identity checks.', cp: 'All countries.' },
  people: { pa: 'Keeps the roster up to date.', nc: 'Records members and their terms. Sees every declaration.', nm: 'Their own declarations of interest.', ch: 'Their own declarations of interest.', pv: 'Names and roles.' },
  indicators: { cp: 'Maintains definitions for all countries.', nc: 'The definitions in force.', pa: 'The definitions in force.' },
  library: { pa: 'Uploads and describes files.', nc: 'Clears items for publication.', ce: 'Captions and credits on cleared media.', pv: 'Items cleared for publication.' },
  storychecks: { nc: 'Reads the story and confirms the facts, or says what to correct.', pa: 'Reads the stories waiting for the coordinator.', cp: 'Checks by country.' },
  publishing: { ce: 'Writes, edits and publishes. Asks the country to check each story and sees its answer.' },
  newsletters: { ce: 'Builds each edition and sends it.' },
  help: { gr: 'Application guidance and templates, in their language. Raises a support request.', nc: 'Their own requests and the country’s queue.', cp: 'Every queue.', it: 'The technical queue.' },
  profile: { gr: 'Chooses English, Spanish or French, and how notifications reach them.', nm: 'Declares interests here.', ch: 'Declares interests here.', tr: 'Declares interests here.' },
  access: { cp: 'Grants and revokes programme roles. Reads the audit trail.', it: 'Technical access, and the audit trail without record contents.' },
  languages: { cp: 'Marks Spanish and French texts as reviewed, and downloads them for a translator.', it: 'Sees how much of each language is reviewed.' },
  system: { it: 'Checks services, retries failed jobs and reads usage.' },
  integrations: { it: 'Runs and monitors each connection.', cp: 'The status of each connection.', nc: 'The connections that feed their country.', pa: 'The connections that feed their country.' }
};
const GENERIC: Record<string, string> = { help: 'Resources for their role, and their own support requests.', profile: 'Role, scope and how notifications reach them.', search: 'Everything within their assignment.', notifications: 'What is addressed to them.', tasks: 'What is waiting for them.' };

// Where each page opens. A page reached inside a grant or an application opens on a sample record; `by` gives the address for a user type that reaches it another way.
const KEN = '/core/projects/KEN-001';
const HREFS: Record<string, string | { href: string; by: Partial<Record<MapUserId, string>> }> = {
  landing: '/', updates: '/updates', home: '/core/work', tasks: '/core/tasks',
  apps: '/core/applications', enquiries: '/core/applications?view=enquiries', calls: '/core/applications?view=calls',
  form: { href: '/core/applications/APP-KEN-001', by: { gr: '/core/applications/APP-KEN-002' } }, review: { href: '/core/applications/APP-KEN-003', by: { gr: '/core/applications/APP-KEN-001', tr: '/core/applications/APP-KEN-001' } },
  register: '/core/grants?view=grants', overview: KEN, agreement: `${KEN}?step=3`, matrix: `${KEN}?step=4`, activity: `${KEN}?step=5`, changes: `${KEN}?step=6`, closure: { href: '/core/projects/KEN-002?step=7', by: { gr: `${KEN}?step=7` } }, gdocs: `${KEN}?tab=documents`, history: `${KEN}?tab=history`,
  monitoring: { href: '/core/grants?view=monitoring', by: { gr: `${KEN}?step=5` } }, risks: { href: '/core/grants?view=risks', by: { gr: `${KEN}?step=5` } },
  payreq: { href: '/core/finance?view=requests', by: { gr: `${KEN}?step=6` } }, budget: '/core/finance?view=budget', feed: { href: '/core/finance?view=feed', by: { it: '/core/integrations?view=feed' } }, workplan: '/core/finance?view=work-plan',
  portfolio: '/core/reporting?view=portfolio', results: { href: '/core/reporting?view=results', by: { gr: `${KEN}?step=5` } }, reports: { href: '/core/reporting?view=reports', by: { gr: `${KEN}?step=6` } }, annual: '/core/reporting?view=annual', dates: '/core/reporting?view=dates', quality: '/core/reporting?view=quality',
  programme: '/core/programme', strategy: '/core/programme?view=strategies', orgs: '/core/programme?view=organizations', people: '/core/programme?view=people', indicators: '/core/programme?view=indicators',
  library: '/core/library?view=documents', storychecks: '/core/library?view=story-checks', publishing: '/core/library?view=publishing', newsletters: '/core/library?view=newsletters',
  help: '/core/help', profile: '/core/profile', access: '/core/admin', languages: '/core/languages', system: '/core/operations', integrations: '/core/integrations'
};
/** The area tab behind a page, where it has one. The tests hold the map to the navigation the build really gives each user type. */
export const MAP_TABS: Record<string, [string, string]> = {
  apps: ['applications', 'applications'], enquiries: ['applications', 'enquiries'], calls: ['applications', 'calls'], register: ['grants', 'grants'], monitoring: ['grants', 'monitoring'], risks: ['grants', 'risks'],
  payreq: ['finance', 'requests'], budget: ['finance', 'budget'], feed: ['finance', 'feed'], workplan: ['finance', 'work-plan'],
  portfolio: ['reporting', 'portfolio'], results: ['reporting', 'results'], reports: ['reporting', 'reports'], annual: ['reporting', 'annual'], dates: ['reporting', 'dates'], quality: ['reporting', 'quality'],
  programme: ['programme', 'overview'], strategy: ['programme', 'strategies'], orgs: ['programme', 'organizations'], people: ['programme', 'people'], indicators: ['programme', 'indicators'],
  library: ['library', 'documents'], storychecks: ['library', 'story-checks'], publishing: ['library', 'publishing'], newsletters: ['library', 'newsletters']
};

export type MapPage = { id: string; area: string; name: string; what: string };
export const MAP_PAGES: MapPage[] = PAGE_ROWS.map(([id, area, name, what]) => ({ id, area, name, what }));
export const MAP_USERS: MapUser[] = USER_ROWS.map(u => ({ id: u.id, account: ACCOUNTS[u.id], name: u.name, sub: u.sub, scope: u.scope, facts: u.facts, nav: u.nav.map(([label, pages]) => [label as string, pages as string[]]) }));
const FALLBACK = Object.fromEntries(USER_ROWS.map(u => [u.id, u.fallback]));
/** What a user type does on a page, or undefined when the page is not shown to them. */
export const mapLevel = (page: string, user: MapUserId): MapLevel | undefined => GRID[page]?.[user];
/** One sentence on what that user type does there. */
export const mapNote = (page: string, user: MapUserId): string => NOTES[page]?.[user] || GENERIC[page] || FALLBACK[user] || '';
/** The address the page opens at for that user type; empty for search and notifications, which sit in the top bar. */
export const mapHref = (page: string, user: MapUserId): string => { const h = HREFS[page]; return !h ? '' : typeof h === 'string' ? h : h.by[user] || h.href; };
/** True when the user type reaches the page inside one of their grants instead of from an area tab. */
export const mapOnRecord = (page: string, user: MapUserId): boolean => { const h = HREFS[page]; return !!h && typeof h !== 'string' && !!h.by[user]; };
