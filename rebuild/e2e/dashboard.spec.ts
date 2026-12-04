import { test, expect, type Page } from '@playwright/test';
import type { Bootstrap } from '../shared/model';

const defaultProgramme = ['Grants', 'Reports', 'Finance', 'Library'];
const defaultProject = ['Plan', 'Progress', 'Finance', 'Documents'];
const shortcuts = (page: Page) => page.getByRole('navigation', { name: 'Dashboard shortcuts', exact: true });
const shortcut = (page: Page, label: string) => shortcuts(page).getByRole('link', { name: label, exact: true });
const customization = (page: Page) => page.getByRole('dialog', { name: 'Customize dashboard', exact: true });

async function session(page: Page, accountId: string) {
  const response = await page.request.post('/api/core/session', { data: { accountId } });
  expect(response.status()).toBe(200);
  return (await response.json()).token as string;
}
async function login(page: Page, accountId: string, route = '/core/work?scope=all') {
  const token = await session(page, accountId);
  await page.addInitScript(value => {
    if (window === window.top && !localStorage.getItem('sgp-core-session')) localStorage.setItem('sgp-core-session', value);
  }, token);
  await page.goto(route);
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible();
  return token;
}
async function getBootstrap(page: Page, token: string): Promise<Bootstrap> {
  const response = await page.request.get('/api/core/bootstrap', { headers: { Authorization: `Bearer ${token}` } });
  expect(response.status()).toBe(200);
  return response.json();
}
async function shortcutLabels(page: Page) {
  return shortcuts(page).getByRole('link').evaluateAll(links => links.map(link => link.getAttribute('aria-label')));
}
async function expectShortcuts(page: Page, labels: string[]) {
  await expect.poll(() => shortcutLabels(page)).toEqual(labels);
}
async function chooseScope(page: Page, label: string, kind: 'country' | 'project' = 'country') {
  await page.getByRole('button', { name: /^Change workspace scope,/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Workspace scope', exact: true });
  await dialog.getByLabel('Find a scope', { exact: true }).fill(label);
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const group = dialog.locator('section').filter({ has: page.getByRole('heading', { name: kind === 'country' ? 'Countries' : 'Grants', exact: true }) });
  await group.getByRole('button', { name: new RegExp(`^${escaped}(?:\\s+Current)?$`) }).click();
  await expect(dialog).toBeHidden();
}
async function switchAccount(page: Page, accountId: string, name: string) {
  await page.getByRole('button', { name: /^Switch account,/ }).click();
  const menu = page.getByRole('region', { name: 'Account switcher', exact: true });
  await menu.getByRole('button').filter({ hasText: name }).click();
  await expect(menu).toBeHidden();
  await expect(page.getByRole('button', { name: `Switch account, ${name}`, exact: true })).toBeVisible();
}

test.beforeEach(async ({ page, request }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  expect((await request.post('/api/core/__test/reset', { headers: { 'x-sgp-e2e': 'isolated-review-tests' } })).status()).toBe(200);
});

for (const persona of [
  { id: 'viewer', perspective: 'programme', labels: defaultProgramme },
  { id: 'amina', perspective: 'programme', labels: defaultProgramme },
  { id: 'grantee', perspective: 'applicant', labels: ['Applications', 'Funding calls', 'Grants', 'Help & resources'] },
  { id: 'reviewer', perspective: 'review', labels: ['Applications', 'Grants', 'Results', 'Monitoring'] },
  { id: 'content', perspective: 'publishing', labels: ['Stories', 'Newsletters', 'Source library', 'Grants'] },
  { id: 'admin', perspective: 'administration', labels: ['Grants', 'Reports', 'Finance', 'Access'] },
  { id: 'it', perspective: 'technical', labels: ['System operations', 'Help & resources'] },
  { id: 'expired', perspective: 'empty', labels: ['Help & resources'] },
]) test(`D01 ${persona.id} receives a useful Dashboard within their permissions`, async ({ page }) => {
  await login(page, persona.id);
  await expect(page.locator('.dashboard')).toHaveAttribute('data-perspective', persona.perspective);
  await expectShortcuts(page, persona.labels);
  for (const href of await shortcuts(page).getByRole('link').evaluateAll(links => links.map(link => (link as HTMLAnchorElement).href))) {
    expect(new URL(href).pathname).toMatch(/^\/core\//);
    expect(new URL(href).searchParams.get('scope')).toBe('all');
  }
  if (persona.labels.length > 1) {
    await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
    if (['viewer', 'reviewer', 'grantee', 'it'].includes(persona.id)) {
      await expect(customization(page).getByRole('checkbox', { name: 'Publishing', exact: true })).toHaveCount(0);
      await expect(customization(page).getByRole('checkbox', { name: 'Access', exact: true })).toHaveCount(0);
    }
    if (persona.id === 'it') await expect(customization(page).getByRole('checkbox', { name: 'Grants', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
  } else {
    await expect(page.getByRole('button', { name: 'Customize dashboard', exact: true })).toHaveCount(0);
  }
  if (['viewer', 'reviewer', 'content', 'it', 'expired'].includes(persona.id)) {
    await expect(page.getByRole('link', { name: 'Register grant', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'New application', exact: true })).toHaveCount(0);
  }
});

test('D02 Dashboard drills through region, country and grant and returns from the actual record', async ({ page }) => {
  await login(page, 'viewer');
  await page.getByRole('link', { name: 'Open Africa dashboard', exact: true }).click();
  await expect(page).toHaveURL(/\/core\/work\?scope=region%3ARBA/);
  await expect(page.getByRole('link', { name: 'Open Kenya dashboard', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Senegal dashboard', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Georgia dashboard', exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Open Kenya dashboard', exact: true }).click();
  expect(new URL(page.url()).searchParams.get('scope')).toBe('country:KEN');
  await page.getByRole('link', { name: 'Open Mangroves for tomorrow dashboard', exact: true }).click();
  expect(new URL(page.url()).pathname).toBe('/core/work');
  expect(new URL(page.url()).searchParams.get('scope')).toBe('project:KEN-001');
  await expectShortcuts(page, defaultProject);
  const levels = page.getByRole('navigation', { name: 'Workspace levels', exact: true });
  await expect(levels).toBeVisible();
  expect(await levels.getByRole('link').evaluateAll(links => links.map(link => new URL((link as HTMLAnchorElement).href).searchParams.get('scope')))).toEqual(['all', 'region:RBA', 'country:KEN', 'project:KEN-001']);
  await shortcut(page, 'Plan').click();
  expect(new URL(page.url()).pathname).toBe('/core/projects/KEN-001');
  expect(new URL(page.url()).searchParams.get('tab')).toBe('plan');
  await expect(page.getByRole('heading', { name: 'Results matrix and activities', exact: true })).toBeVisible();
  await page.locator('a.back-link').click();
  expect(new URL(page.url()).pathname).toBe('/core/work');
  expect(new URL(page.url()).searchParams.get('scope')).toBe('project:KEN-001');
  await expectShortcuts(page, defaultProject);
  await chooseScope(page, 'Kenya');
  await chooseScope(page, 'Mangroves for tomorrow', 'project');
  expect(new URL(page.url()).pathname).toBe('/core/work');
  await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible();
});

test('D03 shortcut order, selection and defaults persist and reset through the real editor', async ({ page }) => {
  await login(page, 'amina', '/core/work?scope=country%3AKEN');
  await expectShortcuts(page, defaultProgramme);
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  const dialog = customization(page);
  await dialog.getByRole('checkbox', { name: 'Library', exact: true }).uncheck();
  await dialog.getByRole('checkbox', { name: 'Programme', exact: true }).check();
  await dialog.getByRole('button', { name: 'Move Reports up', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save dashboard', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expectShortcuts(page, ['Reports', 'Grants', 'Finance', 'Programme']);
  await page.reload();
  await expectShortcuts(page, ['Reports', 'Grants', 'Finance', 'Programme']);
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  await dialog.getByRole('button', { name: 'Reset to defaults', exact: true }).click();
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Save dashboard', exact: true }).click();
  await expectShortcuts(page, defaultProgramme);
  await page.reload();
  await expectShortcuts(page, defaultProgramme);
});

test('D04 shortcuts remain separate between accounts and national and single-grant workspaces', async ({ page }) => {
  await login(page, 'amina', '/core/work?scope=country%3AKEN');
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  await customization(page).getByRole('button', { name: 'Move Reports up', exact: true }).click();
  await customization(page).getByRole('button', { name: 'Save dashboard', exact: true }).click();
  await chooseScope(page, 'Mangroves for tomorrow', 'project');
  await expectShortcuts(page, defaultProject);
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  await customization(page).getByRole('button', { name: 'Move Progress up', exact: true }).click();
  await customization(page).getByRole('button', { name: 'Save dashboard', exact: true }).click();
  await page.reload();
  await expectShortcuts(page, ['Progress', 'Plan', 'Finance', 'Documents']);
  await chooseScope(page, 'Kenya');
  await expectShortcuts(page, ['Reports', 'Grants', 'Finance', 'Library']);
  await switchAccount(page, 'viewer', 'Portfolio viewer');
  await chooseScope(page, 'Kenya');
  await expectShortcuts(page, defaultProgramme);
  await switchAccount(page, 'amina', 'National Coordinator');
  await expectShortcuts(page, ['Reports', 'Grants', 'Finance', 'Library']);
});

test('D05 shortcut customization caps visible choices at six and cancels without saving', async ({ page }) => {
  await login(page, 'amina', '/core/work?scope=country%3AKEN');
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  const dialog = customization(page);
  await dialog.getByRole('checkbox', { name: 'Programme', exact: true }).check();
  await dialog.getByRole('checkbox', { name: 'Funding calls', exact: true }).check();
  await expect(dialog.getByRole('checkbox', { name: 'Organizations', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Save dashboard', exact: true }).click();
  await expect(shortcuts(page).getByRole('link')).toHaveCount(6);
  await page.reload();
  await expect(shortcuts(page).getByRole('link')).toHaveCount(6);
  const saved = await shortcutLabels(page);
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  await dialog.getByRole('checkbox', { name: 'Grants', exact: true }).uncheck();
  await page.keyboard.press('Escape');
  await expectShortcuts(page, saved as string[]);
});

test('D06 a broad reader with narrow editing rights sees creation only in the authorized country', async ({ page }) => {
  const admin = await session(page, 'admin');
  const assigned = await page.request.post('/api/core/admin/assignments', {
    headers: { Authorization: `Bearer ${admin}` },
    data: { accountId: 'viewer', assignment: { id: 'DASHBOARD-KEN-EDITOR', role: 'programme-editor', scope: { agencyId: 'UNDP', countryCodes: ['KEN'] }, authorities: [], active: true } },
  });
  expect(assigned.status(), await assigned.text()).toBe(200);
  await login(page, 'viewer', '/core/work?scope=country%3AGEO');
  await expect(page.getByRole('link', { name: 'New application', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Register grant', exact: true })).toHaveCount(0);
  await chooseScope(page, 'Kenya');
  await expect(page.getByRole('link', { name: 'New application', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Register grant', exact: true })).toBeVisible();
  await chooseScope(page, 'Georgia');
  await page.reload();
  await expect(page.getByRole('link', { name: 'New application', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Register grant', exact: true })).toHaveCount(0);
});

test('D07 attention stays secondary and expands only on request', async ({ page }) => {
  await login(page, 'amina', '/core/work?scope=country%3AKEN');
  await page.waitForLoadState('networkidle');
  const attention = page.getByRole('region', { name: 'Needs attention', exact: true });
  await expect(attention.locator('.dashboard-record-list a')).toHaveCount(4);
  const expand = attention.getByRole('button', { name: /^Show all \d+$/ });
  const count = Number((await expand.innerText()).match(/\d+/)?.[0]);
  expect(count).toBeGreaterThan(4);
  expect(await shortcuts(page).evaluate((navigation, section) => Boolean(navigation.compareDocumentPosition(section as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await attention.elementHandle())).toBe(true);
  await expand.click();
  await expect(attention.locator('.dashboard-record-list a')).toHaveCount(count);
  await attention.getByRole('button', { name: /Show less/ }).click();
  await expect(attention.locator('.dashboard-record-list a')).toHaveCount(4);
});

test('D08 recently opened records reflect actual visits and respect account and country scope', async ({ page }) => {
  const token = await login(page, 'viewer');
  await expect(page.getByRole('heading', { name: 'Recently opened', exact: true })).toHaveCount(0);
  const data = await getBootstrap(page, token);
  const kenya = data.projects.find(project => project.id === 'KEN-001')!;
  const georgia = data.projects.find(project => project.id === 'GEO-001')!;
  await page.goto(`/core/projects/${kenya.id}?scope=all`);
  await expect(page.getByRole('heading', { name: kenya.title, exact: true })).toBeVisible();
  await page.goto(`/core/projects/${georgia.id}?scope=all`);
  await expect(page.getByRole('heading', { name: georgia.title, exact: true })).toBeVisible();
  await page.goto('/core/work?scope=all');
  const recent = page.getByRole('region', { name: 'Recently opened', exact: true });
  await expect(recent.getByRole('link', { name: new RegExp(kenya.title) })).toBeVisible();
  await expect(recent.getByRole('link', { name: new RegExp(georgia.title) })).toBeVisible();
  await chooseScope(page, 'Kenya');
  await expect(recent.getByRole('link', { name: new RegExp(kenya.title) })).toBeVisible();
  await expect(recent.getByRole('link', { name: new RegExp(georgia.title) })).toHaveCount(0);
  await switchAccount(page, 'amina', 'National Coordinator');
  await expect(page.getByRole('heading', { name: 'Recently opened', exact: true })).toHaveCount(0);
});

test('D09 stale saved shortcuts are filtered against the current country permissions', async ({ page }) => {
  await login(page, 'combined', '/core/work?scope=country%3AKEN');
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  const dialog = customization(page);
  await dialog.getByRole('checkbox', { name: 'Library', exact: true }).uncheck();
  await dialog.getByRole('checkbox', { name: 'Publishing', exact: true }).check();
  await dialog.getByRole('button', { name: 'Save dashboard', exact: true }).click();
  await expect(shortcut(page, 'Publishing')).toBeVisible();
  await chooseScope(page, 'Georgia');
  await expect(shortcut(page, 'Publishing')).toHaveCount(0);
  await page.getByRole('button', { name: 'Customize dashboard', exact: true }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Publishing', exact: true })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(shortcut(page, 'Publishing')).toHaveCount(0);
  await chooseScope(page, 'Kenya');
  await expect(shortcut(page, 'Publishing')).toBeVisible();
});
