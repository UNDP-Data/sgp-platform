import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  // Connected journeys start an isolated backend through their dedicated
  // Playwright configs. Keeping them out of this static preview suite avoids
  // false failures and prevents a connected test from silently using the
  // browser fallback store.
  testIgnore: "**/*-connected.spec.ts",
  outputDir: "./test-results",
  timeout: 45_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:14173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 5"] } }
  ],
  webServer: {
    command: "npx vite build && npx vite preview --host 127.0.0.1 --port 14173",
    url: "http://127.0.0.1:14173",
    reuseExistingServer: false,
    timeout: 180_000
  }
});
