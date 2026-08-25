import { expect, test } from "./static-test";

test("generic lifecycle controls reach only governed completion states", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser verifies the shared transition engine");

  await page.goto("/workspace?role=reviewer");
  const reviewerActions = page.locator(".workspace-role-priorities .list-row");
  await expect(reviewerActions).toHaveCount(1);
  await expect(reviewerActions).toContainText("Technical and safeguards review");
  await expect(reviewerActions).toContainText("Assigned TAG review due this week.");
  await expect(reviewerActions).not.toContainText("Community biodiversity corridors");
  await expect(page.locator(".workspace-summary")).toContainText("Read-only context");

  await page.goto("/workspace/reviews/KEN-REV-014?role=reviewer");
  const conflict = page.getByRole("combobox", { name: "Conflict declaration *", exact: true });
  await conflict.selectOption({ label: "Recused" });
  await expect(page.getByRole("alert")).toContainText("recused reviewer cannot advance");
  await expect(page.getByRole("button", { name: "Confirm conflict declaration" })).toBeDisabled();
  await conflict.selectOption({ label: "No conflict" });
  await expect(page.getByRole("combobox", { name: "Conflict declaration record *", exact: true })).toHaveValue("CFD-KEN-REV-014");
  await expect(page.locator("[data-review-conflict-declaration]")).toContainText("Declaration recorded");
  await expect(page.getByRole("alert")).toContainText("is not an immutable frozen version");
  await expect(page.getByRole("button", { name: "Confirm conflict declaration" })).toBeDisabled();
  await expect(page.getByLabel("Criteria score", { exact: false })).toBeDisabled();
  await expect(page.getByLabel("Recommendation", { exact: false })).toBeDisabled();

  await page.goto("/workspace/agreements/UNDP-AGR-014?role=cpmt");
  await expect(page.getByRole("alert")).toContainText("Attested decision version is required");
  await expect(page.getByRole("alert")).toContainText("must be Sent for signature");
  await expect(page.getByRole("button", { name: "Confirm fully signed agreement" })).toBeDisabled();
  await expect(page.getByLabel("Activation conditions met", { exact: false })).toBeDisabled();

  await page.goto("/workspace/data-exchange/UNDP-EXC-001?role=cpmt");
  await expect(page.getByRole("button", { name: "Reconcile exchange rows" })).toBeEnabled();
  await page.getByRole("button", { name: "Reconcile exchange rows" }).click();
  await expect(page.getByRole("alert")).toContainText("Row counts and reconciliation are complete");
  await page.getByLabel("Row counts and reconciliation are complete", { exact: false }).check();
  await page.getByLabel("Receiving system acknowledged", { exact: false }).check();
  await page.getByRole("button", { name: "Record receiving acknowledgement" }).click();
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");

  await page.goto("/workspace/knowledge/KEN-KNW-014?role=cpmt");
  await expect(page.getByRole("alert")).toContainText("publication decision");
  await expect(page.getByLabel("API exposure decision", { exact: false })).toBeDisabled();
  await page.locator("label").filter({ hasText: "Publication decision" }).locator("select").selectOption({ label: "Approved for publication" });
  await page.getByRole("button", { name: "Record publication decision" }).click();
  await expect(page.getByLabel("API exposure decision", { exact: false })).toBeEnabled();
  await page.getByLabel("API exposure decision", { exact: false }).selectOption({ label: "Eligible" });
  await page.getByLabel("AI corpus decision", { exact: false }).selectOption({ label: "Eligible" });
  await page.getByRole("button", { name: "Lock API and AI decisions" }).click();
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  await expect(page.getByText("Frozen versions", { exact: true }).locator("..")).toContainText("1");

  await page.goto("/workspace/analytics/KEN-ANL-001?role=national-coordinator");
  await expect(page.getByLabel("Reproducible filter recipe", { exact: false })).toBeDisabled();
  await page.getByRole("button", { name: "Apply scope and filters" }).click();
  await expect(page.getByLabel("Reproducible filter recipe", { exact: false })).toBeEnabled();
  await page.getByLabel("Export authorization confirmed", { exact: false }).check();
  await page.getByRole("button", { name: "Authorize and freeze export" }).click();
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  await expect(page.getByText("Frozen versions", { exact: true }).locator("..")).toContainText("1");
});
