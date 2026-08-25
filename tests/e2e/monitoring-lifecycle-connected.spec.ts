import { expect, test, type Page } from "@playwright/test";

async function openWorkspace(page: Page, path: string) {
  const workflowSnapshot = page.waitForResponse((response) => (
    new URL(response.url()).pathname === "/api/workspace/snapshot"
    && response.request().method() === "GET"
    && response.status() === 200
  ));
  const operationsSnapshot = page.waitForResponse((response) => (
    new URL(response.url()).pathname === "/api/operations/snapshot"
    && response.request().method() === "GET"
    && response.status() === 200
  ));
  await page.goto(path);
  await Promise.all([workflowSnapshot, operationsSnapshot]);
}

function waitForPost(page: Page, suffix: string) {
  return page.waitForResponse((response) => (
    new URL(response.url()).pathname.endsWith(suffix)
    && response.request().method() === "POST"
  ));
}

function waitForPatch(page: Page, recordId: string) {
  return page.waitForResponse((response) => (
    new URL(response.url()).pathname === `/api/workflows/${recordId}`
    && response.request().method() === "PATCH"
  ));
}

test("WF-006 WF-025 visibly plans, attests, follows up and independently closes one monitoring visit", async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));

  // The National Coordinator opens the grant's delivery record and creates the
  // monitoring visit from its canonical Monitoring tab.
  await openWorkspace(page, "/workspace/grants/KEN-GRT-014?role=national-coordinator&tab=monitoring");
  await expect(page.getByRole("tab", { name: "Monitoring" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: /KEN-MON-014/ })).toBeVisible();
  const createMonitoring = waitForPost(page, "/api/workflows");
  await page.getByRole("button", { name: "Create monitoring record" }).click();
  expect((await createMonitoring).status()).toBe(201);
  await expect(page).toHaveURL(/\/workspace\/monitoring\/MON-[A-Z0-9]+\?role=national-coordinator/);
  const monitoringId = new URL(page.url()).pathname.split("/").at(-1)!;

  await expect(page.locator(`[data-record-id="${monitoringId}"]`)).toBeVisible();
  await expect(page.getByLabel("Linked grant", { exact: false })).toHaveValue("KEN-GRT-014");
  await page.getByLabel("Record title").fill("Connected coastal monitoring visit");
  await page.getByLabel("Queue summary").fill("A governed field visit assigned to the effective TAG reviewer and closed by an independent country authority.");
  await page.getByLabel("Visit date", { exact: false }).fill("2026-09-12");
  await page.getByLabel("Monitoring plan version", { exact: false }).fill("KEN-MON-PLAN-2026-V2");
  await page.getByLabel("Assigned reviewer appointment", { exact: false }).selectOption("APT-KEN-TAG-004");
  const saveAssignment = waitForPatch(page, monitoringId);
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await saveAssignment).status()).toBe(200);
  await expect(page.getByText("Changes saved.")).toBeVisible();

  // The assignment, not a seeded record allow-list, gives the TAG reviewer
  // access. The reviewer supplies the governed source evidence and attests it.
  await openWorkspace(page, `/workspace/monitoring/${monitoringId}?role=reviewer`);
  await expect(page.locator(`[data-record-id="${monitoringId}"]`)).toBeVisible();
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Planned");
  await page.getByLabel("Participants and roles", { exact: false }).fill("Joseph Njoroge · assigned TAG reviewer; Amina Mwangi · National Coordinator; two consented community representatives.");
  await page.getByLabel("Consent status", { exact: false }).selectOption("Cleared");
  await page.getByLabel("Observations", { exact: false }).fill("The visit confirmed active restoration plots, locally maintained monitoring logs and consent-cleared community participation.");
  await page.getByLabel("Governed evidence version IDs", { exact: false }).fill("DV-KEN-D20-001");
  await page.getByLabel("Visit attestation appointment", { exact: false }).selectOption("APT-KEN-TAG-004");
  await page.getByLabel("Visit attestation date", { exact: false }).fill("2026-09-12");
  await page.getByLabel("Source evidence attached", { exact: false }).check();

  // Saving first makes the exact D20 version part of the reviewer's live
  // purpose-bound evidence projection. Reloading proves it persisted and lets
  // the visible gate resolve the governed checksum/source record.
  const saveEvidence = waitForPatch(page, monitoringId);
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await saveEvidence).status()).toBe(200);
  await openWorkspace(page, `/workspace/monitoring/${monitoringId}?role=reviewer`);
  await expect(page.getByLabel("Governed evidence version IDs", { exact: false })).toHaveValue("DV-KEN-D20-001");
  await expect(page.getByRole("button", { name: "Attest monitoring evidence" })).toBeEnabled();
  let transition = waitForPost(page, `/api/workflows/${monitoringId}/advance`);
  await page.getByRole("button", { name: "Attest monitoring evidence" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Evidence captured");
  await expect(page.getByLabel("Observations", { exact: false })).toBeDisabled();
  await expect(page.locator(".grant-delivery-version")).toContainText("Evidence captured source version");

  // Follow-up is a distinct reviewer-owned step. The attested visit facts stay
  // immutable while findings and required action are added.
  await page.getByLabel("Findings", { exact: false }).fill("One monitoring-log gap requires a dated monthly reconciliation by the delivery team.");
  await page.getByLabel("Community feedback", { exact: false }).fill("Community representatives requested a short feedback session after each monthly monitoring reconciliation.");
  await page.getByLabel("Required follow-up", { exact: false }).fill("Submit the reconciled monitoring log and record the community feedback session by 30 September 2026.");
  transition = waitForPost(page, `/api/workflows/${monitoringId}/advance`);
  await page.getByRole("button", { name: "Assign required follow-up" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Follow-up assigned");

  // A different appointment now supplies the exact closure evidence and closes
  // the visit. This prevents the TAG attestor from verifying their own work.
  await openWorkspace(page, `/workspace/monitoring/${monitoringId}?role=national-coordinator`);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Follow-up assigned");
  await expect(page.getByLabel("Observations", { exact: false })).toBeDisabled();
  await page.getByLabel("Closure evidence version", { exact: false }).fill("DV-KEN-D20-001");
  await page.getByLabel("Closure verifier appointment", { exact: false }).selectOption("APT-KEN-NC-001");
  await expect(page.getByRole("button", { name: "Close monitoring record" })).toBeEnabled();
  transition = waitForPost(page, `/api/workflows/${monitoringId}/advance`);
  await page.getByRole("button", { name: "Close monitoring record" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Closed");
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");

  // Reload the terminal record, then return to the grant to prove both the
  // closure facts and the canonical inverse relationship survived round trips.
  await openWorkspace(page, `/workspace/monitoring/${monitoringId}?role=national-coordinator`);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Closed");
  await expect(page.getByLabel("Closure evidence version", { exact: false })).toHaveValue("DV-KEN-D20-001");
  await expect(page.getByLabel("Closure verifier appointment", { exact: false })).toHaveValue("APT-KEN-NC-001");
  await expect(page.getByLabel("Visit attestation appointment", { exact: false })).toHaveValue("APT-KEN-TAG-004");

  await openWorkspace(page, "/workspace/grants/KEN-GRT-014?role=national-coordinator&tab=monitoring");
  const inverseLink = page.getByRole("link", { name: new RegExp(monitoringId) });
  await expect(inverseLink).toBeVisible();
  await expect(inverseLink).toContainText("Connected coastal monitoring visit");
  await expect(inverseLink).toContainText("Closed");
  await expect(page.getByText("2 linked monitoring records")).toBeVisible();
});
