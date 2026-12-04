import { test, expect, type Page } from '@playwright/test';
import type { Account, Bootstrap, RoleAssignment } from '../shared/model';

async function session(page: Page, accountId: string) {
  const response = await page.request.post('/api/core/session', { data: { accountId } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).token as string;
}
async function login(page: Page, accountId: string, url: string) {
  const token = await session(page, accountId);
  await page.goto('/core/work');
  await expect(page.locator('.main-content')).toBeVisible();
  await page.evaluate(value => localStorage.setItem('sgp-core-session', value), token);
  await page.goto(url);
  await expect(page.locator('.main-content')).toBeVisible();
  return token;
}
async function api<T>(page: Page, token: string, path: string, method = 'GET', data?: unknown): Promise<T> {
  const response = await page.request.fetch(`/api/core${path}`, { method, headers: { Authorization: `Bearer ${token}` }, data });
  const body = await response.json();
  expect(response.ok(), JSON.stringify(body)).toBeTruthy();
  return body as T;
}
async function navigateWithinApp(page: Page, url: string) {
  await page.evaluate(next => { history.pushState(history.state, '', next); dispatchEvent(new PopStateEvent('popstate')); }, url);
}
async function setContentAssignment(page: Page, scope: RoleAssignment['scope']) {
  const admin = await session(page, 'admin');
  const accounts = await api<Account[]>(page, admin, '/admin/accounts');
  const assignment = accounts.find(account => account.id === 'content')!.assignments.find(item => item.role === 'content-editor')!;
  await api(page, admin, '/admin/assignments', 'POST', { accountId: 'content', assignment: { ...assignment, scope, authorities: [], active: true } });
}
test.beforeEach(async ({ page, request }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  const response = await request.post('/api/core/__test/reset', { headers: { 'x-sgp-e2e': 'isolated-review-tests' } });
  expect(response.status()).toBe(200);
});

test('D-P01 newsletter shortcut saves one country-scoped draft and retains its filter through save, reload and close', async ({ page }) => {
  const token = await login(page, 'content', '/core/publishing?view=editorial&kind=Newsletter&new=Newsletter&scope=country%3AKEN');
  const before = await api<Bootstrap>(page, token, '/bootstrap');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Content type', { exact: true })).toHaveValue('Newsletter');
  await expect(dialog.getByLabel('Country', { exact: true })).toHaveValue('KEN');
  await expect(dialog.getByLabel('Country', { exact: true }).locator('option')).toHaveCount(1);
  await dialog.getByLabel('Title', { exact: true }).fill('Dashboard newsletter draft');
  await dialog.getByLabel('Summary', { exact: true }).fill('Country editor entrypoint verification.');
  await dialog.getByLabel('Introduction', { exact: true }).fill('Written from the country workspace.');
  await dialog.getByLabel('Email subject', { exact: true }).fill('Community field notes');
  await dialog.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL(url => !url.searchParams.has('new') && Boolean(url.searchParams.get('item')));
  const after = await api<Bootstrap>(page, token, '/bootstrap');
  const created = after.publications.filter(item => !before.publications.some(previous => previous.id === item.id));
  expect(created).toHaveLength(1);
  expect(created[0]).toMatchObject({ title: 'Dashboard newsletter draft', kind: 'Newsletter', countryCode: 'KEN', status: 'Draft' });
  expect(created[0].projectId).toBeUndefined();
  await expect(page).toHaveURL(url => url.searchParams.get('item') === created[0].id && url.searchParams.get('kind') === 'Newsletter' && url.searchParams.get('scope') === 'country:KEN');
  await page.reload();
  await expect(dialog.getByLabel('Content type', { exact: true })).toHaveValue('Newsletter');
  await expect(dialog.getByLabel('Title', { exact: true })).toHaveValue('Dashboard newsletter draft');
  await dialog.getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(url => !url.searchParams.has('new') && !url.searchParams.has('item') && url.searchParams.get('kind') === 'Newsletter' && url.searchParams.get('scope') === 'country:KEN');
  await expect(page.getByLabel('Publication type', { exact: true })).toHaveValue('Newsletter');
  expect((await api<Bootstrap>(page, token, '/bootstrap')).publications.filter(item => item.id === created[0].id)).toHaveLength(1);
});

test('D-P02 type shortcuts reveal filters, survive reload and clear without losing scope; cancelled create does not mutate data', async ({ page }) => {
  const token = await login(page, 'content', '/core/publishing?kind=Story&scope=country%3AKEN');
  const before = await api<Bootstrap>(page, token, '/bootstrap');
  await expect(page.getByRole('button', { name: /More filters/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByLabel('Publication type', { exact: true })).toHaveValue('Story');
  expect(await page.locator('.publication-row .eyebrow').allTextContents()).toEqual(expect.arrayContaining(['Story · KEN']));
  expect((await page.locator('.publication-row .eyebrow').allTextContents()).every(value => value === 'Story · KEN')).toBe(true);
  await page.getByLabel('Publication type', { exact: true }).selectOption('Country page');
  await expect(page).toHaveURL(url => url.searchParams.get('kind') === 'Country page' && url.searchParams.get('scope') === 'country:KEN');
  await page.reload();
  await expect(page.getByLabel('Publication type', { exact: true })).toHaveValue('Country page');
  expect((await page.locator('.publication-row .eyebrow').allTextContents()).every(value => value === 'Country page · KEN')).toBe(true);
  await navigateWithinApp(page, '/core/publishing?kind=Resource&scope=country%3AKEN');
  await expect(page.getByLabel('Publication type', { exact: true })).toHaveValue('Resource');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page).toHaveURL(url => !url.searchParams.has('kind') && url.searchParams.get('scope') === 'country:KEN');
  await expect(page.getByLabel('Publication type', { exact: true })).toHaveValue('');
  await page.getByRole('button', { name: 'Create content', exact: true }).click();
  await expect(page.getByRole('dialog').getByLabel('Content type', { exact: true })).toHaveValue('Story');
  await page.getByRole('dialog').getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(url => !url.searchParams.has('new') && url.searchParams.get('scope') === 'country:KEN');
  const after = await api<Bootstrap>(page, token, '/bootstrap');
  expect(after.publications).toEqual(before.publications);
  expect(after.revision).toBe(before.revision);
});

test('D-P03 unsaved shortcut draft resists another type or record URL and discard removes only the editor query', async ({ page }) => {
  const original = '/core/publishing?view=editorial&kind=Newsletter&new=Newsletter&scope=country%3AKEN';
  const token = await login(page, 'content', original);
  const before = await api<Bootstrap>(page, token, '/bootstrap');
  await page.getByRole('dialog').getByLabel('Title', { exact: true }).fill('Keep this unsaved newsletter');
  await navigateWithinApp(page, '/core/publishing?view=editorial&kind=Story&new=Story&scope=country%3AKEN');
  await expect(page).toHaveURL(url => url.searchParams.get('new') === 'Newsletter' && url.searchParams.get('kind') === 'Newsletter');
  await expect(page.getByRole('dialog').getByLabel('Content type', { exact: true })).toHaveValue('Newsletter');
  await expect(page.getByRole('dialog').getByLabel('Title', { exact: true })).toHaveValue('Keep this unsaved newsletter');
  await navigateWithinApp(page, '/core/publishing?item=PUB-KEN-STORY-DRAFT&scope=country%3AKEN');
  await expect(page).toHaveURL(url => url.searchParams.get('new') === 'Newsletter' && !url.searchParams.has('item'));
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('dialog').getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(url => !url.searchParams.has('new') && !url.searchParams.has('item') && url.searchParams.get('kind') === 'Newsletter' && url.searchParams.get('scope') === 'country:KEN');
  await page.reload();
  await expect(page.locator('.main-content')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await api<Bootstrap>(page, token, '/bootstrap')).publications).toEqual(before.publications);
});

test('D-P04 existing dirty item resists A to B navigation and save-close cannot reopen a stale editor', async ({ page }) => {
  const token = await login(page, 'content', '/core/publishing?kind=Story&item=PUB-KEN-STORY-DRAFT&scope=country%3AKEN');
  const before = await api<Bootstrap>(page, token, '/bootstrap');
  await page.getByRole('dialog').getByLabel('Summary', { exact: true }).fill('Saved from the existing editorial record.');
  await navigateWithinApp(page, '/core/publishing?kind=Story&item=PUB-KEN-STORY-RETURNED&scope=country%3AKEN');
  await expect(page).toHaveURL(url => url.searchParams.get('item') === 'PUB-KEN-STORY-DRAFT');
  await expect(page.getByRole('dialog').getByLabel('Summary', { exact: true })).toHaveValue('Saved from the existing editorial record.');
  await page.getByRole('dialog').getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Unsaved changes', { exact: true })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: 'Close dialog', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(url => !url.searchParams.has('item') && !url.searchParams.has('new') && url.searchParams.get('kind') === 'Story');
  const after = await api<Bootstrap>(page, token, '/bootstrap');
  expect(after.publications).toHaveLength(before.publications.length);
  expect(after.publications.find(item => item.id === 'PUB-KEN-STORY-DRAFT')?.summary).toBe('Saved from the existing editorial record.');
  expect(after.publications.find(item => item.id === 'PUB-KEN-STORY-RETURNED')).toEqual(before.publications.find(item => item.id === 'PUB-KEN-STORY-RETURNED'));
  await navigateWithinApp(page, '/core/publishing?kind=Story&item=PUB-KEN-STORY-RETURNED&scope=country%3AKEN');
  await expect(page.getByRole('dialog').getByLabel('Title', { exact: true })).toHaveValue('Community livelihoods: results to clarify');
});

test('D-P05 a content-ID-only editor can edit its record but neither shortcut nor ordinary entry can create a new one', async ({ page }) => {
  await setContentAssignment(page, { agencyId: 'UNDP', countryCodes: ['KEN'], contentIds: ['PUB-KEN-STORY-DRAFT'] });
  const token = await login(page, 'content', '/core/publishing?new=Newsletter&scope=country%3AKEN');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create content', exact: true })).toHaveCount(0);
  await expect(page.getByText('Content creation is not available in this workspace.', { exact: true })).toBeVisible();
  const denied = await page.request.post('/api/core/publications', { headers: { Authorization: `Bearer ${token}` }, data: { title: 'Not an assigned ID', kind: 'Newsletter', countryCode: 'KEN' } });
  expect(denied.status()).toBe(403);
  await page.goto('/core/publishing?item=PUB-KEN-STORY-DRAFT&scope=country%3AKEN');
  await page.getByRole('dialog').getByLabel('Title', { exact: true }).fill('Assigned story remains editable');
  await page.getByRole('dialog').getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Unsaved changes', { exact: true })).toHaveCount(0);
  const data = await api<Bootstrap>(page, token, '/bootstrap');
  expect(data.publications).toHaveLength(1);
  expect(data.publications[0]).toMatchObject({ id: 'PUB-KEN-STORY-DRAFT', title: 'Assigned story remains editable' });
});

test('D-P06 selected geography does not widen an editor and an explicitly selected grant supplies the exact creation scope', async ({ page }) => {
  await login(page, 'combined', '/core/publishing?new=Story&scope=country%3AGEO');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create content', exact: true })).toHaveCount(0);
  await setContentAssignment(page, { agencyId: 'UNDP', countryCodes: ['KEN'], projectIds: ['KEN-001'] });
  const token = await login(page, 'content', '/core/publishing?new=Resource&scope=country%3AKEN');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create content', exact: true })).toHaveCount(0);
  await page.goto('/core/publishing?view=editorial&kind=Resource&new=Resource&scope=project%3AKEN-001');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Content type', { exact: true })).toHaveValue('Resource');
  await expect(dialog.getByLabel('Country', { exact: true })).toHaveValue('KEN');
  await expect(dialog.getByLabel('Country', { exact: true })).toBeDisabled();
  await dialog.getByLabel('Title', { exact: true }).fill('Grant-scoped learning note');
  await dialog.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page).toHaveURL(url => !url.searchParams.has('new') && Boolean(url.searchParams.get('item')) && url.searchParams.get('scope') === 'project:KEN-001');
  const publication = (await api<Bootstrap>(page, token, '/bootstrap')).publications.find(item => item.title === 'Grant-scoped learning note');
  expect(publication).toMatchObject({ countryCode: 'KEN', projectId: 'KEN-001', organizationId: 'ORG-KEN-001', kind: 'Resource' });
  await page.reload();
  await expect(dialog.getByLabel('Title', { exact: true })).toHaveValue('Grant-scoped learning note');
});
