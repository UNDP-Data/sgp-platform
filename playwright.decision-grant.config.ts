import { defineConfig, devices } from "@playwright/test";

const backendPort = Number(process.env.SGP_DECISION_E2E_BACKEND_PORT || 18792);
const frontendPort = Number(process.env.SGP_DECISION_E2E_FRONTEND_PORT || 14178);
const backendUrl = `http://127.0.0.1:${backendPort}`;
const frontendUrl = `http://127.0.0.1:${frontendPort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "decision-grant-lifecycle-connected.spec.ts",
  outputDir: "./test-results/decision-grant-backend",
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: frontendUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure"
  },
  projects: [{ name: "connected-decision-grant", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: [
    {
      command: "node --import tsx server/e2e-index.ts",
      url: `${backendUrl}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { ...process.env, SGP_E2E_BACKEND_PORT: String(backendPort) }
    },
    {
      command: `npm run dev -- --port ${frontendPort}`,
      url: frontendUrl,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        SGP_BACKEND_URL: backendUrl,
        VITE_SGP_BACKEND_ENABLED: "true"
      }
    }
  ]
});

