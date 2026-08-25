import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("lifecycle workspaces expose role-scoped actions, tab evidence and complete exports", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers the lifecycle workspace contract");

  await page.goto("/workspace/proposals?role=programme-assistant");
  await page.getByRole("button", { name: "New grant application" }).click();
  await expect(page).toHaveURL(/\/workspace\/proposals\/[A-Z0-9-]+\?role=programme-assistant/);
  await page.getByLabel("Project title").fill("Programme Assistant lifecycle test application");
  await page.getByRole("button", { name: "Save section" }).click();
  await expect(page.locator(".grant-application-save-strip")).toContainText("Saved");

  await page.goto("/workspace/proposals/KEN-PRP-014?role=programme-assistant");
  await expect(page.locator(".grant-application-sections [role=tab]")).toHaveCount(11);
  await expect(page.getByRole("button", { name: "Save section" })).toBeVisible();
  await page.getByRole("button", { name: "Review", exact: true }).first().click();
  await expect(page.getByRole("button", { name: "Submit application for review" })).toBeVisible();
  const applicationDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).first().click();
  const applicationFile = await applicationDownload;
  expect(applicationFile.suggestedFilename()).toBe("KEN-PRP-014-grant-application.json");
  const applicationPayload = JSON.parse(await readFile((await applicationFile.path())!, "utf8"));
  expect(applicationPayload).toMatchObject({ requester: "demo-programme-assistant", role: "programme-assistant", recordCount: 1 });
  await expect(page.getByText(/Application export generated/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit application for review" })).toBeEnabled();
  await page.getByRole("button", { name: "Submit application for review" }).click();
  await page.getByRole("button", { name: "Confirm submission" }).click();
  await expect(page.getByText("Application submitted for review and a controlled version was preserved.")).toBeVisible();

  await page.goto("/workspace/proposals/KEN-PRP-014?role=reviewer");
  await expect(page.locator(".grant-application-sections [role=tab]")).toHaveCount(11);
  await expect(page.getByText("Immutable assigned submission")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save section" })).toHaveCount(0);

  await page.goto("/workspace/reviews/KEN-REV-014?role=reviewer");
  await expect(page.getByRole("button", { name: "Confirm conflict declaration" })).toHaveAttribute("data-lifecycle-action", "review");

  await page.goto("/workspace/decisions/KEN-DEC-2026-08?role=nsc");
  await expect(page.getByRole("button", { name: "Record NSC decision" })).toHaveAttribute("data-lifecycle-action", "approve");

  await page.goto("/workspace/results/KEN-RES-014?role=national-coordinator");
  await expect(page.getByRole("button", { name: "Mark result reporting-ready" })).toHaveCount(0);
  await page.goto("/workspace/results/KEN-RES-014?role=cpmt");
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  await expect(page.locator(".workflow-detail-heading .workflow-stage-badge")).toHaveText("Reporting ready");

  await page.goto("/workspace/grants/KEN-GRT-014?role=programme-assistant");
  await expect(page.getByRole("tab")).toHaveCount(12);
  await page.getByRole("tab", { name: "Monitoring" }).click();
  await expect(page.getByRole("link", { name: /KEN-MON-014/ })).toBeVisible();
  await expect(page.getByText("1 linked monitoring records")).toBeVisible();
  await page.getByRole("tab", { name: "Results" }).click();
  await expect(page.getByRole("link", { name: /KEN-RES-014/ })).toBeVisible();
  await expect(page.getByText("1 linked result records")).toBeVisible();
  const grantDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).first().click();
  const grantFile = await grantDownload;
  expect(grantFile.suggestedFilename()).toBe("KEN-GRT-014-grant-delivery.json");
  const grantPayload = JSON.parse(await readFile((await grantFile.path())!, "utf8"));
  expect(grantPayload.manifest).toMatchObject({ role: "programme-assistant", section: "grants", view: "results", recordCount: 1 });
  expect(JSON.parse(grantPayload.record.values.deliveryParties)).toHaveLength(2);
  await expect(page.getByText(/Grant export generated/)).toBeVisible();
});

test("grant tabs create monitoring and result records with durable inverse links", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers the runtime grant-link contract");

  await page.goto("/workspace/grants/KEN-GRT-014?role=programme-assistant");
  await page.getByRole("tab", { name: "Monitoring" }).click();
  await page.getByRole("button", { name: "Create monitoring record" }).click();
  await expect(page).toHaveURL(/\/workspace\/monitoring\/[A-Z0-9-]+\?role=programme-assistant/);
  const monitoringId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByLabel("Linked grant", { exact: false })).toHaveValue("KEN-GRT-014");
  await page.reload();
  await expect(page.getByLabel("Linked grant", { exact: false })).toHaveValue("KEN-GRT-014");
  await page.goto("/workspace/grants/KEN-GRT-014?role=programme-assistant&tab=monitoring");
  await expect(page.getByRole("link", { name: new RegExp(monitoringId) })).toBeVisible();

  await page.getByRole("tab", { name: "Results" }).click();
  await page.getByRole("button", { name: "Create results record" }).click();
  await expect(page).toHaveURL(/\/workspace\/results\/[A-Z0-9-]+\?role=programme-assistant/);
  const resultId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByLabel("Linked grant", { exact: false })).toHaveValue("KEN-GRT-014");
  await page.reload();
  await expect(page.getByLabel("Linked grant", { exact: false })).toHaveValue("KEN-GRT-014");
  await page.goto("/workspace/grants/KEN-GRT-014?role=programme-assistant&tab=results");
  await expect(page.getByRole("link", { name: new RegExp(resultId) })).toBeVisible();
});

test("agreement assurance selectors hide out-of-authority appointments and documents", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers canonical selector filtering");
  await page.goto("/workspace/agreements/UNDP-AGR-014?role=cpmt");
  const signatory = page.getByLabel("Signatory authority appointment", { exact: false });
  await expect(signatory.locator('option[value="APT-KEN-NC-001"]')).toHaveCount(1);
  await expect(signatory.locator('option[value="APT-KEN-NSC-004"]')).toHaveCount(0);
  const agreement = page.getByLabel("Agreement document version", { exact: false });
  await expect(agreement.locator('option[value="DV-KEN-D17-001"]')).toHaveCount(1);
  await expect(agreement.locator('option[value="DV-KEN-D22-001"]')).toHaveCount(0);
});

test("accepted intake visibly starts one provenance-linked application and survives reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers intake handoff and replay");
  await page.goto("/workspace/intake/KEN-INT-001?role=national-coordinator");
  await page.getByRole("button", { name: "Validate programme fit" }).click();
  await expect(page.locator(".workflow-detail-heading .workflow-stage-badge")).toHaveText("Validated");
  const completeness = page.getByLabel("Completeness decision");
  await expect(completeness).toBeEnabled();
  await completeness.selectOption("Complete");
  await page.getByRole("button", { name: "Accept into country process" }).click();
  await expect(page.locator(".workflow-detail-heading .workflow-stage-badge")).toHaveText("Accepted to country process");
  await expect(page.getByRole("button", { name: "Start application" })).toBeVisible();
  await page.getByRole("button", { name: "Start application" }).click();
  await expect(page).toHaveURL(/\/workspace\/proposals\/[A-Z0-9-]+\?role=national-coordinator/);
  const applicationId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByText("Application started from accepted intake KEN-INT-001.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/workspace/proposals/${applicationId}`));
  await expect(page.getByText("Application started from accepted intake KEN-INT-001.", { exact: true })).toBeVisible();
  await page.goto("/workspace/intake/KEN-INT-001?role=national-coordinator");
  await expect(page.getByRole("link", { name: new RegExp(`application created.*${applicationId}`, "i") })).toHaveAttribute(
    "href",
    `/workspace/proposals/${applicationId}?role=national-coordinator`,
  );
});
