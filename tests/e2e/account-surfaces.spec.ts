import { expect, test } from "./static-test";

test("WF-022 keeps resolved saved resources openable and unresolved references removable", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers saved-reference recovery");
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("sgp-klp-preview-role", "national-coordinator");
    localStorage.setItem("sgp-klp-saved-items:national-coordinator", JSON.stringify([
      "resource-concept-template",
      "removed-resource-reference"
    ]));
    localStorage.setItem("sgp-klp-saved-items:reviewer", JSON.stringify(["reviewer-only-reference"]));
  });

  await page.goto("/knowledge/saved?role=national-coordinator");
  const resolved = page.locator(".list-row").filter({ hasText: "Demonstration project concept template" });
  const unresolved = page.locator(".list-row").filter({ hasText: "removed-resource-reference" });

  await expect(resolved).toBeVisible();
  await expect(resolved.getByRole("link", { name: "Open", exact: true })).toHaveAttribute("href", "/knowledge/resources/resource-concept-template");
  await expect(unresolved).toContainText("Saved resource no longer available");
  await expect(unresolved).toContainText("the source is unavailable");
  await expect(unresolved.getByRole("link", { name: "Open", exact: true })).toHaveCount(0);
  await unresolved.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(unresolved).toHaveCount(0);

  await page.reload();
  await expect(resolved).toBeVisible();
  await expect(page.getByText("removed-resource-reference", { exact: false })).toHaveCount(0);

  await page.goto("/knowledge/saved?role=reviewer");
  await expect(page.getByText("reviewer-only-reference", { exact: false })).toBeVisible();
  await expect(page.getByText("Demonstration project concept template", { exact: true })).toHaveCount(0);
  await page.goto("/knowledge/saved?role=national-coordinator");
  await expect(page.getByText("Demonstration project concept template", { exact: true })).toBeVisible();
});

test("all six profiles show the assignment identifier, version and expiry or boundary", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers the six account profiles");
  const runtimeErrors: string[] = [];
  page.on("pageerror", (error) => runtimeErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") runtimeErrors.push(message.text());
  });
  const profiles = [
    ["programme-assistant", "APT-KEN-PA-001", "31 December 2026"],
    ["reviewer", "APT-KEN-TAG-004", "30 September 2026"],
    ["nsc", "APT-KEN-NSC-004", "June 2027"],
    ["national-coordinator", "APT-KEN-NC-001", "30 June 2027"],
    ["cpmt", "APT-CPMT-ECA-001", "30 June 2027"],
    ["platform-admin", "APT-PLATFORM-ADMIN-001", "privileged-access review"]
  ] as const;

  for (const [role, assignmentId, boundary] of profiles) {
    await page.goto(`/workspace/profile?role=${role}`);
    await expect(page.locator(`.role-area[data-role="${role}"]`)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Profile", exact: true })).toBeVisible();
    const scope = page.locator(".workspace-scope-grid");
    await expect(scope).toBeVisible();
    await expect(scope).toContainText(assignmentId);
    await expect(scope).toContainText("v1");
    await expect(scope).toContainText(boundary);
    await expect(page.locator(".profile-settings")).toBeVisible();
  }
  expect(runtimeErrors).toEqual([]);
});
