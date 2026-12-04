import { test, expect, type Page, type Download } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { csvParse } from 'd3-dsv';
import JSZip from 'jszip';
import type { Application, Bootstrap, Project } from '../shared/model';

const resetHeaders = { 'x-sgp-e2e': 'isolated-review-tests' };
async function login(page: Page, accountId: string, path = '/core/grants?scope=all') {
  const response = await page.request.post('/api/core/session', { data: { accountId } });
  expect(response.status()).toBe(200);
  const { token } = await response.json();
  await page.addInitScript(value => localStorage.setItem('sgp-core-session', value), token);
  await page.goto(path);
  await expect(page.locator('.main-content')).toBeVisible();
  return token as string;
}
async function api<T>(page: Page, token: string, path: string, method = 'GET', data?: unknown): Promise<T> {
  const response = await page.request.fetch(`/api/core${path}`, { method, headers: { Authorization: `Bearer ${token}` }, data });
  expect(response.status(), await response.text()).toBe(200);
  return response.json();
}
async function chooseScope(page: Page, label: string) {
  await page.getByRole('button', { name: /^Change workspace scope,/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Workspace scope' });
  await dialog.getByLabel('Find a scope').fill(label);
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await dialog.getByRole('button', { name: new RegExp(`^${escaped}(?:\\s+Current)?$`) }).click();
  await expect(dialog).not.toBeVisible();
}
async function downloadedRows(download: Download) {
  const file = await download.path();
  expect(file).toBeTruthy();
  return csvParse(readFileSync(file!, 'utf8').replace(/^\uFEFF/, ''));
}

test.beforeEach(async ({ page, request }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  expect((await request.post('/api/core/__test/reset', { headers: resetHeaders })).status()).toBe(200);
});

test('IA01 one grant case survives approval and setup while direct grants stay independent', async ({ page }) => {
  await login(page, 'viewer');
  await expect(page.getByRole('heading', { name: 'Grants', exact: true })).toBeVisible();
  await expect(page.locator('.grants-register .result-count')).toHaveText('33 grants · 36 applications');
  await expect(page.locator('[data-grant-case]')).toHaveCount(25);
  await page.getByLabel('Search grants', { exact: true }).fill('KEN/SGP/OP8/2025/001');
  await expect(page.locator('[data-grant-case="project:KEN-001"]')).toContainText('Mangroves for tomorrow');
  await expect(page.locator('[data-grant-case="application:APP-KEN-AWARD-001"]')).toHaveCount(0);
  await page.getByLabel('Search grants', { exact: true }).fill('PER-005');
  await expect(page.locator('[data-grant-case="project:PER-005"]')).toHaveCount(1);
  const editor = await page.request.post('/api/core/session', { data: { accountId: 'amina' } });
  const token = (await editor.json()).token as string;
  let application = await api<Application>(page, token, '/applications/APP-KEN-001');
  application = await api<Application>(page, token, `/applications/${application.id}/decision`, 'POST', { expectedVersion: application.version, decision: 'Approved', note: 'Approved after the recorded screening for this navigation scenario.' });
  expect(application.projectId).toBeNull();
  await page.reload();
  await page.getByLabel('Search grants', { exact: true }).fill('APP-KEN-001');
  const pending = page.locator('[data-grant-case="application:APP-KEN-001"]');
  await expect(pending).toContainText('Awaiting setup');
  await expect(page.locator('[data-grant-case]')).toHaveCount(1);
  const project = await api<Project>(page, token, `/applications/${application.id}/project`, 'POST', { expectedVersion: application.version });
  await page.reload();
  await expect(pending).toHaveCount(0);
  await expect(page.locator(`[data-grant-case="project:${project.id}"]`)).toHaveCount(1);
  await page.getByLabel('Search grants', { exact: true }).fill('');
  await expect(page.locator('.grants-register .result-count')).toHaveText('34 grants · 35 applications');
  await page.getByLabel('Search grants', { exact: true }).fill(project.id);
  await page.locator(`[data-grant-case="project:${project.id}"] .grant-title`).click();
  await expect(page.getByRole('heading', { name: project.title, exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Application', exact: true }).click();
  expect(new URL(page.url()).pathname).toBe('/core/applications/APP-KEN-001');
  await page.getByRole('link', { name: 'Open grant', exact: true }).click();
  expect(new URL(page.url()).pathname).toBe(`/core/projects/${project.id}`);
});

test('IA02 scoped grant filters survive record tabs, reload, return link and browser back', async ({ page }) => {
  await login(page, 'viewer', '/core/grants?scope=country%3AKEN');
  await page.getByRole('navigation', { name: 'Grant lifecycle' }).getByRole('button', { name: /^Delivery/ }).click();
  await page.getByLabel('Search grants', { exact: true }).fill('KEN Community Circle');
  await page.getByLabel('Grant status').selectOption('Active');
  await expect(page.locator('[data-grant-case]')).toHaveCount(1);
  const query = new URL(page.url()).searchParams;
  expect(Object.fromEntries(query)).toEqual({ q: 'KEN Community Circle', stage: 'delivery', status: 'Active', scope: 'country:KEN' });
  const filteredUrl = page.url();
  await page.locator('.grant-title').click();
  await page.getByRole('button', { name: /^Step 4, / }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Results matrix and activities', exact: true })).toBeVisible();
  await page.locator('a.back-link').click();
  await expect(page).toHaveURL(filteredUrl);
  await expect(page.getByLabel('Search grants', { exact: true })).toHaveValue('KEN Community Circle');
  await expect(page.getByLabel('Grant status')).toHaveValue('Active');
  await expect(page.locator('[data-grant-case]')).toHaveCount(1);
  await page.locator('.grant-title').click();
  await expect(page.getByRole('heading', { name: 'Mangroves for tomorrow', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(filteredUrl);
  await expect(page.locator('[data-grant-case]')).toHaveCount(1);
});

test('IA03 workspace scope switches country, region and grant without widening records', async ({ page }) => {
  await login(page, 'viewer');
  await chooseScope(page, 'Kenya');
  await expect(page.locator('[data-grant-case]')).toHaveCount(11);
  expect(new URL(page.url()).searchParams.get('scope')).toBe('country:KEN');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Programme', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kenya', exact: true }).first()).toBeVisible();
  await expect(page.locator('.programme-country-outline')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Programme country comparison' })).toHaveCount(0);
  await chooseScope(page, 'Africa · assigned records');
  await expect(page.getByRole('region', { name: 'Programme country comparison' }).locator('tbody tr')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Programme country comparison' })).toContainText('Kenya');
  await expect(page.getByRole('region', { name: 'Programme country comparison' })).toContainText('Senegal');
  await page.reload();
  expect(new URL(page.url()).searchParams.get('scope')).toBe('region:RBA');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Grants', exact: true }).click();
  await expect(page.locator('.pl-country')).toHaveCount(2); await page.getByRole('button', { name: 'Senegal', exact: true }).click();
  await expect(page.locator('[data-grant-case]')).toHaveCount(6);
  await chooseScope(page, 'Mangroves for tomorrow');
  await expect(page.getByRole('heading', { name: 'Mangroves for tomorrow', exact: true })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('scope')).toBe('project:KEN-001');
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Grant', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Programme', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Change workspace scope, Mangroves for tomorrow', exact: true })).toBeVisible();
  await page.locator('a.back-link').click();
  expect(new URL(page.url()).pathname).toBe('/core/grants');
  expect(new URL(page.url()).searchParams.get('scope')).toBe('region:RBA');
  await expect(page.getByRole('button', { name: 'Change workspace scope, Africa', exact: true })).toBeVisible();
  await expect(page.locator('.pl-country')).toHaveCount(2);
});

test('IA04 programme finance exports exactly the selected country and regional populations', async ({ page }) => {
  await login(page, 'viewer', '/core/programme?scope=country%3AKEN&view=finance');
  await expect(page.getByRole('region', { name: 'Finance by project table' }).locator('tbody tr')).toHaveCount(5);
  const countryDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const countryRows = await downloadedRows(await countryDownload);
  expect(countryRows.map(row => row['Project ID']).sort()).toEqual(['KEN-001', 'KEN-002', 'KEN-003', 'KEN-004', 'KEN-005']);
  await chooseScope(page, 'Africa · assigned records');
  await expect(page.getByRole('region', { name: 'Finance by project table' }).locator('tbody tr')).toHaveCount(11);
  const regionDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const regionRows = await downloadedRows(await regionDownload);
  expect(regionRows.map(row => row['Project ID']).sort()).toEqual(['KEN-001', 'KEN-002', 'KEN-003', 'KEN-004', 'KEN-005', 'SEN-001', 'SEN-002', 'SEN-003', 'SEN-004', 'SEN-005', 'SEN-006']);
  await page.getByRole('region', { name: 'Finance by project table' }).getByRole('link', { name: 'Mangroves for tomorrow', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Financial position', exact: true })).toBeVisible();
  await page.locator('a.back-link').click();
  expect(new URL(page.url()).pathname).toBe('/core/programme');
  expect(new URL(page.url()).searchParams.get('view')).toBe('finance');
  expect(new URL(page.url()).searchParams.get('scope')).toBe('region:RBA');
});

for (const scenario of [
  { account: 'grantee', navigation: ['Home', 'Applications', 'My grant'] },
  { account: 'reviewer', navigation: ['Home', 'Reviews', 'Grants', 'Reporting'] },
  { account: 'content', navigation: ['Home', 'Grants', 'Library'] },
  { account: 'it', navigation: ['Home'] },
]) test(`IA05 ${scenario.account} sees compact navigation for their existing permissions`, async ({ page }) => {
  const token = await login(page, scenario.account, '/core/work');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  expect(await navigation.getByRole('link').allTextContents()).toEqual(scenario.navigation.map((label, index) => index === 0 ? expect.stringMatching(/^Home\d*$/) : label));
  for (const retiredPeer of ['Projects', 'Portfolio', 'Documents', 'Publishing']) await expect(navigation.getByRole('link', { name: retiredPeer, exact: true })).toHaveCount(0);
  if (scenario.account === 'it') {
    const data = await api<Bootstrap>(page, token, '/bootstrap');
    expect(data.projects).toEqual([]);
    expect(data.applications).toEqual([]);
    await expect(page.locator('.sidebar-bottom').getByRole('link', { name: 'System', exact: true })).toBeVisible();
  }
});

test('IA06 existing detail links and grant creation entry points preserve their original workflows', async ({ page }) => {
  await login(page, 'amina', '/workspace/grants/KEN-001');
  expect(new URL(page.url()).pathname).toBe('/core/projects/KEN-001');
  await expect(page.getByRole('heading', { name: 'Mangroves for tomorrow', exact: true })).toBeVisible();
  await page.locator('a.back-link').click();
  await expect(page.getByRole('heading', { name: 'Grants', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Applications', exact: true }).click();
  await page.getByRole('link', { name: 'Funding calls', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Applications', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Applications pages' }).getByRole('link', { name: 'Funding calls', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('heading', { name: 'Country calls', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Applications pages' }).getByRole('link', { name: 'Applications', exact: true }).click();
  await page.getByRole('link', { name: 'New application', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'New application', exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Grants', exact: true }).click();
  await page.getByRole('link', { name: 'Register grant', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Create a project', exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.goto('/core/applications/APP-KEN-002?section=plan');
  await expect(page.getByRole('heading', { name: 'Workplan', exact: true })).toBeVisible();
});

test('IA07 mobile grant register keeps lifecycle navigation and record access within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, 'grantee', '/core/grants');
  await expect(page.locator('[data-grant-case]')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'My grant', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close navigation', exact: true }).first().click();
  await page.getByRole('navigation', { name: 'Grant lifecycle' }).getByRole('button', { name: /^Applications/ }).click();
  await expect(page.locator('[data-grant-case]')).toHaveCount(2);
  await page.locator('[data-grant-case="application:APP-KEN-002"] .grant-title').click();
  await expect(page.getByRole('navigation', { name: 'Application sections' })).toBeVisible();
  await page.locator('a.back-link').click();
  await expect(page.locator('[data-grant-case]')).toHaveCount(2);
  expect(new URL(page.url()).searchParams.get('stage')).toBe('application');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('IA08 proposal evidence stays in grant documents without entering project-only operations', async ({ page }) => {
  const token = await login(page, 'amina');
  const applicationAssetId = 'IA-APPLICATION-EVIDENCE', projectAssetId = 'IA-PROJECT-EVIDENCE';
  const proposalName = 'Original proposal evidence.txt', projectName = 'Delivery verification.txt';
  const upload = await page.request.post('/api/core/applications/APP-KEN-004/assets/upload', {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain', 'x-filename': encodeURIComponent(proposalName), 'x-asset-id': applicationAssetId }, data: Buffer.from('Original evidence submitted with the proposal.'),
  });
  expect(upload.status(), await upload.text()).toBe(200);
  let application = await api<Application>(page, token, '/applications/APP-KEN-004');
  application = await api<Application>(page, token, `/applications/${application.id}/submit`, 'POST', { expectedVersion: application.version });
  application = await api<Application>(page, token, `/applications/${application.id}`, 'PATCH', { expectedVersion: application.version, screening: application.callSnapshot!.criteria.map(rule => ({ rule, outcome: 'Pass', note: 'Evidence checked against the frozen call rule.' })) });
  application = await api<Application>(page, token, `/applications/${application.id}/decision`, 'POST', { expectedVersion: application.version, decision: 'Approved', note: 'Approved following the completed screening.' });
  const project = await api<Project>(page, token, `/applications/${application.id}/project`, 'POST', { expectedVersion: application.version });
  const deliveryUpload = await page.request.post('/api/core/assets/upload', {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'text/plain', 'x-filename': encodeURIComponent(projectName), 'x-asset-id': projectAssetId, 'x-project-id': project.id }, data: Buffer.from('Verification evidence recorded during delivery.'),
  });
  expect(deliveryUpload.status(), await deliveryUpload.text()).toBe(200);
  await page.goto(`/core/projects/${project.id}?tab=documents`);
  await expect(page.getByRole('region', { name: 'Documents & media table' }).getByRole('link', { name: proposalName, exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Documents & media table' }).getByRole('link', { name: projectName, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const exportDialog = page.getByRole('dialog', { name: 'Export project', exact: true });
  await expect(exportDialog.getByRole('checkbox', { name: new RegExp(proposalName) })).toHaveCount(0);
  await expect(exportDialog.getByRole('checkbox', { name: new RegExp(projectName) })).toBeChecked();
  const download = page.waitForEvent('download');
  await exportDialog.getByRole('button', { name: 'Download package', exact: true }).click();
  const file = await (await download).path();
  const zip = await JSZip.loadAsync(readFileSync(file!));
  const manifest = JSON.parse(await zip.file('files.json')!.async('string')) as { id: string }[];
  expect(manifest.map(asset => asset.id)).toEqual([projectAssetId]);
  await page.getByRole('button', { name: /^Step 5, / }).click();
  await page.getByRole('button', { name: 'Record progress', exact: true }).click();
  const observationDialog = page.getByRole('dialog', { name: 'Record progress', exact: true });
  await expect(observationDialog.getByRole('checkbox', { name: proposalName, exact: true })).toHaveCount(0);
  await observationDialog.getByRole('checkbox', { name: projectName, exact: true }).check();
  await observationDialog.getByLabel('Observed value', { exact: true }).fill('7');
  await observationDialog.getByLabel('Progress and context', { exact: true }).fill('Seven sites verified with delivery evidence.');
  await observationDialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(observationDialog).not.toBeVisible();
  const saved = await api<Project>(page, token, `/projects/${project.id}`);
  expect(saved.indicators.flatMap(indicator => indicator.observations).find(observation => observation.value === 7)?.evidenceIds).toEqual([projectAssetId]);
});

test('IA09 grant reports open in their record context and export the same frozen snapshot', async ({ page }) => {
  const token = await login(page, 'viewer', '/core/grants?scope=country%3AKEN&q=Mangroves&stage=delivery');
  const registerUrl = page.url();
  await page.locator('[data-grant-case="project:KEN-001"] .grant-title').click();
  await page.getByRole('button', { name: /^Step 6, / }).click();
  await page.locator('.record-reports').getByRole('link', { name: /Mangroves for tomorrow · dated factsheet/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Mangroves for tomorrow · dated factsheet', exact: true });
  await expect(dialog).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/core/projects/KEN-001');
  expect(new URL(page.url()).searchParams.get('report')).toBe('REP-KEN-FACTSHEET');
  const original = await page.request.get('/api/core/reports/REP-KEN-FACTSHEET/export', { headers: { Authorization: `Bearer ${token}` } });
  expect(original.status()).toBe(200);
  const download = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download', exact: true }).click();
  const file = await (await download).path();
  expect(readFileSync(file!)).toEqual(await original.body());
  await dialog.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(dialog).toBeHidden();
  expect(new URL(page.url()).searchParams.has('report')).toBe(false);
  await page.locator('a.back-link').click();
  await expect(page).toHaveURL(registerUrl);
});

test('IA10 out-of-country deep links show the record context and preserve the selected return scope', async ({ page }) => {
  await login(page, 'viewer', '/core/projects/GEO-001?scope=country%3AKEN');
  await expect(page.getByRole('heading', { name: 'Wetlands of the Black Sea', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change workspace scope, Wetlands of the Black Sea', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Grant', exact: true })).toHaveAttribute('href', '/core/projects/GEO-001');
  await page.locator('a.back-link').click();
  await expect(page.getByRole('button', { name: 'Change workspace scope, Kenya', exact: true })).toBeVisible();
  await expect(page.locator('[data-grant-case]')).toHaveCount(5);
  await page.goto('/core/applications/APP-GEO-002?scope=country%3AKEN');
  await expect(page.getByRole('button', { name: 'Change workspace scope, Georgia', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Application sections' })).toBeVisible();
  await page.locator('a.back-link').click();
  await expect(page.locator('[data-grant-case]')).toHaveCount(11);
  await expect(page.locator('[data-grant-case*=":APP-GEO-"]')).toHaveCount(0);
});

test('IA11 grant pagination preserves scope and resets when the population changes', async ({ page }) => {
  await login(page, 'viewer');
  const rows = page.locator('[data-grant-case]');
  await expect(rows).toHaveCount(25);
  const firstIds = await rows.evaluateAll(elements => elements.map(element => element.getAttribute('data-grant-case')));
  const pagination = page.getByRole('navigation', { name: 'Grant pages' });
  await expect(pagination).toContainText('1–25 of 69');
  await expect(pagination.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
  await pagination.getByRole('button', { name: 'Next', exact: true }).click();
  expect(new URL(page.url()).searchParams.get('page')).toBe('2');
  expect(new URL(page.url()).searchParams.get('scope')).toBe('all');
  await expect(pagination).toContainText('26–50 of 69');
  const secondIds = await rows.evaluateAll(elements => elements.map(element => element.getAttribute('data-grant-case')));
  expect(secondIds.some(id => firstIds.includes(id))).toBe(false);
  const secondPageUrl = page.url();
  await page.locator('.grant-title').first().click();
  await page.locator('a.back-link').click();
  await expect(page).toHaveURL(secondPageUrl);
  await expect(pagination).toContainText('26–50 of 69');
  await page.reload();
  await expect(pagination).toContainText('26–50 of 69');
  await pagination.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(rows).toHaveCount(19);
  await expect(pagination).toContainText('51–69 of 69');
  await expect(pagination.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await page.getByLabel('Grant country', { exact: true }).selectOption('KEN');
  expect(new URL(page.url()).searchParams.has('page')).toBe(false);
  expect(new URL(page.url()).searchParams.get('scope')).toBe('all');
  await expect(rows).toHaveCount(11);
  await expect(pagination).toHaveCount(0);
});

test('IA12 clean report and file dialogs follow changed and removed record queries', async ({ page }) => {
  const token = await login(page, 'viewer', '/core/programme?scope=country%3AKEN&view=reports');
  const data = await api<Bootstrap>(page, token, '/bootstrap');
  const reportA = data.reports.find(report => report.id === 'REP-KEN-DRAFT')!, reportB = data.reports.find(report => report.id === 'REP-KEN-APPROVED')!;
  const navigate = async (path: string) => page.evaluate(href => { history.pushState({}, '', href); dispatchEvent(new PopStateEvent('popstate')); }, path);
  await navigate(`/core/programme?scope=country%3AKEN&view=reports&report=${reportA.id}`);
  await expect(page.getByRole('dialog', { name: reportA.title, exact: true })).toBeVisible();
  await navigate(`/core/programme?scope=country%3AKEN&view=reports&report=${reportB.id}`);
  await expect(page.getByRole('dialog', { name: reportB.title, exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: reportA.title, exact: true })).toHaveCount(0);
  await navigate('/core/programme?scope=country%3AKEN&view=reports');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  const fileA = data.assets.find(asset => asset.id === 'ASSET-KEN-001')!, fileB = data.assets.find(asset => asset.id === 'REVIEW-ASSET-KEN-001-BUDGET')!;
  await navigate(`/core/programme?scope=country%3AKEN&view=library&asset=${fileA.id}`);
  await expect(page.getByRole('dialog', { name: fileA.name, exact: true })).toBeVisible();
  await navigate(`/core/programme?scope=country%3AKEN&view=library&asset=${fileB.id}`);
  await expect(page.getByRole('dialog', { name: fileB.name, exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: fileA.name, exact: true })).toHaveCount(0);
  await navigate('/core/programme?scope=country%3AKEN&view=library');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('IA13 a text-only story created in a grant scope remains attached and available after reload', async ({ page }) => {
  const token = await login(page, 'content', '/core/publishing?scope=project%3AKEN-001');
  const title = 'Mangrove stewardship field update';
  await page.getByRole('button', { name: 'Create content', exact: true }).click();
  const createDialog = page.getByRole('dialog', { name: 'Create content', exact: true });
  await createDialog.getByLabel('Title', { exact: true }).fill(title);
  await createDialog.getByLabel('Summary', { exact: true }).fill('Community stewards share the latest nursery progress.');
  await createDialog.getByLabel('Content', { exact: true }).fill('The coastal nursery team reviewed seedling survival and agreed the next planting activities.');
  await createDialog.getByRole('button', { name: 'Save draft', exact: true }).click();
  const editor = page.getByRole('dialog', { name: title, exact: true });
  await expect(editor).toBeVisible();
  const saved = (await api<Bootstrap>(page, token, '/bootstrap')).publications.find(publication => publication.title === title);
  expect(saved).toMatchObject({ kind: 'Story', projectId: 'KEN-001', countryCode: 'KEN', status: 'Draft', assetIds: [] });
  expect(new URL(page.url()).searchParams.get('item')).toBe(saved!.id);
  expect(new URL(page.url()).searchParams.get('scope')).toBe('project:KEN-001');
  await page.reload();
  await expect(editor).toBeVisible();
  await expect(editor.getByLabel('Content', { exact: true })).toHaveValue('The coastal nursery team reviewed seedling survival and agreed the next planting activities.');
  await editor.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(page.locator('.publication-list').getByRole('button', { name: new RegExp(title) })).toBeVisible();
  await page.reload();
  await expect(page.locator('.publication-list').getByRole('button', { name: new RegExp(title) })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('scope')).toBe('project:KEN-001');
});
