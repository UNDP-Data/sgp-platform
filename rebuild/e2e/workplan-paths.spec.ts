import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** The walkthroughs of the demonstration guide: the three end-to-end paths of the joint workplan, then a committee decision, a matrix revision and a report through to publication. */
async function login(page: Page, id: string, path: string) {
  const r = await page.request.post('/api/core/session', { data: { accountId: id } }); expect(r.ok()).toBeTruthy(); const { token } = await r.json();
  await page.goto('/core/work'); await expect(page.locator('.main-content').or(page.getByRole('button', { name: 'Try again', exact: true }))).toBeVisible();
  if (await page.getByRole('button', { name: 'Try again', exact: true }).isVisible()) { await page.getByRole('button', { name: 'Try again', exact: true }).click(); await expect(page.locator('.main-content')).toBeVisible(); }
  await page.evaluate(value => localStorage.setItem('sgp-core-session', value), token); await page.goto(path); await expect(page.locator('.main-content')).toBeVisible(); return token as string;
}
const dialog = (page: Page) => page.locator('dialog[open]');
test.beforeEach(async ({ request, page }) => { await page.clock.setFixedTime('2026-10-21T12:00:00.000Z'); const response = await request.post('/api/core/__test/reset', { headers: { 'x-sgp-e2e': 'isolated-review-tests' } }); expect(response.status()).toBe(200); });

async function fileReport(page: Page, narrative: string) {
  await page.locator('.activity-report-group', { hasText: 'Restore priority sites' }).getByRole('button', { name: 'Submit a report', exact: true }).click();
  await dialog(page).getByLabel('What was done').fill(narrative); await dialog(page).getByLabel(/Amount claimed/).fill('3200'); await dialog(page).getByLabel(/where the evidence is held/).fill('Photo log held by the monitoring group.');
  await dialog(page).getByRole('button', { name: 'Submit for review', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
}

test('W01 built-in route: an activity report is returned, accepted and written into the interim report', async ({ page }) => {
  await login(page, 'grantee', '/core/projects/KEN-001?step=5');
  await expect(page.getByRole('navigation', { name: 'Grant steps' }).getByRole('button', { name: /^Step 5, Activity reports: In progress/ })).toHaveAttribute('aria-current', 'true');
  await fileReport(page, 'Planted 4,200 mangrove seedlings across the two northern plots with the women\'s group.');
  await expect(page.locator('.activity-reports li')).toHaveCount(1); await expect(page.locator('.activity-reports li').getByText('Submitted', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review', exact: true })).toHaveCount(0); // a grantee cannot review

  await login(page, 'reviewer', '/core/projects/KEN-001?step=5'); await page.getByRole('button', { name: 'Review', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Return to the grantee', exact: true }).click(); await expect(dialog(page).getByRole('alert')).toContainText('Say what needs to change');
  await dialog(page).getByLabel('Comment to the grantee').fill('Add the count per plot.'); await dialog(page).getByRole('button', { name: 'Return to the grantee', exact: true }).click();
  await expect(page.getByText(/Returned by Sofia Martins/)).toBeVisible();

  await login(page, 'grantee', '/core/projects/KEN-001?step=5'); await expect(page.getByText('Add the count per plot.')).toBeVisible();
  await fileReport(page, 'Planted 4,200 mangrove seedlings: north plot 2,300 and creek plot 1,900, with the women\'s group.'); await expect(page.locator('.activity-reports li')).toHaveCount(2);

  await login(page, 'reviewer', '/core/projects/KEN-001?step=5'); await page.getByRole('button', { name: 'Review', exact: true }).click();
  await dialog(page).getByLabel('Lessons learned').fill('Plant before the short rains.'); await dialog(page).getByLabel('Risks').fill('Grazing pressure on the creek plot.'); await dialog(page).getByRole('button', { name: 'Accept', exact: true }).click();
  await expect(page.getByText(/Accepted by Sofia Martins/)).toBeVisible(); await expect(page.getByText('Plant before the short rains.')).toBeVisible();

  const token = await login(page, 'amina', '/core/projects/KEN-001?step=6'); await page.getByRole('button', { name: 'Draft the interim report', exact: true }).click(); await page.waitForURL(/step=6&report=/);
  const id = new URL(page.url()).searchParams.get('report')!; const report = await (await page.request.get(`/api/core/reports/${id}`, { headers: { Authorization: `Bearer ${token}` } })).json();
  expect(report).toMatchObject({ kind: 'Interim', status: 'Draft' }); expect(report.narrative).toContain('creek plot 1,900'); const section = (key: string) => report.structure.sections.find((x: { key: string }) => x.key === key);
  expect(section('lessons').body).toContain('Plant before the short rains.'); expect(section('finance').table.rows.find((row: string[]) => row[0].startsWith('Restore')).at(-1)).toBe('USD 3,200');
  await expect(dialog(page).getByRole('heading', { name: 'Results against targets', exact: true })).toBeVisible(); await expect(dialog(page).getByLabel('Lessons learned')).toHaveValue(/Plant before the short rains/);
});

test('W02 external route: a batch is mapped, kept read-only, registered as a grant and read back through the data API', async ({ page }) => {
  await login(page, 'admin', '/core/integrations?view=external'); await page.getByRole('button', { name: 'Receive the next sample batch', exact: true }).click();
  await expect(page.getByText('Batch EXB-001')).toBeVisible(); await expect(page.getByText('2 taken in · 1 returned')).toBeVisible(); await expect(page.getByText(/no registration ID/)).toBeVisible();

  const token = await login(page, 'per-editor', '/core/grants?stage=application'); const card = page.locator('.record-card', { hasText: 'Agroforestry corridors with highland producers' });
  await expect(card.locator('[data-label="Source"]')).toHaveText('Sample external GMS'); await card.locator('.record-card-title').click();
  await expect(page.getByRole('note')).toContainText('Received from Sample external GMS'); await expect(page.getByRole('note')).toContainText('EXT-2026-0141');
  await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toHaveCount(0);
  const applicationId = decodeURIComponent(page.url().split('/core/applications/')[1].split('?')[0]);
  const edit = await page.request.patch(`/api/core/applications/${applicationId}`, { headers: { Authorization: `Bearer ${token}` }, data: { title: 'Changed here', expectedVersion: 1 } }); expect(edit.status()).toBe(409); expect((await edit.json()).code).toBe('SOURCE_READ_ONLY');
  await page.getByRole('button', { name: 'Register the grant', exact: true }).click(); await page.waitForURL(/\/core\/projects\/.+step=3/);
  await expect(page.getByRole('heading', { name: 'Agreement and setup', exact: true })).toBeVisible(); await expect(page.getByText('From Sample external GMS', { exact: true })).toBeVisible();

  await login(page, 'admin', '/core/integrations?view=api'); await page.getByLabel('Endpoint').selectOption('/api/data/v1/exceptions'); await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page.locator('.try-it .code-block')).toContainText('EXT-2026-0143');
  await page.getByLabel('Endpoint').selectOption('/api/data/v1/grants/{id}'); await page.getByLabel('Grant ID').fill('KEN-001'); await page.getByRole('button', { name: 'Send request', exact: true }).click();
  await expect(page.locator('.try-it .response-status')).toContainText('404'); // another country's grant is outside the system's scope
  await page.goto('/core/integrations?view=external'); await page.getByRole('button', { name: 'Receive the next sample batch', exact: true }).click(); await expect(page.getByText('Batch EXB-002')).toBeVisible(); await expect(page.getByRole('button', { name: 'All batches received', exact: true })).toBeDisabled();
});

test('W03 finance route: the feed settles a payment request and the country team resolves what could not be matched', async ({ page }) => {
  await login(page, 'amina', '/core/projects/KEN-001?step=6'); await expect(page.locator('.record-payments').getByText('Finance feed: awaiting payment')).toBeVisible(); await expect(page.locator('.record-payments')).toHaveCount(1);
  await login(page, 'it', '/core/integrations?view=feed'); await page.getByRole('button', { name: /^Run the feed for 26 Nov 2026$/ }).click();
  await expect(page.getByText('5 transactions · 3 matched · 2 exceptions')).toBeVisible(); await expect(page.locator('.exception-card')).toHaveCount(0); // technical operations see totals, not transactions

  await login(page, 'amina', '/core/projects/KEN-001?step=6'); await expect(page.locator('.record-payments .feed-ref')).toContainText('QT-20261126-0001'); await expect(page.locator('.record-payments .badge').getByText('Matched', { exact: true })).toBeVisible();
  await page.goto('/core/integrations?view=feed'); await expect(page.locator('.exception-card')).toHaveCount(1); await expect(page.locator('.exception-card')).toContainText('KEN/SGP/OP8/2025/099');
  await page.getByRole('button', { name: 'Resolve', exact: true }).click(); await dialog(page).getByLabel('Decision').selectOption('source'); await dialog(page).getByLabel('Note').fill('Project number mistyped on the purchase order.'); await dialog(page).getByRole('button', { name: 'Save decision', exact: true }).click();
  await expect(page.locator('.exception-card .referred')).toContainText('Awaiting correction at source');

  await login(page, 'nino', '/core/integrations?view=feed'); await expect(page.locator('.exception-card')).toHaveCount(1); await page.getByRole('button', { name: 'Resolve', exact: true }).click();
  await dialog(page).getByLabel('Note').fill('Bank fee withheld; balance follows.'); await dialog(page).getByRole('button', { name: 'Save decision', exact: true }).click();
  await expect(page.locator('.exception-card')).toHaveCount(0); await expect(page.getByRole('cell', { name: /Assigned to grant: Bank fee withheld/ })).toBeVisible();
});

test('W04 steps three and seven: the agreement starts a grant and closure is recorded fact by fact', async ({ page }) => {
  await login(page, 'amina', '/core/projects/KEN-004'); await expect(page.getByRole('button', { name: /^Step 3, Agreement and setup: In progress/ })).toBeVisible();
  await page.getByRole('button', { name: /^Step 3, / }).click(); await page.getByRole('button', { name: 'Record the signed agreement', exact: true }).click();
  await dialog(page).getByLabel('NSC approval date').fill('2026-10-02'); await dialog(page).getByLabel('Signature date').fill('2026-10-20'); await dialog(page).getByLabel('Signed for the grantee by').fill('Chair, Lake Reuse Network'); await dialog(page).getByLabel('Funding code').fill('62000-10003'); await dialog(page).getByRole('button', { name: 'Record agreement', exact: true }).click();
  await expect(page.locator('.step-panel')).toContainText('Signed 20 Oct 2026'); await expect(page.locator('.page-heading').getByText('Active', { exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Project records' }).getByRole('button', { name: 'History', exact: true }).click(); await expect(page.locator('.step-panel')).toHaveCount(0); await expect(page.getByRole('heading', { name: 'Project history', exact: true })).toBeVisible(); 

  await page.goto('/core/projects/KEN-002?step=7'); const facts = page.locator('.closure-facts li');
  await facts.filter({ hasText: 'Administrative closure' }).getByRole('button', { name: 'Record', exact: true }).click(); await dialog(page).getByRole('button', { name: 'Close the grant', exact: true }).click(); await expect(dialog(page).getByRole('alert')).toContainText('Still open'); await dialog(page).getByRole('button', { name: 'Close' }).first().click();
  await facts.filter({ hasText: 'Financial acquittal' }).getByRole('button', { name: 'Record', exact: true }).click(); await dialog(page).getByRole('button', { name: 'Record', exact: true }).click();
  await expect(facts.filter({ hasText: 'Financial acquittal' })).toContainText('by Amina Hassan'); await expect(facts.filter({ hasText: 'Financial acquittal' }).getByRole('button', { name: 'Withdraw', exact: true })).toBeVisible();
});

async function score(page: Page, value: string) {
  await page.getByRole('button', { name: 'Score this application', exact: true }).click();
  for (const group of await dialog(page).locator('fieldset.nsc-score').all()) await group.getByRole('radio', { name: value, exact: true }).check();
  await dialog(page).getByLabel('Comment for the committee').fill('Reviewed against the five criteria.'); await dialog(page).getByRole('button', { name: 'File scorecard', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
}
test('W06 step two: members score, the session is minuted with a quorum, and the chair confirms the decision', async ({ page }) => {
  const review = () => page.getByRole('region', { name: 'NSC review' });
  await login(page, 'nsc-member', '/core/applications/APP-KEN-001'); await expect(review().getByText('quorum 2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record the NSC session' })).toHaveCount(0); // a member cannot minute the session
  await score(page, '4'); await expect(review().locator('.nsc-members tr', { hasText: 'Joseph Mutua' })).toContainText('80'); await expect(page.getByRole('button', { name: 'Revise your scorecard', exact: true })).toBeVisible();
  await login(page, 'nsc-chair', '/core/applications/APP-KEN-001'); await score(page, '5'); await expect(review().getByText('2 of 2 filed · average 90')).toBeVisible();

  await login(page, 'amina', '/core/applications/APP-KEN-001'); await page.getByRole('button', { name: 'Record the NSC session' }).click();
  await dialog(page).getByRole('checkbox', { name: /Nadia Otieno/ }).uncheck(); await expect(dialog(page).getByRole('checkbox', { name: /Sofia Martins/ })).toHaveCount(0); await expect(review().locator('.nsc-advisers')).toContainText('Sofia Martins'); await expect(dialog(page).getByRole('status')).toContainText('not met');
  await dialog(page).getByRole('checkbox', { name: /Nadia Otieno/ }).check(); await expect(dialog(page).getByRole('status')).toContainText('Quorum of 2 met');
  await expect(dialog(page).getByLabel('Vote of Joseph Mutua')).toHaveValue(''); // votes start blank
  for (const name of ['Nadia Otieno', 'Joseph Mutua']) await dialog(page).getByLabel(`Vote of ${name}`).selectOption('Approve');
  await dialog(page).getByLabel('Chaired by').selectOption({ label: 'Nadia Otieno' }); await dialog(page).getByLabel('Minutes').fill('The committee discussed the proposal, its budget and the site agreement.'); await dialog(page).getByLabel('Conditions or follow-up').fill('First instalment after the site agreement is signed.');
  await dialog(page).getByRole('button', { name: 'Save the session record', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await expect(review().locator('.nsc-session')).toContainText('2 of 2 members present · quorum met · chaired by Nadia Otieno'); await expect(review().getByText('Waiting for Nadia Otieno to confirm.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm the decision' })).toHaveCount(0); await expect(page.locator('.page-heading').getByText('In review', { exact: true })).toBeVisible();

  await login(page, 'nsc-chair', '/core/applications/APP-KEN-001'); await expect(page.getByRole('button', { name: 'Revise your scorecard' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Confirm the decision' }).click(); await dialog(page).getByRole('button', { name: 'Confirm', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator('.page-heading').getByText('Approved', { exact: true })).toBeVisible(); await expect(review().locator('.nsc-session')).toContainText('confirmed by Nadia Otieno');
  await expect(page.getByRole('navigation', { name: 'Grant steps' }).locator('li').nth(1)).toHaveAttribute('data-state', 'done');
  await login(page, 'amina', '/core/applications/APP-KEN-001'); await expect(page.getByRole('button', { name: 'Register the grant', exact: true })).toBeVisible();
});

test('W07 step four: an approved results matrix changes only through a revision that someone else approves', async ({ page }) => {
  await login(page, 'grantee', '/core/projects/KEN-001?step=4'); const panel = page.locator('.step-panel');
  await expect(panel.getByText('Approved baseline', { exact: true })).toBeVisible(); await expect(panel.locator('.matrix-result')).toHaveCount(2); await expect(panel.getByRole('button', { name: 'Edit the matrix' })).toHaveCount(0);
  await panel.getByRole('button', { name: 'Open a revision', exact: true }).click(); await dialog(page).getByLabel('Why the baseline needs revising').fill('The county government has confirmed a contribution to monitoring.'); await dialog(page).getByRole('button', { name: 'Open revision 2', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await panel.getByRole('button', { name: 'Edit the matrix', exact: true }).click();
  const activity = 'Verify results with community monitoring'; await expect(dialog(page).getByLabel(`Category of budget line 1 for ${activity}`)).toHaveValue('training');
  await dialog(page).getByRole('button', { name: `Add a budget line for ${activity}` }).click(); await expect(dialog(page).getByLabel(`Funding source of budget line 4 for ${activity}`)).toHaveValue('counterpart');
  await dialog(page).getByLabel(`Category of budget line 4 for ${activity}`).selectOption('transportation'); await dialog(page).getByLabel(`Description of budget line 4 for ${activity}`).fill('County vehicle days'); await dialog(page).getByLabel(`Amount of budget line 4 for ${activity}`).fill('3000');
  await expect(dialog(page).getByRole('status')).toHaveText('Changes kept'); // the unsaved matrix is kept while editing await dialog(page).getByLabel('Means of verification for Verify results with community monitoring').fill('County monitoring report, countersigned');
  await dialog(page).getByRole('button', { name: 'Save draft', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await expect(panel.getByText('changed from the baseline')).toHaveCount(1); await panel.getByRole('button', { name: 'Submit for approval', exact: true }).click();
  await expect(panel.getByText('Awaiting approval', { exact: true })).toBeVisible(); await expect(panel.getByRole('button', { name: 'Approve as baseline' })).toHaveCount(0); // the submitter cannot approve

  await login(page, 'amina', '/core/projects/KEN-001?step=4'); await page.locator('.step-panel').getByRole('button', { name: 'Approve as baseline', exact: true }).click(); await dialog(page).getByRole('button', { name: 'Approve', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator('.step-panel').getByText(/Revision 2 · approved by Amina Hassan/)).toBeVisible(); await expect(page.locator('.matrix-funding')).toContainText('$3,000'); await expect(page.locator('.matrix-funding')).toContainText('24%');
  await login(page, 'content', '/core/projects/KEN-001?step=4'); await expect(page.locator('.matrix-result')).toHaveCount(2); await expect(page.locator('.matrix-funding')).toHaveCount(0); await expect(page.locator('.step-panel')).not.toContainText('$3,000');
});

test('W08 step six and publishing: a sectioned report is approved by a second person and published as a public update', async ({ page }) => {
  await login(page, 'amina', '/core/projects/KEN-001?step=6'); await page.getByRole('button', { name: 'Draft the interim report', exact: true }).click(); await page.waitForURL(/step=6&report=/);
  await expect(dialog(page).locator('.structured-report section')).toHaveCount(11); await expect(dialog(page).getByRole('button', { name: 'Submit for review', exact: true })).toBeDisabled(); // no summary yet
  await dialog(page).getByLabel('Summary of progress').fill('Restoration is on schedule on both plots; community monitoring has verified 52 hectares.'); await dialog(page).getByRole('button', { name: 'Save sections', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Save sections', exact: true })).toBeDisabled(); await dialog(page).getByRole('button', { name: 'Submit for review', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);

  await login(page, 'admin', '/core/programme?view=reports'); await page.getByText('Mangroves for tomorrow: interim report').first().click();
  await expect(dialog(page).getByLabel('Summary of progress')).toHaveCount(0); await expect(dialog(page).getByText('Restoration is on schedule on both plots')).toBeVisible();
  await dialog(page).getByLabel('Review note').fill('Figures agree with the monitoring register.'); const accept = dialog(page).getByRole('checkbox'); if (await accept.count()) await accept.check();
  await dialog(page).getByRole('button', { name: 'Approve snapshot', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);

  await login(page, 'content', '/core/publishing'); await page.getByRole('button', { name: 'From approved report', exact: true }).click();
  await dialog(page).getByLabel('Approved report').selectOption({ label: (await dialog(page).getByLabel('Approved report').locator('option').allInnerTexts()).find(text => text.includes('interim report'))! });
  await dialog(page).getByLabel('Title').fill('Mangroves for tomorrow: progress this season'); await dialog(page).getByRole('button', { name: 'Create publication draft', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Request review', exact: true }).click(); await dialog(page).getByRole('button', { name: 'Approve version', exact: true }).click(); await dialog(page).getByRole('button', { name: 'Publish approved version', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Save new draft', exact: true })).toBeVisible();
  await page.goto('/updates'); await expect(page.getByText('Mangroves for tomorrow: progress this season').first()).toBeVisible();
});

test('W05 integrations, guide and step panel are accessible and fit a phone', async ({ page }) => {
  await login(page, 'admin', '/core/guide'); await expect(page.getByRole('heading', { name: 'Page map', exact: true })).toBeVisible(); await expect(page.locator('.pm-matrix')).toBeVisible(); await page.getByRole('link', { name: 'Walkthroughs', exact: true }).click(); await expect(page.locator('.walkthrough')).toHaveCount(6);
  for (const path of ['/core/guide', '/core/guide?view=walkthroughs', '/core/guide?view=about', '/core/integrations', '/core/integrations?view=mcp', '/core/projects/KEN-001?step=5', '/core/projects/KEN-001?step=2', '/core/projects/KEN-001?step=4', '/core/projects/KEN-001', '/core/projects/KEN-001?step=6', '/core/grants', '/core/portfolio', '/core/portfolio?view=follow-up', '/core/applications/APP-KEN-001']) {
    await page.goto(path); await expect(page.locator('.main-content')).toBeVisible(); await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).include('.main-content').withTags(['wcag2a', 'wcag2aa']).analyze(); expect(results.violations.map(v => `${path}: ${v.id}`)).toEqual([]);
  }
  await page.getByRole('navigation', { name: 'Demonstration' }).getByRole('link', { name: 'Page map', exact: true }).click(); await page.getByRole('link', { name: 'Walkthroughs', exact: true }).click(); await page.locator('.walkthrough').first().getByRole('button', { name: /Continue as Grantee/ }).first().click();
  await expect(page).toHaveURL(/\/core\/projects\/KEN-001\?step=5/); await expect(page.getByRole('button', { name: /Switch account, Grantee/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/core/guide', '/core/guide?view=walkthroughs', '/core/projects/KEN-001?step=6', '/core/projects/KEN-001?step=5', '/core/projects/KEN-001?step=4', '/core/projects/KEN-001', '/core/projects/KEN-001?step=6', '/core/grants', '/core/portfolio', '/core/portfolio?view=follow-up', '/core/applications/APP-KEN-001']) { await page.goto(path); await expect(page.locator('.main-content')).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1); }
});
