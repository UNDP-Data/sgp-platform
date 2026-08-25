import { expect, test } from "./static-test";

test("Platform Admin home presents the control plane rather than a deep-linked business record", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser verifies the signed-in home projection");

  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "platform-admin"));
  await page.goto("/?role=platform-admin");
  const currentAccess = page.locator(".active-work");
  await expect(currentAccess).toContainText("Reporting Cycles");
  await expect(currentAccess).not.toContainText("Kenya OP8 Country Programme");
  await expect(page.locator(".priority-queue")).toContainText("Core administration");
  await expect(page.locator(".priority-queue")).toContainText("Data & Documents");
});
