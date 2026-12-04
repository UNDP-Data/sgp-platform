import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, accountId: string, path: string) {
  const response = await page.request.post('/api/core/session', { data: { accountId } });
  expect(response.status()).toBe(200);
  const { token } = await response.json();
  await page.addInitScript(value => localStorage.setItem('sgp-core-session', value), token);
  await page.goto(path);
  await expect(page.locator('.main-content')).toBeVisible();
  return token as string;
}

test.beforeEach(async ({ request, page }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  const reset = await request.post('/api/core/__test/reset', { headers: { 'x-sgp-e2e': 'isolated-review-tests' } });
  expect(reset.status()).toBe(200);
});

test('F005 alias search agrees with scoped API and survives detail, reload, contextual and browser return', async ({ page }) => {
  const token = await login(page, 'amina', '/core/projects');
  await page.getByLabel('Search projects', { exact: true }).fill('KEN Community Circle');
  await page.getByLabel('Country filter').selectOption('KEN');
  await page.getByLabel('Status filter').selectOption('Active');
  await expect(page.locator('.project-table .project-name')).toHaveCount(1);
  await expect(page.locator('.project-table .project-name')).toContainText('Mangroves for tomorrow');
  const params = new URL(page.url()).searchParams;
  expect(Object.fromEntries(params)).toEqual({ q: 'KEN Community Circle', country: 'KEN', status: 'Active' });
  const api = await page.request.get(`/api/core/projects?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  expect((await api.json()).map((p: { id: string }) => p.id)).toEqual(['KEN-001']);
  await page.locator('.project-table .project-name').click();
  await expect(page.getByRole('heading', { name: 'Mangroves for tomorrow', exact: true })).toBeVisible();
  await page.reload();
  await page.locator('a.back-link').click();
  await expect(page.getByLabel('Search projects', { exact: true })).toHaveValue('KEN Community Circle');
  await expect(page.getByLabel('Country filter')).toHaveValue('KEN');
  await expect(page.getByLabel('Status filter')).toHaveValue('Active');
  await expect(page.locator('.project-table .project-name')).toHaveCount(1);
  await page.locator('.project-table .project-name').click();
  await expect(page.getByRole('heading', { name: 'Mangroves for tomorrow', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Search projects', { exact: true })).toHaveValue('KEN Community Circle');
  await expect(page.locator('.project-table .project-name')).toHaveCount(1);
  await page.locator('.project-table .project-name').click();
  await page.locator('a.back-link').click();
  await expect(page.getByLabel('Country filter')).toHaveValue('KEN');
  await expect(page.getByLabel('Status filter')).toHaveValue('Active');
  await expect(page.locator('.project-table .project-name')).toHaveCount(1);
  await page.getByRole('button', { name: /^Search workspace/ }).click();
  await page.getByPlaceholder('Pages, grants, organisations, files, reports…').fill('KEN Community Circle');
  await expect(page.locator('.search-results a')).toHaveCount(1);
  await page.getByRole('button', { name: 'Close dialog', exact: true }).click();
  const other = await page.request.post('/api/core/session', { data: { accountId: 'nino' } });
  const otherToken = (await other.json()).token;
  const denied = await page.request.get(`/api/core/projects?${params}`, { headers: { Authorization: `Bearer ${otherToken}` } });
  expect(await denied.json()).toEqual([]);
});

test('F060 follow-up shows overdue reasons and owners without completed work or settled instalments', async ({ page }) => {
  await login(page, 'viewer', '/core/portfolio?view=follow-up');
  await expect(page.getByRole('heading', { name: 'Overdue follow-up' })).toBeVisible();
  const geoEnd = page.locator('[data-deadline-id="GEO-002:end"]');
  await expect(geoEnd).toContainText('Final technical report outstanding');
  await expect(geoEnd).toContainText('Nino');
  await expect(page.locator('[data-deadline-id="GEO-002:instalment:GEO-002-INS2"]')).toHaveCount(0);
  await expect(page.locator('[data-deadline-id="GEO-002:instalment:GEO-002-INS3"]')).toHaveCount(0);
  await expect(page.locator('[data-deadline-id="GEO-002:instalment:GEO-002-INS1"]')).toContainText('Reconciliation');
  const kenFirst = page.locator('[data-deadline-id="KEN-001:instalment:KEN-001-INS1"]');
  await expect(kenFirst).toContainText('Payment matching outstanding');
  await expect(page.locator('[data-deadline-id^="KEN-005:"]')).toHaveCount(0);
  await expect(page.locator('[data-deadline-id="KEN-001:activity:KEN-001-A1"]')).toHaveCount(0);
  await expect(page.locator('[data-deadline-id="KEN-001:activity:KEN-001-A2"]')).toHaveCount(0);
  await page.getByLabel('Portfolio country').selectOption('KEN');
  await expect(geoEnd).toHaveCount(0);
  await expect(kenFirst).toBeVisible();
  await page.getByRole('tab', { name: 'Calendar', exact: true }).click();
  await expect(page.locator('[data-deadline-id="KEN-001:activity:KEN-001-A2"]')).toBeVisible();
  await page.getByRole('tab', { name: 'Follow-up', exact: true }).click();
  await page.getByLabel('Search portfolio').fill('KEN Community Circle');
  await expect(page.locator('[data-deadline-id="KEN-001:activity:KEN-001-A3"]')).toBeVisible();
  await expect(page.locator('[data-deadline-id^="KEN-002:"]')).toHaveCount(0);
});
