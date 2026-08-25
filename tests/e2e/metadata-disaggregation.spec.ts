import { expect, test } from "./static-test";

async function useRole(page: import("@playwright/test").Page, role: string) {
  await page.addInitScript((value) => localStorage.setItem("sgp-klp-preview-role", value), role);
}

async function openMetadataTrace(page: import("@playwright/test").Page, workflowId: string) {
  const trigger = page.locator("[data-workspace-info-trigger]");
  await expect(trigger).toBeVisible();
  await expect(page.locator(".workspace-main > .metadata-trace, .admin-main > .metadata-trace")).toHaveCount(0);
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: workflowId, exact: true });
  await expect(dialog).toBeVisible();
  const trace = dialog.locator(`.metadata-trace[data-workflow-code="${workflowId}"]`);
  await expect(trace).toBeVisible();
  return trace;
}

test("WF child metadata is visible and correctly routed across operational, GMS and administration workspaces", async ({ page }) => {
  await useRole(page, "national-coordinator");
  await page.goto("/workspace/grants?role=national-coordinator");
  const grantTrace = await openMetadataTrace(page, "WF-005");
  await expect(grantTrace.getByText("WF-005-ACTIVATE", { exact: true })).toBeVisible();
  await expect(grantTrace.getByText("D20-VISIT", { exact: true })).toHaveCount(0);

  await useRole(page, "cpmt");
  await page.goto("/workspace/allocations?role=cpmt");
  const allocationTrace = await openMetadataTrace(page, "WF-026");
  await expect(allocationTrace.getByText("WF-026-ALLOCATE", { exact: true })).toBeVisible();

  await useRole(page, "platform-admin");
  await page.goto("/platform-admin/reporting-cycles?role=platform-admin");
  const cycleTrace = await openMetadataTrace(page, "WF-019");
  await expect(cycleTrace.getByText("WF-019-ACTIVATE", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
