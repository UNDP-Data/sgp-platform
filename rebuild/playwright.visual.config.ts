import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = process.env.SGP_TEST_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const output = process.env.SGP_VISUAL_OUTPUT ? path.resolve(process.env.SGP_VISUAL_OUTPUT) : path.join(root, 'rebuild/testing/visual-2026-10-22');

/** Separate from the 31 workflow tests; never connects to the review database. */
export default defineConfig({
  testDir: './visual', testMatch: '**/*.visual.spec.ts',
  fullyParallel: false, workers: 1, retries: 0, timeout: 60_000,
  expect: { timeout: 10_000 },
  outputDir: path.join(output, 'failures'),
  reporter: [['list'], ['./visual/reporter.ts'], ['json', { outputFile: path.join(output, 'results.json') }]],
  use: {
    baseURL: 'http://127.0.0.1:5184', locale: 'en-GB', timezoneId: 'UTC',
    colorScheme: 'light', contextOptions: { reducedMotion: 'reduce' },
    actionTimeout: 10_000, navigationTimeout: 20_000,
    launchOptions: existsSync(chrome) ? { executablePath: chrome } : undefined,
    trace: 'retain-on-failure', screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', grepInvert: /@mobile-only/, use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: 'tablet', grep: /@tablet/, use: { viewport: { width: 834, height: 1112 }, hasTouch: true } },
  ],
  webServer: [
    { cwd: root, command: 'node --import tsx rebuild/visual/server.ts', url: 'http://127.0.0.1:8794/api/core/health', reuseExistingServer: false, timeout: 60_000 },
    { cwd: root, command: 'SGP_BACKEND_URL=http://127.0.0.1:8794 npx vite --host 127.0.0.1 --port 5184 --strictPort', url: 'http://127.0.0.1:5184', reuseExistingServer: false, timeout: 60_000 },
  ],
});
