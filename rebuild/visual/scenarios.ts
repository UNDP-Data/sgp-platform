import { expect } from '@playwright/test';
import { bootstrap, button, clickButton, expand, type Scenario, type VisualContext } from './harness';

export const scenarios: Scenario[] = [];
const add = (scenario: Scenario) => scenarios.push(scenario);
const core = '/core';
const project = (tab = 'overview', id = 'KEN-001') => `${core}/projects/${id}?tab=${tab}`;
const application = (section = 'about', id = 'APP-KEN-002') => `${core}/applications/${id}?section=${section}`;
const portfolio = (view = 'overview') => `${core}/portfolio?view=${view}`;
const publication = (id: string) => `${core}/publishing?item=${id}`;
const allWidths = ['desktop', 'mobile', 'tablet'] as const;
function modal(id: string, family: string, title: string, route: string, trigger: string, actor = 'amina', extra: Partial<Scenario> = {}) {
  add({ id, family, title, route, actor, dialog: true, open: ({ page }) => clickButton(page, trigger), ...extra });
}
async function activity(context: VisualContext, index: number, id = 'KEN-001') {
  const current = context.data!.projects.find(value => value.id === id)!;
  return clickButton(context.page, current.activities[index].title);
}
async function openAsset(context: VisualContext, id: string) {
  const asset = context.data!.assets.find(value => value.id === id);
  expect(asset, `Media fixture ${id} is visible to this account`).toBeTruthy();
  await context.page.getByLabel('Search documents', { exact: true }).fill(asset!.name);
  const card = context.page.getByRole('button').filter({ has: context.page.getByRole('heading', { name: asset!.name, exact: true }) });
  await card.click();
  return card;
}
async function adminAccount(context: VisualContext, id = 'amina') {
  const account = context.data!.accounts.find(value => value.id === id)!;
  await context.page.getByLabel('Search accounts', { exact: true }).fill(account.name);
  const control = context.page.getByRole('row').filter({ hasText: account.name }).getByRole('button', { name: 'Manage', exact: true });
  await control.click(); return control;
}
async function setupTab(context: VisualContext, tab: string) {
  if(tab==='Grant calls'){await context.page.goto('/core/setup?section=calls');await expect(context.page.getByRole('heading',{name:'Funding calls',exact:true})).toBeVisible();return;}
  await context.page.getByRole('navigation',{name:'Programme management',exact:true}).getByRole('link',{name:tab==='Directory'?'People':tab,exact:true}).click();
}
async function prepareNewsletter(context: VisualContext, publish = false) {
  const { page } = context;
  const session = await page.request.post('/api/core/session', { data: { accountId: 'content' } }); expect(session.ok()).toBeTruthy();
  const { token } = await session.json() as { token: string };
  const state = await bootstrap(page, token);
  let item = state.publications.find(value => value.id === 'PUB-KEN-NEWSLETTER-APPROVED')!;
  const saved = await page.request.patch(`/api/core/publications/${item.id}`, { headers: { Authorization: `Bearer ${token}` }, data: {
    expectedVersion: item.version, title: 'Community field notes · October', summary: 'Local voices, shared learning and the next season on the coast.', body: 'Community stewards share the decisions shaping their next planting season.',
    assetIds: ['REVIEW-ASSET-KEN-001-DIAGRAM'], sourceIds: ['PUB-KEN-STORY-PUBLISHED', 'PUB-KEN-PORTFOLIO'],
    newsletter: { template: 'field-notes', subject: 'A new season on the coast', preheader: 'Local voices and an upcoming learning exchange', sections: [
      { id: 'VISUAL-NEWS-TEXT', kind: 'text', heading: 'Restoring together', text: 'Community groups are preparing the nursery, sharing monitoring results and agreeing responsibilities for the coming season.' },
      { id: 'VISUAL-NEWS-QUOTE', kind: 'quote', heading: 'In their words', text: 'The work belongs to all of us.', attribution: 'Synthetic community nursery committee' },
      { id: 'VISUAL-NEWS-LINK', kind: 'link', heading: 'Meet the stewards', text: 'Take part in the next learning exchange.', label: 'Explore the learning exchange', href: 'https://example.test/learning-exchange' },
    ] },
  } }); expect(saved.ok(), 'Prepare structured newsletter through the normal scoped API').toBeTruthy(); item = await saved.json();
  for (const action of publish ? ['submit', 'approve', 'publish'] : ['submit', 'approve']) {
    const response = await page.request.post(`/api/core/publications/${item.id}/${action}`, { headers: { Authorization: `Bearer ${token}` }, data: { expectedVersion: item.version } });
    expect(response.ok(), `Newsletter fixture ${action}`).toBeTruthy(); item = await response.json();
  }
}

// Shell and role-specific work queues. Anonymous publishing supplies the eighth public role.
for (const [actor, title] of [['amina', 'Programme editor'], ['grantee', 'Applicant / grantee'], ['viewer', 'Portfolio viewer'], ['regional-reviewer', 'Project reviewer'], ['content', 'Content editor'], ['admin', 'Programme administrator'], ['it', 'IT administrator'], ['expired', 'Expired assignment']] as const) {
  add({ id: `work-${actor}`, family: 'Work and shell', title: `${title} work queue`, route: `${core}/work`, actor,
    viewports: actor === 'amina' ? [...allWidths] : ['desktop', 'mobile'],
    check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible(); } });
}
modal('shell-search', 'Work and shell', 'Workspace search with results', `${core}/work`, 'Search workspace', 'amina', {
  open: async ({ page }) => { const trigger = await clickButton(page, 'Search workspace'); await page.getByPlaceholder('Grants, files, reports, publications…').fill('mangroves'); await expect(page.getByRole('dialog').getByRole('link').first()).toBeVisible(); return trigger; },
});
add({ id: 'shell-notifications', family: 'Work and shell', title: 'Scoped notifications', route: `${core}/work`, actor: 'amina',
  open: async ({ page }) => { await clickButton(page, 'Notifications'); }, check: async ({ page }) => { await expect(button(page, 'Close notifications')).toBeVisible(); } });
add({ id: 'shell-account-menu', family: 'Work and shell', title: 'Account picker and role labels', route: `${core}/work`, actor: 'amina',
  open: async ({ page, data }) => { await page.getByRole('button', { name: `Switch account, ${data!.account.name}`, exact: true, expanded: false }).click(); },
  check: async ({ page }) => { await expect(page.getByLabel('Find sample account')).toBeVisible(); } });
add({ id: 'shell-mobile-navigation', family: 'Work and shell', title: 'Navigation drawer', route: `${core}/work`, actor: 'amina', viewports: ['mobile'],
  open: async ({ page }) => { await clickButton(page, 'Open navigation'); },
  check: async ({ page }) => { await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Grants', exact: true })).toBeVisible(); } });
add({ id: 'shell-keyboard-skip', family: 'Work and shell', title: 'Keyboard skip to main content', route: `${core}/work`, actor: 'amina',
  check: async ({ page }) => {
    await page.keyboard.press('Tab'); await expect(page.getByRole('link', { name: 'Skip to content', exact: true })).toBeFocused();
    await page.keyboard.press('Enter'); await expect(page).toHaveURL(/#main-content$/); await page.keyboard.press('Tab');
    expect(await page.locator('main#main-content').evaluate(element => element.contains(document.activeElement)), 'Skip link moves keyboard navigation past the sidebar').toBe(true);
  } });

// Projects and every workspace section.
add({ id: 'projects-list', family: 'Projects', title: 'Project directory', route: `${core}/projects`, actor: 'amina', viewports: [...allWidths],
  check: async ({ page }) => { await expect(page.getByLabel('Search projects', { exact: true })).toBeVisible(); } });
add({ id: 'projects-filtered', family: 'Projects', title: 'Filtered project population', route: `${core}/projects?q=KEN%20Community%20Circle&country=KEN&status=Active`, actor: 'amina',
  check: async ({ page }) => { await expect(page.getByLabel('Country filter')).toHaveValue('KEN'); await expect(page.getByLabel('Status filter')).toHaveValue('Active'); } });
add({ id: 'projects-empty', family: 'Projects', title: 'No matching projects', route: `${core}/projects?q=no-matching-visual-fixture`, actor: 'amina',
  check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'No projects match', exact: true })).toBeVisible(); } });
modal('project-create', 'Projects', 'Create project', `${core}/projects`, 'New project');
for (const [tab, title] of [['overview', 'Overview'], ['plan', 'Plan'], ['progress', 'Progress'], ['finance', 'Finance'], ['documents', 'Documents'], ['history', 'History']] as const) {
  add({ id: `project-${tab}`, family: 'Project workspace', title: `Project ${title.toLowerCase()}`, route: project(tab), actor: 'amina', viewports: tab === 'overview' ? [...allWidths] : ['desktop', 'mobile'],
    check: async ({ page, data }) => { await expect(page.getByRole('heading', { name: data!.projects.find(value => value.id === 'KEN-001')!.title, exact: true })).toBeVisible(); await expect(button(page, title)).toHaveAttribute('aria-current', 'page'); } });
}
for (const [id, title, tab] of [['KEN-003', 'Protected location and unavailable financial source', 'finance'], ['KEN-004', 'Starting project', 'overview'], ['KEN-005', 'Closed project', 'overview']] as const) {
  add({ id: `project-state-${id.toLowerCase()}`, family: 'Project workspace', title, route: project(tab, id), actor: 'amina',
    check: id === 'KEN-003' ? async ({ page }) => {
      await clickButton(page, 'Overview'); await expect(page.getByRole('img', { name: 'Kenya country boundary', exact: true })).toBeVisible();
      await expect(page.locator('.project-geography svg circle')).toHaveCount(0);
      await expect(page.getByText('Precise location restricted', { exact: true })).toBeVisible(); await clickButton(page, 'Finance');
    } : undefined,
  });
}
add({ id: 'project-grantee', family: 'Project workspace', title: 'Grantee workplan access', route: project('plan'), actor: 'grantee',
  open: async context => { await activity(context, 1); }, check: async ({ page }) => { await expect(button(page, 'Add activity')).toHaveCount(0); await expect(button(page, 'Update activity')).toBeVisible(); } });
add({ id: 'project-reviewer', family: 'Project workspace', title: 'Submitted activity review', route: project('plan', 'KEN-002'), actor: 'regional-reviewer',
  open: async context => { await activity(context, 3, 'KEN-002'); }, check: async ({ page }) => { await expect(button(page, 'Accept update')).toBeVisible(); await expect(button(page, 'Return with feedback')).toBeVisible(); } });
add({ id: 'project-activity-returned', family: 'Project workspace', title: 'Returned activity and feedback thread', route: project('plan'), actor: 'amina', open: async context => { await activity(context, 3); } });
add({ id: 'project-activity-accepted', family: 'Project workspace', title: 'Accepted activity evidence', route: project('plan'), actor: 'amina', open: async context => { await activity(context, 0); }, check: async ({ page }) => { await expect(button(page, 'Update activity')).toHaveCount(0); } });
modal('project-edit', 'Project dialogs', 'Edit project and location', project(), 'Edit project');
modal('project-follow-up', 'Project dialogs', 'Add follow-up', project(), 'Add follow-up');
modal('project-add-activity', 'Project dialogs', 'Plan an activity', project('plan'), 'Add activity');
modal('project-edit-activity', 'Project dialogs', 'Edit an activity', project('plan'), 'Update activity', 'amina', {
  open: async context => { await activity(context, 1); return clickButton(context.page, 'Update activity'); },
});
modal('project-change', 'Project dialogs', 'Propose governed plan change', project('plan'), 'Propose change');
modal('project-observation', 'Project dialogs', 'Record measured or estimated progress', project('progress'), 'Record progress');
modal('project-visit', 'Project dialogs', 'Field visit with evidence and map', project('progress'), 'Record visit', 'amina', { viewports: [...allWidths],
  check: async ({ page }) => {
    const map = page.getByRole('application', { name: /Select a location in Kenya/ });
    await expect(map).toBeVisible();
    const before = await page.getByLabel('Longitude', { exact: true }).inputValue();
    await map.focus(); await page.keyboard.press('ArrowRight');
    await expect(page.getByLabel('Longitude', { exact: true })).not.toHaveValue(before);
  },
});
modal('project-feedback', 'Project dialogs', 'Community feedback and consent', project('progress'), 'Record feedback');
modal('project-cofinancing', 'Project dialogs', 'Record cofinancing', project('finance'), 'Add contribution');
modal('project-instalment', 'Project dialogs', 'Plan instalment', project('finance'), 'Plan instalment');
modal('project-instalment-revision', 'Project dialogs', 'Revise instalment', project('finance'), 'Revise', 'amina', {
  open: async ({ page }) => { const control = button(page, 'Revise').first(); await control.click(); return control; },
});
modal('project-payment-request', 'Project dialogs', 'Prepare payment request', project('finance'), 'Prepare request');
modal('project-upload', 'Project dialogs', 'Upload a project original', project('documents'), 'Add document');
modal('project-upload-interrupted', 'Project dialogs', 'Interrupted upload with retry action', project('documents'), 'Add document', 'amina', {
  open: async ({ page }) => {
    const trigger = await clickButton(page, 'Add document');
    await page.route('**/api/core/assets/upload', route => route.abort('failed'));
    await page.getByLabel('Choose attachment').setInputFiles({ name: 'visual-review-evidence.txt', mimeType: 'text/plain', buffer: Buffer.from('Synthetic visual-review evidence.') });
    await clickButton(page, 'Upload'); await expect(button(page, 'Retry upload')).toBeVisible(); return trigger;
  },
});
modal('project-visit-recovery', 'Project dialogs', 'Recovered field-visit draft', project('progress'), 'Record visit', 'amina', {
  open: async ({ page }) => {
    await clickButton(page, 'Record visit'); await page.getByLabel('Visit title').fill('Community nursery follow-up');
    await page.getByLabel('Observations', { exact: true }).fill('Draft observations retained on this device.');
    await expect(page.getByText('Draft saved on this device', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape'); await page.reload(); const trigger = await clickButton(page, 'Record visit');
    await expect(page.getByLabel('Visit title')).toHaveValue('Community nursery follow-up'); return trigger;
  },
});
modal('project-closure', 'Project dialogs', 'Review technical and financial closure', project('overview', 'KEN-002'), 'Review closure');
modal('project-reopen', 'Project dialogs', 'Authorized reopening with reason', project('overview', 'KEN-005'), 'Reopen project');
modal('project-export', 'Project dialogs', 'Select original and historical files for export', project('documents'), 'Export');

// Application drafts, review states, all seven section layouts and confirmations.
add({ id: 'applications-list', family: 'Applications', title: 'Application directory', route: `${core}/applications`, actor: 'amina',
  check: async ({ page }) => { await expect(page.getByLabel('Search applications')).toBeVisible(); } });
add({ id: 'applications-calls', family: 'Applications', title: 'Country calls and eligibility', route: `${core}/applications`, actor: 'amina', open: async ({ page }) => { await clickButton(page, 'Calls'); } });
modal('application-create', 'Application dialogs', 'Create or assist an application', `${core}/applications`, 'New application');
modal('application-create-call', 'Application dialogs', 'Create country call', `${core}/applications`, 'Create call', 'amina', { open: async ({ page }) => { await clickButton(page, 'Calls'); return clickButton(page, 'Create call'); } });
for (const [section, title] of [['about', 'About the project'], ['organization', 'Organization'], ['plan', 'Workplan'], ['results', 'Results'], ['budget', 'Budget'], ['documents', 'Documents'], ['submit', 'Review & submit']] as const) {
  add({ id: `application-${section}`, family: 'Application sections', title: `Application: ${title}`, route: application(section), actor: 'grantee', viewports: section === 'budget' ? [...allWidths] : ['desktop', 'mobile'],
    check: async ({ page }) => { await expect(page.getByRole('navigation', { name: 'Application sections' }).getByRole('button', { name: title, exact: false })).toHaveAttribute('aria-current', 'step'); } });
}
for (const [id, title] of [['APP-KEN-001', 'Submitted screening and assignments'], ['APP-KEN-003', 'Technical review in progress'], ['APP-KEN-004', 'Returned proposal and version comparison'], ['APP-KEN-005', 'Approved award'], ['APP-KEN-006', 'Unsuccessful application'], ['APP-KEN-007', 'Withdrawn application']] as const) {
  add({ id: `application-state-${id.toLowerCase()}`, family: 'Application review', title, route: application('submit', id), actor: 'amina',
    check: id === 'APP-KEN-001' ? async ({ page, viewport }) => {
      if (viewport === 'desktop') {
        const document = await page.locator('.application-review-document').boundingBox(), actions = await page.locator('.application-review-actions').boundingBox();
        expect(document).not.toBeNull(); expect(actions).not.toBeNull();
        expect(document!.x + document!.width, 'Review document and decision controls occupy separate columns').toBeLessThanOrEqual(actions!.x + 2);
      }
    } : undefined,
  });
}
add({ id: 'application-comments', family: 'Application review', title: 'Returned workplan comment thread', route: application('plan', 'APP-KEN-004'), actor: 'amina', open: async ({ page }) => { await expand(page, 'Comments'); }, check: async ({ page }) => { await expect(page.getByLabel('Section comment')).toBeVisible(); } });
add({ id: 'application-recusal', family: 'Application review', title: 'Reviewer recusal', route: application('submit', 'APP-KEN-001'), actor: 'reviewer', open: async ({ page }) => { await expand(page, 'Declare a conflict of interest'); }, check: async ({ page }) => { await expect(page.getByLabel('Reason for recusal')).toBeVisible(); } });
add({ id: 'application-meeting', family: 'Application review', title: 'Committee minutes and decision record', route: application('submit', 'APP-KEN-001'), actor: 'amina', open: async ({ page }) => { await expand(page, 'Record a meeting'); }, check: async ({ page }) => { await expect(page.getByLabel('Minutes', { exact: true })).toBeVisible(); } });
modal('application-withdraw', 'Application dialogs', 'Withdrawal confirmation', application('submit'), 'Withdraw application', 'grantee');
add({ id: 'application-conflict', family: 'Application review', title: 'Concurrent-edit conflict and recoverable draft', route: application(), actor: 'grantee',
  open: async ({ page, data, token }) => {
    const app = data!.applications.find(value => value.id === 'APP-KEN-002')!;
    const changed = await page.request.patch(`/api/core/applications/${app.id}`, { headers: { Authorization: `Bearer ${token}` }, data: { expectedVersion: app.version, summary: 'A newer saved revision in the disposable review fixture.' } });
    expect(changed.ok()).toBeTruthy();
    await page.getByLabel('Project summary', { exact: true }).fill('A locally retained draft awaiting conflict resolution.');
    await clickButton(page, 'Save draft');
    await expect(page.getByText('This application changed while you were editing.', { exact: true })).toBeVisible();
  }, check: async ({ page }) => { await expect(button(page, 'Download my draft')).toBeVisible(); },
});
modal('application-decision', 'Application dialogs', 'Decision confirmation', application('submit', 'APP-KEN-001'), 'Record decision', 'amina', {
  open: async ({ page }) => { await page.getByLabel('Decision note', { exact: true }).fill('Visual review of the decision confirmation; no decision will be saved.'); return clickButton(page, 'Record decision'); },
});

// Portfolio lenses and frozen report state variants.
for (const [view, title] of [['overview', 'Overview'], ['follow-up', 'Follow-up'], ['finance', 'Finance'], ['reports', 'Reports'], ['quality', 'Data quality'], ['calendar', 'Calendar']] as const) {
  add({ id: `portfolio-${view}`, family: 'Portfolio', title: `Portfolio: ${title}`, route: portfolio(view), actor: 'viewer', viewports: view === 'overview' ? [...allWidths] : ['desktop', 'mobile'],
    check: async ({ page, viewport }) => {
      await expect(page.getByRole('tab', { name: new RegExp(`^${title}`) })).toHaveAttribute('aria-selected', 'true');
      if (view === 'overview' && viewport === 'desktop') {
        const map = page.getByRole('group', { name: 'Projects by country', exact: true }); await expect(map).toBeVisible();
        expect((await map.boundingBox())!.height, 'Portfolio geography has useful desktop height').toBeGreaterThan(260);
      }
    } });
}
modal('portfolio-export', 'Portfolio dialogs', 'Choose export columns', portfolio(), 'Export options', 'viewer');
modal('portfolio-report-create', 'Portfolio dialogs', 'Prepare a dated report snapshot', portfolio('reports'), 'Prepare report');
for (const state of ['DRAFT', 'SUBMITTED', 'RETURNED', 'APPROVED'] as const) {
  add({ id: `report-${state.toLowerCase()}`, family: 'Report dialogs', title: `${state.toLowerCase()} report snapshot`, route: `${portfolio('reports')}&report=REP-KEN-${state}`, actor: 'amina', dialog: true,
    check: async ({ page }) => { await expect(page.getByRole('dialog')).toBeVisible(); await expect(button(page, 'Download')).toBeVisible(); } });
}
modal('portfolio-quality-review', 'Portfolio dialogs', 'Data-quality finding and disposition', portfolio('quality'), 'Review', 'amina', {
  open: async ({ page }) => { const control = button(page, 'Review').first(); await control.click(); return control; },
});
modal('portfolio-batch-preview', 'Portfolio dialogs', 'Review batch changes before applying', portfolio('quality'), 'Preview changes', 'amina', {
  open: async ({ page }) => { await page.getByLabel('New theme').fill('Biodiversity'); return clickButton(page, 'Preview changes'); },
});

// File finder and every supported renderer, rights state, version history and original status.
add({ id: 'documents-finder', family: 'Documents', title: 'Document and media finder', route: `${core}/documents`, actor: 'amina', viewports: [...allWidths] });
add({ id: 'documents-filters', family: 'Documents', title: 'Document discovery filters', route: `${core}/documents`, actor: 'content', open: async ({ page }) => { await clickButton(page, 'More filters'); }, check: async ({ page }) => { await expect(page.getByLabel('Availability', { exact: true })).toBeVisible(); } });
add({ id: 'documents-empty', family: 'Documents', title: 'No matching document state', route: `${core}/documents`, actor: 'amina', open: async ({ page }) => { await page.getByLabel('Search documents').fill('no-matching-visual-fixture'); }, check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'No matching resources', exact: true })).toBeVisible(); } });
for (const [suffix, title, actor] of [['AGREEMENT', 'PDF agreement and version selector', 'amina'], ['DIAGRAM', 'Cleared image and credit', 'content'], ['NOTES', 'Text original', 'amina'], ['BUDGET', 'CSV download original', 'amina'], ['WORKBOOK', 'Workbook download original', 'amina'], ['VECTOR', 'Vector source download', 'amina'], ['AUDIO', 'Audio original', 'amina'], ['VIDEO', 'Video original', 'amina'], ['MINUTES', 'Restricted committee original', 'amina'], ['MISSING', 'Missing original and help link', 'amina']] as const) {
  add({ id: `document-${suffix.toLowerCase()}`, family: 'Document dialogs', title, route: `${core}/documents`, actor, dialog: true,
    open: context => openAsset(context, `REVIEW-ASSET-KEN-001-${suffix}`),
    check: async ({ page }) => { await expect(button(page, 'Download original')).toBeVisible(); if (suffix === 'MISSING') await expect(button(page, 'Download original')).toBeDisabled(); },
  });
}
add({ id: 'document-external', family: 'Document dialogs', title: 'External source link', route: `${core}/documents`, actor: 'viewer', dialog: true, open: context => openAsset(context, 'REVIEW-ASSET-GEO-001-EXTERNAL'), check: async ({ page }) => { await expect(page.getByRole('link', { name: 'Source location', exact: true })).toHaveAttribute('href', /.+/); } });
add({ id: 'document-previous-version', family: 'Document dialogs', title: 'Previous original and change history', route: `${core}/documents`, actor: 'amina', dialog: true,
  open: async context => { const trigger = await openAsset(context, 'REVIEW-ASSET-KEN-001-AGREEMENT'); const asset = context.data!.assets.find(value => value.id === 'REVIEW-ASSET-KEN-001-AGREEMENT')!; await context.page.getByLabel('File version').selectOption(asset.versions[0].id); await expand(context.page, 'Record history'); return trigger; },
});
add({ id: 'document-new-version', family: 'Document dialogs', title: 'Replace original with a new version', route: `${core}/documents`, actor: 'amina', dialog: true,
  open: async context => { const trigger = await openAsset(context, 'REVIEW-ASSET-KEN-001-AGREEMENT'); await expand(context.page, 'Add a new file version'); return trigger; },
  check: async ({ page }) => { await expect(page.getByLabel('Choose attachment')).toBeVisible(); },
});

// Country setup collections, create/revise forms and duplicate identity review.
for (const [tab, noun, editAction] of [['Organizations', 'organization', 'Edit'], ['Indicators', 'indicator', 'Customize'], ['People', 'person', 'Edit'], ['Strategy', 'strategy', 'Revise'], ['Grant calls', 'grant call', 'Edit']] as const) {
  add({ id: `setup-${noun.replaceAll(' ', '-')}`, family: 'Programme setup', title: `${tab} directory`, route: `${core}/programme?view=organizations`, actor: 'amina', open: context => setupTab(context, tab) });
  modal(`setup-add-${noun.replaceAll(' ', '-')}`, 'Setup dialogs', `Add ${noun}`, `${core}/programme?view=organizations`, `Add ${noun}`, 'amina', {
    open: async context => { await setupTab(context, tab); return clickButton(context.page, `Add ${noun}`); },
  });
  modal(`setup-edit-${noun.replaceAll(' ', '-')}`, 'Setup dialogs', `Revise ${noun}`, `${core}/programme?view=organizations`, editAction, 'amina', {
    open: async context => { await setupTab(context, tab); const trigger = button(context.page, editAction).first(); await trigger.click(); return trigger; },
  });
}
modal('setup-identity-compare', 'Setup dialogs', 'Compare duplicate organization identities', `${core}/programme?view=organizations`, 'Compare identities', 'amina', {
  open: async context => { const control = button(context.page, 'Compare identities').first(); await control.click(); return control; },
});
modal('setup-identity-preview', 'Setup dialogs', 'Preview organization identity mapping', `${core}/programme?view=organizations`, 'Compare identities', 'amina', {
  open: async context => { const source = context.data!.organizations.find(value => value.id === 'ORG-KEN-ALIAS')!; await context.page.getByLabel('Search programme records').fill(source.name); const trigger = button(context.page, 'Compare identities'); await trigger.click(); await context.page.getByLabel('Keep as canonical organization').selectOption('ORG-KEN-001'); await context.page.getByLabel('Why these identities match').fill('The registered identity and alias refer to the same synthetic organization.'); await clickButton(context.page, 'Preview identity mapping'); await expect(button(context.page, 'Confirm identity mapping')).toBeVisible(); return trigger; },
});
add({ id: 'setup-call-deeplink', family: 'Setup dialogs', title: 'Versioned country call and eligibility', route: `${core}/setup?section=calls&record=CALL-KEN-2026`, actor: 'amina', dialog: true });

// Administration, operations, support and resource preferences.
add({ id: 'administration', family: 'Administration', title: 'People and scoped access', route: `${core}/admin`, actor: 'admin', viewports: [...allWidths], check: async ({ page }) => { await expect(page.getByLabel('Search accounts')).toBeVisible(); } });
add({ id: 'admin-assignments', family: 'Access dialogs', title: 'Account assignments and authorities', route: `${core}/admin`, actor: 'admin', dialog: true, open: context => adminAccount(context) });
add({ id: 'admin-assignment-edit', family: 'Access dialogs', title: 'Edit role, scope, approval and expiry', route: `${core}/admin`, actor: 'admin', dialog: true,
  open: async context => { const trigger = await adminAccount(context); await button(context.page, 'Edit assignment').first().click(); await expand(context.page, 'Projects & applications'); return trigger; },
  check: async ({ page }) => { await expect(page.getByLabel('Role', { exact: true })).toBeVisible(); await expect(page.getByLabel('Valid until')).toBeVisible(); },
});
add({ id: 'admin-assignment-add', family: 'Access dialogs', title: 'Add an independently scoped assignment', route: `${core}/admin`, actor: 'admin', dialog: true,
  open: async context => { const trigger = await adminAccount(context); await clickButton(context.page, 'Add assignment'); return trigger; },
});
add({ id: 'operations', family: 'Operations', title: 'Technical services, processing jobs and access', route: `${core}/operations`, actor: 'it', check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'System operations', exact: true })).toBeVisible(); await expect(button(page, 'Retry')).toBeVisible(); } });
add({ id: 'help', family: 'Help and preferences', title: 'Guidance and contextual support', route: `${core}/help?context=%2Fcore%2Fprojects%2FKEN-001`, actor: 'grantee', viewports: [...allWidths], check: async ({ page }) => { await expect(page.getByLabel('What do you need help with?')).toBeVisible(); } });
add({ id: 'help-resources', family: 'Help and preferences', title: 'Templates and previous guidance versions', route: `${core}/help?resource=templates`, actor: 'amina', open: async ({ page }) => { await page.getByLabel('Include previous resources').check(); }, check: async ({ page }) => { await expect(page.getByLabel('Resource category')).toHaveValue('Template'); } });
add({ id: 'help-resolution', family: 'Help and preferences', title: 'Support request and resolution', route: `${core}/help`, actor: 'admin', open: async ({ page }) => { await expand(page, 'Replacing a budget attachment'); }, check: async ({ page }) => { await expect(page.getByLabel('Resolution', { exact: true })).toBeVisible(); } });
add({ id: 'help-preferences', family: 'Help and preferences', title: 'Newsletter subscription and topics', route: `${core}/help`, actor: 'grantee', open: async ({ page }) => { await page.getByLabel('Receive programme newsletters').check(); await button(page, 'Save preferences').scrollIntoViewIfNeeded(); } });

// Core publishing is in scope; retained /knowledge and /community are intentionally never visited.
add({ id: 'publishing-list', family: 'Publishing', title: 'Editorial work queue', route: `${core}/publishing`, actor: 'content', viewports: [...allWidths] });
add({ id: 'publishing-filters', family: 'Publishing', title: 'Publication discovery filters', route: `${core}/publishing`, actor: 'content', open: async ({ page }) => { await clickButton(page, 'More filters'); }, check: async ({ page }) => { await expect(page.getByLabel('Publication topic')).toBeVisible(); } });
modal('publishing-create', 'Publishing dialogs', 'Create content', `${core}/publishing`, 'Create content', 'content');
modal('publishing-from-report', 'Publishing dialogs', 'Create public update from approved report', `${core}/publishing`, 'From approved report', 'content');
for (const state of ['DRAFT', 'REVIEW', 'RETURNED', 'APPROVED', 'PUBLISHED'] as const) {
  add({ id: `publication-${state.toLowerCase()}`, family: 'Publishing dialogs', title: `${state.toLowerCase()} story`, route: publication(`PUB-KEN-STORY-${state}`), actor: 'content', dialog: true,
    check: async ({ page }) => { await expect(button(page, 'Preview')).toBeVisible(); },
  });
}
add({ id: 'publication-return', family: 'Publishing dialogs', title: 'Return editorial review with requested changes', route: publication('PUB-KEN-STORY-REVIEW'), actor: 'content', dialog: true,
  open: async ({ page }) => { await clickButton(page, 'Return for changes'); }, check: async ({ page }) => { await expect(page.getByLabel('Changes needed')).toBeVisible(); } });
add({ id: 'publication-metadata', family: 'Publishing dialogs', title: 'Publication discovery, source and linked media', route: publication('PUB-KEN-STORY-DRAFT'), actor: 'content', dialog: true,
  open: async ({ page }) => { await expand(page, 'Discovery & source'); }, check: async ({ page }) => { await expect(page.getByLabel('Topics', { exact: true })).toBeVisible(); } });
add({ id: 'publication-preview', family: 'Publishing dialogs', title: 'Approved story preview', route: publication('PUB-KEN-STORY-APPROVED'), actor: 'content', dialog: true,
  open: async ({ page }) => { await clickButton(page, 'Preview'); }, check: async ({ page }) => { await expect(page.getByRole('article')).toBeVisible(); } });
modal('newsletter-builder', 'Publishing dialogs', 'Newsletter sections, template and inbox details', `${core}/publishing`, 'Create content', 'content', {
  open: async ({ page }) => {
    const trigger = await clickButton(page, 'Create content'); await page.getByLabel('Content type', { exact: true }).selectOption('Newsletter');
    await page.getByLabel('Title', { exact: true }).fill('Community field notes · October');
    await page.getByLabel('Email subject', { exact: true }).fill('A new season on the coast');
    await page.getByLabel('Preheader', { exact: true }).fill('Local voices and an upcoming learning exchange');
    await page.getByLabel('Newsletter template', { exact: true }).selectOption('field-notes');
    await page.getByRole('region', { name: 'Section 1', exact: true }).getByLabel('Section text').fill('Community groups are preparing for a new planting season.');
    await page.getByRole('region', { name: 'Section 2', exact: true }).getByLabel('Quotation').fill('The work belongs to all of us.');
    await page.getByLabel('Attribution').fill('Synthetic community nursery committee'); await clickButton(page, 'Add link');
    await page.getByLabel('Link label').fill('Explore the learning exchange'); await page.getByLabel('Link URL').fill('https://example.test/learning-exchange');
    return trigger;
  },
  check: async ({ page }) => { await expect(page.getByRole('region', { name: 'Newsletter builder' })).toBeVisible();page.once('dialog',dialog=>{expect(dialog.message()).toBe('Discard unsaved publication changes?');void dialog.accept();}); },
});
add({ id: 'newsletter-preview', family: 'Publishing dialogs', title: 'Approved newsletter preview with source summaries', route: publication('PUB-KEN-NEWSLETTER-APPROVED'), actor: 'content', dialog: true,
  setup: context => prepareNewsletter(context),
  open: async ({ page, viewport }) => { await clickButton(page, 'Preview'); await clickButton(page, viewport === 'mobile' ? 'Mobile preview' : 'Desktop preview'); },
  check: async ({ page }) => { await expect(page.getByRole('article')).toBeVisible(); },
});
add({ id: 'newsletter-audience', family: 'Publishing dialogs', title: 'In-app newsletter audience test', route: publication('PUB-KEN-NEWSLETTER-APPROVED'), actor: 'content', dialog: true,
  open: async ({ page }) => { await clickButton(page, 'Test audience'); }, check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'Audience test', exact: true })).toBeVisible(); },
});
add({ id: 'updates-index', family: 'Public publishing', title: 'Public programme updates', route: '/updates', viewports: [...allWidths], check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'Stories and updates', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: /Mangroves for tomorrow: community decisions in practice/ })).toBeVisible(); } });
add({ id: 'updates-filtered', family: 'Public publishing', title: 'Filtered public updates', route: '/updates', open: async ({ page }) => { await page.getByLabel('Content type', { exact: true }).selectOption('Story'); await page.getByLabel('Sort updates').selectOption('oldest'); }, check: async ({ page }) => { await expect(page.getByLabel('Content type', { exact: true })).toHaveValue('Story'); } });
add({ id: 'updates-empty', family: 'Public publishing', title: 'No matching public updates', route: '/updates', open: async ({ page }) => { await page.getByLabel('Search public updates').fill('no-matching-visual-fixture'); }, check: async ({ page }) => { await expect(page.getByText('No updates match your search.', { exact: true })).toBeVisible(); } });
for (const [id, title] of [['PUB-KEN-STORY-PUBLISHED', 'Published story and cleared media'], ['PUB-KEN-COUNTRY', 'Published country update'], ['PUB-KEN-PORTFOLIO', 'Dated public portfolio snapshot']] as const) {
  add({ id: `public-${id.toLowerCase()}`, family: 'Public publishing', title, route: `/updates?item=${id}`, viewports: id === 'PUB-KEN-STORY-PUBLISHED' ? [...allWidths] : ['desktop', 'mobile'],
    check: async ({ page }) => { await expect(page.getByRole('article')).toBeVisible(); await expect(button(page, 'All updates')).toBeVisible(); },
  });
}
add({ id: 'public-newsletter', family: 'Public publishing', title: 'Released newsletter article', route: '/updates?item=PUB-KEN-NEWSLETTER-APPROVED',
  setup: context => prepareNewsletter(context, true), check: async ({ page }) => { await expect(page.getByRole('article')).toBeVisible(); await expect(page.getByRole('link', { name: 'Explore the learning exchange', exact: true })).toHaveAttribute('href', 'https://example.test/learning-exchange'); },
});

// Error/empty states use only scoped fixtures or local request interception.
add({ id: 'unavailable-project', family: 'Empty and error states', title: 'Unavailable project', route: `${core}/projects/GEO-001`, actor: 'amina', check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'Project unavailable', exact: true })).toBeVisible(); } });
add({ id: 'unavailable-application', family: 'Empty and error states', title: 'Unavailable application', route: application('about', 'APP-GEO-001'), actor: 'grantee', check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'Application unavailable', exact: true })).toBeVisible(); } });
add({ id: 'unavailable-administration', family: 'Empty and error states', title: 'Restricted administration', route: `${core}/admin`, actor: 'grantee', check: async ({ page }) => { await expect(page.getByRole('heading', { name: 'Access required', exact: true })).toBeVisible(); } });
add({ id: 'unavailable-publication', family: 'Empty and error states', title: 'Unreleased public article', route: '/updates?item=PUB-KEN-STORY-DRAFT', check: async ({ page }) => { await expect(page.getByText('Publication unavailable.', { exact: true })).toBeVisible(); } });
add({ id: 'connection-error', family: 'Empty and error states', title: 'Local connection recovery', route: `${core}/work`, actor: 'amina', allowedServerErrors: ['/api/core/bootstrap'],
  setup: async ({ page }) => { await page.route('**/api/core/bootstrap', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'Service temporarily unavailable.' }) })); },
  check: async ({ page }) => { await expect(button(page, 'Try again')).toBeVisible(); },
});

// Canonical area frames and workspace-scale views retain the same scoped records.
add({id:'programme-country-overview',family:'Programme areas',title:'Country programme overview',route:`${core}/programme?view=overview&scope=country%3AKEN`,actor:'amina',viewports:[...allWidths],check:async({page})=>{
  await expect(page.locator('main h1')).toHaveCount(1);await expect(page.locator('main h1')).toHaveText('Kenya');
  await expect(page.getByRole('navigation',{name:'Programme navigation',exact:true}).getByRole('link',{name:'Overview',exact:true})).toHaveAttribute('aria-current','page');
  await expect(page.getByRole('img',{name:'Kenya country boundary',exact:true})).toBeVisible();await expect(page.locator('.programme-recent-row')).toHaveCount(5);
}});
add({id:'programme-region-overview',family:'Programme areas',title:'Regional programme with assigned coverage',route:`${core}/programme?view=overview&scope=region%3ARBA`,actor:'viewer',viewports:[...allWidths],check:async({page})=>{
  const comparison=page.getByRole('region',{name:'Programme country comparison',exact:true});await expect(comparison).toBeVisible();
  await expect(comparison.getByRole('row')).toHaveCount(3);await expect(comparison.getByRole('link',{name:'Kenya',exact:true})).toBeVisible();await expect(comparison.getByRole('link',{name:'Senegal',exact:true})).toBeVisible();
  await expect(page.locator('main h1')).toHaveText('Africa');
}});
add({id:'programme-assigned-overview',family:'Programme areas',title:'All assigned programme comparison',route:`${core}/programme?view=overview&scope=all`,actor:'viewer',check:async({page,data})=>{
  await expect(page.getByRole('region',{name:'Programme country comparison',exact:true}).getByRole('row')).toHaveCount(new Set(data!.projects.map(project=>project.countryCode)).size+1);
  await expect(page.locator('main h1')).not.toHaveText('Global');await expect(page.locator('.programme-recent-row')).toHaveCount(5);
}});
for(const [view,section] of [['reports','Reports'],['finance','Finance'],['follow-up','Follow-up'],['calendar','Follow-up'],['quality','Overview'],['library','Library']] as const){
  add({id:`programme-${view}`,family:'Programme areas',title:`Programme ${view}`,route:`${core}/programme?view=${view}&scope=country%3AKEN`,actor:'amina',check:async({page})=>{
    await expect(page.locator('main h1')).toHaveCount(1);await expect(page.getByRole('navigation',{name:'Programme navigation',exact:true}).getByRole('link',{name:section,exact:true})).toHaveAttribute('aria-current','page');
    if(view==='library')await expect(page.getByLabel('Search documents',{exact:true})).toBeVisible();
    if(view==='reports')await expect(button(page,'Prepare report')).toBeVisible();
  }});
}
add({id:'programme-report-deeplink',family:'Programme areas',title:'Contextual report review from Programme',route:`${core}/programme?view=reports&report=REP-KEN-DRAFT&scope=country%3AKEN`,actor:'amina',dialog:true,check:async({page})=>{await expect(button(page,'Save summary')).toBeVisible();}});
add({id:'programme-library-deeplink',family:'Programme areas',title:'Contextual original from Programme library',route:`${core}/programme?view=library&asset=REVIEW-ASSET-KEN-001-NOTES&scope=country%3AKEN`,actor:'amina',dialog:true,check:async({page})=>{await expect(page.getByRole('region',{name:/Preview of/})).toBeVisible();await expect(button(page,'Download original')).toBeVisible();}});
add({id:'publishing-sources',family:'Publishing',title:'Shared source library inside Publishing',route:`${core}/publishing?view=sources&scope=country%3AKEN`,actor:'content',viewports:[...allWidths],check:async({page})=>{
  await expect(page.locator('main h1')).toHaveCount(1);await expect(page.getByRole('navigation',{name:'Publishing navigation',exact:true}).getByRole('link',{name:'Sources',exact:true})).toHaveAttribute('aria-current','page');await expect(page.getByLabel('Search documents',{exact:true})).toBeVisible();await expect(button(page,'Create content')).toBeHidden();
}});
add({id:'publishing-section-history',family:'Publishing',title:'Publishing section return through browser history',route:`${core}/publishing?view=editorial&scope=country%3AKEN`,actor:'content',open:async({page})=>{
  const navigation=page.getByRole('navigation',{name:'Publishing navigation',exact:true});await navigation.getByRole('link',{name:'Sources',exact:true}).click();await navigation.getByRole('link',{name:'Editorial',exact:true}).click();await page.goBack();
},check:async({page})=>{await expect(page).toHaveURL(/view=sources/);await expect(page.getByLabel('Search documents',{exact:true})).toBeVisible();await expect(page.getByLabel('Search publications',{exact:true})).toBeHidden();}});
add({id:'scope-project-dashboard',family:'Workspace scope',title:'Single-grant Dashboard and direct navigation',route:`${core}/work?scope=project%3AKEN-001`,actor:'grantee',check:async({page,viewport})=>{
  await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();if(viewport==='mobile')await clickButton(page,'Open navigation');const navigation=page.getByRole('navigation',{name:'Main navigation',exact:true});await expect(navigation.getByRole('link',{name:'Grant',exact:true})).toBeVisible();await expect(navigation.getByRole('link',{name:'Programme',exact:true})).toHaveCount(0);
}});
add({id:'scope-picker',family:'Workspace scope',title:'Direct region, country and grant workspace selection',route:`${core}/programme?view=overview&scope=all`,actor:'viewer',dialog:true,open:async({page,viewport})=>{
  if(viewport==='mobile')await clickButton(page,'Open navigation');const trigger=page.getByRole('button',{name:/^Change workspace scope,/});await trigger.click();return trigger;
},check:async({page})=>{await expect(page.getByLabel('Find a scope',{exact:true})).toBeVisible();await expect(page.getByRole('dialog').getByRole('heading',{name:'Regions',exact:true})).toBeVisible();}});

// Dialog identity follows same-route history; a dirty editor keeps its visible record and URL together.
async function changeQuery(context:VisualContext,patch:Record<string,string|null>){await context.page.evaluate(values=>{const next=new URL(location.href);for(const[key,value]of Object.entries(values)){if(value===null)next.searchParams.delete(key);else next.searchParams.set(key,value);}history.pushState(history.state,'',next.pathname+next.search);dispatchEvent(new PopStateEvent('popstate'));},patch);}
add({id:'programme-report-history',family:'Programme areas',title:'Report identity follows URL changes and browser return',route:`${core}/programme?view=reports&report=REP-KEN-DRAFT&scope=country%3AKEN`,actor:'amina',dialog:true,open:async context=>{
  const {page,data}=context;const next=data!.reports.find(report=>report.id==='REP-KEN-APPROVED')!;
  await expect(page.getByRole('dialog')).toBeVisible();await changeQuery(context,{report:next.id});await expect(page.getByRole('dialog').getByRole('heading',{name:next.title,exact:true})).toBeVisible();
  await changeQuery(context,{report:null});await expect(page.getByRole('dialog')).toHaveCount(0);await page.goBack();await expect(page.getByRole('dialog').getByRole('heading',{name:next.title,exact:true})).toBeVisible();
}});
add({id:'programme-report-draft-history',family:'Programme areas',title:'Unsaved report summary stays attached to its record',route:`${core}/programme?view=reports&report=REP-KEN-DRAFT&scope=country%3AKEN`,actor:'amina',dialog:true,open:async context=>{
  const {page}=context;await page.getByLabel('Report summary',{exact:true}).fill('Unsaved review narrative retained during browser navigation.');await changeQuery(context,{report:'REP-KEN-APPROVED'});
  await expect(page).toHaveURL(/report=REP-KEN-DRAFT/);await expect(page.getByLabel('Report summary',{exact:true})).toHaveValue('Unsaved review narrative retained during browser navigation.');
  page.once('dialog',dialog=>{expect(dialog.message()).toBe('Discard unsaved report changes?');void dialog.accept();});
}});
add({id:'programme-library-history',family:'Programme areas',title:'File identity follows URL changes and browser return',route:`${core}/programme?view=library&asset=REVIEW-ASSET-KEN-001-NOTES&scope=country%3AKEN`,actor:'amina',dialog:true,open:async context=>{
  const {page,data}=context;const next=data!.assets.find(asset=>asset.id==='REVIEW-ASSET-KEN-001-BUDGET')!;
  await expect(page.getByRole('dialog')).toBeVisible();await changeQuery(context,{asset:next.id});await expect(page.getByRole('dialog').getByRole('heading',{name:next.name,exact:true})).toBeVisible();
  await changeQuery(context,{asset:null});await expect(page.getByRole('dialog')).toHaveCount(0);await page.goBack();await expect(page.getByRole('dialog').getByRole('heading',{name:next.name,exact:true})).toBeVisible();
}});
add({id:'publishing-draft-history',family:'Publishing',title:'Unsaved editorial draft keeps its record URL',route:`${core}/publishing?view=editorial&item=PUB-KEN-STORY-DRAFT&scope=country%3AKEN`,actor:'content',dialog:true,open:async context=>{
  const {page}=context;await page.getByLabel('Title',{exact:true}).fill('Unsaved editorial title');await changeQuery(context,{item:'PUB-KEN-STORY-APPROVED'});await expect(page).toHaveURL(/item=PUB-KEN-STORY-DRAFT/);await expect(page.getByLabel('Title',{exact:true})).toHaveValue('Unsaved editorial title');
  page.once('dialog',dialog=>{expect(dialog.message()).toBe('Discard unsaved publication changes?');void dialog.accept();});
}});

// Guards against accidental holes, duplicates or scope expansion in the capture catalogue.
if (new Set(scenarios.map(scenario => scenario.id)).size !== scenarios.length) throw new Error('Visual scenario IDs must be unique');
for (const scenario of scenarios) if (!(scenario.route.startsWith('/core/') || scenario.route.startsWith('/updates'))) throw new Error(`Out-of-scope visual route: ${scenario.route}`);
