import { readFile } from "node:fs/promises";
import { csvParse } from "d3-dsv";
import { expect, test } from "./static-test";

test("WF-017 completes organization identity, contact and relationship maintenance in existing tabs", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the operational completion forms");
  await page.goto("/workspace/organizations/ORG-KEN-001?role=national-coordinator");

  await page.getByRole("tab", { name: "Identity & aliases" }).click();
  const identity = page.getByRole("form", { name: "Maintain organization identity" });
  await expect(identity).toBeVisible();
  await expect(identity.getByLabel("Legal name")).toBeVisible();
  await expect(identity.getByLabel("Change reason and source reconciliation note")).toBeVisible();
  await expect(page.getByText("Legacy aliases", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Contacts & addresses" }).click();
  await expect(page.getByRole("form", { name: "Maintain organization contact channels" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Add organization address" })).toBeVisible();
  await expect(page.getByRole("form", { name: "Add organization contact" })).toBeVisible();

  await page.getByRole("tab", { name: "Relationships" }).click();
  const relationship = page.getByRole("form", { name: "Create organization relationship" });
  await expect(relationship).toBeVisible();
  await expect(relationship.getByLabel("Governed relationship evidence")).toBeVisible();
});

test("WF-014 completes person contact, affiliations and bounded delegation presentation", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the operational completion forms");
  await page.goto("/workspace/people/PER-KEN-003?role=national-coordinator");

  await page.getByRole("tab", { name: "Contact visibility" }).click();
  await expect(page.getByRole("form", { name: "Maintain person contact profile" })).toBeVisible();

  await page.getByRole("tab", { name: "Affiliations" }).click();
  await expect(page.getByRole("form", { name: "Add person affiliation" })).toBeVisible();

  await page.getByRole("tab", { name: "Delegations" }).click();
  const delegation = page.getByRole("form", { name: "Create governed delegation" });
  await expect(delegation).toBeVisible();
  await expect(delegation.getByLabel("Source appointment")).not.toHaveValue("");
  await expect(delegation.getByRole("group", { name: "Bounded authority" })).toBeVisible();
  await expect(delegation.getByLabel("Governed delegation evidence")).toBeVisible();
});

test("WF-004 uses a scoped decision for conflict, quorum and disposition controls", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the operational completion forms");
  await page.goto("/workspace/committees/COM-KEN-NSC?role=national-coordinator&tab=quorum");

  const decision = page.getByLabel("Scoped decision record");
  await expect(decision).toHaveValue("KEN-DEC-2026-08");
  await expect(page.locator(".operations-quorum")).toContainText("20 August NSC decision package");
  await expect(page.locator(".operations-quorum")).toContainText("Rule evidence frozen on the decision record.");
  const declaration = page.getByRole("form", { name: "Record conflict declaration" });
  await expect(declaration.getByRole("combobox", { name: "Declaration", exact: true }).locator("option")).toHaveText(["No conflict", "Potential conflict", "Recused"]);
  await expect(declaration.getByLabel("Governed declaration evidence")).toBeVisible();
  await expect(page.getByRole("button", { name: "Resolve declaration" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Withdraw declaration" }).first()).toBeVisible();
  await expect(page.getByLabel("Resolution or withdrawal reason")).toBeVisible();

  await page.getByRole("tab", { name: "Current roster" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export decision-scoped roster" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("KEN-NSC-KEN-DEC-2026-08-decision-roster.csv");
  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const rows = csvParse(await readFile(downloadPath!, "utf8"));
  expect(rows).toHaveLength(5);
  expect(rows.map((row) => row.person_id)).toEqual(["PER-KEN-001", "PER-KEN-002", "PER-KEN-004", "PER-KEN-005", "PER-KEN-006"]);
  const eligibleNsc = rows.find((row) => row.person_id === "PER-KEN-004")!;
  expect(eligibleNsc.conflict_declaration).toBe("No conflict");
  expect(eligibleNsc.quorum_eligible).toBe("true");
  const recused = rows.find((row) => row.person_id === "PER-KEN-006")!;
  expect(recused.conflict_declaration).toBe("Recused");
  expect(recused.conflict_status_at_decision).toBe("Active");
  expect(recused.quorum_eligible).toBe("false");
  expect(recused.eligibility_reason).toContain("recused");
  expect(recused.quorum_outcome).toBe("Met");
  expect(recused.quorum_numerator).toBe("3");
  expect(recused.quorum_denominator).toBe("4");
  expect(recused.quorum_minimum).toBe("3");
  expect(recused.quorum_rule_version).toBe("KEN-NSC-Q1");
  expect(recused.quorum_rule_basis).toBe("eligible-active-voting");
  await expect(page.getByText("Decision-scoped effective roster and quorum evidence exported.")).toBeVisible();
});

test("WF-008 exposes representative-example source, evidence, consent, safety and publication decisions", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the operational completion forms");
  await page.goto("/workspace/amr/AMR-KEN-2026?role=national-coordinator&tab=examples");

  const form = page.getByRole("form", { name: "Add representative example" });
  await expect(form).toBeVisible();
  await expect(form.getByLabel("Validated source result")).toBeVisible();
  await expect(form.getByLabel("Governed evidence versions")).toBeVisible();
  const publicOutput = form.getByLabel("Include in public outputs");
  await expect(publicOutput).toBeDisabled();
  await form.getByLabel("Consent decision").selectOption("Cleared");
  await form.getByLabel("Public-safety decision").selectOption("Safe");
  await expect(publicOutput).toBeEnabled();
  await expect(form.getByLabel("Editorial and de-identification notes")).toBeVisible();
  const removeExample = page.getByRole("button", { name: "Remove from report examples" });
  await expect(removeExample).toBeVisible();
  await removeExample.click();
  await expect(page.getByText("Representative example removed from the report", { exact: false })).toBeVisible();
  await expect(removeExample).toHaveCount(0);
});

test("WF-012 derives correction target version and original while withholding server-owned controls", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one desktop pass covers the operational completion forms");
  await page.goto("/workspace/corrections?role=cpmt");
  await page.getByRole("button", { name: "Create", exact: true }).click();

  const form = page.getByRole("form", { name: "Create correction request" });
  await expect(form).toBeVisible();
  await expect(form.getByLabel("Authorized target")).not.toHaveValue("");
  await expect(form.getByLabel("Editable field")).not.toHaveValue("");
  await expect(form.getByLabel("Frozen target version")).toHaveAttribute("readonly", "");
  await expect(form.getByLabel("Protected original value")).toHaveAttribute("readonly", "");
  await expect(form.getByLabel("Governed evidence versions")).toBeVisible();
  await expect(form.getByText("Server-governed controls", { exact: true })).toBeVisible();
  for (const protectedLabel of ["Workflow class", "Requester", "Owner", "SLA", "Approvals"]) {
    await expect(form.getByLabel(protectedLabel, { exact: true })).toHaveCount(0);
  }
});
