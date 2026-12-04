import { test, expect } from '@playwright/test';
import { authenticate, capture, type Scenario, type VisualContext, type ViewportName } from './harness';

// Isolated role/scale review. Set SGP_VISUAL_OUTPUT to keep its evidence manifest separate.
const variants = [
  { id: 'dashboard-viewer-all', title: 'Programme viewer · all assigned countries', actor: 'viewer', route: '/core/work?scope=all', perspective: 'programme', tablet: true },
  { id: 'dashboard-viewer-region', title: 'Programme viewer · Africa region', actor: 'viewer', route: '/core/work?scope=region%3ARBA', perspective: 'programme' },
  { id: 'dashboard-country-editor', title: 'Country coordinator · Kenya', actor: 'amina', route: '/core/work?scope=country%3AKEN', perspective: 'programme', tablet: true },
  { id: 'dashboard-applicant', title: 'Applicant and grantee · organization workspace', actor: 'grantee', route: '/core/work?scope=all', perspective: 'applicant' },
  { id: 'dashboard-single-grant', title: 'Grantee · Mangroves for tomorrow', actor: 'grantee', route: '/core/work?scope=project%3AKEN-001', perspective: 'applicant', tablet: true },
  { id: 'dashboard-reviewer', title: 'Reviewer · assigned proposals and grants', actor: 'reviewer', route: '/core/work?scope=all', perspective: 'review' },
  { id: 'dashboard-content', title: 'Content editor · editorial workspace', actor: 'content', route: '/core/work?scope=all', perspective: 'publishing' },
  { id: 'dashboard-administrator', title: 'Programme administrator · access and records', actor: 'admin', route: '/core/work?scope=all', perspective: 'administration' },
  { id: 'dashboard-technical', title: 'IT administrator · system workspace', actor: 'it', route: '/core/work?scope=all', perspective: 'technical' },
];
const scenarios: Scenario[] = variants.map(variant => ({
  id: variant.id, family: 'Personalized Dashboard', title: variant.title, route: variant.route, actor: variant.actor,
  viewports: variant.tablet ? ['desktop', 'mobile', 'tablet'] : ['desktop', 'mobile'],
  check: async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Home', exact: true })).toBeVisible();
    await expect(page.locator('.dashboard')).toHaveAttribute('data-perspective', variant.perspective);
    const links = page.getByRole('navigation', { name: 'Dashboard shortcuts', exact: true }).getByRole('link');
    await expect(links.first()).toBeVisible();
    expect(await links.count()).toBeLessThanOrEqual(4);
    for (const href of await links.evaluateAll(items => items.map(item => (item as HTMLAnchorElement).href))) {
      expect(new URL(href).searchParams.get('scope')).toBe(new URL(variant.route, 'https://example.test').searchParams.get('scope'));
    }
    if (variant.id === 'dashboard-viewer-region') {
      await expect(page.getByRole('link', { name: 'Open Kenya dashboard', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Open Senegal dashboard', exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Open Georgia dashboard', exact: true })).toHaveCount(0);
    }
    if (variant.id === 'dashboard-single-grant') {
      await expect(page.getByRole('navigation', { name: 'Workspace levels', exact: true })).toBeVisible();
      for (const name of ['Plan', 'Progress', 'Finance', 'Documents']) await expect(page.getByRole('navigation', { name: 'Dashboard shortcuts', exact: true }).getByRole('link', { name, exact: true })).toBeVisible();
    }
  },
}));
scenarios.push({
  id: 'dashboard-customize', family: 'Personalized Dashboard', title: 'Customize Dashboard · destinations and order', actor: 'amina', route: '/core/work?scope=country%3AKEN', dialog: true, viewports: ['desktop', 'mobile', 'tablet'],
  open: async ({ page }) => {
    const opener = page.getByRole('button', { name: 'Customize dashboard', exact: true });
    await opener.click();
    return opener;
  },
  check: async ({ page }) => {
    const dialog = page.getByRole('dialog', { name: 'Customize dashboard', exact: true });
    await expect(dialog).toBeVisible();
    for (const name of ['Grants', 'Reports', 'Finance', 'Library']) await expect(dialog.getByRole('checkbox', { name, exact: true })).toBeChecked();
    await expect(dialog.getByRole('button', { name: 'Save dashboard', exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Reset to defaults', exact: true })).toBeVisible();
  },
});

test.beforeEach(async ({ page, request }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  const response = await request.post('/api/core/__visual/reset', { headers: { 'x-sgp-visual': 'disposable-visual-review' } });
  expect(response.ok(), 'Dashboard captures use the isolated synthetic dataset').toBeTruthy();
});
for (const scenario of scenarios) {
  const widths = scenario.viewports || ['desktop', 'mobile'];
  test(`Visual ${scenario.id}: ${scenario.title}${widths.includes('tablet') ? ' @tablet' : ''}`, {
    annotation: { type: 'visual-scenario', description: JSON.stringify({ id: scenario.id, family: scenario.family, title: scenario.title, route: scenario.route, actor: scenario.actor, viewports: widths, dialog: !!scenario.dialog }) },
  }, async ({ page }, info) => {
    const viewport = info.project.name as ViewportName;
    test.skip(!widths.includes(viewport), 'Tablet geometry is covered by representative programme, project and customization screens.');
    const runtimeErrors: string[] = [];
    page.on('pageerror', error => runtimeErrors.push(error.message));
    page.on('response', response => {
      const pathname = new URL(response.url()).pathname;
      if (pathname.startsWith('/api/core/') && response.status() >= 500) runtimeErrors.push(`${response.status()} ${pathname}`);
    });
    const auth = await authenticate(page, scenario.actor);
    const context: VisualContext = { page, viewport, ...auth };
    await page.goto(scenario.route);
    await expect(page.locator('main#main-content')).toBeVisible();
    const opener = await scenario.open?.(context);
    await scenario.check?.(context);
    await capture(scenario, context, info, opener, runtimeErrors);
  });
}
