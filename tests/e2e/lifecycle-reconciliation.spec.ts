import { readFile } from "node:fs/promises";
import { expect, test } from "./static-test";

test("canonical intake, finance and safeguards reach governed evidence while invalid decisions remain blocked", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser verifies the shared referential lifecycle workbench");

  await page.goto("/workspace/intake/KEN-INT-001?role=national-coordinator");
  await expect(page.locator(".workflow-record-form").getByLabel("Canonical proponent organization", { exact: false })).toHaveValue("ORG-KEN-001");
  await expect(page.locator(".workflow-record-form").getByLabel("Country programme", { exact: false })).toHaveValue("PRG-KEN-OP8");
  await page.getByRole("button", { name: "Validate programme fit" }).click();
  await expect(page.getByRole("alert")).toContainText("Complete completeness decision");
  await page.locator(".workflow-record-form").getByLabel("Completeness decision", { exact: false }).selectOption("Complete");
  await page.getByRole("button", { name: "Accept into country process" }).click();
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  await expect(page.getByText("Frozen versions", { exact: true }).locator("..")).toContainText("1");
  await expect(page.getByRole("link", { name: /canonical proponent.*ORG-KEN-001/i })).toBeVisible();

  await page.goto("/workspace/decisions/KEN-DEC-2026-08?role=nsc");
  await expect(page.locator(".workflow-record-form").getByLabel("Application record", { exact: false })).toHaveValue("KEN-PRP-014");
  await expect(page.locator(".workflow-record-form label").filter({ hasText: /^Frozen application version/ }).locator("select")).toHaveValue("KEN-PRP-014-V1");
  const decisionIssues = page.getByRole("alert").filter({ hasText: "Evidence package needs reconciliation" });
  await expect(decisionIssues).toContainText("immutable frozen version");
  await expect(decisionIssues).toContainText("locked review version");
  const requiredDecisionEvidence = page.getByRole("alert").filter({ hasText: "required items remain" });
  await expect(requiredDecisionEvidence).toContainText(
    "Eligible membership IDs must exactly match the effective, voting, non-recused roster: MEM-KEN-001, MEM-KEN-003, MEM-KEN-004.",
  );
  await expect(requiredDecisionEvidence).toContainText(
    "Conflict declaration IDs must exactly match the effective decision declarations: CFD-KEN-DEC-001, CFD-KEN-DEC-004, CFD-KEN-DEC-005, CFD-KEN-DEC-006.",
  );
  await expect(page.getByRole("button", { name: "Record NSC decision" })).toBeDisabled();
  await expect(page.getByText(/Governed IDs: MEM-KEN-001/)).toBeVisible();

  await page.goto("/workspace/finance/UNDP-FIN-014?role=cpmt");
  await expect(page.locator(".workflow-record-form").getByLabel("Governed grant record", { exact: false })).toHaveValue("KEN-GRT-014");
  await expect(page.locator(".workflow-record-form").getByLabel("D18 source evidence version", { exact: false })).toHaveValue("DV-KEN-D18-001");
  await page.getByRole("button", { name: "Resolve variance" }).click();
  await expect(page.getByRole("alert")).toContainText("Control-total reconciliation must be confirmed");
  await page.locator(".workflow-record-form").getByLabel("Control totals reconciled", { exact: false }).check();
  await page.getByRole("button", { name: "Reconcile control totals" }).click();
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  await expect(page.getByRole("link", { name: /governed grant.*KEN-GRT-014/i })).toBeVisible();
  const financeDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  const financePayload = JSON.parse(await readFile((await (await financeDownload).path())!, "utf8"));
  expect(financePayload.record.values).toMatchObject({
    sourceSystem: "UNDP Quantum", sourceAsOfDate: "2026-08-02", disposition: "Authorized variance",
    resolutionEvidenceVersionId: "DV-KEN-D21-001", controlTotalsReconciled: true
  });

  await page.goto("/workspace/safeguards/UNDP-SAF-014?role=cpmt");
  await expect(page.locator(".workflow-record-form").getByLabel("Condition owner appointment", { exact: false })).toHaveValue("APT-KEN-NC-001");
  await expect(page.locator(".workflow-record-form").getByLabel("Independent closure verifier", { exact: false })).toHaveValue("APT-CPMT-ECA-001");
  await expect(page.getByRole("alert")).toContainText("Independent closure criteria met must be confirmed");
  await page.locator(".workflow-record-form").getByLabel("Independent closure criteria met", { exact: false }).check();
  await page.getByRole("button", { name: "Independently close case" }).click();
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  await expect(page.getByText("Frozen versions", { exact: true }).locator("..")).toContainText("1");
  await expect(page.getByRole("link", { name: /independent closure authority.*APT-CPMT-ECA-001/i })).toBeVisible();
});
