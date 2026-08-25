import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const reportId = "AMR-KEN-2026";

async function openReport(page: Page, role: "national-coordinator" | "cpmt", tab = "overview") {
  const hydrated = page.waitForResponse((response) => (
    response.request().method() === "GET"
    && new URL(response.url()).pathname === "/api/operations/snapshot"
  ));
  await page.goto(`/workspace/amr/${reportId}?role=${role}&tab=${tab}`);
  expect((await hydrated).status()).toBe(200);
}

function waitForMutation(page: Page, suffix: string) {
  return page.waitForResponse((response) => (
    response.request().method() === "POST"
    && new URL(response.url()).pathname.endsWith(`/api/operations/countryReports/${reportId}/${suffix}`)
  ));
}

test("WF-007 to WF-008 selects an exact result version, freezes it and exports its lineage through the UI", async ({ page }) => {
  await openReport(page, "national-coordinator", "basket");

  const picker = page.locator("[data-amr-result-source-picker]");
  await picker.getByLabel("Validated result versions").selectOption("KEN-RES-014-V1");
  let mutation = waitForMutation(page, "sources");
  await picker.getByRole("button", { name: "Add or refresh selected results" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Exact frozen result versions were added to the annual-report basket with server-derived lineage.")).toBeVisible();

  const governedRow = page.locator('tr[data-result-version-id="KEN-RES-014-V1"]');
  await expect(governedRow).toContainText("KEN-GRT-014");
  await expect(governedRow).toContainText("Governed frozen version");
  await expect(governedRow).toContainText("fnv1a:");
  await expect(governedRow).toContainText("DV-KEN-D20-001");

  await page.getByRole("tab", { name: "Overview" }).click();
  mutation = waitForMutation(page, "snapshot");
  await page.getByRole("button", { name: "Freeze snapshot" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.locator(".workspace-summary div").filter({ hasText: "Snapshot projects" }).locator("strong")).toHaveText("1");

  mutation = waitForMutation(page, "transition");
  await page.getByRole("button", { name: "Country endorsed", exact: true }).click();
  expect((await mutation).status()).toBe(200);

  await openReport(page, "cpmt");
  mutation = waitForMutation(page, "transition");
  await page.getByRole("button", { name: "CPMT validated", exact: true }).click();
  expect((await mutation).status()).toBe(200);
  mutation = waitForMutation(page, "transition");
  await page.getByRole("button", { name: "Locked", exact: true }).click();
  expect((await mutation).status()).toBe(200);

  await page.getByRole("tab", { name: "Outputs" }).click();
  mutation = waitForMutation(page, "outputs");
  await page.getByRole("button", { name: "Generate reconciled outputs" }).click();
  expect((await mutation).status()).toBe(200);

  const jsonOutput = page.locator(".operations-document-list article").filter({ hasText: "JSON output" });
  const downloadStarted = page.waitForEvent("download");
  await jsonOutput.getByRole("button", { name: "Download" }).click();
  const download = await downloadStarted;
  expect(await download.failure()).toBeNull();
  const path = await download.path();
  expect(path).not.toBeNull();
  const output = JSON.parse((await readFile(path!)).toString("utf8"));
  expect(output).toMatchObject({
    reportId,
    snapshot: { projectCount: 1, includedProjectIds: ["KEN-GRT-014"] },
    resultSources: expect.arrayContaining([expect.objectContaining({
      projectId: "KEN-GRT-014",
      resultRecordId: "KEN-RES-014",
      resultVersionId: "KEN-RES-014-V1",
      resultChecksum: expect.stringMatching(/^fnv1a:/),
      evidenceVersionIds: ["DV-KEN-D20-001"]
    })])
  });
});
