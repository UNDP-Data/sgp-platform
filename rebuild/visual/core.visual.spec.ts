import { test, expect } from '@playwright/test';
import { authenticate, capture, type VisualContext, type ViewportName } from './harness';
import { scenarios } from './scenarios';

test.beforeEach(async ({ page, request }) => {
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  const response = await request.post('/api/core/__visual/reset', { headers: { 'x-sgp-visual': 'disposable-visual-review' } });
  expect(response.ok(), 'Each capture starts from an isolated synthetic review dataset').toBeTruthy();
});

for (const scenario of scenarios) {
  const widths = scenario.viewports || ['desktop', 'mobile'];
  test(`Visual ${scenario.id}: ${scenario.title}${widths.includes('tablet') ? ' @tablet' : ''}${widths.length === 1 && widths[0] === 'mobile' ? ' @mobile-only' : ''}`, {
    annotation: { type: 'visual-scenario', description: JSON.stringify({ id: scenario.id, family: scenario.family, title: scenario.title, route: scenario.route, actor: scenario.actor || 'anonymous', viewports: widths, dialog: !!scenario.dialog }) },
  }, async ({ page }, info) => {
    const viewport = info.project.name as ViewportName;
    test.skip(!widths.includes(viewport), 'This role/state repeats a layout covered at the other viewport.');
    const runtimeErrors: string[] = [];
    page.on('pageerror', error => runtimeErrors.push(error.message));
    page.on('response', response => {
      const pathname = new URL(response.url()).pathname;
      if (pathname.startsWith('/api/core/') && response.status() >= 500 && !scenario.allowedServerErrors?.includes(pathname)) runtimeErrors.push(`${response.status()} ${pathname}`);
    });
    const auth = await authenticate(page, scenario.actor);
    const context: VisualContext = { page, viewport, ...auth };
    await scenario.setup?.(context);
    await page.goto(scenario.route);
    if (scenario.actor && scenario.id !== 'connection-error') await expect(page.locator('main#main-content')).toBeVisible();
    if (!scenario.actor) await expect(page.locator('main')).toBeVisible();
    const opener = await scenario.open?.(context);
    await scenario.check?.(context);
    if (scenario.dialog) await expect(page.getByRole('dialog')).toBeVisible();
    await capture(scenario, context, info, opener, runtimeErrors);
  });
}
