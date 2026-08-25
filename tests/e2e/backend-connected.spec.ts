import { expect, test } from "@playwright/test";
import { LEARNING_CATALOGUE_VERSION } from "../../src/workspace/learningContract";

test("SYS-008 QA-005 connected workflow persists records and files across reload", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));
  const hydrated = page.waitForResponse((response) => response.url().includes("/api/workspace/snapshot") && response.status() === 200);
  await page.goto("/workspace/proposals/KEN-PRP-014?role=national-coordinator");
  await hydrated;
  const recordId = new URL(page.url()).pathname.split("/").at(-1)!;

  await page.getByLabel(/Project title/).fill("Connected backend validation proposal");
  await page.getByLabel(/Queue summary/).fill("Created and retained through the temporary backend.");
  await page.getByLabel(/Overall project objective/).fill("A complete connected workflow acceptance record with measurable environmental and community outcomes.");
  await page.getByRole("button", { name: "Save section" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.locator('.grant-application-files input[type="file"]').setInputFiles({
    name: "connected-evidence.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Temporary backend E2E evidence")
  });
  await expect(page.getByText("connected-evidence.txt", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Connected backend validation proposal" })).toBeVisible();
  await expect(page.getByText("connected-evidence.txt", { exact: true })).toBeVisible();

  const backendRecord = await page.evaluate(async (id) => {
    const sessions = JSON.parse(localStorage.getItem("sgp-klp-backend-sessions-v1") || "{}");
    const response = await fetch("/api/workspace/snapshot", { headers: { Authorization: `Bearer ${sessions["national-coordinator"].token}` } });
    const payload = await response.json();
    return payload.snapshot.records.find((record: { id: string }) => record.id === id);
  }, recordId);
  expect(backendRecord.title).toBe("Connected backend validation proposal");
  expect(backendRecord.stageIndex).toBe(1);
  expect(backendRecord.attachments).toHaveLength(1);
});

test("WF-019 RCA-010 RCA-011 clones a material amendment with stored impact and recipient events", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "platform-admin"));
  let hydrated = page.waitForResponse((response) => response.url().includes("/api/operations/snapshot") && response.status() === 200);
  await page.goto("/platform-admin/reporting-cycles/CYC-AMR-2026?role=platform-admin");
  await hydrated;
  await page.getByRole("button", { name: "Create material amendment" }).click();
  const amendmentForm = page.getByRole("form", { name: "Create reporting-cycle amendment" });
  await expect(amendmentForm).toBeVisible();
  await amendmentForm.getByLabel("Independent approver account ID").fill("platform-second-approver");
  await amendmentForm.getByLabel("Submission-impact decision").selectOption({ label: "Migrate drafts" });
  await amendmentForm.getByLabel("Decision reason").fill("Indicator definition change requires a superseding configuration");

  const persisted = page.waitForResponse((response) => (
    new URL(response.url()).pathname.endsWith("/api/operations/reportingCycles/CYC-AMR-2026/clone-amendment")
    && response.request().method() === "POST"
  ));
  await amendmentForm.getByRole("button", { name: "Create governed successor" }).click();
  const response = await persisted;
  expect(response.status()).toBe(200);
  const payload = await response.json();
  const amendment = payload.result as { id: string; status: string; configurationVersion: number; predecessorCycleId: string; materialChangeImpact: { decision: string; countries: string[]; reportIds: string[]; decidedBy: string; reason: string } };
  const original = payload.snapshot.reportingCycles.find((item: { id: string }) => item.id === "CYC-AMR-2026");
  const report = payload.snapshot.countryReports.find((item: { id: string }) => item.id === "AMR-KEN-2026");

  expect(amendment).toMatchObject({ status: "Draft", configurationVersion: 2, predecessorCycleId: "CYC-AMR-2026", materialChangeImpact: { decision: "Migrate drafts", countries: ["KEN", "GEO"], reportIds: ["AMR-KEN-2026"], decidedBy: "platform-second-approver", reason: "Indicator definition change requires a superseding configuration" } });
  await expect(page).toHaveURL(new RegExp(`/platform-admin/reporting-cycles/${amendment.id}\\?role=platform-admin$`));
  await expect(page.getByRole("heading", { name: "Annual Monitoring Report 2026 amendment" })).toBeVisible();
  await page.getByRole("tab", { name: "Impact preview" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Migrate drafts: Indicator definition change requires a superseding configuration");

  hydrated = page.waitForResponse((candidate) => candidate.url().includes("/api/operations/snapshot") && candidate.status() === 200);
  await page.reload();
  await hydrated;
  await expect(page.getByRole("heading", { name: "Annual Monitoring Report 2026 amendment" })).toBeVisible();
  await page.getByRole("tab", { name: "Impact preview" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Migrate drafts");

  expect(original.successorCycleId).toBe(amendment.id);
  expect(report.events).toEqual(expect.arrayContaining([expect.objectContaining({ type: "Configuration changed", deduplicationKey: `AMR-KEN-2026:configuration:${amendment.id}` })]));
  hydrated = page.waitForResponse((candidate) => candidate.url().includes("/api/operations/snapshot") && candidate.status() === 200);
  await page.goto("/platform-admin/reporting-cycles/CYC-AMR-2026?role=platform-admin");
  await hydrated;
  await expect(page.getByRole("tabpanel")).toContainText(amendment.id);
});

test("WF-004 WF-008 WF-012 WF-014 WF-017 submits completed operational controls through connected visible forms", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));

  const openOperational = async (path: string) => {
    const hydrated = page.waitForResponse((response) => response.url().includes("/api/operations/snapshot") && response.request().method() === "GET");
    await page.goto(path);
    expect((await hydrated).status()).toBe(200);
  };
  const waitForOperation = (collection: string, method: "POST" | "PATCH") => page.waitForResponse((response) => {
    const path = new URL(response.url()).pathname;
    return response.request().method() === method && path.includes(`/api/operations/${collection}`);
  });

  await openOperational("/workspace/organizations/ORG-KEN-001?role=national-coordinator");
  await page.getByRole("tab", { name: "Identity & aliases" }).click();
  const identity = page.getByRole("form", { name: "Maintain organization identity" });
  const aliases = identity.getByLabel("Former and alternate names");
  await aliases.fill(`${await aliases.inputValue()}, Connected acceptance alias`);
  await identity.getByLabel("Change reason and source reconciliation note").fill("Connected acceptance verified the alternate name against the governed registration file.");
  let mutation = waitForOperation("organizations/ORG-KEN-001", "PATCH");
  await identity.getByRole("button", { name: "Save identity version" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Canonical organization identity and aliases saved as a new audited version.")).toBeVisible();

  await page.getByRole("tab", { name: "Contacts & addresses" }).click();
  const address = page.getByRole("form", { name: "Add organization address" });
  await address.getByLabel("Address line").fill("Connected acceptance field office");
  await address.getByLabel("Locality").fill("Kilifi");
  await address.getByLabel("Administrative area").fill("Coast");
  await address.getByLabel("Postal code").fill("80108");
  await address.getByLabel("Source").fill("Connected acceptance governed address evidence");
  mutation = waitForOperation("organizations/ORG-KEN-001", "PATCH");
  await address.getByRole("button", { name: "Add effective address" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Effective-dated organization address added.")).toBeVisible();
  await expect(page.locator(".operations-timeline article").filter({ hasText: "Connected acceptance field office" })).toContainText("Kilifi");

  await page.getByRole("tab", { name: "Relationships" }).click();
  const relationship = page.getByRole("form", { name: "Create organization relationship" });
  await relationship.getByLabel("Related organization").selectOption("ORG-KEN-002");
  await relationship.getByLabel("Relationship role").selectOption({ label: "Intermediary / host" });
  await relationship.getByLabel("Governed relationship evidence").selectOption("DV-KEN-REG-001");
  mutation = waitForOperation("organizationRelationships", "POST");
  await relationship.getByRole("button", { name: "Create relationship" }).click();
  expect((await mutation).status()).toBe(201);
  await expect(page.getByText("Effective organization relationship created with governed evidence.")).toBeVisible();
  const connectedRelationship = page.locator(".operations-timeline article").filter({ hasText: "Intermediary / host" });
  await expect(connectedRelationship).toContainText("Active");
  mutation = waitForOperation("organizationRelationships/", "PATCH");
  await connectedRelationship.getByRole("button", { name: "End relationship today" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Organization relationship ended and retained.")).toBeVisible();
  await expect(connectedRelationship).toContainText("Ended");

  await openOperational("/workspace/people/PER-KEN-003?role=national-coordinator");
  await page.getByRole("tab", { name: "Affiliations" }).click();
  const affiliation = page.getByRole("form", { name: "Add person affiliation" });
  await affiliation.getByLabel("Organization").selectOption("ORG-KEN-002");
  await affiliation.getByLabel("Role or title").fill("Connected acceptance community adviser");
  await affiliation.getByLabel("Source").fill("Connected acceptance appointment evidence");
  mutation = waitForOperation("people/PER-KEN-003", "PATCH");
  await affiliation.getByRole("button", { name: "Add affiliation" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Effective-dated affiliation added.")).toBeVisible();
  await expect(page.locator(".operations-timeline article").filter({ hasText: "Connected acceptance community adviser" })).toContainText("Coastal Conservation Network Trust");

  await page.getByRole("tab", { name: "Delegations" }).click();
  const delegation = page.getByRole("form", { name: "Create governed delegation" });
  await expect(delegation.getByLabel("Source appointment")).toHaveValue("APT-KEN-NC-001");
  await delegation.getByLabel("Delegation reason").fill("Connected acceptance cover for bounded country master-data work.");
  await delegation.getByLabel("Governed delegation evidence").selectOption("DV-KEN-APT-001");
  mutation = waitForOperation("delegations", "POST");
  await delegation.getByRole("button", { name: "Create bounded delegation" }).click();
  expect((await mutation).status()).toBe(201);
  await expect(page.getByText("Bounded delegation created from the effective source appointment.")).toBeVisible();
  await expect(page.locator(".operations-timeline article").filter({ hasText: "Connected acceptance cover" })).toContainText("Active");

  await openOperational("/workspace/committees/COM-KEN-NSC?role=national-coordinator&tab=quorum");
  await page.getByLabel("Scoped decision record").selectOption("KEN-DEC-2026-08");
  await expect(page.getByLabel("Scoped decision record")).toHaveValue("KEN-DEC-2026-08");
  const amina = page.locator(".operations-roster article").filter({ hasText: "Amina Mwangi" });
  await page.getByLabel("Resolution or withdrawal reason").fill("Close the seeded declaration before recording the connected acceptance declaration.");
  mutation = waitForOperation("conflictDeclarations/", "PATCH");
  await amina.getByRole("button", { name: "Resolve declaration" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Conflict disposition resolved and quorum recalculated.")).toBeVisible();

  const conflict = page.getByRole("form", { name: "Record conflict declaration" });
  await conflict.getByLabel("Member").selectOption("PER-KEN-001");
  await conflict.getByRole("combobox", { name: "Declaration", exact: true }).selectOption({ label: "Potential conflict" });
  await conflict.getByLabel("Reason").fill("Connected acceptance records a decision-specific potential conflict for disposition testing.");
  await conflict.getByLabel("Governed declaration evidence").selectOption("DV-KEN-APT-001");
  mutation = waitForOperation("conflictDeclarations", "POST");
  await conflict.getByRole("button", { name: "Record declaration" }).click();
  expect((await mutation).status()).toBe(201);
  await expect(page.getByText("Conflict declaration recorded against the selected decision and governed evidence.")).toBeVisible();
  await expect(amina).toContainText("Potential conflict · Active");
  await page.getByLabel("Resolution or withdrawal reason").fill("Independent country owner reviewed and resolved the connected acceptance declaration.");
  mutation = waitForOperation("conflictDeclarations/", "PATCH");
  await amina.getByRole("button", { name: "Resolve declaration" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(amina).toContainText("Potential conflict · Resolved");

  await openOperational("/workspace/amr/AMR-KEN-2026?role=national-coordinator&tab=examples");
  const seededExample = page.locator(".operations-timeline article").filter({ hasText: "KEN-GRT-014" });
  mutation = waitForOperation("countryReports/AMR-KEN-2026", "PATCH");
  await seededExample.getByRole("button", { name: "Remove from report examples" }).click();
  expect((await mutation).status()).toBe(200);
  const example = page.getByRole("form", { name: "Add representative example" });
  await example.getByLabel("Validated source result").selectOption("KEN-GRT-014");
  await example.getByLabel("Governed evidence versions").selectOption(["DV-KEN-D20-001"]);
  await example.getByLabel("Inclusion rationale").fill("Connected acceptance validates governed addition and removal before report freeze.");
  await example.getByLabel("Consent decision").selectOption({ label: "Cleared" });
  await example.getByLabel("Public-safety decision").selectOption({ label: "Safe" });
  await example.getByLabel("Editorial and de-identification notes").fill("Use aggregate programme geography and omit personal identifiers.");
  await example.getByLabel("Include in public outputs").check();
  mutation = waitForOperation("countryReports/AMR-KEN-2026", "PATCH");
  await example.getByRole("button", { name: "Add representative example" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Representative example added with governed source, evidence and publication treatment.")).toBeVisible();
  const connectedExample = page.locator(".operations-timeline article").filter({ hasText: "KEN-GRT-014" });
  await expect(connectedExample).toContainText("Included in public outputs");
  mutation = waitForOperation("countryReports/AMR-KEN-2026", "PATCH");
  await connectedExample.getByRole("button", { name: "Remove from report examples" }).click();
  expect((await mutation).status()).toBe(200);
  await expect(page.getByText("Representative example removed from the report", { exact: false })).toBeVisible();
  await expect(connectedExample).toHaveCount(0);

  await openOperational("/workspace/corrections?role=cpmt");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const correction = page.getByRole("form", { name: "Create correction request" });
  await correction.getByLabel("Authorized target").selectOption("workflowRecords::KEN-GRT-014");
  await correction.getByLabel("Editable field").selectOption("amount");
  await expect(correction.getByLabel("Frozen target version")).toHaveAttribute("readonly", "");
  await expect(correction.getByLabel("Protected original value")).toHaveValue("48000");
  await correction.getByLabel("Proposed value").fill("48500");
  await correction.getByRole("textbox", { name: "Reason", exact: true }).fill("Connected acceptance requests reconciliation to the signed approved amount evidence.");
  await correction.getByLabel("Severity").selectOption({ label: "High" });
  await correction.getByLabel("Governed evidence versions").selectOption(["DV-KEN-D17-001"]);
  await correction.getByLabel("Downstream impacts").fill("Annual report aggregation\nPortfolio export");
  mutation = waitForOperation("corrections", "POST");
  await correction.getByRole("button", { name: "Submit correction request" }).click();
  expect((await mutation).status()).toBe(201);
  await expect(page.getByRole("heading", { name: "amount correction" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "amount correction" })).toBeVisible();
  await page.getByRole("tab", { name: "Before & proposed" }).click();
  await expect(page.locator(".operations-before-after")).toContainText("48000");
  await expect(page.locator(".operations-before-after")).toContainText("48500");
});

test("WF-008 WF-025 AMR-018 safely replays aggregate, endorse, validate, lock and export requests", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));
  let hydrated = page.waitForResponse((response) => response.url().includes("/api/operations/snapshot") && response.status() === 200);
  await page.goto("/workspace/amr/AMR-KEN-2026?role=national-coordinator");
  await hydrated;
  await page.evaluate(() => localStorage.setItem("sgp-klp-preview-role", "cpmt"));
  hydrated = page.waitForResponse((response) => response.url().includes("/api/operations/snapshot") && response.status() === 200);
  await page.goto("/workspace/amr/AMR-KEN-2026?role=cpmt");
  await hydrated;
  const result = await page.evaluate(async () => {
    const sessions = JSON.parse(localStorage.getItem("sgp-klp-backend-sessions-v1") || "{}");
    const token = (role: string) => sessions[role].token;
    const send = async (role: string, path: string, expectedVersion: number, key: string, body: Record<string, unknown> = {}) => {
      const response = await fetch(path, { method: "POST", headers: { Authorization: `Bearer ${token(role)}`, "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ expectedVersion, reason: `Acceptance retry ${key}`, ...body }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(`${response.status}: ${payload.error || JSON.stringify(payload)}`);
      return payload;
    };
    const initialResponse = await fetch("/api/operations/snapshot", { headers: { Authorization: `Bearer ${token("national-coordinator")}` } });
    const initial = await initialResponse.json();
    const report = initial.snapshot.countryReports.find((item: { id: string }) => item.id === "AMR-KEN-2026");
    const freezeA = await send("national-coordinator", "/api/country-reports/AMR-KEN-2026/snapshot", report.version, "E2E-AMR-FREEZE");
    const freezeB = await send("national-coordinator", "/api/country-reports/AMR-KEN-2026/snapshot", report.version, "E2E-AMR-FREEZE");
    const endorseA = await send("national-coordinator", "/api/country-reports/AMR-KEN-2026/endorse", freezeA.record.version, "E2E-AMR-ENDORSE");
    const endorseB = await send("national-coordinator", "/api/country-reports/AMR-KEN-2026/endorse", freezeA.record.version, "E2E-AMR-ENDORSE");
    const validateA = await send("cpmt", "/api/country-reports/AMR-KEN-2026/validate", endorseA.record.version, "E2E-AMR-VALIDATE");
    const validateB = await send("cpmt", "/api/country-reports/AMR-KEN-2026/validate", endorseA.record.version, "E2E-AMR-VALIDATE");
    const lockA = await send("cpmt", "/api/country-reports/AMR-KEN-2026/lock", validateA.record.version, "E2E-AMR-LOCK");
    const lockB = await send("cpmt", "/api/country-reports/AMR-KEN-2026/lock", validateA.record.version, "E2E-AMR-LOCK");
    const outputA = await send("cpmt", "/api/country-reports/AMR-KEN-2026/outputs", lockA.record.version, "E2E-AMR-OUTPUT", { idempotencyKey: "E2E-AMR-OUTPUT" });
    const outputB = await send("cpmt", "/api/country-reports/AMR-KEN-2026/outputs", lockA.record.version, "E2E-AMR-OUTPUT", { idempotencyKey: "E2E-AMR-OUTPUT" });
    return {
      initialVersion: report.version,
      versions: [freezeA.record.version, freezeB.record.version, endorseA.record.version, endorseB.record.version, validateA.record.version, validateB.record.version, lockA.record.version, lockB.record.version],
      snapshotIds: [freezeA.record.snapshot.id, freezeB.record.snapshot.id],
      outputIdsA: outputA.result.manifest.outputs.map((item: { id: string }) => item.id),
      outputIdsB: outputB.result.manifest.outputs.map((item: { id: string }) => item.id)
    };
  });
  expect(result.versions).toEqual([
    result.initialVersion + 1, result.initialVersion + 1,
    result.initialVersion + 2, result.initialVersion + 2,
    result.initialVersion + 3, result.initialVersion + 3,
    result.initialVersion + 4, result.initialVersion + 4
  ]);
  expect(new Set(result.snapshotIds).size).toBe(1);
  expect(result.outputIdsA).toEqual(result.outputIdsB);
  expect(result.outputIdsA).toHaveLength(4);
});

test("WF-024 exposes live diagnostics and canonical administration links without synthetic actions", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));
  await page.goto("/knowledge/studio?role=national-coordinator");
  await expect(page.locator(".service-status")).toContainText(/ready/i);
  await page.getByRole("radio", { name: "Projects" }).check();
  await page.getByRole("textbox", { name: "Ask a question" }).fill("Turkey biodiversity projects");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.locator(".message--assistant .message-content")).toContainText("temporary local retrieval service", { timeout: 30_000 });
  await expect(page.locator(".source-row").first()).toContainText("projects");

  await page.evaluate(() => localStorage.setItem("sgp-klp-preview-role", "platform-admin"));
  await page.goto("/platform-admin?role=platform-admin");
  await expect(page.locator(".admin-status")).toContainText("30,753");
  await expect(page.locator(".admin-dashboard-grid article")).toHaveCount(4);
  await page.goto("/platform-admin/data?role=platform-admin");
  await expect(page.getByRole("heading", { name: "Governed data administration" })).toBeVisible();
  await expect(page.locator(".admin-status")).toContainText("Open corrections");
  await expect(page.getByRole("link", { name: /Country programmes and documents/ })).toHaveAttribute("href", /\/workspace\/programmes\?role=platform-admin$/);
  await expect(page.getByRole("link", { name: /Organization quality and duplicates/ })).toHaveAttribute("href", /\/platform-admin\/data\/organizations\?role=platform-admin$/);
  await expect(page.locator(".admin-table")).toHaveCount(0);
  await page.goto("/platform-admin/access?role=platform-admin");
  await expect(page.getByRole("heading", { name: "Access boundary" })).toBeVisible();
  await expect(page.locator(".admin-status")).toContainText("Active appointments");
  await expect(page.locator(".admin-status")).toContainText("Temporary local sessions");
  await expect(page.getByRole("link", { name: /People and appointments/ })).toHaveAttribute("href", /\/workspace\/people\?role=platform-admin$/);
  await expect(page.getByText(/pending invitations/i)).toHaveCount(0);
  await page.goto("/platform-admin/operations?role=platform-admin");
  await expect(page.getByRole("heading", { name: "Service diagnostics" })).toBeVisible();
  await expect(page.locator(".admin-diagnostic-grid")).toContainText("Local database");
  await expect(page.locator(".admin-diagnostic-grid")).toContainText("Managed evidence storage");
  await expect(page.locator(".admin-diagnostic-grid")).toContainText("Prepared content");
  await expect(page.locator(".admin-diagnostic-grid")).toContainText("Local retrieval");
  await expect(page.locator(".admin-diagnostic-grid")).not.toContainText(/enterprise identity|incident|deployment|release job/i);
  const refreshed = page.waitForResponse((response) => response.url().includes("/api/admin/diagnostics") && response.status() === 200);
  await page.getByRole("button", { name: "Refresh diagnostics" }).click();
  await refreshed;
  await expect(page.getByRole("heading", { name: "Retained administrative audit" })).toBeVisible();
  await expect(page.locator(".admin-table")).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Configuration" })).toHaveCount(0);
});

test("WF-021 learning and privileged profile preferences use durable account-scoped backend records", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));
  let learningLoaded = page.waitForResponse((response) => response.url().includes("/api/learning/progress") && response.request().method() === "GET" && response.status() === 200);
  await page.goto("/workspace/learning?role=national-coordinator");
  const initialLearning = await learningLoaded;
  expect((await initialLearning.json()).record.catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);
  await expect(page.getByText(`Progress evidence · ${LEARNING_CATALOGUE_VERSION}`, { exact: true })).toBeVisible();
  const learningSaved = page.waitForResponse((response) => response.url().includes("/api/learning/progress") && response.request().method() === "PUT" && response.status() === 200);
  await page.getByRole("button", { name: /Mark lesson complete/ }).click();
  const savedLearning = await learningSaved;
  expect((await savedLearning.json()).record.catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);
  await expect(page.getByRole("button", { name: /Completed/ })).toBeVisible();
  learningLoaded = page.waitForResponse((response) => response.url().includes("/api/learning/progress") && response.request().method() === "GET" && response.status() === 200);
  await page.reload();
  const restoredLearning = await learningLoaded;
  expect((await restoredLearning.json()).record.catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);
  await expect(page.getByText(`Progress evidence · ${LEARNING_CATALOGUE_VERSION}`, { exact: true })).toBeVisible();
  await expect(page.locator(".learning-course-strip button.active")).toContainText("14% complete");

  await page.evaluate(() => localStorage.setItem("sgp-klp-preview-role", "platform-admin"));
  await page.goto("/workspace/profile?role=platform-admin");
  await page.getByLabel("Interface language").selectOption({ label: "Francais" });
  await page.getByLabel("Show platform service updates").uncheck();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Account preferences saved by the temporary backend.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Interface language")).toHaveValue("Francais");
  await expect(page.getByLabel("Show platform service updates")).not.toBeChecked();
});

test("WF-011 WF-017 WF-018 WF-019 creates governed master data through visible connected forms and survives reload", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));
  const openOperational = async (path: string) => {
    const hydrated = page.waitForResponse((response) => response.url().includes("/api/operations/snapshot") && response.request().method() === "GET");
    await page.goto(path);
    expect((await hydrated).status()).toBe(200);
  };
  const reloadOperational = async () => {
    const hydrated = page.waitForResponse((response) => response.url().includes("/api/operations/snapshot") && response.request().method() === "GET");
    await page.reload();
    expect((await hydrated).status()).toBe(200);
  };
  const waitForCreate = (collection: string) => page.waitForResponse((response) => (
    new URL(response.url()).pathname.endsWith(`/api/operations/${collection}`)
    && response.request().method() === "POST"
  ));

  const organizationName = "Connected Acceptance Coastal Trust";
  await openOperational("/workspace/organizations?role=national-coordinator");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const organizationForm = page.getByRole("form", { name: "Create organization" });
  await organizationForm.getByLabel("Legal name").fill("Connected Acceptance Coastal Trust Limited");
  await organizationForm.getByLabel("Display name").fill(organizationName);
  await organizationForm.getByLabel("Organization type").selectOption({ label: "CBO" });
  await organizationForm.getByLabel("Registration country").fill("KEN");
  await organizationForm.getByLabel("Registration ID").fill("E2E-KEN-ORG-2026");
  await organizationForm.getByLabel("General email").fill("connected.organization@example.invalid");
  await organizationForm.getByLabel("Registered address").fill("Connected acceptance office, Kilifi, Kenya");
  let persisted = waitForCreate("organizations");
  await organizationForm.getByRole("button", { name: "Create organization record" }).click();
  let response = await persisted;
  expect(response.status()).toBe(201);
  const organization = (await response.json()).record as { id: string; displayName: string; status: string };
  expect(organization).toMatchObject({ displayName: organizationName, status: "Prospect" });
  await expect(page).toHaveURL(new RegExp(`/workspace/organizations/${organization.id}\\?role=national-coordinator$`));
  await expect(page.getByRole("heading", { name: organizationName })).toBeVisible();
  await reloadOperational();
  await expect(page.getByRole("heading", { name: organizationName })).toBeVisible();

  const personName = "Connected Acceptance Steward";
  await openOperational("/workspace/people?role=national-coordinator");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const personForm = page.getByRole("form", { name: "Create person" });
  await personForm.getByLabel("Preferred name").fill(personName);
  await personForm.getByLabel("Official name").fill("Connected Acceptance Steward Official");
  await personForm.getByLabel("Email").fill("connected.steward@example.invalid");
  await personForm.getByLabel("Phone").fill("+254700000099");
  await personForm.getByLabel("Country code").fill("KEN");
  await personForm.getByLabel("Preferred language").fill("English");
  await personForm.getByLabel("Contact visibility").selectOption({ label: "Country programme" });
  await personForm.getByLabel("Primary organization").selectOption(organization.id);
  await personForm.getByLabel("Affiliation title").fill("Connected grant operations steward");
  persisted = waitForCreate("people");
  await personForm.getByRole("button", { name: "Create person record" }).click();
  response = await persisted;
  expect(response.status()).toBe(201);
  const person = (await response.json()).record as { id: string; preferredName: string; status: string };
  expect(person).toMatchObject({ preferredName: personName, status: "Active" });
  await expect(page).toHaveURL(new RegExp(`/workspace/people/${person.id}\\?role=national-coordinator$`));
  await expect(page.getByRole("heading", { name: personName })).toBeVisible();
  await reloadOperational();
  await page.getByRole("tab", { name: "Affiliations" }).click();
  await expect(page.getByRole("tabpanel")).toContainText(organizationName);
  await expect(page.getByRole("tabpanel")).toContainText("Connected grant operations steward");

  const committeeName = "Connected Acceptance Technical Committee";
  await openOperational("/workspace/committees?role=national-coordinator");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const committeeForm = page.getByRole("form", { name: "Create committee" });
  await committeeForm.getByLabel("Committee name").fill(committeeName);
  await committeeForm.getByLabel("Type").selectOption({ label: "TAG" });
  await committeeForm.getByLabel("Country programme").selectOption("PRG-KEN-OP8");
  await committeeForm.getByLabel("Minimum eligible voting members").fill("2");
  await committeeForm.getByLabel("Quorum rule version").fill("E2E-KEN-TAG-Q1");
  await committeeForm.getByLabel("Mandate").fill("Provide an independent connected acceptance review of technical grant evidence.");
  persisted = waitForCreate("committees");
  await committeeForm.getByRole("button", { name: "Create active committee" }).click();
  response = await persisted;
  expect(response.status()).toBe(201);
  const committee = (await response.json()).record as { id: string; name: string; status: string };
  expect(committee).toMatchObject({ name: committeeName, status: "Active" });
  await expect(page).toHaveURL(new RegExp(`/workspace/committees/${committee.id}\\?role=national-coordinator$`));
  await expect(page.getByRole("heading", { name: committeeName })).toBeVisible();
  await reloadOperational();
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Active");

  const programmeName = "Kenya Connected Acceptance";
  await openOperational("/workspace/programmes?role=national-coordinator");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const programmeForm = page.getByRole("form", { name: "Create country programme" });
  await programmeForm.getByLabel("Country code").fill("KEN");
  await programmeForm.getByLabel("Country name").fill(programmeName);
  await programmeForm.getByLabel("Region code").fill("AFR");
  await programmeForm.getByLabel("GEF phase").fill("OP9");
  await programmeForm.getByLabel("Operating modality").fill("Connected country programme acceptance");
  await programmeForm.getByLabel("Effective from").fill("2031-07-01");
  await programmeForm.getByLabel("Effective to").fill("2036-06-30");
  await programmeForm.getByLabel("Landscape rationale").fill("Test the complete visible creation and persistence boundary for the next non-overlapping country programme period.");
  await programmeForm.getByLabel("Prior-phase lessons (one per line)").fill("Preserve canonical handoffs\nVerify every governed create path after reload");
  persisted = waitForCreate("programmes");
  await programmeForm.getByRole("button", { name: "Create programme record" }).click();
  response = await persisted;
  expect(response.status()).toBe(201);
  const programme = (await response.json()).record as { id: string; countryName: string; gefPhase: string; status: string };
  expect(programme).toMatchObject({ countryName: programmeName, gefPhase: "OP9", status: "Preparing strategy" });
  await expect(page).toHaveURL(new RegExp(`/workspace/programmes/${programme.id}\\?role=national-coordinator$`));
  await expect(page.getByRole("heading", { name: `${programmeName} OP9 Country Programme` })).toBeVisible();
  await reloadOperational();
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Preparing strategy");

  await openOperational(`/workspace/people/${person.id}?role=national-coordinator`);
  await page.getByRole("tab", { name: "Appointments" }).click();
  const appointmentForm = page.locator("form").filter({ has: page.getByRole("heading", { name: "Create appointment for approval" }) });
  await appointmentForm.getByLabel("Role").selectOption({ label: "PA" });
  await appointmentForm.getByLabel("Programme").selectOption("PRG-KEN-OP8");
  await appointmentForm.getByLabel("Starts").fill("2026-08-23");
  await appointmentForm.getByLabel("Ends").fill("2027-06-30");
  await appointmentForm.getByLabel("Authority codes (comma-separated)").fill("application.prepare, master-data.manage");
  await appointmentForm.getByLabel("Appointing body").fill("UNDP Country Office connected acceptance");
  await appointmentForm.getByLabel("Governed appointment evidence").fill("DV-KEN-APT-004");
  persisted = waitForCreate("appointments");
  await appointmentForm.getByRole("button", { name: "Create pending appointment" }).click();
  response = await persisted;
  expect(response.status()).toBe(201);
  const appointment = (await response.json()).record as { id: string; status: string; approved: boolean; personId: string };
  expect(appointment).toMatchObject({ status: "Pending approval", approved: false, personId: person.id });
  await expect(page.getByText("Appointment created for independent approval.")).toBeVisible();
  let pendingAppointment = page.locator(".operations-timeline article").filter({ hasText: "UNDP Country Office connected acceptance" });
  await expect(pendingAppointment).toContainText("PA · Pending approval");
  await reloadOperational();
  await page.getByRole("tab", { name: "Appointments" }).click();
  pendingAppointment = page.locator(".operations-timeline article").filter({ hasText: "UNDP Country Office connected acceptance" });
  await expect(pendingAppointment).toContainText("DV-KEN-APT-004");

  await openOperational(`/workspace/people/${person.id}?role=platform-admin`);
  await page.getByRole("tab", { name: "Appointments" }).click();
  pendingAppointment = page.locator(".operations-timeline article").filter({ hasText: "UNDP Country Office connected acceptance" });
  await expect(pendingAppointment).toContainText("DV-KEN-APT-004");
  persisted = page.waitForResponse((candidate) => (
    new URL(candidate.url()).pathname.endsWith(`/api/operations/appointments/${appointment.id}/approve`)
    && candidate.request().method() === "POST"
  ));
  await pendingAppointment.getByRole("button", { name: "Approve authority" }).click();
  expect((await persisted).status()).toBe(200);
  await expect(page.getByText("Appointment approved.")).toBeVisible();
  await expect(pendingAppointment).toContainText("PA · Active");
  await reloadOperational();
  await page.getByRole("tab", { name: "Appointments" }).click();
  await expect(page.locator(".operations-timeline article").filter({ hasText: "UNDP Country Office connected acceptance" })).toContainText("PA · Active");

  await openOperational("/platform-admin/reporting-cycles?role=platform-admin");
  persisted = waitForCreate("reportingCycles");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  response = await persisted;
  expect(response.status()).toBe(201);
  const cycle = (await response.json()).record as { id: string; title: string; status: string; approvals: unknown[] };
  expect(cycle).toMatchObject({ status: "Draft", approvals: [] });
  await expect(page).toHaveURL(new RegExp(`/platform-admin/reporting-cycles/${cycle.id}\\?role=platform-admin$`));
  await expect(page.getByRole("heading", { name: cycle.title })).toBeVisible();
  await reloadOperational();
  await expect(page.getByRole("heading", { name: cycle.title })).toBeVisible();

  await page.getByRole("tab", { name: "Eligibility & validation" }).click();
  const cycleConfigurationForm = page.locator("form").filter({ has: page.getByRole("heading", { name: "Edit draft configuration" }) });
  await cycleConfigurationForm.getByLabel("Countries (ISO3, comma-separated)").fill("KEN");
  persisted = page.waitForResponse((candidate) => (
    new URL(candidate.url()).pathname.endsWith(`/api/operations/reportingCycles/${cycle.id}`)
    && candidate.request().method() === "PATCH"
  ));
  await cycleConfigurationForm.getByRole("button", { name: "Save draft configuration" }).click();
  expect((await persisted).status()).toBe(200);
  await expect(page.getByText("Draft configuration saved as a new version.")).toBeVisible();
  await page.getByRole("tab", { name: "Scope" }).click();
  const kenyaScope = page.getByRole("row").filter({ has: page.getByRole("cell", { name: "KEN", exact: true }) });
  await expect(kenyaScope).toContainText("Ready");
  await expect(page.getByRole("cell", { name: "GEO", exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: "Overview & status" }).click();

  for (const [approverId, reason] of [
    ["platform.approver.one", "First independent review confirmed scope, rules, dates and assignments."],
    ["platform.approver.two", "Second independent review confirmed the complete configuration package."]
  ] as const) {
    await page.getByLabel("Approver account ID").fill(approverId);
    await page.getByLabel("Approval basis").fill(reason);
    persisted = page.waitForResponse((candidate) => (
      new URL(candidate.url()).pathname.endsWith(`/api/operations/reportingCycles/${cycle.id}/approve-configuration`)
      && candidate.request().method() === "POST"
    ));
    await page.getByRole("button", { name: "Record approval" }).click();
    expect((await persisted).status()).toBe(200);
    await expect(page.getByText("Independent configuration approval recorded.")).toBeVisible();
  }
  await expect(page.getByText(/platform\.approver\.one/)).toBeVisible();
  await expect(page.getByText(/platform\.approver\.two/)).toBeVisible();
  persisted = page.waitForResponse((candidate) => new URL(candidate.url()).pathname.endsWith(`/api/operations/reportingCycles/${cycle.id}/transition`) && candidate.request().method() === "POST");
  await page.getByRole("button", { name: "Scheduled", exact: true }).click();
  expect((await persisted).status()).toBe(200);
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Scheduled");
  persisted = page.waitForResponse((candidate) => new URL(candidate.url()).pathname.endsWith(`/api/operations/reportingCycles/${cycle.id}/transition`) && candidate.request().method() === "POST");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  expect((await persisted).status()).toBe(200);
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Open");
  await reloadOperational();
  await expect(page.locator(".operations-record-badges .workflow-stage-badge")).toHaveText("Open");
  await expect(page.getByText(/platform\.approver\.one/)).toBeVisible();
  await expect(page.getByText(/platform\.approver\.two/)).toBeVisible();
});

test("CPMT reaches the transferred UNDP programme workflows without an administration portal", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "cpmt"));
  const hydrated = page.waitForResponse((response) => response.url().includes("/api/workspace/snapshot") && response.status() === 200);
  await page.goto("/workspace/agreements?role=cpmt");
  await hydrated;
  const navigation = page.getByRole("navigation", { name: "CPMT workspace sections" });
  await expect(navigation.getByRole("link", { name: "Agreements and Assurance" })).toBeVisible();
  await expect(navigation.getByRole("link", { name: "Finance and Reconciliation" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Kenya coastal MoA Agreement" })).toBeVisible();
});

test("WF-026 WF-027 WF-028 WF-029 WF-030 WF-031 completes the integrated operational GMS chain and parses its export", async ({ page }) => {
  test.setTimeout(240_000);
  const openGms = async (path: string, role: string, heading?: string) => {
    const hydrated = page.waitForResponse((response) => response.url().includes("/api/gms/snapshot") && response.request().method() === "GET" && response.status() === 200);
    await page.goto(`${path}?role=${role}`);
    await hydrated;
    if (heading) await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  };
  const waitForCreate = (collection: string) => page.waitForResponse((response) => {
    const path = new URL(response.url()).pathname;
    return path.endsWith(`/api/gms/${collection}`) && response.request().method() === "POST" && response.status() === 201;
  });
  const waitForUpdate = (collection: string) => page.waitForResponse((response) => {
    const path = new URL(response.url()).pathname;
    return path.includes(`/api/gms/${collection}/`) && !path.endsWith("/transition") && response.request().method() === "PATCH" && response.status() === 200;
  });
  const transition = async (target: string, reason: string, fields: Record<string, string> = {}) => {
    const action = page.locator(".gms-action-card");
    await action.getByLabel("Next state").selectOption(target);
    for (const [label, value] of Object.entries(fields)) await action.getByLabel(label).fill(value);
    await action.getByLabel("Reason").fill(reason);
    const persisted = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/transition") && response.request().method() === "POST");
    await action.getByRole("button", { name: "Apply governed transition" }).click();
    const response = await persisted;
    if (response.status() !== 200) throw new Error(`Transition to ${target} failed with ${response.status()}: ${await response.text()}`);
    await expect(page.locator(".gms-record-header .badge")).toHaveText(target);
    await expect(page.getByText("Workflow transition completed, persisted and audited.")).toBeVisible();
  };

  const allocationCode = "E2E-ALLOC-2026-Q4";
  await openGms("/workspace/allocations", "cpmt", "Allocations and Recodings");
  await page.getByRole("button", { name: "Create allocation" }).click();
  let editor = page.locator('[data-gms-editor="create:allocations"]');
  await editor.getByLabel("Record code").fill(allocationCode);
  await editor.getByLabel("Amount").fill("25000");
  await editor.getByLabel("Decision authority").fill("CPMT Q4 allocation minute with retained document-version evidence.");
  await editor.getByLabel("Preparer account ID").fill("allocation.preparer.browser");
  await expect(editor.getByRole("group", { name: "Authority evidence versions" }).getByRole("checkbox").first()).toBeChecked();
  await editor.getByLabel("Creation reason").fill("Create the browser-tested allocation decision and evidence chain.");
  let persisted = waitForCreate("allocationEvents");
  await editor.getByRole("button", { name: "Create allocation" }).click();
  await persisted;
  await expect(page.getByRole("heading", { name: allocationCode })).toBeVisible();
  await transition("PENDING_REVIEW", "Submit the evidenced allocation for independent review.");
  await transition("APPROVED", "Approve the independently prepared allocation after checking its authority evidence.");

  const importCode = "E2E-IMPORT-2026-Q4";
  await openGms("/workspace/imports", "cpmt", "Financial Imports and Source Health");
  await page.getByRole("button", { name: "Create import run" }).click();
  editor = page.locator('[data-gms-editor="create:imports"]');
  await editor.getByLabel("Record code").fill(importCode);
  await editor.getByLabel("Source preparer account ID").fill("finance.preparer.browser");
  await editor.getByLabel("Filters and parameters").fill("UNDP SGP Kenya OP8; posting dates through 2026-12-31");
  await editor.getByLabel("Signed source amount").fill("32000");
  await editor.getByLabel("Transaction ID").fill("VCH-E2E-001");
  await editor.getByLabel("Distribution line ID").fill("DIST-E2E-001");
  await editor.getByLabel("Signed amount").fill("32000");
  await editor.getByLabel("Project ID").fill("KEN-GRT-014");
  await editor.getByLabel("Row evidence").fill("DV-KEN-CPS-002");
  await editor.getByLabel("Creation reason").fill("Capture a checksum-bound source snapshot and its reconciled row control.");
  persisted = waitForCreate("importRuns");
  await editor.getByRole("button", { name: "Create import run" }).click();
  await persisted;
  await expect(page.getByRole("heading", { name: importCode })).toBeVisible();

  await page.getByRole("button", { name: "Edit structured record" }).click();
  editor = page.locator('[data-gms-editor="edit:imports"]');
  await expect(editor.getByLabel("Record code")).toBeDisabled();
  await expect(editor.getByLabel("Transaction ID")).toBeDisabled();
  await editor.getByLabel("Row evidence").fill("DV-KEN-CPS-002, browser-classification-review");
  await editor.getByLabel("Edit reason").fill("Add the retained classification-review evidence without altering immutable source identity.");
  persisted = waitForUpdate("importRuns");
  await editor.getByRole("button", { name: "Save governed edits" }).click();
  await persisted;
  await expect(page.getByText("Governed edits saved as a new record version with an audit event.")).toBeVisible();
  await expect(page.locator(".gms-record-header")).toContainText("Version 2");
  await transition("VALIDATING", "Run the active source-contract controls over the immutable snapshot.");
  await transition("READY", "Confirm row count, signed amount, identity and disposition controls reconcile.");
  await transition("APPLIED", "Apply the independently prepared and validated import atomically.");
  await transition("RECONCILED", "Reconcile the applied import for reporting and assessment use.");

  const planCode = "E2E-AWP-2027";
  await openGms("/workspace/budgets", "programme-assistant", "COB and Annual Work Plans");
  await page.getByRole("button", { name: "Create work plan" }).click();
  editor = page.locator('[data-gms-editor="create:budgets"]');
  const programmeSelect = editor.getByLabel("Country programme");
  await expect(programmeSelect.locator('option[value="PRG-KEN-OP8"]')).toHaveCount(1);
  await expect(programmeSelect).not.toContainText("GEO-OP8");
  await programmeSelect.selectOption("PRG-KEN-OP8");
  await expect(programmeSelect).toHaveValue("PRG-KEN-OP8");
  await editor.getByLabel("Record code").fill(planCode);
  await editor.getByLabel("Activity").fill("Community monitoring and learning visits");
  await editor.getByLabel("Cost category").fill("TRAVEL_ME");
  await editor.getByLabel("SGP amount").fill("18000");
  await editor.getByLabel("Co-financing amount").fill("5000");
  await editor.getByLabel("Prior approved").fill("15000");
  await editor.getByLabel("Actual amount").fill("14200");
  await editor.getByLabel("Explanation").fill("Expanded evidence and learning coverage for the controlled annual plan.");
  await editor.getByLabel("Creation reason").fill("Prepare the normalized 2027 annual work plan in the country assignment.");
  persisted = waitForCreate("annualWorkPlans");
  await editor.getByRole("button", { name: "Create work plan" }).click();
  await persisted;
  await expect(page.getByRole("heading", { name: planCode })).toBeVisible();
  await transition("SUBMITTED", "Submit the complete positive-value annual plan for CPMT review.");
  await openGms(new URL(page.url()).pathname, "cpmt");
  await transition("ELIGIBILITY_REVIEW", "Open the CPMT eligibility review against the reconciled country plan.");
  await transition("CPMT_CLEARED", "Record an independent eligibility decision and rationale.", {
    "Eligibility rationale": "Complete country plan, normalized lines and reconciled comparison totals support eligibility."
  });
  await transition("GM_APPROVED", "Record the required manager approval using accountable identity evidence.", {
    "GM approver account ID": "gm.manager.browser"
  });
  await transition("LOCKED", "Lock the fully cleared and manager-approved annual work plan.");

  const qaCode = "E2E-QA-2026";
  await openGms("/workspace/qa", "national-coordinator", "QA Issue Lifecycle");
  await page.getByRole("button", { name: "Create QA issue" }).click();
  editor = page.locator('[data-gms-editor="create:qa"]');
  await editor.getByLabel("Country programme").selectOption("PRG-KEN-OP8");
  await editor.getByLabel("Record code").fill(qaCode);
  await editor.getByLabel("Affected record type").fill("country_programme");
  await editor.getByLabel("Affected record ID").fill("PRG-KEN-OP8");
  await editor.getByLabel("Evidence summary").fill("Browser-submitted structured evidence identifies a rule-versioned source-control issue.");
  await editor.getByLabel("Creation reason").fill("Open a governed quality issue against an existing country programme record.");
  persisted = waitForCreate("qaIssues");
  await editor.getByRole("button", { name: "Create QA issue" }).click();
  await persisted;
  await expect(page.getByRole("heading", { name: qaCode })).toBeVisible();
  await transition("ASSIGNED", "Assign the evidence review to a named data steward.", { Assignee: "finance.data.steward.browser" });
  await transition("IN_PROGRESS", "Start review of the rule-versioned evidence and affected record.");
  await transition("RESOLUTION_PROPOSED", "Propose a documented resolution for independent closure.", {
    "Resolution note": "The stable transaction linkage and governed source evidence were independently verified."
  });
  await openGms(new URL(page.url()).pathname, "cpmt");
  await transition("CLOSED", "Close the issue after CPMT verification of the retained resolution evidence.");

  const transitionCode = "E2E-TRANSITION-2026";
  await openGms("/workspace/transitions", "cpmt", "Transition Assessments");
  await page.getByRole("button", { name: "Create assessment" }).click();
  editor = page.locator('[data-gms-editor="create:transitions"]');
  await editor.getByLabel("Record code").fill(transitionCode);
  await editor.getByLabel("Source freshness checked against the current contract").check();
  const values = editor.getByLabel("Value");
  const scores = editor.getByLabel("Score (0–3)");
  for (const [index, value] of ["0.82", "0.69", "46", "2028-12-31"].entries()) await values.nth(index).fill(value);
  for (const [index, score] of ["3", "2", "2", "2"].entries()) await scores.nth(index).fill(score);
  for (const source of await editor.getByLabel("Source snapshot").all()) await source.selectOption({ label: `${importCode} · RECONCILED` });
  await editor.getByLabel("Creation reason").fill("Create a complete freshness-confirmed transition assessment from the reconciled browser source.");
  persisted = waitForCreate("transitionAssessments");
  await editor.getByRole("button", { name: "Create assessment" }).click();
  await persisted;
  await expect(page.getByRole("heading", { name: transitionCode })).toBeVisible();
  await transition("CALCULATED", "Calculate the controlled readiness recommendation from all four sourced components.");
  await transition("REGIONAL_REVIEW", "Record independent regional review identity.", {
    "Regional reviewer account ID": "regional.reviewer.browser"
  });
  await transition("CPMT_REVIEW", "Record independent CPMT review and its evidence note.", {
    "CPMT reviewer account ID": "cpmt.reviewer.browser",
    "Regional review note": "Inputs, rule set and source freshness were independently reviewed."
  });
  await transition("FINAL_DECISION", "Record the accountable human decision and effective date.", {
    "Decision maker account ID": "transition.decision.browser",
    "Final decision": "High transition readiness",
    "Effective date": "2026-10-01"
  });
  await transition("PUBLISHED", "Publish the approved decision through an independent accountable identity.", {
    "Publication account ID": "transition.publisher.browser"
  });

  const reportCode = "E2E-REPORT-2026-Q4";
  await openGms("/workspace/reporting", "cpmt", "Official Reporting and Projections");
  await page.getByRole("button", { name: "Create reporting period" }).click();
  editor = page.locator('[data-gms-editor="create:reporting"]');
  await editor.getByLabel("Record code").fill(reportCode);
  await editor.getByLabel("Reporting period title").fill("2026 Q4 browser-governed official reporting period");
  await editor.getByLabel("Period start").fill("2026-10-01");
  await editor.getByLabel("Period end").fill("2026-12-31");
  await expect(editor.getByRole("checkbox", { name: new RegExp(`${importCode}.*RECONCILED`) })).toBeChecked();
  const amrManifestChoice = editor.getByRole("group", { name: "Locked AMR output manifests" });
  const lockedAmr = amrManifestChoice.getByRole("checkbox", { name: /KEN-AMR-2026.*4 checksummed outputs/ });
  await expect(lockedAmr).toBeChecked();
  await lockedAmr.uncheck();
  await editor.getByLabel("Reconciliation sign-off recorded").check();
  await editor.getByLabel("Reconciliation sign-off account ID").fill("finance.reconciler.browser");
  await editor.getByLabel("Publication and projection approval recorded").check();
  await editor.getByLabel("Publication approval account ID").fill("programme.approver.browser");
  await editor.getByLabel("Creation reason").fill("Create the official period with reconciled source lineage and two accountable sign-offs.");
  persisted = waitForCreate("reportingPeriods");
  await editor.getByRole("button", { name: "Create reporting period" }).click();
  await persisted;
  await expect(page.getByRole("heading", { name: reportCode })).toBeVisible();
  const lineage = page.locator('[data-reporting-source-lineage="WF-008→WF-031"]');
  await expect(lineage).toContainText("Country-report coverage is not ready");
  await expect(lineage).toContainText("At least one locked, checksummed country AMR output manifest is required");

  const blockedAction = page.locator(".gms-action-card");
  await blockedAction.getByLabel("Next state").selectOption("READY_FOR_SIGN_OFF");
  await blockedAction.getByLabel("Reason").fill("Attempt sign-off without the required locked country AMR output manifest.");
  let blocked = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/transition") && response.request().method() === "POST");
  await blockedAction.getByRole("button", { name: "Apply governed transition" }).click();
  expect((await blocked).status()).toBe(422);
  await expect(page.getByText(/locked country AMR output manifests.*required for sign-off/i)).toBeVisible();
  await expect(page.locator(".gms-record-header .badge")).toHaveText("WORKING");

  await page.getByRole("button", { name: "Edit structured record" }).click();
  editor = page.locator('[data-gms-editor="edit:reporting"]');
  const lockedAmrEdit = editor.getByRole("group", { name: "Locked AMR output manifests" }).getByRole("checkbox", { name: /KEN-AMR-2026.*4 checksummed outputs/ });
  await lockedAmrEdit.check();
  await editor.getByLabel("Edit reason").fill("Bind the locked WF-008 AMR snapshot and its complete checksummed output manifest.");
  persisted = waitForUpdate("reportingPeriods");
  await editor.getByRole("button", { name: "Save governed edits" }).click();
  await persisted;
  await expect(lineage).toContainText("Country-report lineage is complete");
  await expect(lineage).toContainText("KEN-AMR-2026");
  await expect(lineage).toContainText("DOCX");
  await expect(lineage).toContainText("XLSX");
  await expect(lineage).toContainText("PDF");
  await expect(lineage).toContainText("JSON");
  await transition("READY_FOR_SIGN_OFF", "Confirm reconciled sources, rule versions, sign-offs and clear blockers.");
  await transition("PUBLISHED", "Publish the independently approved official period with immutable lineage.");

  await page.getByRole("link", { name: "Back to Official Reporting and Projections" }).click();
  await page.getByLabel("Search Official Reporting and Projections").fill(reportCode);
  await page.getByLabel("Filter by state").selectOption("PUBLISHED");
  await expect(page.getByRole("link", { name: new RegExp(reportCode) })).toBeVisible();
  const downloadStarted = page.waitForEvent("download");
  const exported = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith("/api/gms/reportingPeriods/export") && response.request().method() === "GET" && response.status() === 200);
  await page.getByRole("button", { name: "Export applied view" }).click();
  const [download] = await Promise.all([downloadStarted, exported]);
  expect(download.suggestedFilename()).toContain("sgp-reportingPeriods");
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const manifest = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(manifest).toMatchObject({
    schemaVersion: "sgp-gms-export-v2",
    collection: "reportingPeriods",
    recordCount: 1,
    filters: { q: reportCode, status: "PUBLISHED" },
    reportingSourceLineage: {
      schemaVersion: "sgp-reporting-source-lineage-v1",
      workflowHandoff: "WF-008→WF-031",
      reconciledImportRunIds: [expect.any(String)],
      lockedCountryReportManifests: [expect.objectContaining({ countryReportId: "AMR-KEN-2026", snapshotChecksum: expect.any(String), outputs: expect.arrayContaining([expect.objectContaining({ format: "json", checksum: expect.stringMatching(/^sha256:/) })]) })]
    },
    records: [{
      code: reportCode, status: "PUBLISHED", reconciliationSignOffBy: "finance.reconciler.browser", publicationApprovalBy: "programme.approver.browser", publishedBy: "demo-cpmt",
      countryReportSources: [expect.objectContaining({ countryReportId: "AMR-KEN-2026", outputs: expect.arrayContaining([expect.objectContaining({ format: "pdf" })]) })]
    }]
  });
});

test("WF-007 indicator audit exposes and exports only the active country assignment", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));
  const scopedAudit = page.waitForResponse((response) => (
    new URL(response.url()).pathname === "/api/workspace/indicator-audit"
    && response.request().method() === "GET"
    && response.status() === 200
  ));
  await page.goto("/workspace/results/audit?role=national-coordinator");
  await scopedAudit;
  await expect(page.getByRole("heading", { name: "Indicator reporting completeness" })).toBeVisible();
  await expect(page.getByText("Assignment-scoped audit", { exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Country" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Region" })).toHaveCount(0);
  await expect(page.locator(".indicator-audit-table-wrap tbody tr")).toHaveCount(1);
  await expect(page.locator(".indicator-audit-table-wrap tbody tr")).toContainText("KENYA");
  await expect(page.locator('a[href*="indicator-completeness.json"]')).toHaveCount(0);

  const downloadStarted = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download snapshot" }).click();
  const download = await downloadStarted;
  const stream = await download.createReadStream();
  expect(stream).not.toBeNull();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const audit = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(audit.breakdowns.country.map((row: { country: string }) => row.country)).toEqual(["KENYA"]);
  expect(audit.breakdowns.region).toEqual([]);
  expect(audit.breakdowns.phase).toEqual([]);
  expect(audit.breakdowns.focal_area).toEqual([]);
  expect(audit.topIssues).toEqual([]);
});
