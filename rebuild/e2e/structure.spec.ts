import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** The seven areas: what each user type is shown, and the work added with them from enquiry to annual report. */
async function login(page: Page, id: string, path: string) {
  const r = await page.request.post('/api/core/session', { data: { accountId: id } }); expect(r.ok()).toBeTruthy(); const { token } = await r.json();
  await page.goto('/core/work'); await expect(page.locator('.main-content').or(page.getByRole('button', { name: 'Try again', exact: true }))).toBeVisible();
  if (await page.getByRole('button', { name: 'Try again', exact: true }).isVisible()) { await page.getByRole('button', { name: 'Try again', exact: true }).click(); await expect(page.locator('.main-content')).toBeVisible(); }
  await page.evaluate(value => localStorage.setItem('sgp-core-session', value), token); await page.goto(path); await expect(page.locator('.main-content')).toBeVisible(); return token as string;
}
const dialog = (page: Page) => page.locator('dialog[open]');
const nav = (page: Page) => page.getByRole('navigation', { name: 'Main navigation' });
test.beforeEach(async ({ request, page }) => { await page.clock.setFixedTime('2026-10-21T12:00:00.000Z'); const response = await request.post('/api/core/__test/reset', { headers: { 'x-sgp-e2e': 'isolated-review-tests' } }); expect(response.status()).toBe(200); });

for (const [account, areas] of [
  ['grantee', ['Home', 'Applications', 'My grant']], ['editor-no-approval', ['Home', 'Applications', 'Grants', 'Finance', 'Reporting', 'Programme', 'Library']], ['amina', ['Home', 'Applications', 'Grants', 'Finance', 'Reporting', 'Programme', 'Library']],
  ['nsc-member', ['Home', 'Applications', 'Grants', 'Finance', 'Reporting', 'Programme']], ['nsc-chair', ['Home', 'Applications', 'Grants', 'Finance', 'Reporting', 'Programme']], ['reviewer', ['Home', 'Reviews', 'Grants', 'Reporting']],
  ['admin', ['Home', 'Applications', 'Grants', 'Finance', 'Reporting', 'Programme', 'Library']], ['viewer', ['Home', 'Applications', 'Grants', 'Finance', 'Reporting', 'Programme', 'Library']], ['content', ['Home', 'Grants', 'Library']], ['it', ['Home']]
] as const) test(`S01 ${account} is shown the areas of their user type`, async ({ page }) => {
  await login(page, account, '/core/work'); expect((await nav(page).getByRole('link').allTextContents()).map(t => t.replace(/\d+$/, ''))).toEqual([...areas]);
  await page.getByRole('button', { name: /^Switch account/ }).click(); await page.getByRole('link', { name: 'Profile and preferences', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible(); await expect(page.getByRole('heading', { name: 'What you can see and do' })).toBeVisible();
});

test('S02 an enquiry is recorded by the assistant and accepted by the coordinator into a draft application', async ({ page }) => {
  await login(page, 'editor-no-approval', '/core/applications?view=enquiries'); await expect(page.getByRole('heading', { name: 'Enquiries', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Record an enquiry', exact: true }).click(); await dialog(page).getByLabel('How it arrived').selectOption('Phone'); await dialog(page).getByLabel('Organisation or group').fill('Lamu Beach Wardens'); await dialog(page).getByLabel('What was asked or proposed').fill('Asked whether turtle nesting patrols qualify under the open call.');
  await dialog(page).getByRole('button', { name: 'Record', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  const card = page.locator('.sx-card', { hasText: 'Lamu Beach Wardens' }); await expect(card).toContainText('The National Coordinator decides.'); await expect(card.getByRole('button', { name: 'Accept', exact: true })).toHaveCount(0);
  await login(page, 'amina', '/core/applications?view=enquiries'); await page.locator('.sx-card', { hasText: 'Lamu Beach Wardens' }).getByRole('button', { name: 'Accept', exact: true }).click();
  await dialog(page).getByLabel(/Organisation on record/).selectOption('ORG-KEN-003'); await dialog(page).getByLabel('Working title').fill('Turtle nesting patrols'); await dialog(page).getByRole('button', { name: 'Accept and open a draft application', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  const accepted = page.getByRole('region', { name: 'Became an application' }).locator('.sx-card', { hasText: 'Lamu Beach Wardens' }); await accepted.getByRole('link', { name: /Open the application/ }).click();
  await expect(page.getByRole('heading', { name: 'Turtle nesting patrols', exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Safeguards and inclusion' })).toBeVisible();
  await page.getByRole('button', { name: 'Safeguards and inclusion' }).click(); await page.getByLabel('Community consultation and consent').selectOption('Held and recorded'); await page.getByLabel('Who could be affected, and how').fill('Fishers who use the beach at night.'); await page.getByLabel('Women, young people and Indigenous Peoples').fill('Young wardens are paid for patrol nights.'); await page.getByLabel('Environmental and social risks').click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible(); await page.reload(); await page.getByRole('button', { name: 'Safeguards and inclusion' }).click(); await expect(page.getByLabel('Who could be affected, and how')).toHaveValue('Fishers who use the beach at night.');
});

test('S03 a monitoring visit is signed off and its follow-up closed; a serious case waits for the programme administrator', async ({ page }) => {
  await login(page, 'editor-no-approval', '/core/grants?view=monitoring'); const visit = () => page.locator('.sx-card', { hasText: 'Clean energy, stronger livelihoods' });
  await expect(visit()).toContainText('The National Coordinator signs off.'); await expect(visit().getByRole('button', { name: 'Sign off', exact: true })).toHaveCount(0);
  await login(page, 'amina', '/core/grants?view=monitoring'); await visit().getByRole('button', { name: 'Sign off', exact: true }).click(); await expect(visit()).toContainText('Signed off by Amina Hassan');
  await visit().getByRole('button', { name: 'Mark done', exact: true }).first().click(); await dialog(page).getByLabel('How it was completed').fill('Rules signed by the board.'); await dialog(page).getByRole('button', { name: 'Mark done', exact: true }).click(); await expect(visit()).toContainText('1 of 2 follow-up actions done');
  await page.getByRole('navigation', { name: 'Grants pages' }).getByRole('link', { name: 'Risks and safeguards', exact: true }).click(); const serious = () => page.locator('.sx-row', { hasText: 'Access to the grazing corridor' });
  await expect(serious()).toContainText('The programme administrator closes a serious case.'); await expect(serious().getByRole('button', { name: 'Close the case', exact: true })).toHaveCount(0);
  await login(page, 'admin', '/core/grants?view=risks'); await serious().getByRole('button', { name: 'Close the case', exact: true }).click(); await dialog(page).getByLabel('How the condition was met').fill('Access agreement signed and witnessed.'); await dialog(page).getByRole('button', { name: 'Close the case', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await expect(serious()).toHaveCount(0); await page.getByRole('button', { name: /^Closed/ }).click(); await expect(serious()).toContainText('Closed by Owen Bennett');
  await login(page, 'grantee', '/core/projects/KEN-001?step=5'); await expect(page.getByRole('heading', { name: 'Monitoring visits', exact: true })).toBeVisible(); await expect(page.locator('.grant-cases')).toContainText('Seedling losses at high tide'); await expect(page.locator('.grant-cases').getByRole('button', { name: 'Add evidence', exact: true })).toBeVisible();
});

test('S04 the work plan and the annual report pass from the country to the programme administrator', async ({ page }) => {
  await login(page, 'amina', '/core/finance?view=work-plan'); await expect(page.getByRole('heading', { name: 'Annual work plan', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit the lines', exact: true }).click(); await page.getByLabel('Amount of line 1').fill('160000'); await page.getByRole('button', { name: 'Save the lines', exact: true }).click(); await expect(page.getByRole('button', { name: 'Edit the lines', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Submit for approval', exact: true }).click(); await expect(page.locator('.sx-panel')).toContainText('With the programme administrator for approval.');
  await page.getByRole('navigation', { name: 'Reporting pages' }).or(nav(page)).getByRole('link', { name: 'Reporting', exact: true }).click(); await page.getByRole('navigation', { name: 'Reporting pages' }).getByRole('link', { name: 'Annual report', exact: true }).click();
  await page.getByLabel('Country narrative').fill('Five grants were under way in the year. Results are drawn from accepted activity reports and validated indicator values.'); await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.getByRole('button', { name: 'Endorse and submit', exact: true }).click(); await expect(page.locator('.sx-panel')).toContainText('With the programme administrator for validation.');
  await login(page, 'admin', '/core/finance?view=work-plan'); await page.getByRole('group', { name: 'Country' }).getByRole('button', { name: /Kenya/ }).click(); await page.getByRole('button', { name: 'Approve and lock', exact: true }).click(); await expect(page.locator('.sx-panel')).toContainText('Locked.');
  await page.goto('/core/reporting?view=annual'); await page.getByRole('group', { name: 'Country' }).getByRole('button', { name: /Kenya/ }).click(); await page.getByRole('button', { name: 'Validate', exact: true }).click(); await expect(page.getByRole('group', { name: 'Country' }).getByRole('button', { name: /Kenya/ })).toContainText('Validated'); await expect(page.getByRole('button', { name: 'Publish the report', exact: true })).toBeDisabled();
  await page.goto('/core/finance?view=budget'); const change = page.locator('.sx-card', { hasText: 'Additional OP8 core resources' }); await change.getByRole('button', { name: 'Approve', exact: true }).click(); await expect(change.getByRole('button', { name: 'Approve', exact: true })).toHaveCount(0); await page.getByText(/^Decided changes/).click(); await expect(page.locator('.sx-card', { hasText: 'Additional OP8 core resources' })).toContainText('Approved by Owen Bennett');
  await page.goto('/core/tasks'); await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible(); await expect(page.locator('.sx-task').first()).toBeVisible();
});

test('S05 a reported value is validated and a breakdown is checked against it', async ({ page }) => {
  await login(page, 'amina', '/core/reporting?view=results'); await expect(page.getByRole('heading', { name: 'Results', exact: true })).toBeVisible(); const waiting = page.getByRole('button', { name: /^Waiting for validation/ }); const before = Number((await waiting.innerText()).match(/\d+/)![0]);
  await page.getByRole('button', { name: 'Validate', exact: true }).first().click(); await expect(waiting).toContainText(String(before - 1));
  const row = page.locator('.sx-table tbody tr', { hasText: 'People directly benefiting' }).first(); await row.getByRole('button', { name: /Change|Add the breakdown/ }).click(); await dialog(page).getByLabel('Women', { exact: true }).fill('1'); await dialog(page).getByLabel('Men', { exact: true }).fill('1'); await dialog(page).getByRole('button', { name: 'Save the breakdown', exact: true }).click(); await expect(dialog(page).getByRole('alert')).toContainText('add up');
});

test('S07 a story is checked by the country before release: the coordinator asks for a correction and the content editor asks again', async ({ page }) => {
  await login(page, 'amina', '/core/library?view=story-checks'); await expect(page.getByRole('heading', { name: 'Stories to check', exact: true })).toBeVisible();
  const card = page.locator('.story-check', { hasText: 'What the coastal monitoring group learned' }); await expect(card).toContainText('What to check.'); await expect(card.locator('.story-check-text')).toContainText('restoration');
  await card.getByRole('button', { name: 'Ask for a correction', exact: true }).click(); await dialog(page).getByLabel('What needs correcting').fill('The group is the Coastal Women Collective monitoring team.'); await dialog(page).getByRole('button', { name: 'Send to the content editor', exact: true }).click(); await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText('No story is waiting for a check.')).toBeVisible(); await page.getByRole('button', { name: /^Answered/ }).click(); await expect(page.locator('.story-check', { hasText: 'What the coastal monitoring group learned' })).toContainText('Correction asked.');
  await login(page, 'content', '/core/tasks'); await expect(page.locator('.sx-task', { hasText: 'Correct story' }).filter({ hasText: 'What the coastal monitoring group learned' })).toHaveCount(1);
  await page.goto('/core/library?view=publishing'); const panel = page.locator('.story-check-panel'); await expect(panel).toHaveAttribute('open', ''); const row = panel.locator('li', { hasText: 'What the coastal monitoring group learned' }); await expect(row).toContainText('The group is the Coastal Women Collective monitoring team.');
  await row.getByRole('button', { name: 'Ask again', exact: true }).click(); await dialog(page).getByLabel('What should they check').fill('Corrected the name of the group.'); await dialog(page).getByRole('button', { name: 'Send', exact: true }).click(); await expect(dialog(page)).toHaveCount(0); await expect(row).toContainText('Waiting for the country');
  await login(page, 'amina', '/core/library?view=story-checks'); await page.locator('.story-check', { hasText: 'What the coastal monitoring group learned' }).getByRole('button', { name: 'The facts are right', exact: true }).click(); await dialog(page).getByRole('button', { name: 'Confirm', exact: true }).click(); await expect(dialog(page)).toHaveCount(0); await expect(page.getByText('No story is waiting for a check.')).toBeVisible();
});

test('S08 the programme page shows what each country has in place, and finance shows where the allocation stands', async ({ page }) => {
  await login(page, 'amina', '/core/programme'); const setup = page.getByRole('region', { name: 'Programme set-up', exact: true }); await expect(setup).toContainText('4 of 6 in place'); await expect(setup.locator('.pc-tile')).toHaveCount(6);
  await setup.getByRole('link', { name: /Work plan 2027/ }).click(); await expect(page.getByRole('heading', { name: 'Annual work plan', exact: true })).toBeVisible();
  await page.goto('/core/finance?view=budget'); const picture = page.getByRole('region', { name: 'Where the allocation stands', exact: true }); await expect(picture).toContainText('$400,000'); await expect(picture.getByRole('img')).toHaveAccessibleName(/Kenya: Paid \$110,000/);
  await login(page, 'admin', '/core/programme'); const matrix = page.getByRole('region', { name: 'Programme set-up by country', exact: true }); await expect(matrix.locator('tbody tr')).toHaveCount(6); await expect(matrix.locator('tbody tr', { hasText: 'Nepal' })).toContainText('Validated');
  await page.goto('/core/finance?view=budget'); await expect(page.getByRole('region', { name: 'Where the allocation stands', exact: true }).locator('.sx-budget-row')).toHaveCount(6);
});

test('S09 the page map shows every page against every user type, opens a page as the user type that uses it, and reopens a session the server no longer knows', async ({ page }) => {
  await login(page, 'amina', '/core/guide'); await expect(page.locator('.pm-matrix tbody tr:not(.pm-area-row)')).toHaveCount(47); await expect(page.locator('.pm-matrix thead th')).toHaveCount(12); await expect(page.locator('.pm-detail')).toContainText('Home · National Coordinator');
  await page.getByRole('button', { name: 'Review and decision, NSC chair: Approves', exact: true }).click(); await expect(page.locator('.pm-detail')).toContainText('confirms the minuted decision');
  await page.getByRole('button', { name: 'Open as NSC chair', exact: true }).click(); await expect(page).toHaveURL(/\/core\/applications\/APP-KEN-003/); await expect(page.getByRole('button', { name: /^Switch account, NSC chair/ })).toBeVisible();
  await page.goto('/core/guide'); await page.getByRole('button', { name: 'One user type', exact: true }).click(); await expect(page.locator('.pm-person')).toContainText('You are signed in as this user type.'); await expect(page.locator('.pm-group', { hasText: 'Library' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Grantee', exact: true }).click(); await page.getByRole('button', { name: 'Open Monitoring as Grantee', exact: true }).click(); await expect(page).toHaveURL(/\/core\/projects\/KEN-001\?step=5/); await expect(page.getByRole('button', { name: /^Switch account, Grantee/ })).toBeVisible();
  await page.getByRole('button', { name: /^Switch account, Grantee/ }).click(); const menu = page.getByRole('region', { name: 'Account switcher', exact: true }); await expect(menu).toContainText('Your organisation’s records'); await expect(menu).not.toContainText('Test sign-in'); await expect(menu).not.toContainText('Applicant / grantee');
  await page.evaluate(() => localStorage.setItem('sgp-core-session', 'no-longer-known')); await page.reload(); await expect(page.locator('.main-content')).toBeVisible(); await expect(page.getByRole('button', { name: /^Switch account, Grantee/ })).toBeVisible(); await expect(page.getByRole('button', { name: 'Try again', exact: true })).toHaveCount(0);
});

test('S10 applications and grants open on the level each user type works at', async ({ page }) => {
  await login(page, 'admin', '/core/applications'); await expect(page.getByRole('heading', { name: 'Applications by country', exact: true })).toBeVisible(); await expect(page.locator('.pl-country')).toHaveCount(6); await expect(page.locator('.pl-call')).toHaveCount(0);
  await page.getByRole('button', { name: 'Kenya', exact: true }).click(); const open = page.locator('.pl-inner section.pl-call').first(); await expect(open).toContainText('Open until'); await expect(open.locator('tbody tr')).toHaveCount(7); await expect(open.locator('tr.is-mine')).toHaveCount(0);
  await page.goto('/core/grants?view=grants'); await expect(page.getByRole('heading', { name: 'Grants by country', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Nepal', exact: true }).click(); await expect(page.locator('.pl-inner [data-grant-case^="project:NPL-"]')).toHaveCount(6);
  await login(page, 'amina', '/core/applications'); await expect(page.getByRole('heading', { name: 'Applications by call', exact: true })).toBeVisible(); await expect(page.locator('section.pl-call')).toHaveCount(2); await expect(page.locator('details.pl-call')).toHaveCount(3);
  await page.getByRole('button', { name: /With the applicant/ }).click(); await expect(page.locator('section.pl-call').first().locator('tbody tr')).toHaveCount(2); await expect(page.locator('section.pl-call').first()).toContainText('Changes requested');
  await page.goto('/core/grants?view=grants'); await expect(page.getByRole('heading', { name: 'Grants by status', exact: true })).toBeVisible(); await expect(page.locator('.pl-group')).toHaveCount(5); await page.getByRole('button', { name: /^On hold/ }).click(); await expect(page.locator('[data-grant-case]')).toHaveCount(1); await expect(page.locator('[data-grant-case="project:KEN-003"]')).toContainText('risk open');
  await login(page, 'nsc-member', '/core/applications'); await expect(page.getByRole('heading', { name: 'Before the committee', exact: true })).toBeVisible(); await expect(page.locator('.pl-group', { hasText: 'For you to score' })).toBeVisible(); await expect(page.locator('tr.is-mine')).toHaveCount(2); await expect(page.locator('tr.is-mine').first()).toContainText('To file');
  await login(page, 'reviewer', '/core/applications'); await expect(page.getByRole('heading', { name: 'Reviews', exact: true })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Assigned to you', exact: true })).toBeVisible(); await page.goto('/core/grants?view=grants'); await expect(page.getByRole('heading', { name: 'Grants you review', exact: true })).toBeVisible(); await expect(page.locator('[data-grant-case]')).toHaveCount(1);
  await login(page, 'grantee', '/core/applications'); await expect(page.locator('.record-card').first()).toBeVisible();
});

test('S06 the added pages are accessible and fit a phone', async ({ page }) => {
  const pages = ['/core/applications?view=enquiries', '/core/grants?view=monitoring', '/core/grants?view=risks', '/core/finance', '/core/finance?view=budget', '/core/finance?view=work-plan', '/core/reporting?view=results', '/core/reporting?view=annual', '/core/tasks', '/core/profile', '/core/programme', '/core/library?view=publishing'];
  await login(page, 'admin', '/core/work');
  for (const path of pages) { await page.goto(path); await expect(page.locator('.main-content')).toBeVisible(); await page.waitForLoadState('networkidle'); const results = await new AxeBuilder({ page }).include('.main-content').withTags(['wcag2a', 'wcag2aa']).analyze(); expect(results.violations.map(v => `${path}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]); }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of pages) { await page.goto(path); await expect(page.locator('.main-content')).toBeVisible(); await page.waitForLoadState('networkidle'); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(1); }
  await login(page, 'grantee', '/core/projects/KEN-001?step=5'); await page.waitForLoadState('networkidle'); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);  await page.setViewportSize({ width: 1280, height: 900 }); await login(page, 'amina', '/core/library?view=story-checks');
  for (const path of ['/core/library?view=story-checks', '/core/programme', '/core/finance?view=budget']) { await page.goto(path); await page.waitForLoadState('networkidle'); const results = await new AxeBuilder({ page }).include('.main-content').withTags(['wcag2a', 'wcag2aa']).analyze(); expect(results.violations.map(v => `${path}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(100); expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(1); await page.setViewportSize({ width: 1280, height: 900 }); }
});

test('S11 the site address is the sign-in page, where choosing a user type opens the portal as them', async ({ page }) => {
  await page.goto('/'); await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible(); await expect(page.locator('.signin-card')).toHaveCount(10); await expect(page.locator('.signin-figures')).toContainText('Countries');
  await page.getByRole('button', { name: 'Sign in as NSC chair', exact: true }).click(); await expect(page).toHaveURL(/\/core\/work$/); await expect(page.getByRole('button', { name: /^Switch account, NSC chair/ })).toBeVisible();
  await page.getByRole('button', { name: /^Switch account, NSC chair/ }).click(); await page.getByRole('button', { name: 'Sign out', exact: true }).click(); await expect(page).toHaveURL(/\/$/); await expect(page.locator('.signin-card', { hasText: 'NSC chair' })).toContainText('Last used');
  await page.setViewportSize({ width: 390, height: 844 }); await expect(page.locator('.signin-card').first()).toBeVisible(); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze(); expect(results.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
});
