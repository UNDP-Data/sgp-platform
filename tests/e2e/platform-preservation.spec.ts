import { type Download, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import type { Role } from "../../src/auth/roles";
import { PROTECTED_WORKSPACE_DESTINATIONS } from "../../src/platformPreservation";
import { expect, test } from "./static-test";

async function choosePortfolioExport(page: Page, label: string, downloadExpected = true) {
  await page.locator(".sgp-bottom-toolbar").getByRole("button", { name: "Export", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Export dashboard" });
  await expect(dialog).toBeVisible();
  const action = dialog.getByRole("button", { name: label, exact: true });
  await expect(action).toBeVisible();
  if (!downloadExpected) {
    await action.click();
    await expect(dialog).toBeHidden();
    return null;
  }
  const pending = page.waitForEvent("download");
  await action.click();
  const download = await pending;
  await expect(dialog).toBeHidden();
  return download;
}

async function downloadedBuffer(download: Download) {
  const filePath = await download.path();
  expect(filePath).toBeTruthy();
  return readFile(filePath!);
}

test("public portfolio preserves every export action and generates parseable outputs", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers generated public export contracts");
  test.setTimeout(180_000);
  const origin = new URL(String(testInfo.project.use.baseURL)).origin;
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await page.goto("/portfolio");
  await expect(page.locator(".impact-atlas-stage")).toBeVisible({ timeout: 30_000 });

  const projects = (await choosePortfolioExport(page, "Filtered projects CSV"))!;
  expect(projects.suggestedFilename()).toBe("sgp-filtered-projects.csv");
  const projectsCsv = (await downloadedBuffer(projects)).toString("utf8");
  expect(projectsCsv.split(/\r?\n/u)[0]).toContain("projectNumber");
  expect(projectsCsv.split(/\r?\n/u).length).toBeGreaterThan(2);

  const cofinancing = (await choosePortfolioExport(page, "Filtered cofinancing CSV"))!;
  expect(cofinancing.suggestedFilename()).toBe("sgp-filtered-cofinancing.csv");
  const cofinancingCsv = (await downloadedBuffer(cofinancing)).toString("utf8");
  expect(cofinancingCsv.split(/\r?\n/u)[0]).toContain("companyTitle");
  expect(cofinancingCsv.split(/\r?\n/u).length).toBeGreaterThan(2);

  const aggregates = (await choosePortfolioExport(page, "Current aggregates CSV"))!;
  expect(aggregates.suggestedFilename()).toBe("sgp-current-country-aggregates.csv");
  const aggregatesCsv = (await downloadedBuffer(aggregates)).toString("utf8");
  expect(aggregatesCsv.split(/\r?\n/u)[0]).toMatch(/country|key|label/iu);
  expect(aggregatesCsv.split(/\r?\n/u).length).toBeGreaterThan(2);

  const archive = (await choosePortfolioExport(page, "Filtered data ZIP"))!;
  expect(archive.suggestedFilename()).toBe("sgp-filtered-data-package.zip");
  const zip = await JSZip.loadAsync(await downloadedBuffer(archive));
  expect(Object.keys(zip.files).sort()).toEqual(["aggregates.json", "cofinancing.csv", "projects.csv"]);
  await expect(zip.file("projects.csv")!.async("string")).resolves.toContain("projectNumber");
  await expect(zip.file("aggregates.json")!.async("string")).resolves.toContain('"byCountry"');

  const briefing = (await choosePortfolioExport(page, "Briefing note Markdown"))!;
  expect(briefing.suggestedFilename()).toBe("sgp-briefing-note.md");
  expect((await downloadedBuffer(briefing)).toString("utf8")).toMatch(/^# SGP Grant Portfolio snapshot/mu);

  const svg = (await choosePortfolioExport(page, "Current chart SVG"))!;
  expect(svg.suggestedFilename()).toBe("sgp-current-visual.svg");
  expect((await downloadedBuffer(svg)).toString("utf8")).toMatch(/^<svg[\s>]/u);

  const png = (await choosePortfolioExport(page, "Dashboard PNG"))!;
  expect(png.suggestedFilename()).toBe("sgp-dashboard-view.png");
  expect([...((await downloadedBuffer(png)).subarray(0, 8))]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);

  const pdf = (await choosePortfolioExport(page, "Dashboard PDF"))!;
  expect(pdf.suggestedFilename()).toBe("sgp-dashboard-summary.pdf");
  expect((await downloadedBuffer(pdf)).subarray(0, 5).toString("ascii")).toBe("%PDF-");

  await choosePortfolioExport(page, "Copy share link", false);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/portfolio`);

  const recipe = (await choosePortfolioExport(page, "Filter recipe JSON"))!;
  expect(recipe.suggestedFilename()).toBe("sgp-filter-recipe.json");
  expect(JSON.parse((await downloadedBuffer(recipe)).toString("utf8"))).toMatchObject({
    filters: expect.any(Object),
    view: expect.any(String)
  });
});

type WorkspacePreservationCase = {
  section: (typeof PROTECTED_WORKSPACE_DESTINATIONS)[number];
  role: Exclude<Role, "public">;
  selector: string;
  text?: string;
};

const WORKSPACE_PRESERVATION_CASES: readonly WorkspacePreservationCase[] = [
  { section: "agreements", role: "cpmt", selector: '[data-workflow-section="agreements"]' },
  { section: "allocations", role: "cpmt", selector: ".gms-workspace", text: "Allocations and Recodings" },
  { section: "amr", role: "national-coordinator", selector: '[data-operations-page="amr"]', text: "AMR and Annual Reporting" },
  { section: "analytics", role: "national-coordinator", selector: '[data-workflow-section="analytics"]' },
  { section: "budgets", role: "national-coordinator", selector: ".gms-workspace", text: "COB and Annual Work Plans" },
  { section: "committees", role: "national-coordinator", selector: '[data-operations-page="committees"]' },
  { section: "corrections", role: "cpmt", selector: '[data-operations-page="corrections"]' },
  { section: "data-exchange", role: "cpmt", selector: '[data-workflow-section="data-exchange"]' },
  { section: "decisions", role: "nsc", selector: '[data-workflow-section="decisions"]' },
  { section: "finance", role: "cpmt", selector: '[data-workflow-section="finance"]' },
  { section: "grants", role: "national-coordinator", selector: '[data-workflow-section="grants"]' },
  { section: "imports", role: "cpmt", selector: ".gms-workspace", text: "Financial Imports and Source Health" },
  { section: "intake", role: "national-coordinator", selector: '[data-workflow-section="intake"]' },
  { section: "knowledge", role: "national-coordinator", selector: '[data-workflow-section="knowledge"]' },
  { section: "learning", role: "national-coordinator", selector: ".learning-workspace" },
  { section: "monitoring", role: "national-coordinator", selector: '[data-workflow-section="monitoring"]' },
  { section: "organizations", role: "national-coordinator", selector: '[data-operations-page="organizations"]' },
  { section: "people", role: "national-coordinator", selector: '[data-operations-page="people"]' },
  { section: "profile", role: "national-coordinator", selector: ".profile-settings", text: "Interface language" },
  { section: "programmes", role: "national-coordinator", selector: '[data-operations-page="programmes"]' },
  { section: "proposals", role: "national-coordinator", selector: '[data-workflow-section="proposals"]' },
  { section: "qa", role: "national-coordinator", selector: ".gms-workspace", text: "QA Issue Lifecycle" },
  { section: "reporting", role: "cpmt", selector: ".gms-workspace", text: "Official Reporting and Projections" },
  { section: "results", role: "national-coordinator", selector: '[data-workflow-section="results"]' },
  { section: "reviews", role: "reviewer", selector: '[data-workflow-section="reviews"]' },
  { section: "safeguards", role: "cpmt", selector: '[data-workflow-section="safeguards"]' },
  { section: "saved", role: "national-coordinator", selector: '[aria-label="Saved and AI History views"]' },
  { section: "support", role: "national-coordinator", selector: ".operational-workflow", text: "Guidance and support cases" },
  { section: "transitions", role: "cpmt", selector: ".gms-workspace", text: "Transition Assessments" }
] as const;

test("all 29 mature workspace destinations render their intended implementation for an entitled role", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers the cumulative role-entitled workspace matrix");
  test.setTimeout(180_000);
  expect(WORKSPACE_PRESERVATION_CASES.map((item) => item.section).sort()).toEqual([...PROTECTED_WORKSPACE_DESTINATIONS].sort());

  for (const item of WORKSPACE_PRESERVATION_CASES) {
    const expectedPath = `/workspace/${item.section}`;
    await page.goto(`${expectedPath}?role=${item.role}`, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL((url) => url.pathname === expectedPath && url.searchParams.get("role") === item.role);
    await expect(page.locator(".role-area")).toHaveAttribute("data-role", item.role);
    const implementation = page.locator(item.selector).first();
    await expect(implementation, `${item.section} specialized implementation`).toBeVisible();
    if (item.text) await expect(implementation).toContainText(item.text);
    const activeLink = page.locator(".role-area nav a.active");
    await expect(activeLink, `${item.section} active role navigation`).toHaveCount(1);
    expect(new URL((await activeLink.getAttribute("href"))!, page.url()).pathname).toBe(expectedPath);
  }

  await page.goto("/workspace/proposals/KEN-PRP-014?role=national-coordinator");
  await expect(page).toHaveURL((url) => url.pathname === "/workspace/proposals/KEN-PRP-014");
  await expect(page.locator('.grant-application-workspace[data-record-id="KEN-PRP-014"]')).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Grant application sections" }).getByRole("tab")).toHaveCount(11);
});

test("public events support combined filtering and navigation to a real event detail", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop browser covers public event discovery behavior");
  await page.goto("/community");
  const cards = page.locator(".community-event-card");
  const filterSelects = page.locator(".event-controls select");
  await expect(cards).toHaveCount(3);
  await expect(filterSelects).toHaveCount(3);

  await page.getByPlaceholder("Search events").fill("coastal resilience");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Demonstration regional exchange: coastal resilience");

  await page.getByPlaceholder("Search events").fill("");
  await filterSelects.nth(0).selectOption("Latin America and the Caribbean");
  await filterSelects.nth(2).selectOption("Webinar");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Sesión de demostración: aprendizaje comunitario");

  await filterSelects.nth(0).selectOption("all");
  await filterSelects.nth(2).selectOption("all");
  await filterSelects.nth(1).selectOption("Knowledge management");
  await expect(cards).toHaveCount(1);
  const libraryEvent = cards.first();
  await expect(libraryEvent).toContainText("Demonstration learning session: using the Innovation Library");
  await libraryEvent.click();

  await expect(page).toHaveURL((url) => url.pathname === "/community/events/event-library-demo");
  await expect(page.getByRole("heading", { level: 1, name: "Demonstration learning session: using the Innovation Library" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Event purpose" })).toBeVisible();
  await expect(page.locator(".definition-grid")).toContainText("Knowledge management");
  await page.getByRole("link", { name: "Return to events" }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/community");
  await expect(filterSelects.nth(1)).toHaveValue("Knowledge management");
  await expect(cards).toHaveCount(1);
  await filterSelects.nth(1).selectOption("all");
  await expect(cards).toHaveCount(3);
});
