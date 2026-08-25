import type { Page } from "@playwright/test";
import { expect, test } from "./static-test";

type TabExpectation = { name: string; marker: string | RegExp };

async function verifyRecordTabs(page: Page, path: string, tabs: TabExpectation[]) {
  await page.goto(path);
  await expect(page.locator(".operations-detail")).toBeVisible();
  for (const tab of tabs) {
    await page.getByRole("tab", { name: tab.name, exact: true }).click();
    const panel = page.getByRole("tabpanel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(tab.marker);
    expect((await panel.innerText()).trim().length, `${path} · ${tab.name} should not be an empty shell`).toBeGreaterThan(15);
    await expect(page).toHaveURL((url) => Boolean(url.searchParams.get("tab")));
  }
}

test("WF-017 WF-018 verifies every organization, person and committee record tab", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the complete operational record tab matrix");

  await verifyRecordTabs(page, "/workspace/organizations/ORG-KEN-001?role=national-coordinator", [
    { name: "Overview", marker: "Legal name" },
    { name: "Identity & aliases", marker: "Canonical ID" },
    { name: "Contacts & addresses", marker: "General email" },
    { name: "Eligibility", marker: /KEN-OP8-ELIG|Add governed assessment/ },
    { name: "Relationships", marker: "Linked lifecycle records" },
    { name: "Evidence", marker: "Governed documents and evidence" },
    { name: "Data quality", marker: /Possible duplicate|No current organization-quality issue/ },
    { name: "History", marker: "Immutable history" }
  ]);

  await verifyRecordTabs(page, "/workspace/people/PER-KEN-001?role=national-coordinator", [
    { name: "Overview", marker: "Preferred name" },
    { name: "Contact visibility", marker: "Visibility class" },
    { name: "Affiliations", marker: "UNDP Kenya" },
    { name: "Appointments", marker: "NC · Active" },
    { name: "Delegations", marker: /source appointment|No delegations/i },
    { name: "Committees", marker: "Kenya National Steering Committee" },
    { name: "History", marker: "Immutable history" }
  ]);

  await verifyRecordTabs(page, "/workspace/committees/COM-KEN-NSC?role=national-coordinator", [
    { name: "Mandate", marker: "Committee type" },
    { name: "Quorum rules", marker: /Quorum (met|not met)/ },
    { name: "Current roster", marker: "Export decision-scoped roster" },
    { name: "Terms & alerts", marker: "evidence" },
    { name: "Documents", marker: "Governed documents and evidence" },
    { name: "History", marker: "Immutable history" }
  ]);
});

test("WF-011 WF-008 WF-025 verifies every country-programme and annual-report tab", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the complete operational record tab matrix");

  await verifyRecordTabs(page, "/workspace/programmes/PRG-KEN-OP8?role=national-coordinator", [
    { name: "Overview", marker: "Programme status" },
    { name: "Strategy & alignment", marker: "Strategy version" },
    { name: "Portfolio & calls", marker: "Call versions" },
    { name: "Governance & roles", marker: "NC · Amina Mwangi" },
    { name: "Results & reporting", marker: "Current report" },
    { name: "Documents & templates", marker: "Governed documents and evidence" },
    { name: "Data quality", marker: /quality|appointment|report/i },
    { name: "History", marker: "Immutable history" }
  ]);

  await verifyRecordTabs(page, "/workspace/amr/AMR-KEN-2026?role=national-coordinator", [
    { name: "Overview", marker: "Candidate evaluation" },
    { name: "Eligible project basket", marker: "Result version" },
    { name: "Validation issues", marker: /blocking|warning|coverage checks/i },
    { name: "Aggregated indicators", marker: /Eligibility rules|No frozen aggregation/ },
    { name: "Co-financing", marker: "Validated actuals" },
    { name: "Narratives", marker: /of 180 words/ },
    { name: "Representative examples", marker: /Consent:|No representative example selected/ },
    { name: "Supporting evidence", marker: "Governed documents and evidence" },
    { name: "Endorsement & validation", marker: "Separation of authority" },
    { name: "Outputs", marker: /No generated output|output downloaded|Generate reconciled outputs/i },
    { name: "History", marker: "Current snapshot" }
  ]);
});

test("WF-019 verifies every reporting-cycle administration tab", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the complete operational record tab matrix");

  await verifyRecordTabs(page, "/platform-admin/reporting-cycles/CYC-AMR-2026?role=platform-admin", [
    { name: "Overview & status", marker: "Reporting type" },
    { name: "Scope", marker: "Preparer / endorser" },
    { name: "Schedule & reminders", marker: "Reminder offsets" },
    { name: "Eligibility & validation", marker: "Executable predicates" },
    { name: "Templates", marker: "Template set" },
    { name: "Impact preview", marker: "Affected indicators" },
    { name: "Versions & audit", marker: "Immutable history" }
  ]);
});

test("operational create controls follow role authority and expose complete input forms", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers create-control authority");

  for (const entry of [
    { path: "/workspace/organizations?role=programme-assistant", form: "Create organization", heading: "Create canonical organization" },
    { path: "/workspace/people?role=programme-assistant", form: "Create person", heading: "Create person record" },
    { path: "/workspace/committees?role=programme-assistant", form: "Create committee", heading: "Create governance body" }
  ]) {
    await page.goto(entry.path);
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByRole("form", { name: entry.form })).toBeVisible();
    await expect(page.getByRole("heading", { name: entry.heading, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
  }

  await page.goto("/workspace/programmes?role=national-coordinator");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("form", { name: "Create country programme" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Create the next programme period" })).toBeVisible();
  await expect(page.getByText("starts in Preparing strategy", { exact: false })).toBeVisible();

  for (const path of [
    "/workspace/organizations?role=reviewer",
    "/workspace/people?role=reviewer",
    "/workspace/organizations?role=cpmt",
    "/workspace/people?role=cpmt",
    "/workspace/committees?role=cpmt"
  ]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Create", exact: true })).toHaveCount(0);
  }


  await page.goto("/workspace/programmes?role=programme-assistant");
  await expect(page.getByRole("button", { name: "Create", exact: true })).toHaveCount(0);

  await page.goto("/workspace/amr?role=cpmt");
  await expect(page.getByRole("button", { name: "Create", exact: true })).toHaveCount(0);
});

test("WF-011 and WF-018 expose governed maintenance without combining independent authorities", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers maintenance authority presentation");

  await page.goto("/workspace/programmes/PRG-KEN-OP8?role=national-coordinator");
  await page.getByRole("button", { name: "Maintain programme profile" }).click();
  const countryForm = page.getByRole("form", { name: "Maintain country programme profile" });
  await expect(countryForm).toBeVisible();
  await expect(countryForm.getByLabel("Lifecycle state")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save UNDP assurance" })).toHaveCount(0);

  await page.goto("/workspace/programmes/PRG-KEN-OP8?role=cpmt");
  await expect(page.getByRole("button", { name: "Maintain programme profile" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save UNDP assurance" })).toBeVisible();

  await page.goto("/workspace/programmes/PRG-KEN-OP8?role=platform-admin");
  await page.getByRole("button", { name: "Maintain programme profile" }).click();
  await expect(page.getByRole("form", { name: "Maintain country programme profile" }).getByLabel("Lifecycle state")).toBeVisible();

  await page.goto("/workspace/committees/COM-KEN-NSC?role=programme-assistant");
  await page.getByRole("tab", { name: "Mandate" }).click();
  await expect(page.getByRole("form", { name: "Maintain committee governance" })).toHaveCount(0);

  await page.goto("/workspace/committees/COM-KEN-NSC?role=national-coordinator");
  await page.getByRole("tab", { name: "Mandate" }).click();
  await expect(page.getByRole("form", { name: "Maintain committee governance" }).getByLabel("Lifecycle state")).toBeVisible();
});
