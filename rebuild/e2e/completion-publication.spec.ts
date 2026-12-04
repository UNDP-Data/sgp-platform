import { test, expect, type Page } from '@playwright/test';

async function login(page: Page) {
  const response = await page.request.post('/api/core/session', { data: { accountId: 'content' } });
  expect(response.ok()).toBeTruthy(); const { token } = await response.json();
  await page.addInitScript(value => localStorage.setItem('sgp-core-session', value), token);
  await page.goto('/core/publishing'); await expect(page.locator('.main-content')).toBeVisible();
  return token as string;
}
async function request(page: Page, token: string, path: string, method = 'GET', data?: unknown) {
  const response = await page.request.fetch(`/api/core${path}`, { method, headers: { Authorization: `Bearer ${token}` }, data });
  const result = await response.json(); expect(response.ok(), JSON.stringify(result)).toBeTruthy(); return result;
}
test.beforeEach(async ({ page, request }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  const response = await request.post('/api/core/__test/reset', { headers: { 'x-sgp-e2e': 'isolated-review-tests' } });
  expect(response.status()).toBe(200);
});

test('C-P01 original newsletter sections, template and inbox details survive save, reorder, reload and public release without linked stories', async ({ page }) => {
  const token = await login(page);
  await page.getByRole('button', { name: 'Create content', exact: true }).click();
  await page.getByLabel('Content type', { exact: true }).selectOption('Newsletter');
  await page.getByLabel('Country', { exact: true }).selectOption('KEN');
  await page.getByLabel('Title', { exact: true }).fill('Community field notes');
  await page.getByLabel('Summary', { exact: true }).fill('A new issue from community stewards.');
  await page.getByLabel('Introduction', { exact: true }).fill('This issue was written by our team.');
  await page.getByLabel('Email subject', { exact: true }).fill('A new season on the coast');
  await page.getByLabel('Preheader', { exact: true }).fill('Local voices and an upcoming exchange');
  await page.getByLabel('Newsletter template', { exact: true }).selectOption('field-notes');
  const sections = page.locator('.newsletter-section');
  await sections.nth(0).getByLabel('Section heading').fill('Restoring together');
  await sections.nth(0).getByLabel('Section text').fill('Our nursery is ready for a new planting season.');
  await sections.nth(1).getByLabel('Quotation').fill('The work belongs to all of us.');
  await sections.nth(1).getByLabel('Attribution').fill('Community nursery committee');
  await page.getByRole('button', { name: 'Add link', exact: true }).click();
  await sections.nth(2).getByLabel('Section heading').fill('Meet the stewards');
  await sections.nth(2).getByLabel('Section text').fill('Join the next learning exchange.');
  await sections.nth(2).getByLabel('Link label').fill('View the exchange');
  await sections.nth(2).getByLabel('Link URL').fill('https://example.org/learning-exchange');
  await page.getByRole('button', { name: 'Move section 3 up', exact: true }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText('Unsaved changes', { exact: true })).toHaveCount(0);
  const created = (await request(page, token, '/bootstrap')).publications.find((item: { title: string }) => item.title === 'Community field notes');
  expect(created.sourceIds).toEqual([]); expect(created.newsletter.sections.map((item: { kind: string }) => item.kind)).toEqual(['text', 'link', 'quote']);
  await page.goto(`/core/publishing?item=${created.id}`);
  await expect(page.getByLabel('Email subject')).toHaveValue('A new season on the coast');
  await expect(page.getByLabel('Newsletter template')).toHaveValue('field-notes');
  await expect(page.locator('.newsletter-section').nth(1).getByLabel('Link label')).toHaveValue('View the exchange');
  const builderHeight = await page.getByRole('dialog').evaluate(dialog => Math.ceil(dialog.scrollHeight) + 100);
  await page.setViewportSize({ width: 1440, height: Math.max(1000, builderHeight) });
  await page.screenshot({ path: 'rebuild/testing/completion/screenshots/newsletter-builder-desktop.png', fullPage: false, animations: 'disabled' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByLabel('Inbox preview')).toContainText('Local voices and an upcoming exchange');
  await expect(page.locator('.publication-article')).toContainText('Our nursery is ready for a new planting season.');
  await page.getByRole('button', { name: 'Mobile preview', exact: true }).click();
  await expect(page.locator('.newsletter-preview-stage')).toHaveClass(/is-mobile/);
  const previewHeight = await page.getByRole('dialog').evaluate(dialog => Math.ceil(dialog.scrollHeight) + 100);
  await page.setViewportSize({ width: 1440, height: Math.max(1000, previewHeight) });
  await page.getByRole('dialog').evaluate(dialog => { dialog.scrollTop = 0; });
  await page.screenshot({ path: 'rebuild/testing/completion/screenshots/newsletter-preview-mobile.png', fullPage: false, animations: 'disabled' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Request review', exact: true }).click();
  await page.getByRole('button', { name: 'Approve version', exact: true }).click();
  await page.getByRole('button', { name: 'Publish approved version', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Publish approved version', exact: true })).toHaveCount(0);
  const previewText = await page.locator('.publication-article').innerText();
  await page.goto(`/updates?item=${created.id}`);
  await expect(page.locator('.publication-article')).toHaveText(previewText, { useInnerText: true });
  await page.screenshot({ path: 'rebuild/testing/completion/screenshots/newsletter-public-article.png', fullPage: true, animations: 'disabled' });
  await expect(page.locator('.publication-article').getByRole('link', { name: 'View the exchange' })).toHaveAttribute('href', 'https://example.org/learning-exchange');
  await page.reload(); await expect(page.getByRole('heading', { name: 'Community field notes', exact: true })).toBeVisible();
});

test('C-P02 approved newsletter source summaries and exact media versions match preview and public article', async ({ page }) => {
  const token = await login(page);
  const data = await request(page, token, '/bootstrap');
  const source = data.publications.find((item: { id: string }) => item.id === 'PUB-KEN-STORY-PUBLISHED');
  let publication = await request(page, token, '/publications', 'POST', { kind: 'Newsletter', countryCode: 'KEN', title: 'A shared programme issue', summary: 'Approved stories and imagery.', body: 'Selected from the programme.', sourceIds: [source.id], assetIds: ['REVIEW-ASSET-KEN-001-DIAGRAM', 'REVIEW-ASSET-KEN-001-AUDIO', 'REVIEW-ASSET-KEN-001-VIDEO', 'ASSET-KEN-001'] });
  for (const action of ['submit', 'approve', 'publish']) publication = await request(page, token, `/publications/${publication.id}/${action}`, 'POST', { expectedVersion: publication.version });
  await page.goto(`/core/publishing?item=${publication.id}`); await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const article = page.locator('.publication-article');
  await expect(article).toContainText(source.projection.summary);
  await expect(article.locator('img')).toBeVisible();
  await expect.poll(() => article.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(article.locator('audio')).toBeVisible(); await expect(article.locator('video')).toBeVisible();
  await expect(article.locator('.publication-media-placeholder')).toHaveCount(0);
  const previewText = await article.innerText(); const alt = await article.locator('img').getAttribute('alt');
  await page.goto(`/updates?item=${publication.id}`);
  await expect(page.locator('.publication-article .publication-media-placeholder')).toHaveCount(0);
  await expect(page.locator('.publication-article audio')).toBeVisible(); await expect(page.locator('.publication-article video')).toBeVisible();
  await expect(page.locator('.publication-article')).toHaveText(previewText, { useInnerText: true });
  await expect(page.locator('.publication-article img')).toHaveAttribute('alt', alt!);
  await expect.poll(() => page.locator('.publication-article img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('.publication-source-item').getByRole('link')).toHaveAttribute('href', `/updates?item=${source.id}`);
  const download = page.locator('.publication-media').getByRole('link').filter({ hasText: 'Download' }).and(page.locator('a[href*="REVIEW-ASSET-KEN-001-DIAGRAM"]'));
  await expect(download).toHaveAttribute('href', /version=REVIEW-AV-KEN-001-DIAGRAM-V1/);
  const response = await page.request.get((await download.getAttribute('href'))!); expect(response.ok()).toBeTruthy(); expect(response.headers()['content-type']).toContain('image/png');
  await page.locator('.publication-source-item').getByRole('link').click(); await expect(page.getByRole('heading', { name: source.projection.title, exact: true })).toBeVisible();
});
