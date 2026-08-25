import { expect, test } from "./static-test";

async function downloadedJson(page: import("@playwright/test").Page, buttonName: string) {
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: buttonName }).click();
  const stream = await (await event).createReadStream();
  let content = "";
  for await (const chunk of stream) content += chunk.toString();
  return JSON.parse(content) as Record<string, unknown>;
}

test("WF-028 gives Programme Assistants preparation actions but preserves CPMT and GM handoffs", async ({ page }) => {
  await page.goto("/workspace/budgets?role=programme-assistant");
  await expect(page.getByRole("heading", { name: "COB and Annual Work Plans", exact: true })).toBeVisible();
  await expect(page.locator('[data-gms-workflow-contract="WF-028"]')).toContainText("Current authority");
  await expect(page.locator('[data-gms-workflow-contract="WF-028"]')).toContainText("Programme Assistant");

  await page.getByRole("link", { name: /KEN-AWP-2027/ }).click();
  const nextState = page.getByLabel("Next state");
  await expect(nextState).toBeVisible();
  await expect(nextState.locator("option")).toHaveText(["SUBMITTED", "WITHDRAWN"]);
  await expect(nextState.locator('option[value="CPMT_CLEARED"]')).toHaveCount(0);
  await expect(nextState.locator('option[value="GM_APPROVED"]')).toHaveCount(0);

  const recordExport = await downloadedJson(page, "Export record and lineage");
  expect(recordExport).toMatchObject({ schemaVersion: "sgp-gms-export-v2", collection: "annualWorkPlans", recordCount: 1, filters: { id: "AWP-KEN-2027" } });
  expect((recordExport.metadataTrace as { workflowId?: string }).workflowId).toBe("WF-028");
  await expect(page.locator('.workflow-result[role="status"]')).toContainText("source lineage exported");
});

test("WF-031 remains a CPMT publication workflow with explicit lineage export and empty state", async ({ page }) => {
  await page.goto("/workspace/reporting?role=cpmt");
  await expect(page.getByRole("heading", { name: "Official Reporting and Projections", exact: true })).toBeVisible();
  await expect(page.locator('[data-gms-workflow-contract="WF-031"]')).toContainText("Reconciled imports");
  const queueExport = await downloadedJson(page, "Export applied view");
  expect(queueExport).toMatchObject({ schemaVersion: "sgp-gms-export-v2", collection: "reportingPeriods", recordCount: 1 });
  expect((queueExport.metadataTrace as { workflowId?: string }).workflowId).toBe("WF-031");

  await page.getByPlaceholder(/search official reporting and projections/i).fill("no-such-reporting-period");
  await expect(page.getByText("No matching reporting period records", { exact: true })).toBeVisible();
});

test("WF-012 exports the complete correction evidence package and exposes authority boundaries", async ({ page }) => {
  await page.goto("/workspace/corrections/COR-KEN-014?role=cpmt");
  await expect(page.locator('[data-operations-workflow-contract="WF-012"]')).toContainText("CPMT triages evidence");
  const recordExport = await downloadedJson(page, "Export case evidence");
  expect(recordExport).toMatchObject({
    schemaVersion: "sgp-correction-record-export-v1",
    workflowId: "WF-012",
    record: { id: "COR-KEN-014", status: "Evidence verified" },
    finalEvidence: { terminal: false, impactComplete: false, reconciliationComplete: false }
  });
  expect((recordExport.governedEvidence as unknown[]).length).toBeGreaterThan(0);
  expect(recordExport).toHaveProperty("auditTrail");
  await expect(page.locator('.workflow-result[role="status"]')).toContainText("audit trail exported");
});
