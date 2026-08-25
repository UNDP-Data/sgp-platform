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
  await expect(page.locator('[data-workflow-data-state="loading"]')).toHaveCount(0, { timeout: 10_000 });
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

function frozenVersionFrom(text: string, recordId: string) {
  const versionId = text.match(new RegExp(`${recordId}-V\\d+`))?.[0];
  const checksum = text.match(/fnv1a:[a-f0-9]+/)?.[0];
  expect(versionId).toBeTruthy();
  expect(checksum).toBeTruthy();
  return { versionId: versionId!, checksum: checksum! };
}

test("WF-004 WF-013 WF-025 GPD-011 GPD-012 creates, assures and activates one grant through the visible governed lifecycle", async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => localStorage.setItem("sgp-klp-preview-role", "national-coordinator"));

  // Produce a controlled application version through the application UI.
  await openWorkspace(page, "/workspace/proposals/KEN-PRP-014?role=national-coordinator&section=review");
  await expect(page.getByRole("tab", { name: /Reviews and decisions/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Submit application for review" })).toBeEnabled();
  await page.getByRole("button", { name: "Submit application for review" }).click();
  const submitApplication = waitForPost(page, "/api/workflows/KEN-PRP-014/advance");
  await page.getByRole("button", { name: "Confirm submission" }).click();
  expect((await submitApplication).status()).toBe(200);
  await expect(page.getByText("Application submitted for review and a controlled version was preserved.")).toBeVisible();
  await page.getByRole("tab", { name: "History" }).click();
  const applicationVersion = frozenVersionFrom(
    (await page.locator(".grant-review-sections article small").first().textContent()) || "",
    "KEN-PRP-014"
  );

  // Create and assign a new review at runtime, then let the independently
  // appointed reviewer record their own conflict declaration and lock it.
  await openWorkspace(page, "/workspace/reviews?role=national-coordinator");
  const createReview = waitForPost(page, "/api/workflows");
  await page.getByRole("button", { name: "New application review" }).click();
  expect((await createReview).status()).toBe(201);
  await expect(page).toHaveURL(/\/workspace\/reviews\/REV-[A-Z0-9]+/);
  const reviewId = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByLabel("Record title").fill("Runtime independent application review");
  await page.getByLabel("Queue summary").fill("Newly assigned TAG review against the exact controlled application version.");
  await page.getByLabel("Reviewer person").selectOption("PER-KEN-004");
  await page.getByLabel("Reviewer appointment").selectOption("APT-KEN-TAG-004");
  await page.getByLabel("Criteria / rule version").fill("KEN-OP8-REVIEW-1");
  await page.getByLabel("Assigned application").selectOption("KEN-PRP-014");
  await page.getByLabel("Assigned frozen application version").selectOption(applicationVersion.versionId);
  await page.getByLabel("Review due date").fill("2026-08-28");
  await page.getByLabel("Review type").selectOption("Combined");
  const saveReviewAssignment = waitForPatch(page, reviewId);
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await saveReviewAssignment).status()).toBe(200);
  await expect(page.getByText("Changes saved.")).toBeVisible();

  await openWorkspace(page, `/workspace/reviews/${reviewId}?role=reviewer`);
  await page.getByRole("combobox", { name: /^Conflict declaration \*/ }).selectOption("No conflict");
  await page.getByLabel("Declaration reason").fill("No conflict identified for this exact independent review assignment.");
  const createReviewDeclaration = waitForPost(page, "/api/operations/conflictDeclarations");
  await page.getByRole("button", { name: "Record review conflict declaration" }).click();
  expect((await createReviewDeclaration).status()).toBe(201);
  await expect(page.locator("[data-review-conflict-declaration]")).toContainText("Declaration recorded");
  let transition = waitForPost(page, `/api/workflows/${reviewId}/advance`);
  await page.getByRole("button", { name: "Confirm conflict declaration" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Conflict cleared");
  await page.getByLabel("Criteria score").fill("88");
  await page.getByLabel("Evidence assessment").fill("The frozen application and governed evidence support an approval recommendation with safeguards conditions.");
  transition = waitForPost(page, `/api/workflows/${reviewId}/advance`);
  await page.getByRole("button", { name: "Complete evidence assessment" }).click();
  expect((await transition).status()).toBe(200);
  await page.getByRole("combobox", { name: /^Recommendation/ }).selectOption("Recommend with conditions");
  transition = waitForPost(page, `/api/workflows/${reviewId}/advance`);
  await page.getByRole("button", { name: "Lock review recommendation" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");
  const reviewVersion = frozenVersionFrom(
    (await page.locator(".grant-delivery-version small").last().textContent()) || "",
    reviewId
  );

  // Create a distinct decision so the visible conversion creates a new grant rather than replaying a seeded one.
  await openWorkspace(page, "/workspace/decisions?role=national-coordinator");
  const createDecision = waitForPost(page, "/api/workflows");
  await page.getByRole("button", { name: "New decision package" }).click();
  expect((await createDecision).status()).toBe(201);
  await expect(page).toHaveURL(/\/workspace\/decisions\/DEC-[A-Z0-9]+/);
  const decisionId = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByLabel("Record title").fill("Connected governed grant decision");
  await page.getByLabel("Queue summary").fill("Visible-control acceptance decision for one provenance-linked grant.");
  await page.getByLabel("Decision committee").selectOption("COM-KEN-NSC");
  await page.getByLabel("Meeting date").fill(new Date().toISOString().slice(0, 10));
  await page.getByLabel("Agenda item").fill("Connected acceptance · community biodiversity corridors");
  await page.getByLabel("Application record").selectOption("KEN-PRP-014");
  await page.getByRole("combobox", { name: "Frozen application version *" }).selectOption(applicationVersion.versionId);
  await page.getByRole("textbox", { name: /^Frozen application version checksum/ }).fill(applicationVersion.checksum);
  await page.getByLabel("Locked review evidence versions").fill(reviewVersion.versionId);
  transition = waitForPost(page, `/api/workflows/${decisionId}/advance`);
  await page.getByRole("button", { name: "Send frozen pack to NSC" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Conflicts recorded");

  // Record every decision-specific declaration through the committee form.
  await openWorkspace(page, `/workspace/committees/COM-KEN-NSC?role=national-coordinator&tab=quorum&decision=${decisionId}`);
  await expect(page.getByLabel("Scoped decision record")).toHaveValue(decisionId);
  const declarationForm = page.getByRole("form", { name: "Record conflict declaration" });
  const members = [
    { personId: "PER-KEN-001", name: "Amina Mwangi", evidence: "DV-KEN-APT-001", declaration: "No conflict" },
    { personId: "PER-KEN-004", name: "Joseph Njoroge", evidence: "DV-KEN-APT-003", declaration: "No conflict" },
    { personId: "PER-KEN-005", name: "Mary Wambui", evidence: "DV-KEN-APT-005", declaration: "No conflict" },
    { personId: "PER-KEN-006", name: "Peter Kilonzo", evidence: "DV-KEN-APT-006", declaration: "Recused" }
  ];
  const declarationIds: string[] = [];
  for (const member of members) {
    await declarationForm.getByLabel("Member").selectOption(member.personId);
    await declarationForm.getByRole("combobox", { name: "Declaration", exact: true }).selectOption(member.declaration);
    await declarationForm.getByLabel("Reason").fill(member.declaration === "Recused"
      ? "Decision-specific affiliation declared; member is recused from this agenda item."
      : "No decision-specific conflict declared for this agenda item.");
    await declarationForm.getByLabel("Governed declaration evidence").selectOption(member.evidence);
    const createDeclaration = waitForPost(page, "/api/operations/conflictDeclarations");
    await declarationForm.getByRole("button", { name: "Record declaration" }).click();
    expect((await createDeclaration).status()).toBe(201);
    const memberCard = page.locator(".operations-roster article").filter({ hasText: member.name });
    await expect(memberCard).toContainText("CFD-");
    const id = ((await memberCard.locator("small").textContent()) || "").match(/CFD-[A-Z0-9-]+/)?.[0];
    expect(id).toBeTruthy();
    declarationIds.push(id!);
  }

  // The eligible NSC actor records the outcome, then attests the saved package separately.
  await openWorkspace(page, `/workspace/decisions/${decisionId}?role=nsc`);
  await page.getByLabel("Effective eligible membership IDs").fill("MEM-KEN-001, MEM-KEN-003, MEM-KEN-004");
  await page.getByLabel("Conflict declaration IDs").fill(declarationIds.join(", "));
  await page.getByLabel("Quorum confirmed").check();
  await page.getByLabel("Conflict and recusal record").fill("Four effective voting members declared; PER-KEN-006 was recused and three eligible members satisfied frozen rule KEN-NSC-Q1.");
  await expect(page.getByLabel("Effective eligible membership IDs")).toHaveValue("MEM-KEN-001, MEM-KEN-003, MEM-KEN-004");
  await expect(page.getByLabel("Conflict declaration IDs")).toHaveValue(declarationIds.join(", "));
  transition = waitForPost(page, `/api/workflows/${decisionId}/advance`);
  await page.getByRole("button", { name: "Record NSC decision" }).click();
  expect((await transition).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("NSC decision");
  await page.getByLabel("Formal outcome").selectOption("Approved with conditions");
  await page.getByLabel("Conditions and decision notes").fill("Retain the safeguards condition in agreement preparation.");
  await page.getByLabel("D16 minutes document version").selectOption("DV-KEN-D16-001");
  const saveOutcome = waitForPatch(page, decisionId);
  await page.getByRole("button", { name: "Save changes" }).click();
  expect((await saveOutcome).status()).toBe(200);
  const attestationStatement = "I attest that the saved package faithfully records the authorized NSC outcome and frozen quorum evidence.";
  const attestationInput = page.getByLabel("Attestation statement");
  await expect(async () => {
    await attestationInput.fill(attestationStatement);
    await page.waitForTimeout(150);
    await expect(attestationInput).toHaveValue(attestationStatement);
  }).toPass({ timeout: 5_000 });
  await expect(page.getByRole("button", { name: "Attest and freeze outcome" })).toBeEnabled();
  const attestDecision = waitForPost(page, `/api/workflows/${decisionId}/attest`);
  await page.getByRole("button", { name: "Attest and freeze outcome" }).click();
  expect((await attestDecision).status()).toBe(200);
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");

  // The National Coordinator converts that attested decision and the backend retains it after reload.
  await openWorkspace(page, `/workspace/decisions/${decisionId}?role=national-coordinator`);
  await expect(page.getByRole("button", { name: "Create grant from decision" })).toBeVisible();
  const convertDecision = waitForPost(page, `/api/workflows/${decisionId}/convert-to-grant`);
  await page.getByRole("button", { name: "Create grant from decision" }).click();
  expect((await convertDecision).status()).toBe(200);
  await expect(page).toHaveURL(/\/workspace\/grants\/GRT-[A-Z0-9]+/);
  const grantId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.locator(`[data-record-id="${grantId}"]`)).toBeVisible();
  await expect(page.locator(".operations-definition-list")).toContainText(decisionId);

  await openWorkspace(page, `/workspace/grants/${grantId}?role=national-coordinator`);
  await expect(page.locator(`[data-record-id="${grantId}"]`)).toBeVisible();
  await expect(page.locator(".operations-definition-list")).toContainText(decisionId);
  await expect(page.locator(".operations-card-grid")).toContainText("authorizing decision");
  await expect(page.locator(".operations-card-grid")).toContainText(decisionId);

  // The NC establishes the delivery baseline through canonical selectors before
  // opening agreement preparation. This proves the converted grant is usable,
  // not merely present in the queue.
  await page.getByRole("tab", { name: "Parties" }).click();
  await page.getByRole("button", { name: "Add party" }).click();
  let tabPanel = page.getByRole("tabpanel");
  await tabPanel.getByLabel("Organization").selectOption("ORG-KEN-001");
  await tabPanel.getByLabel("Person").selectOption("PER-KEN-003");
  await tabPanel.getByLabel("Role").fill("Grantee");
  await tabPanel.getByLabel("Authority evidence").selectOption("DV-KEN-REG-001");
  await tabPanel.getByLabel("Verification").selectOption("Verified");

  await page.getByRole("tab", { name: "Workplan" }).click();
  await page.getByRole("button", { name: "Add workplan activity" }).click();
  tabPanel = page.getByRole("tabpanel");
  await tabPanel.getByLabel("Version").fill("1");
  await tabPanel.getByLabel("Effective").fill("2026-08-23");
  await tabPanel.getByRole("textbox", { name: "Activity", exact: true }).fill("Deliver the approved community biodiversity corridor workplan.");
  await tabPanel.getByLabel("Responsible party").selectOption("ORG-KEN-001");
  await tabPanel.getByLabel("Due").fill("2027-06-30");
  await tabPanel.getByLabel("Status").selectOption("Ready");
  await tabPanel.getByLabel("Milestone").fill("Signed agreement and mobilization complete.");
  await tabPanel.getByLabel("Revision reason").fill("Initial approved application baseline.");
  await tabPanel.getByLabel("Approval appointment").selectOption("APT-KEN-NC-001");

  await page.getByRole("tab", { name: "Tranches" }).click();
  await page.getByRole("button", { name: "Add tranche" }).click();
  tabPanel = page.getByRole("tabpanel");
  await tabPanel.getByRole("textbox", { name: "Tranche", exact: true }).fill("Approved grant tranche");
  await tabPanel.getByLabel("Planned").fill("48000");
  await tabPanel.getByLabel("Actual").fill("0");
  await tabPanel.getByLabel("Currency").fill("USD");
  await tabPanel.getByLabel("Due").fill("2026-09-30");
  await tabPanel.getByLabel("Status").selectOption("Planned");
  await tabPanel.getByLabel("Release condition").fill("CPMT assurance activated and agreement fully signed.");
  await tabPanel.getByLabel("Verification").selectOption("Pending");
  const saveDeliveryBaseline = waitForPatch(page, grantId);
  await page.getByRole("button", { name: "Save version" }).click();
  expect((await saveDeliveryBaseline).status()).toBe(200);

  await page.getByLabel("Permitted state transition").selectOption("Agreement preparation");
  await page.getByLabel("Required transition reason").fill("Delivery baseline reconciled; open the controlled agreement package.");
  const openAgreementPreparation = waitForPost(page, `/api/workflows/${grantId}/transition`);
  await page.getByRole("button", { name: "Move to Agreement preparation" }).click();
  expect((await openAgreementPreparation).status()).toBe(200);

  // Upload an immutable, grant-linked D17 version through the visible document
  // panel so assurance cannot reuse an unrelated grant's seeded agreement.
  await page.getByRole("tab", { name: "Documents" }).click();
  const documentPanel = page.locator(".linked-documents-panel");
  await documentPanel.getByLabel("Document record").selectOption("DOC-KEN-D17-001");
  await documentPanel.getByLabel("Version label").fill("Connected fully signed D17");
  await documentPanel.getByLabel("Purpose").fill("Fully signed D17 for the connected governed grant");
  await documentPanel.getByLabel("File").setInputFiles({
    name: `${grantId}-signed-agreement.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(`Fully signed governed agreement evidence for ${grantId}`)
  });
  const linkAgreementVersion = waitForPost(page, "/api/operations/recordLinks");
  await documentPanel.getByRole("button", { name: "Upload and link" }).click();
  expect((await linkAgreementVersion).status()).toBe(201);
  await expect(documentPanel).toContainText("Immutable document version uploaded and linked.");

  // CPMT independently opens and completes the agreement-assurance record.
  await openWorkspace(page, `/workspace/grants/${grantId}?role=cpmt&tab=agreement`);
  const createAgreement = waitForPost(page, "/api/workflows");
  await page.getByRole("button", { name: "Create agreement assurance" }).click();
  expect((await createAgreement).status()).toBe(201);
  await expect(page).toHaveURL(/\/workspace\/agreements\/AGR-[A-Z0-9]+/);
  const agreementId = new URL(page.url()).pathname.split("/").at(-1)!;
  await expect(page.getByLabel("Governed grant")).toHaveValue(grantId);
  const agreementVersionSelect = page.getByLabel("Agreement document version");
  const connectedD17Option = agreementVersionSelect.locator("option").filter({ hasText: "Community biodiversity corridors signed grant agreement" }).last();
  const connectedD17VersionId = await connectedD17Option.getAttribute("value");
  expect(connectedD17VersionId).toBeTruthy();
  expect(connectedD17VersionId).not.toBe("DV-KEN-D17-001");
  await agreementVersionSelect.selectOption(connectedD17VersionId!);
  await page.getByLabel("Assurance review").fill("CPMT verified the exact attested decision, approved amount, governed grant link and signed D17 checksum.");
  await expect(page.getByRole("button", { name: "Complete agreement assurance check" })).toBeEnabled();
  let saveAgreement = waitForPatch(page, agreementId);
  let advanceAgreement = waitForPost(page, `/api/workflows/${agreementId}/advance`);
  await page.getByRole("button", { name: "Complete agreement assurance check" }).click();
  expect((await saveAgreement).status()).toBe(200);
  expect((await advanceAgreement).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Agreement checked");

  // Country ownership sends the grant for signature before CPMT may confirm it.
  await openWorkspace(page, `/workspace/grants/${grantId}?role=national-coordinator`);
  await page.getByLabel("Permitted state transition").selectOption("Sent for signature");
  await page.getByLabel("Required transition reason").fill("CPMT agreement controls completed; issue the governed D17 for signature.");
  const sendForSignature = waitForPost(page, `/api/workflows/${grantId}/transition`);
  await page.getByRole("button", { name: "Move to Sent for signature" }).click();
  expect((await sendForSignature).status()).toBe(200);

  await openWorkspace(page, `/workspace/agreements/${agreementId}?role=cpmt`);
  await page.getByLabel("Signature status").selectOption("Fully signed");
  await page.getByLabel("Signatory authority appointment").selectOption("APT-KEN-NC-001");
  await expect(page.getByRole("button", { name: "Confirm fully signed agreement" })).toBeEnabled();
  saveAgreement = waitForPatch(page, agreementId);
  advanceAgreement = waitForPost(page, `/api/workflows/${agreementId}/advance`);
  await page.getByRole("button", { name: "Confirm fully signed agreement" }).click();
  expect((await saveAgreement).status()).toBe(200);
  expect((await advanceAgreement).status()).toBe(200);
  await expect(page.locator(".workflow-stage-badge")).toHaveText("Signed");
  await page.getByLabel("Activation conditions met").check();
  await expect(page.getByRole("button", { name: "Activate agreement" })).toBeEnabled();
  saveAgreement = waitForPatch(page, agreementId);
  advanceAgreement = waitForPost(page, `/api/workflows/${agreementId}/advance`);
  await page.getByRole("button", { name: "Activate agreement" }).click();
  expect((await saveAgreement).status()).toBe(200);
  expect((await advanceAgreement).status()).toBe(200);
  await expect(page.locator('[data-workflow-completion="complete"]')).toContainText("workflow complete");

  // The terminal assurance projects immutable identifiers into the grant; the
  // NC can then record Signed and Active without typing over CPMT evidence.
  await openWorkspace(page, `/workspace/grants/${grantId}?role=national-coordinator&tab=agreement`);
  await expect(page.getByRole("tabpanel")).toContainText(agreementId);
  await expect(page.getByRole("tabpanel")).toContainText("Passed");
  await page.getByLabel("Permitted state transition").selectOption("Signed");
  await page.getByLabel("Required transition reason").fill("Terminal CPMT assurance and exact signed D17 are linked.");
  const signGrant = waitForPost(page, `/api/workflows/${grantId}/transition`);
  await page.getByRole("button", { name: "Move to Signed" }).click();
  expect((await signGrant).status()).toBe(200);
  await page.getByLabel("Permitted state transition").selectOption("Active");
  await page.getByLabel("Required transition reason").fill("All independently assured activation conditions are satisfied.");
  const activateGrant = waitForPost(page, `/api/workflows/${grantId}/transition`);
  await page.getByRole("button", { name: "Move to Active" }).click();
  expect((await activateGrant).status()).toBe(200);

  await openWorkspace(page, `/workspace/grants/${grantId}?role=national-coordinator&tab=agreement`);
  await expect(page.locator(".workflow-stage-badge").first()).toHaveText("Active");
  await expect(page.getByRole("tabpanel")).toContainText(agreementId);
  await expect(page.getByRole("tabpanel")).toContainText(connectedD17VersionId!);
});
