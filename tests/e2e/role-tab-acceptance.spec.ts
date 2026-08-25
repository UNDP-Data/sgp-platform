import type { Page } from "@playwright/test";
import { TEST_ROLES, type Role } from "../../src/auth/roles";
import { GRANT_APPLICATION_SECTIONS } from "../../src/workspace/grantApplicationModel";
import {
  workspaceConfigForRole, type WorkspaceDestinationId, type WorkspaceNavItem
} from "../../src/workspace/workspaceConfig";
import { roleTabScope, workspaceTabContract } from "../../src/workspace/workspaceTabModel";
import { workflowCodeForRoute } from "../../src/workspace/workflowRouteRegistry";
import {
  ADMIN_SURFACE_ACCEPTANCE, PLATFORM_ADMIN_DEEP_LINK_ACCEPTANCE, WORKSPACE_SURFACE_ACCEPTANCE
} from "../fixtures/role-tab-acceptance";
import { expect, test } from "./static-test";

type SignedInRole = Exclude<Role, "public">;

function workspaceDestinationId(item: WorkspaceNavItem): WorkspaceDestinationId {
  return item.href === "/workspace" ? "overview" : item.href.split("/")[2] as WorkspaceDestinationId;
}

async function assertWorkspaceInformation(
  page: Page,
  role: SignedInRole,
  id: WorkspaceDestinationId,
  includeTaskScope = true,
  expectedWorkflowId = workspaceTabContract(id).workflowId
) {
  const contract = workspaceTabContract(id);
  const roleScope = roleTabScope(role, id);
  const trigger = page.locator("[data-workspace-info-trigger]");
  await expect(trigger, `${role}:${id} one workflow information button`).toHaveCount(1);
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".workspace-main > .workspace-task-scope, .workspace-main > .metadata-trace, .admin-main > .workspace-task-scope, .admin-main > .metadata-trace"), `${role}:${id} no inline context boxes`).toHaveCount(0);

  await trigger.click();
  const dialog = page.getByRole("dialog", { name: expectedWorkflowId, exact: true });
  await expect(dialog, `${role}:${id} workflow information dialog`).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const taskScope = dialog.locator('.workspace-task-scope[aria-label="Your role in this workflow"]');
  await expect(taskScope, `${role}:${id} task scope boundary`).toHaveCount(includeTaskScope ? 1 : 0);
  if (includeTaskScope) {
    await expect(taskScope.getByText(roleScope.modeLabel, { exact: true })).toBeVisible();
    await expect(taskScope.getByText(contract.outcome, { exact: true })).toBeVisible();
    await expect(taskScope.getByText(roleScope.task, { exact: true })).toBeVisible();
    await expect(taskScope.getByText(roleScope.handoff, { exact: true })).toBeVisible();
    await expect(taskScope.getByText(roleScope.completeWhen, { exact: true })).toBeVisible();
  }
  await expect(dialog.locator(`.metadata-trace[data-workflow-code="${expectedWorkflowId}"]`), `${role}:${id} metadata workflow trace`).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
}

async function assertFirstLevelDestination(page: Page, role: SignedInRole, item: WorkspaceNavItem) {
  await page.goto(`${item.href}?role=${role}`, { waitUntil: "domcontentloaded" });
  await expect(page, `${role}:${item.id} canonical URL`).toHaveURL((url) =>
    url.pathname === item.href && url.searchParams.get("role") === role
  );

  const workspace = workspaceConfigForRole(role);
  const roleArea = page.locator(`.role-area[data-role="${role}"]`);
  await expect(roleArea, `${role}:${item.id} role shell`).toBeVisible();
  await expect(page.getByRole("heading", { name: "Page not found", exact: true })).toHaveCount(0);

  const navigation = page.getByRole("navigation", { name: `${workspace.label} sections` });
  const activeLink = navigation.locator("a.active");
  await expect(activeLink, `${role}:${item.id} one active destination`).toHaveCount(1);
  expect(new URL((await activeLink.getAttribute("href"))!, page.url()).pathname).toBe(item.href);

  if (item.href.startsWith("/workspace")) {
    const id = workspaceDestinationId(item);
    const surface = WORKSPACE_SURFACE_ACCEPTANCE[id];
    await expect(page.locator(surface.selector).first(), `${role}:${id} ${surface.label}`).toBeVisible();

    await assertWorkspaceInformation(page, role, id);
  } else {
    const surface = ADMIN_SURFACE_ACCEPTANCE[item.id];
    await expect(page.locator(surface.selector).first(), `${role}:${item.id} ${surface.label}`).toBeVisible();
    await assertWorkspaceInformation(page, role, "overview", false, workflowCodeForRoute(item.href));
  }
}

for (const role of TEST_ROLES) {
  test(`${role} renders every visible first-level destination with its role, task and workflow contract`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one desktop browser covers the complete role/destination matrix");
    test.setTimeout(180_000);
    for (const item of workspaceConfigForRole(role).nav) await assertFirstLevelDestination(page, role, item);
  });
}

test("Platform Admin reaches governed programme, people and committee workbenches from Data & Documents", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers Platform Admin deep-link entitlements");

  for (const deepLink of PLATFORM_ADMIN_DEEP_LINK_ACCEPTANCE) {
    await page.goto("/platform-admin/data?role=platform-admin");
    const dataHub = page.locator('[data-operations-page="governed-admin-hub"]');
    const entry = dataHub.getByRole("link").filter({ hasText: deepLink.entryLabel });
    await expect(entry, `${deepLink.id} Data & Documents entry`).toHaveCount(1);
    expect(new URL((await entry.getAttribute("href"))!, page.url()).pathname).toBe(deepLink.href);
    await entry.click();

    await expect(page, `${deepLink.id} canonical deep link`).toHaveURL((url) =>
      url.pathname === deepLink.href && url.searchParams.get("role") === "platform-admin"
    );
    await expect(page.locator('.role-area[data-role="platform-admin"]')).toBeVisible();
    await expect(page.getByRole("heading", { name: "Page not found", exact: true })).toHaveCount(0);
    const surface = WORKSPACE_SURFACE_ACCEPTANCE[deepLink.id];
    await expect(page.locator(surface.selector).first(), `platform-admin:${deepLink.id} ${surface.label}`).toBeVisible();
    await assertWorkspaceInformation(page, "platform-admin", deepLink.id);
    await expect(
      page.getByRole("navigation", { name: "Platform Admin sections" }).locator("a.active"),
      `${deepLink.id} remains a deep link rather than a rail tab`
    ).toHaveCount(0);
  }
});

test("highest-risk application, grant-delivery and AMR workbenches render every internal tab", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers the complete internal-tab matrix");
  test.setTimeout(120_000);

  await page.goto("/workspace/proposals/KEN-PRP-014?role=national-coordinator");
  await expect(page.locator("[data-workspace-info-trigger]")).toHaveAttribute("aria-label", /WF-002$/);
  const applicationTabs = page.getByRole("tablist", { name: "Grant application sections" });
  await expect(applicationTabs.getByRole("tab")).toHaveCount(GRANT_APPLICATION_SECTIONS.length);
  for (const [index, section] of GRANT_APPLICATION_SECTIONS.entries()) {
    const tab = applicationTabs.getByRole("tab").nth(index);
    await expect(tab).toContainText(section.title);
    await tab.click();
    await expect(tab, `application:${section.id} selected`).toHaveAttribute("aria-selected", "true");
    await expect(page, `application:${section.id} deep link`).toHaveURL((url) =>
      url.pathname === "/workspace/proposals/KEN-PRP-014"
      && url.searchParams.get("role") === "national-coordinator"
      && url.searchParams.get("section") === section.id
    );
    const panel = page.locator('.grant-application-editor[role="tabpanel"]');
    await expect(panel.locator(":scope > header h3"), `application:${section.id} specialized editor`).toHaveText(section.title);
    expect((await panel.textContent())?.trim().length, `application:${section.id} content`).toBeGreaterThan(80);
  }

  const grantTabs = [
    ["summary", "Summary"], ["agreement", "Agreement"], ["parties", "Parties"], ["workplan", "Workplan"],
    ["tranches", "Tranches"], ["progress", "Progress reports"], ["monitoring", "Monitoring"], ["results", "Results"],
    ["risks", "Risks & actions"], ["closure", "Closure"], ["documents", "Documents"], ["history", "History"]
  ] as const;
  await page.goto("/workspace/grants/KEN-GRT-014?role=programme-assistant");
  await expect(page.locator("[data-workspace-info-trigger]")).toHaveAttribute("aria-label", /WF-005$/);
  const grantTablist = page.getByRole("tablist", { name: "Grant delivery sections" });
  await expect(grantTablist.getByRole("tab")).toHaveCount(grantTabs.length);
  for (const [id, label] of grantTabs) {
    const tab = grantTablist.getByRole("tab", { name: label, exact: true });
    await tab.click();
    await expect(tab, `grant:${id} selected`).toHaveAttribute("aria-selected", "true");
    await expect(page, `grant:${id} deep link`).toHaveURL((url) =>
      url.pathname === "/workspace/grants/KEN-GRT-014"
      && url.searchParams.get("role") === "programme-assistant"
      && url.searchParams.get("tab") === id
    );
    const panel = page.locator('.grant-delivery-workspace [role="tabpanel"]');
    await expect(panel.locator('.operations-scope-strip[role="status"]')).toContainText(label);
    expect((await panel.textContent())?.trim().length, `grant:${id} content`).toBeGreaterThan(60);
  }

  const amrTabs = [
    ["overview", "Overview"], ["basket", "Eligible project basket"], ["validation", "Validation issues"],
    ["indicators", "Aggregated indicators"], ["cofinancing", "Co-financing"], ["narratives", "Narratives"],
    ["examples", "Representative examples"], ["evidence", "Supporting evidence"],
    ["endorsement", "Endorsement & validation"], ["outputs", "Outputs"], ["history", "History"]
  ] as const;
  await page.goto("/workspace/amr/AMR-KEN-2026?role=national-coordinator");
  await expect(page.locator("[data-workspace-info-trigger]")).toHaveAttribute("aria-label", /WF-008$/);
  const amrTablist = page.getByRole("tablist", { name: "Record sections" });
  await expect(amrTablist.getByRole("tab")).toHaveCount(amrTabs.length);
  for (const [id, label] of amrTabs) {
    const tab = amrTablist.getByRole("tab", { name: label, exact: true });
    await tab.click();
    await expect(tab, `amr:${id} selected`).toHaveAttribute("aria-selected", "true");
    await expect(page, `amr:${id} deep link`).toHaveURL((url) =>
      url.pathname === "/workspace/amr/AMR-KEN-2026"
      && url.searchParams.get("role") === "national-coordinator"
      && url.searchParams.get("tab") === id
    );
    const panel = page.locator('[data-operations-detail="amr"] [role="tabpanel"]');
    await expect(panel).toHaveAttribute("aria-labelledby", await tab.getAttribute("id") || "missing-tab-id");
    expect((await panel.textContent())?.trim().length, `amr:${id} content`).toBeGreaterThan(20);
  }
});
