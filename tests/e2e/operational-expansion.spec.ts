import { expect, test } from "./static-test";

test("WF-011 CPR-002 CPR-003 CPR-004 CPR-005 CPR-006 CPR-010 CPR-011 validates one canonical programme surface before grant delivery", async ({ page }) => {
  await page.goto("/workspace/programmes/PRG-KEN-OP8?role=national-coordinator");
  await expect(page.getByRole("heading", { name: "Kenya OP8 Country Programme" })).toBeVisible();
  await expect(page.getByText("KEN-OP8 · immutable ID PRG-KEN-OP8", { exact: true })).toBeVisible();
  await expect(page.locator(".operations-scope-strip")).toContainText("SGP legacy migration fixture · verified-copy");
  await expect(page.getByText(/Jul 1, 2025.*Jun 30, 2030/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  for (const tab of ["Overview", "Strategy & alignment", "Portfolio & calls", "Governance & roles", "Results & reporting", "Documents & templates", "Data quality", "History"]) {
    await expect(page.getByRole("tab", { name: tab })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Strategy & alignment" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("tab") === "strategy" && url.searchParams.get("role") === "national-coordinator");
  await expect(page.getByText("Strategy version", { exact: true })).toBeVisible();
  await expect(page.getByText("v2 · Approved", { exact: true })).toBeVisible();
  await expect(page.getByText("Community conservation", { exact: false })).toBeVisible();

  await page.getByRole("tab", { name: "Governance & roles" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("tab") === "governance");
  await expect(page.getByText("NC · Amina Mwangi", { exact: true })).toBeVisible();
  await expect(page.getByText(/TAG_REVIEWER appointment expires by 2026-09-30/)).toBeVisible();

  await page.getByRole("tab", { name: "Documents & templates" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("tab") === "documents");
  await expect(page.locator(".operations-document-list strong").filter({ hasText: "D01 · Kenya OP8 Country Programme Strategy" })).toBeVisible();
  await page.getByText("Retained version history · 2", { exact: true }).click();
  await expect(page.getByText("1.0 consultation draft", { exact: true })).toBeVisible();
  await expect(page.getByText("2.0 approved", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Portfolio & calls" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("tab") === "portfolio");
  await expect(page.getByText("Kenya OP8 community grant call", { exact: false })).toBeVisible();
  await expect(page.getByText("Call versions", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Overview" }).click();
  const programmeExportEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export programme profile & manifest" }).click();
  const programmeExport = await programmeExportEvent;
  const programmeStream = await programmeExport.createReadStream();
  let programmeContent = "";
  for await (const chunk of programmeStream) programmeContent += chunk.toString();
  const programmeManifest = JSON.parse(programmeContent);
  expect(programmeManifest).toMatchObject({
    schemaVersion: "sgp-country-programme-export-v2",
    requester: { role: "national-coordinator", programmeIds: ["PRG-KEN-OP8"] },
    appliedScope: { countryCode: "KEN", agencyId: "UNDP" },
    appliedFilters: { programmeId: "PRG-KEN-OP8" },
    ruleVersion: "programme-health-v2-active-appointments",
    sourceDate: "2026-08-03T09:00:00.000Z",
    recordCounts: { programmes: 1, calls: 1 }
  });
  expect(programmeManifest.governedDocuments).toHaveLength(1);

  await page.goto("/workspace/organizations/ORG-KEN-001?role=national-coordinator");
  await expect(page.getByRole("heading", { name: "Coastal Conservation Network" })).toBeVisible();
  await page.getByRole("tab", { name: "Eligibility" }).click();
  await expect(page.getByRole("heading", { name: "Add governed assessment" })).toBeVisible();
  await expect(page.getByText("Sensitive financial boundary")).toHaveCount(0);

  await page.goto("/workspace/grants/KEN-GRT-014?role=national-coordinator");
  await expect(page.locator(".grant-delivery-workspace")).toBeVisible();
  for (const tab of ["Summary", "Agreement", "Parties", "Workplan", "Tranches", "Progress reports", "Monitoring", "Results", "Risks & actions", "Closure", "Documents", "History"]) {
    await expect(page.getByRole("tab", { name: tab })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Tranches" }).click();
  await expect(page.getByText("No banking credentials")).toBeVisible();
  const tranchePanel = page.getByRole("tabpanel", { name: "Tranches" });
  const trancheSummary = tranchePanel.locator(".workspace-summary");
  await expect(trancheSummary.getByText("Approved", { exact: true }).locator("..")).toContainText("US$ 48,000");
  await expect(trancheSummary.getByText("Planned", { exact: true }).locator("..")).toContainText("US$ 48,000");
  await page.getByRole("button", { name: "Save version" }).click();
  await expect(page.locator(".workflow-result[role=status]")).toContainText("new record version");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("assignment and state ownership hide forbidden master-data and AMR actions", async ({ page }) => {
  await page.goto("/workspace/organizations?role=reviewer");
  await expect(page.locator(".operations-record-list > a")).toHaveCount(1);
  await expect(page.getByText("Coastal Conservation Network Trust")).toHaveCount(0);

  await page.goto("/workspace/amr/AMR-KEN-2026?role=national-coordinator");
  await expect(page.getByRole("button", { name: "Freeze snapshot" })).toBeVisible();
  await expect(page.getByRole("button", { name: "CPMT validated" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Locked" })).toHaveCount(0);

  await page.goto("/workspace/corrections/COR-KEN-014?role=cpmt");
  await expect(page.getByRole("button", { name: "Authorized" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Before & proposed" }).click();
  await expect(page.getByText("Original value", { exact: false })).toBeVisible();
});

test("AMR-015 gives CPMT assignment-scoped country progress without exposing submission content", async ({ page }) => {
  await page.goto("/workspace/amr?role=cpmt");
  await expect(page.getByRole("heading", { name: "AMR and Annual Reporting" })).toBeVisible();
  await expect(page.locator('[data-amr-progress="scoped"]')).toContainText("1/2");
  const progress = page.getByRole("table", { name: "Assignment-scoped annual-report progress" });
  await expect(progress.getByRole("columnheader")).toHaveText(["Country", "Stage", "Due date", "Material issues", "Last activity", "Responsible appointment"]);
  await expect(progress.getByRole("row")).toHaveCount(3);
  await expect(progress.getByRole("row").filter({ hasText: "KEN · Kenya" })).toContainText("Projects selected");
  await expect(progress.getByRole("row").filter({ hasText: "KEN · Kenya" })).toContainText("APT-CPMT-ECA-001");
  await expect(progress.getByRole("row").filter({ hasText: "GEO · Georgia" })).toContainText("Not opened");
  await expect(progress.getByRole("row").filter({ hasText: "GEO · Georgia" })).toContainText("No report activity");
  await expect(page.getByText("Country portfolio delivery remains broadly on track.")).toHaveCount(0);
});

test("platform administration owns reporting-cycle configuration and impact preview", async ({ page }) => {
  await page.goto("/platform-admin/reporting-cycles/CYC-AMR-2026?role=platform-admin");
  await expect(page.getByRole("heading", { name: "Annual Monitoring Report 2026" })).toBeVisible();
  for (const tab of ["Overview & status", "Scope", "Schedule & reminders", "Eligibility & validation", "Templates", "Impact preview", "Versions & audit"]) {
    await expect(page.getByRole("tab", { name: tab })).toBeVisible();
  }
  await page.getByRole("tab", { name: "Impact preview" }).click();
  await expect(page.getByText("Countries", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

test("RCA-012 reconciles the operational dashboard and drills into country report governance", async ({ page }) => {
  await page.goto("/platform-admin/reporting-cycles?role=platform-admin");
  await expect(page.getByRole("heading", { name: "Reporting-Cycle Administration" })).toBeVisible();
  for (const label of ["Cycle coverage", "Overdue countries", "Unresolved blockers", "Reopen requests"]) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByText("Stage distribution", { exact: true })).toBeVisible();
  await expect(page.getByText("Last configuration change", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /KEN · Projects selected/ }).click();
  await expect(page).toHaveURL(/\/platform-admin\/reporting-cycles\/CYC-AMR-2026\/reports\/AMR-KEN-2026\?role=platform-admin$/);
  await expect(page.getByRole("heading", { name: "Kenya AMR 2026" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Eligible project basket" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Endorsement & validation" })).toBeVisible();
});

test("GPD-002 provides one validation-aware application identity with deep-linkable sections", async ({ page }) => {
  await page.goto("/workspace/proposals/KEN-PRP-014?role=national-coordinator&section=budget");
  await expect(page.locator('[data-record-id="KEN-PRP-014"]')).toBeVisible();
  await expect(page.getByRole("tab", { name: "Budget and co-financing" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Budget and co-financing" })).toBeVisible();
  await page.getByRole("tab", { name: "Safeguards and inclusion" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("section") === "safeguards" && url.searchParams.get("role") === "national-coordinator");
  await expect(page.getByRole("heading", { name: "Safeguards and inclusion" })).toBeVisible();
  await page.getByRole("tab", { name: "History" }).click();
  await expect(page).toHaveURL((url) => url.searchParams.get("section") === "history");
  await expect(page.getByRole("heading", { name: "History", exact: true })).toBeVisible();
});

test("WF-006 WF-010 GPD-023 keeps saved views, exception ordering, bulk assignment and export on one scoped queue", async ({ page }) => {
  await page.goto("/workspace/monitoring?role=national-coordinator");
  await page.getByPlaceholder("Search monitoring and field visits").fill("Coastal livelihoods");
  await page.getByRole("button", { name: "Save view" }).click();
  await expect(page.locator(".workflow-result[role=status]")).toContainText("view saved");
  expect(await page.evaluate(() => Object.keys(localStorage).some((key) => key === "sgp-workflow-views:national-coordinator:monitoring"))).toBe(true);
  await page.getByLabel("Select Coastal livelihoods field visit").check();
  const assignment = page.getByRole("combobox", { name: "Assignment" });
  await expect(assignment.locator("option")).toHaveText(["Select active appointment", "TAG_REVIEWER · APT-KEN-TAG-004"]);
  await assignment.selectOption("APT-KEN-TAG-004");
  await page.getByRole("button", { name: "Assign 1" }).click();
  await expect(page.locator(".workflow-result[role=status]")).toContainText("1 scoped record(s) assigned");

  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = await downloadEvent;
  const stream = await download.createReadStream();
  let content = "";
  for await (const chunk of stream) content += chunk.toString();
  const exported = JSON.parse(content);
  expect(exported.manifest).toMatchObject({ role: "national-coordinator", section: "monitoring", filters: { query: "Coastal livelihoods", stage: "all" }, filteredCount: 1 });
  expect(exported.records.map((item: { id: string }) => item.id)).toEqual(["KEN-MON-014"]);
});

test("WF-012 ACR-010 ACR-011 provides one governed Platform Admin correction queue", async ({ page }) => {
  await page.goto("/platform-admin/data?role=platform-admin");
  await expect(page.getByRole("heading", { name: "Governed data administration" })).toBeVisible();
  await page.getByRole("link", { name: /Corrections and downstream impact/ }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/platform-admin/data/corrections" && url.searchParams.get("role") === "platform-admin");
  await expect(page.getByRole("heading", { name: "Administration and Corrections" })).toBeVisible();
  for (const label of ["Scope", "Severity", "Entity", "Field", "Age / SLA", "Source", "Approval", "Downstream impact", "Status"]) {
    await expect(page.getByRole("combobox", { name: label })).toBeVisible();
  }
  const correctionExportEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export filtered correction queue" }).click();
  const correctionExport = await correctionExportEvent;
  const correctionStream = await correctionExport.createReadStream();
  let correctionContent = "";
  for await (const chunk of correctionStream) correctionContent += chunk.toString();
  expect(JSON.parse(correctionContent)).toMatchObject({
    schemaVersion: "sgp-correction-queue-export-v1",
    requester: { role: "platform-admin", agencyIds: ["*"] },
    filters: { scope: "all", severity: "all", entity: "all", field: "all", age: "all", source: "all", approval: "all", impact: "all", status: "all" },
    ruleVersion: "correction-scope-and-sla-v1",
    scopedCount: 1,
    filteredCount: 1
  });

  await page.goto("/platform-admin/data/organizations/ORG-KEN-001?role=platform-admin");
  await expect(page.getByRole("tab", { name: "Merge manifests" })).toBeVisible();
  await page.getByRole("tab", { name: "Data quality" }).click();
  await expect(page.getByText("Possible duplicate requires human disposition")).toBeVisible();

  await page.goto("/it-admin");
  await expect(page.getByRole("heading", { name: /not found/i })).toBeVisible();
});

test("WF-017 WF-018 ORG-001 ORG-006 ORG-012 PPC-001 PPC-006 PPC-012 expose scoped directories, continuity and redacted roster export", async ({ page }) => {
  await page.goto("/workspace/organizations?role=national-coordinator&country=KEN&type=CBO&duplicate=yes");
  await expect(page.locator('[aria-label="Organization directory filters"]')).toBeVisible();
  await expect(page.locator(".operations-record-list > a")).toHaveCount(1);
  const organizationDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export applied view" }).click();
  const organizationExport = await organizationDownload;
  const organizationStream = await organizationExport.createReadStream();
  let organizationCsv = "";
  for await (const chunk of organizationStream) organizationCsv += chunk.toString();
  expect(organizationCsv).toContain("role=national-coordinator");
  expect(organizationCsv).toContain("country=KEN");
  expect(organizationCsv).toContain("type=CBO");
  expect(organizationCsv).toContain("duplicate=yes");
  expect(organizationCsv).toContain("count=1");
  expect(organizationCsv).toContain("ORG-KEN-001");
  await page.getByRole("link", { name: /Coastal Conservation Network/ }).click();
  await page.getByRole("tab", { name: "Relationships" }).click();
  await expect(page.getByText("Linked lifecycle records")).toBeVisible();
  await expect(page.getByRole("link", { name: /Community biodiversity corridors/ }).first()).toBeVisible();

  await page.goto("/workspace/people/PER-KEN-001?role=national-coordinator");
  await expect(page.getByRole("heading", { name: "Amina Mwangi" })).toBeVisible();
  await page.getByRole("tab", { name: "Appointments" }).click();
  await expect(page.getByText("NC · Active", { exact: true })).toBeVisible();

  await page.goto("/workspace/committees/COM-KEN-NSC?role=national-coordinator");
  await expect(page.getByRole("heading", { name: "Kenya National Steering Committee" })).toBeVisible();
  await page.getByRole("tab", { name: "Current roster" }).click();
  const rosterDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export decision-scoped roster" }).click();
  const roster = await rosterDownload;
  expect(roster.suggestedFilename()).toBe("KEN-NSC-KEN-DEC-2026-08-decision-roster.csv");
  const rosterStream = await roster.createReadStream();
  let rosterCsv = "";
  for await (const chunk of rosterStream) rosterCsv += chunk.toString();
  expect(rosterCsv).toContain('"committee_id"');
  expect(rosterCsv).toContain('"COM-KEN-NSC"');
  expect(rosterCsv).toContain('"quorum_eligible"');
  expect(rosterCsv).toContain("PER-KEN-004");
  expect(rosterCsv).not.toMatch(/@example\./);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});

const operationalExportQueues = [
  { workflow: "WF-001", section: "intake", role: "national-coordinator", operationalRole: "national-coordinator", heading: "Intake" },
  { workflow: "WF-003", section: "reviews", role: "reviewer", operationalRole: "reviewer", heading: "Application Review" },
  { workflow: "WF-004", section: "decisions", role: "national-coordinator", operationalRole: "national-coordinator", heading: "Meetings and Decisions" },
  { workflow: "WF-005", section: "grants", role: "national-coordinator", operationalRole: "national-coordinator", heading: "Grants" },
  { workflow: "WF-007", section: "results", role: "national-coordinator", operationalRole: "national-coordinator", heading: "Results" },
  { workflow: "WF-009", section: "knowledge", role: "national-coordinator", operationalRole: "national-coordinator", heading: "Documents and Knowledge" },
  { workflow: "WF-010", section: "analytics", role: "national-coordinator", operationalRole: "national-coordinator", heading: "Analytics and Exports" },
  { workflow: "WF-013", section: "agreements", role: "cpmt", operationalRole: "cpmt", heading: "Agreements and Assurance" },
  { workflow: "WF-014", section: "finance", role: "cpmt", operationalRole: "cpmt", heading: "Finance and Reconciliation" },
  { workflow: "WF-015", section: "safeguards", role: "cpmt", operationalRole: "cpmt", heading: "Safeguards and Risk" },
  { workflow: "WF-016", section: "data-exchange", role: "cpmt", operationalRole: "cpmt", heading: "Reporting and Data Exchange" }
] as const;

for (const queue of operationalExportQueues) {
  test(`${queue.workflow} parses its assignment-scoped operational queue export`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one desktop browser verifies each queue export contract");
    await page.goto(`/workspace/${queue.section}?role=${queue.role}`);
    const workflow = page.locator(`[data-workflow-section="${queue.section}"]`);
    await expect(workflow.getByRole("heading", { name: queue.heading, exact: true })).toBeVisible();
    const event = page.waitForEvent("download");
    await workflow.getByRole("button", { name: "Export", exact: true }).click();
    const stream = await (await event).createReadStream();
    let content = "";
    for await (const chunk of stream) content += chunk.toString();
    const payload = JSON.parse(content);
    expect(payload).toMatchObject({
      schemaVersion: "sgp-klp-operational-records-v3",
      manifest: { role: queue.operationalRole, section: queue.section, scopedCount: 1, filteredCount: 1 }
    });
    expect(payload.records).toHaveLength(1);
  });
}

const gmsExportQueues = [
  { workflow: "WF-026", section: "allocations", role: "cpmt", collection: "allocationEvents", count: 2 },
  { workflow: "WF-027", section: "imports", role: "cpmt", collection: "importRuns", count: 1 },
  { workflow: "WF-028", section: "budgets", role: "national-coordinator", collection: "annualWorkPlans", count: 1 },
  { workflow: "WF-029", section: "qa", role: "cpmt", collection: "qaIssues", count: 1 },
  { workflow: "WF-030", section: "transitions", role: "cpmt", collection: "transitionAssessments", count: 1 },
  { workflow: "WF-031", section: "reporting", role: "cpmt", collection: "reportingPeriods", count: 1 }
] as const;

for (const queue of gmsExportQueues) {
  test(`${queue.workflow} parses its assignment-scoped GMS queue export`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one desktop browser verifies each queue export contract");
    await page.goto(`/workspace/${queue.section}?role=${queue.role}`);
    const event = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export applied view" }).click();
    const stream = await (await event).createReadStream();
    let content = "";
    for await (const chunk of stream) content += chunk.toString();
    const payload = JSON.parse(content);
    expect(payload).toMatchObject({ schemaVersion: "sgp-gms-export-v2", collection: queue.collection, recordCount: queue.count });
    expect(payload.records).toHaveLength(queue.count);
  });
}

test("DOC-001 reuses one governed linked-document service across every scoped host family", async ({ page }) => {
  const hosts = [
    "/workspace/programmes/PRG-KEN-OP8?role=national-coordinator&tab=documents",
    "/workspace/organizations/ORG-KEN-001?role=national-coordinator&tab=evidence",
    "/workspace/proposals/KEN-PRP-014?role=national-coordinator&section=documents",
    "/workspace/reviews/KEN-REV-014?role=reviewer",
    "/workspace/decisions/KEN-DEC-2026-08?role=nsc",
    "/workspace/grants/KEN-GRT-014?role=national-coordinator&tab=documents",
    "/workspace/monitoring/KEN-MON-014?role=national-coordinator",
    "/workspace/results/KEN-RES-014?role=national-coordinator",
    "/workspace/amr/AMR-KEN-2026?role=national-coordinator&tab=evidence",
    "/workspace/committees/COM-KEN-NSC?role=national-coordinator&tab=documents",
    "/workspace/corrections/COR-KEN-014?role=cpmt&tab=evidence"
  ];
  for (const host of hosts) {
    await page.goto(host);
    const panel = page.locator(".linked-documents-panel");
    await expect(panel.getByRole("heading", { name: "Governed documents and evidence" }), host).toBeVisible();
    await expect(panel.getByText("Links always cite one immutable file version, not a mutable latest file."), host).toBeVisible();
  }
});

test("QA-007 gives every principal operational role one enforced forbidden action", async ({ page }) => {
  const cases = [
    ["programme-assistant", "/workspace/decisions", "/workspace"],
    ["reviewer", "/workspace/grants", "/workspace"],
    ["nsc", "/workspace/organizations", "/workspace"],
    ["national-coordinator", "/platform-admin/reporting-cycles", "/workspace"],
    ["cpmt", "/platform-admin/operations", "/workspace"],
    ["platform-admin", "/workspace/corrections", "/platform-admin"]
  ] as const;
  for (const [role, attemptedPath, expectedPath] of cases) {
    await page.goto(`${attemptedPath}?role=${role}`);
    await expect(page).toHaveURL((url) => url.pathname === expectedPath && url.searchParams.get("role") === role);
    await expect(page.locator(".role-area")).toHaveAttribute("data-role", role);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
});
