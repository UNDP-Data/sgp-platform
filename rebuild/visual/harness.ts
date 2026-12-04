import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Bootstrap } from '../shared/model';

export const OUTPUT = process.env.SGP_VISUAL_OUTPUT ? path.resolve(process.env.SGP_VISUAL_OUTPUT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../testing/visual-2026-10-22');
export type ViewportName = 'desktop' | 'mobile' | 'tablet';
export type VisualContext = { page: Page; token: string; data: Bootstrap | null; viewport: ViewportName };
export type Scenario = {
  id: string; family: string; title: string; route: string; actor?: string;
  viewports?: ViewportName[]; dialog?: boolean; setup?: (context: VisualContext) => Promise<void>;
  open?: (context: VisualContext) => Promise<Locator | void>;
  check?: (context: VisualContext) => Promise<void>;
  allowedServerErrors?: string[];
};

export function button(page: Page, name: string) {
  // These two visible labels also contain a keyboard hint / plus sign in the accessible name.
  if (name === 'Search workspace') return page.getByRole('button', { name: /^Search workspace/ });
  if (name === 'New project') return page.getByRole('button', { name: /^New project/ });
  return page.getByRole('button', { name, exact: true });
}
export async function clickButton(page: Page, name: string) {
  const target = button(page, name); await target.click(); return target;
}
export async function expand(page: Page, title: string) {
  const summary = page.locator('summary').filter({ hasText: title }).first();
  await summary.click();
}
export async function bootstrap(page: Page, token: string): Promise<Bootstrap> {
  const response = await page.request.get('/api/core/bootstrap', { headers: { Authorization: `Bearer ${token}` } });
  expect(response.ok(), 'Scoped bootstrap loads').toBeTruthy();
  return response.json();
}
export async function authenticate(page: Page, actor?: string) {
  if (!actor) return { token: '', data: null };
  const response = await page.request.post('/api/core/session', { data: { accountId: actor } });
  expect(response.ok(), `Fixture actor ${actor} has a session`).toBeTruthy();
  const { token } = await response.json() as { token: string };
  await page.addInitScript(value => {
    // Session setup belongs to the app frame, not Chromium's isolated PDF viewer.
    if (window === window.top) localStorage.setItem('sgp-core-session', value);
  }, token);
  return { token, data: await bootstrap(page, token) };
}
async function settle(page: Page) {
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect(page.getByText('Finding projects…', { exact: true })).toBeHidden();
  await expect(page.getByText('Loading preview…', { exact: true })).toBeHidden();
  await expect(page.getByText('Loading updates…', { exact: true })).toBeHidden();
  await expect(page.getByText('Loading update…', { exact: true })).toBeHidden();
  await expect.poll(() => page.locator('img:visible').evaluateAll(images => images.every(image => {
    const element = image as HTMLImageElement; return element.complete && element.naturalWidth > 0;
  })), { message: 'All visible image assets finish loading' }).toBe(true);
  await expect.poll(() => page.locator('audio:visible, video:visible').evaluateAll(media => media.every(element => (element as HTMLMediaElement).readyState > 0)), { message: 'Visible audio and video metadata loads' }).toBe(true);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

/** Records evidence before soft assertions so a failed audit still produces a useful review artifact. */
export async function capture(scenario: Scenario, context: VisualContext, info: TestInfo, opener?: Locator | void, runtimeErrors: string[] = []) {
  const { page, viewport } = context;
  await settle(page);
  if (scenario.dialog) await page.getByRole('dialog').evaluate(element => { element.scrollTop = 0; });
  const folder = path.join(OUTPUT, viewport);
  mkdirSync(folder, { recursive: true });
  const screenshots: string[] = [];
  const saveScreenshot = async (suffix = '', fullPage = !scenario.dialog) => {
    const filename = `${scenario.id}${suffix}.png`;
    await page.screenshot({ path: path.join(folder, filename), fullPage, animations: 'disabled', caret: 'hide' });
    screenshots.push(`${viewport}/${filename}`);
  };
  const layout = await page.evaluate(() => ({
    width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
    overflowing: [...document.querySelectorAll<HTMLElement>('main *, dialog[open] *')].filter(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && (rect.right > innerWidth + 2 || rect.left < -2) && getComputedStyle(element).position !== 'fixed';
    }).slice(0, 20).map(element => ({ tag: element.tagName.toLowerCase(), className: String(element.className), text: element.textContent?.trim().slice(0, 90) })),
  }));
  await saveScreenshot();
  // The review document and decision pane scroll independently on desktop.
  // Full-page capture alone would omit the lower fields of both panes.
  for (const [selector, label] of [['.application-review-document', 'review-document'], ['.application-review-actions', 'review-actions']] as const) {
    const pane = page.locator(selector);
    if (await pane.count() === 1) {
      const dimensions = await pane.evaluate(element => ({ height: element.clientHeight, total: element.scrollHeight }));
      if (dimensions.total > dimensions.height + 40 && dimensions.height > 0) {
        const steps = Math.ceil((dimensions.total - dimensions.height) / (dimensions.height * .8));
        for (let index = 1; index <= steps; index++) {
          await pane.evaluate((element, top) => { element.scrollTop = top; }, Math.min(dimensions.total - dimensions.height, dimensions.height * .8 * index));
          await saveScreenshot(`-${label}-part-${index + 1}`, true);
        }
        await pane.evaluate(element => { element.scrollTop = 0; });
      }
    }
  }
  const dialog = page.getByRole('dialog');
  let dialogChecks: { focusedInside: boolean; noHorizontalOverflow: boolean; escapeCloses?: boolean; focusRestored?: boolean; nativeFrameExited?: boolean; nativeFrameExitTabs?: number; nativeTabWrap?: boolean; focusBefore?: string; focusAfter?: string; segments?: number } | undefined;
  if (scenario.dialog) {
    await expect(dialog).toBeVisible();
    dialogChecks = await dialog.evaluate(element => ({
      focusedInside: element.contains(document.activeElement),
      focusBefore: `${document.activeElement?.tagName}: ${document.activeElement?.textContent?.trim().slice(0, 80)}`,
      noHorizontalOverflow: element.scrollWidth <= element.clientWidth + 2,
    }));
    // Long forms are captured in overlapping slices, including their final actions.
    const dimensions = await dialog.evaluate(element => ({ height: element.clientHeight, total: element.scrollHeight }));
    if (dimensions.total > dimensions.height + 40) {
      const steps = Math.ceil((dimensions.total - dimensions.height) / Math.max(1, dimensions.height * .8));
      for (let index = 1; index <= steps; index++) {
        await dialog.evaluate((element, top) => { element.scrollTop = top; }, Math.min(dimensions.total - dimensions.height, dimensions.height * .8 * index));
        await saveScreenshot(`-part-${index + 1}`, false);
      }
      dialogChecks.segments = steps + 1;
      await dialog.evaluate(element => { element.scrollTop = 0; });
    }
    await page.keyboard.press('Tab');
    // Native dialogs can yield to browser chrome at the end of their tab order.
    // The next Tab must return inside, and must never focus background content.
    if (await page.evaluate(() => document.activeElement === document.body)) {
      dialogChecks.nativeTabWrap = true;
      await page.keyboard.press('Tab');
    }
    dialogChecks.focusAfter = await page.evaluate(() => `${document.activeElement?.tagName}: ${document.activeElement?.textContent?.trim().slice(0, 80)}`);
    dialogChecks.focusedInside = dialogChecks.focusedInside && await dialog.evaluate(element => element.contains(document.activeElement));
  }
  const accessibility = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const axeFile = `${viewport}/${scenario.id}.axe.json`;
  writeFileSync(path.join(OUTPUT, axeFile), JSON.stringify(accessibility, null, 2));
  if (scenario.dialog && dialogChecks) {
    // Chromium's native PDF viewer consumes Escape. Verify keyboard return from
    // that embedded viewer, then exercise the containing application's dialog.
    if (await page.evaluate(() => document.activeElement instanceof HTMLIFrameElement)) {
      for (let attempt = 0; attempt < 40; attempt++) {
        await page.keyboard.press('Shift+Tab');
        dialogChecks.nativeFrameExitTabs = attempt + 1;
        if (!await page.evaluate(() => document.activeElement instanceof HTMLIFrameElement)) break;
      }
      dialogChecks.nativeFrameExited = await dialog.evaluate(element => element.contains(document.activeElement) && !(document.activeElement instanceof HTMLIFrameElement));
    }
    await page.keyboard.press('Escape');
    dialogChecks.escapeCloses = await expect(dialog).toBeHidden({ timeout: 1500 }).then(() => true, () => false);
    if (opener) dialogChecks.focusRestored = await expect(opener).toBeFocused({ timeout: 1500 }).then(() => true, () => false);
  }
  const record = {
    id: scenario.id, title: scenario.title, family: scenario.family, actor: scenario.actor || 'anonymous',
    route: scenario.route, actualUrl: page.url(), viewport, screenshot: screenshots[0], screenshots, axeFile,
    checks: { noPageOverflow: layout.scrollWidth <= layout.width + 2, layout, dialog: dialogChecks, runtimeErrors,
      accessibility: { violationCount: accessibility.violations.length, incompleteCount: accessibility.incomplete.length,
        violations: accessibility.violations.map(value => ({ id: value.id, impact: value.impact, description: value.description, targets: value.nodes.map(node => node.target) })) } },
  };
  await info.attach('visual-capture', { body: JSON.stringify(record), contentType: 'application/json' });
  expect.soft(record.checks.noPageOverflow, `No page-level horizontal overflow: ${JSON.stringify(layout)}`).toBe(true);
  expect.soft(runtimeErrors, 'No uncaught page errors or unexpected failed Core API responses').toEqual([]);
  expect.soft(record.checks.accessibility.violations, 'WCAG A/AA accessibility violations').toEqual([]);
  if (dialogChecks) {
    expect.soft(dialogChecks.focusedInside, 'Dialog receives and retains keyboard focus').toBe(true);
    expect.soft(dialogChecks.noHorizontalOverflow, 'Dialog content fits its width').toBe(true);
    expect.soft(dialogChecks.escapeCloses, 'Escape closes the dialog without saving').toBe(true);
    if (dialogChecks.nativeFrameExited !== undefined) expect.soft(dialogChecks.nativeFrameExited, 'Keyboard navigation returns from native document preview to the dialog').toBe(true);
    if (opener) expect.soft(dialogChecks.focusRestored, 'Closing dialog restores focus to its opening control').toBe(true);
  }
}
