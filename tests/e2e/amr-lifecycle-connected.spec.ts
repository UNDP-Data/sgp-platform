import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import JSZip from "jszip";

async function waitForOperationsSnapshot(page: Page, action: () => Promise<unknown>) {
  const hydrated = page.waitForResponse((response) => (
    response.url().includes("/api/operations/snapshot")
    && response.request().method() === "GET"
  ));
  await action();
  expect((await hydrated).status()).toBe(200);
}

function waitForAmrMutation(page: Page, suffix: string) {
  return page.waitForResponse((response) => (
    new URL(response.url()).pathname.endsWith(`/api/operations/countryReports/AMR-KEN-2026/${suffix}`)
    && response.request().method() === "POST"
  ));
}

async function downloadOutput(page: Page, format: "docx" | "xlsx" | "pdf" | "json") {
  const output = page.locator(".operations-document-list article").filter({ hasText: `${format.toUpperCase()} output` });
  const responsePromise = page.waitForResponse((response) => (
    response.request().method() === "GET"
    && new URL(response.url()).pathname.includes("/api/operations/countryReports/AMR-KEN-2026/outputs/")
    && new URL(response.url()).pathname.endsWith("/content")
  ));
  const downloadPromise = page.waitForEvent("download");
  await output.getByRole("button", { name: "Download" }).click();
  const [response, download] = await Promise.all([responsePromise, downloadPromise]);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-disposition"]).toMatch(new RegExp(`\\.${format}$`));
  await expect(page.getByText(`${format.toUpperCase()} output downloaded.`)).toBeVisible();
  expect(download.suggestedFilename()).toMatch(new RegExp(`\\.${format}$`));
  expect(await download.failure()).toBeNull();
  const path = await download.path();
  expect(path).not.toBeNull();
  return readFile(path!);
}

test("WF-008 WF-025 completes the connected AMR lifecycle and verifies every generated output", async ({ page }) => {
  await waitForOperationsSnapshot(page, () => page.goto("/workspace/amr/AMR-KEN-2026?role=national-coordinator"));
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Projects selected");

  let mutation = waitForAmrMutation(page, "snapshot");
  await page.getByRole("button", { name: "Freeze snapshot" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Aggregated");
  await expect(page.getByText("Aggregation snapshot frozen from validated source versions.")).toBeVisible();

  await waitForOperationsSnapshot(page, () => page.reload());
  await expect(page.locator(".workspace-summary div").filter({ hasText: "Snapshot projects" }).locator("strong")).toHaveText("1");
  mutation = waitForAmrMutation(page, "transition");
  await page.getByRole("button", { name: "Country endorsed", exact: true }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Country endorsed");

  await waitForOperationsSnapshot(page, () => page.reload());
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Country endorsed");
  await page.getByRole("tab", { name: "Endorsement & validation" }).click();
  await expect(page.locator(".operations-definition-list")).toContainText("APT-KEN-NC-001");

  await waitForOperationsSnapshot(page, () => page.goto("/workspace/amr/AMR-KEN-2026?role=cpmt"));
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Country endorsed");
  mutation = waitForAmrMutation(page, "transition");
  await page.getByRole("button", { name: "CPMT validated", exact: true }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("CPMT validated");

  await waitForOperationsSnapshot(page, () => page.reload());
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("CPMT validated");
  await page.getByRole("tab", { name: "Endorsement & validation" }).click();
  await expect(page.locator(".operations-definition-list")).toContainText("APT-CPMT-ECA-001");
  await page.getByRole("tab", { name: "Overview" }).click();
  mutation = waitForAmrMutation(page, "transition");
  await page.getByRole("button", { name: "Locked", exact: true }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Locked");

  await waitForOperationsSnapshot(page, () => page.reload());
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Locked");
  await page.getByRole("tab", { name: "History" }).click();
  const currentSnapshot = page.locator(".operations-definition-list div").filter({ hasText: "Current snapshot" }).first();
  const snapshotId = (await currentSnapshot.locator("dd").textContent())?.trim() || "";
  expect(snapshotId).toMatch(/^SNP-KEN-AMR-2026-V\d+$/);

  await page.getByRole("tab", { name: "Outputs" }).click();
  mutation = waitForAmrMutation(page, "outputs");
  await page.getByRole("button", { name: "Generate reconciled outputs" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("DOCX, XLSX, PDF and machine-readable output versions generated from the locked snapshot.")).toBeVisible();

  await waitForOperationsSnapshot(page, () => page.reload());
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Locked");
  await expect(page.locator(".operations-document-list article")).toHaveCount(4);
  for (const format of ["docx", "xlsx", "pdf", "json"] as const) {
    await expect(page.locator(".operations-document-list article").filter({ hasText: `${format.toUpperCase()} output` })).toContainText(snapshotId);
  }

  const jsonBytes = await downloadOutput(page, "json");
  const json = JSON.parse(jsonBytes.toString("utf8"));
  expect(json).toMatchObject({
    schemaVersion: "sgp-amr-output-v1",
    reportId: "AMR-KEN-2026",
    reportingYear: 2026,
    snapshot: { id: snapshotId, projectCount: 1 },
    reconciliation: { projectCount: 1 },
    resultSources: expect.arrayContaining([expect.objectContaining({
      projectId: "KEN-GRT-014",
      resultRecordId: "KEN-RES-014",
      resultVersionId: "KEN-RES-014-V1",
      resultChecksum: expect.stringMatching(/^fnv1a:/)
    })])
  });

  const pdfBytes = await downloadOutput(page, "pdf");
  expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  expect(pdfBytes.length).toBeGreaterThan(1_000);

  const docxBytes = await downloadOutput(page, "docx");
  expect(docxBytes.subarray(0, 4).toString("hex")).toBe("504b0304");
  const docx = await JSZip.loadAsync(docxBytes);
  expect(docx.file("[Content_Types].xml")).not.toBeNull();
  const documentXml = await docx.file("word/document.xml")!.async("string");
  expect(documentXml).toContain("KEN-AMR-2026");
  expect(documentXml).toContain(snapshotId);

  const xlsxBytes = await downloadOutput(page, "xlsx");
  expect(xlsxBytes.subarray(0, 4).toString("hex")).toBe("504b0304");
  const xlsx = await JSZip.loadAsync(xlsxBytes);
  const workbookXml = await xlsx.file("xl/workbook.xml")!.async("string");
  expect(workbookXml).toContain("AMR reconciliation");
  const sheetXml = await xlsx.file("xl/worksheets/sheet1.xml")!.async("string");
  expect(sheetXml).toContain("KEN-AMR-2026");
  expect(sheetXml).toContain(snapshotId);
});
