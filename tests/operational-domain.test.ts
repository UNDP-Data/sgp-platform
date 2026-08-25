import { beforeEach, describe, expect, test } from "vitest";
import JSZip from "jszip";
import { createHash } from "node:crypto";
import {
  DOCUMENT_CODES, LIFECYCLE_PHASES, STAKEHOLDER_CODES, allowedTransition, authorizationContext, authorizationContextForState, calculateAmrSnapshot,
  canFreezeCountryReport, canMutateCollection, canPerformMembershipAction, canPublishProgrammeStrategy, canTransitionOperationalRecord, committeeMaintenanceIssues, committeeQuorum, containsSensitiveFinancialField, correctionFieldPolicy, correctionSla, correctionSlaState, correctionWorkflowClass,
  controlledVocabularyIssues, countryReportCoverageIssues, countryReportDueNotification, countryReportNotificationRecipients, documentVersionById, effectiveOn, governedEvidenceIssues, initialOperationalState, linkedDocuments, operationalSnapshotForRole, organizationDuplicateCandidates,
  governanceTermIssues, governedOperationalCreateStatus, organizationQuality, programmeMaintenanceIssues, programmePeriodsOverlap, programmeReadiness, programmeStatusTransitionIssues, reportingCycleAssignmentReadiness, repointOrganizationRelationships, resolveControlledVocabulary, scopeAllows, validateOperationalPatch,
  type CorrectionRequest
} from "../src/operations/operationalData";
import { useOperationalStore } from "../src/operations/operationalStore";
import { countryReportDraftConflicts } from "../src/operations/operationalBackend";
import { grantDeliveryValidation } from "../src/workspace/grantDeliveryModel";
import { WORKFLOW_SEEDS } from "../src/workspace/workflowDefinitions";
import { workflowRecordLinks } from "../src/workspace/workflowModel";
import { generateAmrOutput } from "../server/reportOutputs";
import { BackendDomain } from "../server/domain";
import { initialBackendState } from "../server/state";

function memoryDomain(configure?: (state: ReturnType<typeof initialBackendState>) => void) {
  let backendState = initialBackendState();
  configure?.(backendState);
  let revision = 1;
  const reportOutputs = new Map<string, { id: string; reportId: string; name: string; type: string; size: number; checksum: string; content: Buffer; generatedAt: string }>();
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(backendState),
    writeState: (next: typeof backendState) => { backendState = structuredClone(next); revision += 1; return { revision, updatedAt: "2026-08-22T12:00:00.000Z" }; },
    revision: () => ({ revision, updatedAt: "2026-08-22T12:00:00.000Z" }),
    putReportOutput: (output: { id: string; reportId: string; name: string; type: string; size: number; checksum: string; content: Buffer; generatedAt: string }) => reportOutputs.set(output.id, { ...output, content: Buffer.from(output.content) }),
    reportOutput: (id: string) => reportOutputs.get(id) || null,
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return { domain: new BackendDomain(database), state: () => structuredClone(backendState), reportOutput: (id: string) => reportOutputs.get(id) };
}

describe("operational domain contract", () => {
  beforeEach(() => useOperationalStore.getState().resetOperations());

  test("OPS-TRACEABILITY-TOTALS covers all lifecycle metadata codes", () => {
    expect(LIFECYCLE_PHASES).toHaveLength(12);
    expect(DOCUMENT_CODES).toHaveLength(31);
    expect(STAKEHOLDER_CODES).toHaveLength(21);
    expect(new Set(DOCUMENT_CODES).size).toBe(31);
  });

  test("SYS-INTERNAL-001 persists learning progress and privileged account preferences without synthetic administration state", () => {
    const { domain, state } = memoryDomain();
    expect("controlPlaneOverrides" in state()).toBe(false);
    expect(domain.learningProgress("national-coordinator").version).toBe(0);
    const learning = domain.saveLearningProgress("national-coordinator", {
      expectedVersion: 0,
      progress: { "workspace-essentials": ["understand-scope"] }
    }).result;
    expect(learning).toMatchObject({ version: 1, progress: { "workspace-essentials": ["understand-scope"] } });
    expect(() => domain.saveLearningProgress("national-coordinator", { expectedVersion: 0, progress: {} })).toThrow(/changed in another session/i);
    expect(() => domain.saveLearningProgress("reviewer", { expectedVersion: 0, progress: { "complete-application": ["funding-context"] } })).toThrow(/outside the active role catalogue/i);

    expect(domain.accountPreferences("platform-admin")).toBeNull();
    expect(domain.saveAccountPreferences("platform-admin", { language: "English", deadlineEmails: false, serviceUpdates: true }).result).toMatchObject({ language: "English", deadlineEmails: false });
    expect(state().accountPreferences["platform-admin"]?.serviceUpdates).toBe(true);
    expect(domain.saveAccountPreferences("national-coordinator", { language: "Francais", deadlineEmails: true, serviceUpdates: false }).result).toMatchObject({ language: "Francais" });
    expect(state().preferences["national-coordinator"]?.language).toBe("Francais");
    expect(state().accountPreferences["national-coordinator"]).toBeUndefined();
  });

  test("SYS-PREFERENCES-001 resolves a divergent legacy preference only when the account explicitly saves", () => {
    const { domain, state } = memoryDomain((draft) => {
      draft.preferences.reviewer = { language: "English", deadlineEmails: true, serviceUpdates: false };
      draft.accountPreferences.reviewer = { language: "Francais", deadlineEmails: false, serviceUpdates: true };
    });

    expect(domain.accountPreferences("reviewer")?.language).toBe("Francais");
    domain.saveAccountPreferences("reviewer", { language: "Espanol", deadlineEmails: true, serviceUpdates: true });
    expect(state().preferences.reviewer).toEqual({ language: "Espanol", deadlineEmails: true, serviceUpdates: true });
    expect(state().accountPreferences.reviewer).toBeUndefined();
    expect(domain.accountPreferences("reviewer")?.language).toBe("Espanol");
  });

  test("QA-004 exercises positive, boundary and forbidden domain rules across states, dates, validation, aggregation, eligibility, quorum, duplicates, scope and migration-safe patches", () => {
    const state = initialOperationalState();
    expect(allowedTransition("reportingCycles", "Draft", "Scheduled")).toBe(true);
    expect(allowedTransition("reportingCycles", "Draft", "Open")).toBe(false);
    expect(effectiveOn("2026-01-01", "2026-12-31", "2026-12-31T23:59:59Z")).toBe(true);
    expect(effectiveOn("2026-01-01", "2026-12-31", "2027-01-01T00:00:00Z")).toBe(false);
    expect(validateOperationalPatch("reportingCycles", state.reportingCycles[0], { title: "Silent rewrite" })).toContainEqual(expect.stringContaining("immutable"));
    expect(calculateAmrSnapshot(state.countryReports[0], "2026-08-22T00:00:00Z", state.reportingCycles[0]).projectCount).toBe(1);
    const quorumState = structuredClone(state);
    quorumState.committees[0].quorumRule.minimum = 2;
    expect(committeeQuorum(quorumState, "COM-KEN-NSC", "2026-08-20T12:00:00Z", []).met).toBe(true);
    expect(committeeQuorum(quorumState, "COM-KEN-NSC", "2026-08-20T12:00:00Z", ["PER-KEN-004", "PER-KEN-005", "PER-KEN-006"]).met).toBe(false);
    expect(organizationDuplicateCandidates(state.organizations)[0]).toMatchObject({ organizationIds: ["ORG-KEN-001", "ORG-KEN-002"], reasons: expect.arrayContaining(["similar canonical or alias name"]) });
    expect(scopeAllows(authorizationContext("national-coordinator"), state.programmes[0])).toBe(true);
    expect(scopeAllows(authorizationContext("national-coordinator"), state.programmes[1])).toBe(false);
    expect(programmeReadiness(state, "PRG-KEN-OP8", "2026-08-22T00:00:00Z")).toEqual({ ready: true, blockers: [] });
  });

  test("WF-025 QA-006 OPS-LIFECYCLE-LINKS retains the organization-to-AMR golden lifecycle and correction/recalculation path", () => {
    const proposal = WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!;
    expect(proposal.values).toMatchObject({ organizationId: "ORG-KEN-001", programmeId: "PRG-KEN-OP8", callId: "CALL-KEN-OP8-01" });
    expect(workflowRecordLinks("KEN-REV-014", "reviews")).toContainEqual({ collection: "workflowRecords", id: "KEN-PRP-014", relationship: "frozen application" });
    expect(workflowRecordLinks("KEN-DEC-2026-08", "decisions")).toContainEqual({ collection: "workflowRecords", id: "KEN-PRP-014", relationship: "application decided" });
    expect(workflowRecordLinks("KEN-GRT-014", "grants")).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "KEN-DEC-2026-08" }), expect.objectContaining({ id: "KEN-MON-014" }), expect.objectContaining({ id: "KEN-RES-014" })
    ]));
    expect(workflowRecordLinks("KEN-MON-014", "monitoring")).toContainEqual(expect.objectContaining({ id: "KEN-GRT-014" }));
    expect(workflowRecordLinks("KEN-RES-014", "results")).toContainEqual(expect.objectContaining({ id: "KEN-GRT-014" }));
    expect(initialOperationalState().countryReports[0].candidateEvaluation.candidateProjectIds).toContain("KEN-GRT-014");
    expect(initialOperationalState().corrections[0]).toMatchObject({ targetId: "KEN-GRT-014", impact: expect.arrayContaining(["AMR 2026 eligible basket"]) });
    expect(correctionFieldPolicy("workflowRecords", "project_status").recalculationRequired).toBe(true);
  });

  test("OPS-AUTH-SCOPE SYS-004 ORG-011 PPC-013 limits programme directories while Platform Admin retains governed access", () => {
    const state = initialOperationalState();
    expect(operationalSnapshotForRole(state, "platform-admin").organizations).toHaveLength(state.organizations.length);
    expect(operationalSnapshotForRole(state, "reviewer").organizations.map((item) => item.id)).toEqual(["ORG-KEN-001"]);
    expect(operationalSnapshotForRole(state, "reviewer").documents.flatMap((item) => item.versions.map((version) => version.id))).toContain("DV-KEN-APT-004");
    const nscDecisionDeclarations = operationalSnapshotForRole(state, "nsc", ["KEN-DEC-2026-08"]).conflictDeclarations;
    expect(nscDecisionDeclarations.map((item) => item.id)).toEqual(expect.arrayContaining(["CFD-KEN-DEC-001", "CFD-KEN-DEC-004", "CFD-KEN-DEC-005", "CFD-KEN-DEC-006"]));
    expect(nscDecisionDeclarations.map((item) => item.id)).not.toContain("CFD-KEN-REV-014");
    expect(operationalSnapshotForRole(state, "national-coordinator").templates).toHaveLength(31);
    expect(scopeAllows(authorizationContext("national-coordinator"), state.programmes[1])).toBe(false);
    expect(operationalSnapshotForRole(state, "nsc").committees.map((item) => item.id)).toEqual(["COM-KEN-NSC"]);
    expect(operationalSnapshotForRole(state, "reviewer").people.every((item) => item.id === "PER-KEN-004" || item.affiliations.some((affiliation) => affiliation.organizationId === "ORG-KEN-001"))).toBe(true);
    expect(operationalSnapshotForRole(state, "platform-admin").organizationMergeManifests).toEqual([]);
  });

  test("OPS-ROLE-WRITES keeps preparation, assurance and administration authority separate", () => {
    for (const collection of ["organizations", "people", "committees"] as const) {
      expect(canMutateCollection("programme-assistant", collection, "create"), collection).toBe(true);
      expect(canMutateCollection("national-coordinator", collection, "create"), collection).toBe(true);
      expect(canMutateCollection("cpmt", collection, "create"), collection).toBe(false);
      expect(canMutateCollection("reviewer", collection, "create"), collection).toBe(false);
      expect(canMutateCollection("nsc", collection, "create"), collection).toBe(false);
      expect(canMutateCollection("platform-admin", collection, "create"), collection).toBe(true);
    }
    expect(canMutateCollection("programme-assistant", "appointments", "create")).toBe(true);
    expect(canMutateCollection("national-coordinator", "appointments", "create")).toBe(true);
    expect(canMutateCollection("platform-admin", "appointments", "create")).toBe(false);
    expect(canMutateCollection("national-coordinator", "countryReports", "create")).toBe(true);
    expect(canMutateCollection("cpmt", "countryReports", "create")).toBe(false);
    expect(canMutateCollection("cpmt", "countryReports", "transition")).toBe(true);
    expect(canMutateCollection("reviewer", "conflictDeclarations", "create")).toBe(true);
    expect(canMutateCollection("nsc", "conflictDeclarations", "create")).toBe(true);
    expect(canMutateCollection("programme-assistant", "conflictDeclarations", "update")).toBe(false);
    expect(canMutateCollection("cpmt", "conflictDeclarations", "update")).toBe(false);
    expect(canMutateCollection("national-coordinator", "conflictDeclarations", "update")).toBe(true);
    expect(controlledVocabularyIssues("appointments", { roleCode: "AGENCY_FOCAL" })).toContainEqual(expect.stringContaining("unknown appointmentType"));
  });

  test("OPS-CREATE-SCOPE validates explicit programme selection for multi-programme workflow actors", () => {
    const { domain } = memoryDomain((state) => {
      state.operations.programmes = state.operations.programmes.map((programme) => (
        programme.id === "PRG-GEO-OP8" ? { ...programme, status: "Active" } : programme
      ));
    });
    expect(() => domain.createRecord("cpmt", "finance")).toThrow(/select one active country programme/i);
    expect(() => domain.createRecord("cpmt", "finance", "PRG-OUTSIDE-SCOPE")).toThrow(/select one active country programme/i);
    expect(domain.createRecord("cpmt", "finance", "PRG-GEO-OP8").result).toMatchObject({
      scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" },
      links: [{ collection: "programmes", id: "PRG-GEO-OP8", relationship: "governed by" }]
    });
    expect(domain.createRecord("national-coordinator", "proposals").result).toMatchObject({
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" },
      values: { programmeId: "PRG-KEN-OP8" }
    });
  });

  test("OPS-MASTER-DATA-CREATE persists complete shells and keeps appointment authority pending", () => {
    const { domain, state } = memoryDomain();
    const organization = domain.createOperationalRecord("programme-assistant", "organizations", {
      status: "Active grantee", legalName: "Test Community Association", displayName: "Test Community Association",
      localNames: [], aliases: [], typeCode: "CBO", registrationCountry: "KEN", operatingGeographies: ["KEN"],
      address: "Nairobi", addresses: [], websites: [], contactLinks: [], eligibility: [], legacyIds: [], identityProvenance: {},
      statusHistory: [], bankReadiness: { status: "Not assessed" }, scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8" }
    }).result as { id: string };
    const person = domain.createOperationalRecord("programme-assistant", "people", {
      status: "Active", preferredName: "Test Contact", officialName: "Test Contact", countryCode: "KEN", linkedUserId: "demo-platform-admin", linkedUserIds: ["demo-cpmt"],
      contactVisibility: "Country programme", preferredLanguage: "English",
      affiliations: [{ id: "AFF-TEST-001", organizationId: organization.id, title: "Focal point", startDate: "2026-08-23", primary: true, source: "SGP workspace" }],
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8" }
    }).result as { id: string; linkedUserId?: string; linkedUserIds?: string[] };
    const appointment = domain.createOperationalRecord("programme-assistant", "appointments", {
      status: "Active", approved: true, personId: person.id, roleCode: "PA", authority: ["application.prepare"],
      startDate: "2026-08-23", appointingBody: "UNDP Country Office", evidenceVersionId: "DV-KEN-REG-001",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", recordIds: [person.id] }
    }).result as { id: string; approved: boolean; status: string };
    const committee = domain.createOperationalRecord("programme-assistant", "committees", {
      status: "Active", name: "Test Technical Advisory Group", typeCode: "TAG", programmeId: "PRG-KEN-OP8",
      mandate: "Review assigned technical evidence and return recommendations.",
      quorumRule: { version: "KEN-TAG-Q1", minimum: 2, basis: "eligible-active-voting" },
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8" }
    }).result as { id: string; status: string };

    expect(state().operations.organizations.find((item) => item.id === organization.id)?.status).toBe("Prospect");
    expect(state().operations.people.some((item) => item.id === person.id)).toBe(true);
    expect(person).not.toHaveProperty("linkedUserId");
    expect(person).not.toHaveProperty("linkedUserIds");
    expect(appointment).toMatchObject({ approved: false, status: "Pending approval" });
    expect(committee.status).toBe("Draft");
    expect(state().operations.committees.some((item) => item.id === committee.id)).toBe(true);
    expect(() => domain.createOperationalRecord("platform-admin", "appointments", {
      status: "Pending approval", approved: false, personId: person.id, roleCode: "PA", authority: ["application.prepare"],
      startDate: "2026-08-23", appointingBody: "UNDP Country Office", evidenceVersionId: "DV-KEN-REG-001",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", recordIds: [person.id] }
    })).toThrow(/cannot create/i);
    expect(() => domain.createOperationalRecord("programme-assistant", "appointments", {
      status: "Pending approval", approved: false, personId: person.id, roleCode: "PA", authority: ["application.prepare"],
      startDate: "2027-01-01", appointingBody: "UNDP Country Office", evidenceVersionId: "DV-NOT-FOUND",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8" }
    })).toThrow(/evidence is unresolved/i);
  });

  test("OPS-AMR-OPEN creates one country-owned report shell from an open configured cycle", () => {
    const { domain, state } = memoryDomain((draft) => {
      draft.operations.countryReports = draft.operations.countryReports.filter((item) => item.programmeId !== "PRG-KEN-OP8");
    });
    const opened = domain.createOperationalRecord("national-coordinator", "countryReports", {
      status: "Projects selected", programmeId: "PRG-KEN-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
      sourceProjects: [], narratives: { progress: "", inclusion: "", broaderContributions: "" },
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    }).result as { id: string; candidateEvaluation: { ruleVersion: string }; reviewHistory: unknown[]; events: unknown[] };
    expect(opened).toMatchObject({ candidateEvaluation: { ruleVersion: "AMR-ELIG-2026.1" }, reviewHistory: [], events: [expect.any(Object)] });
    expect(state().operations.countryReports).toHaveLength(1);
    expect(() => domain.createOperationalRecord("national-coordinator", "countryReports", {
      status: "Projects selected", programmeId: "PRG-KEN-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
      sourceProjects: [], narratives: { progress: "", inclusion: "", broaderContributions: "" }
    })).toThrow(/already exists/i);
    expect(() => domain.createOperationalRecord("cpmt", "countryReports", {
      status: "Projects selected", programmeId: "PRG-GEO-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
      sourceProjects: [], narratives: { progress: "", inclusion: "", broaderContributions: "" }
    })).toThrow(/cannot create/i);
  });

  test("PPC-005 delegation create is caller-owned, bounded, scoped and evidence-backed", () => {
    const { domain } = memoryDomain();
    const created = domain.createOperationalRecord("national-coordinator", "delegations", {
      status: "Revoked", delegatingAppointmentId: "APT-KEN-NC-001", delegatePersonId: "PER-KEN-003",
      delegateRole: "programme-assistant", authority: ["report.endorse"], startDate: "2026-08-23", endDate: "2026-08-31",
      reason: "Time-bound reporting cover", evidenceVersionId: "DV-KEN-APT-001",
      revokedAt: "2026-08-23T00:00:00.000Z", revokedBy: "forged",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    }).result as ReturnType<typeof initialOperationalState>["delegations"][number];
    expect(created).toMatchObject({ status: "Active", delegatingAppointmentId: "APT-KEN-NC-001", delegatePersonId: "PER-KEN-003", authority: ["report.endorse"], revokedAt: undefined, revokedBy: undefined });

    expect(() => domain.createOperationalRecord("programme-assistant", "delegations", {
      delegatingAppointmentId: "APT-KEN-NC-001", delegatePersonId: "PER-KEN-003", delegateRole: "programme-assistant",
      authority: ["report.endorse"], startDate: "2026-08-23", endDate: "2026-08-31", reason: "Attempt to delegate another person's appointment",
      evidenceVersionId: "DV-KEN-APT-002", scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    })).toThrow(/only from their own effective appointment/i);
    expect(() => domain.createOperationalRecord("national-coordinator", "delegations", {
      delegatingAppointmentId: "APT-KEN-NC-001", delegatePersonId: "PER-CPMT-ECA-001", delegateRole: "cpmt",
      authority: ["report.endorse"], startDate: "2026-08-23", endDate: "2026-08-31", reason: "Attempt an out-of-scope delegate",
      evidenceVersionId: "DV-KEN-APT-001", scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    })).toThrow(/delegate person must be active and exist in the active assignment/i);
    expect(() => domain.createOperationalRecord("national-coordinator", "delegations", {
      delegatingAppointmentId: "APT-KEN-NC-001", delegatePersonId: "PER-KEN-003", delegateRole: "programme-assistant",
      authority: ["report.endorse"], startDate: "2026-08-23", endDate: "2026-08-31", reason: "Attempt without governed evidence",
      evidenceVersionId: "DV-NOT-FOUND", scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    })).toThrow(/evidence is unresolved/i);
  });

  test("OPS-CREATE-STATE-BOUNDARIES ignores hostile lifecycle, publication and identity fields", () => {
    const seeded = initialOperationalState();
    const { domain } = memoryDomain();
    const call = domain.createOperationalRecord("national-coordinator", "calls", {
      ...seeded.calls[0], code: "KEN-OP8-CALL-02", callVersion: 2, status: "Open",
      openedAt: "2026-08-23T08:00:00.000Z", closedAt: "2026-08-23T09:00:00.000Z"
    }).result as typeof seeded.calls[0];
    expect(call).toMatchObject({ status: "Draft", openedAt: undefined, closedAt: undefined });

    const organization = domain.createOperationalRecord("national-coordinator", "organizations", {
      ...seeded.organizations[0], code: "ORG-KEN-HOSTILE", status: "Active grantee",
      eligibility: [{ ...seeded.organizations[0].eligibility[0], id: "ELIG-FORGED" }],
      bankReadiness: { status: "Ready", verifiedBy: "forged" },
      identityProvenance: { legalName: { sourceSystem: "forged", sourceRecordId: "forged", verificationStatus: "Verified" } }
    }).result as typeof seeded.organizations[0];
    expect(organization).toMatchObject({ status: "Prospect", eligibility: [], bankReadiness: { status: "Not assessed" }, identityProvenance: { legalName: { verificationStatus: "Unverified" } } });

    const document = domain.createOperationalRecord("national-coordinator", "documents", {
      ...seeded.documents[0], code: "KEN-D01-UNREVIEWED", status: "Active", publicationStatus: "Approved",
      apiExposure: "Permitted", aiEligibility: "Eligible", rightsStatus: "Cleared",
      versions: [{ ...seeded.documents[0].versions[0], id: "DV-HOSTILE-PUBLISHED" }]
    }).result as typeof seeded.documents[0];
    expect(document).toMatchObject({ status: "Active", publicationStatus: "Not reviewed", apiExposure: "Not reviewed", aiEligibility: "Not reviewed", rightsStatus: "Review required", versions: [] });

    const template = domain.createOperationalRecord("platform-admin", "templates", {
      ...seeded.templates[0], code: "TPL-D01-HOSTILE", templateCode: "SGP-D01-HOSTILE", status: "Active"
    }).result as typeof seeded.templates[0];
    expect(template.status).toBe("Draft");
    expect(governedOperationalCreateStatus("programme-assistant", "corrections")).toBe("Requested");
  });

  test("ORG-PPC-GOVERNANCE validates relationship and decision-bound conflict references on every write", () => {
    const { domain } = memoryDomain();
    const existingRelationship = domain.operationsSnapshot("national-coordinator").organizationRelationships[0];
    const endedRelationship = domain.updateOperationalRecord("national-coordinator", "organizationRelationships", existingRelationship.id, {
      expectedVersion: existingRelationship.version,
      patch: { status: "Ended", effectiveTo: "2026-08-22" },
      reason: "Close the effective relationship before recording its successor"
    }).result as typeof existingRelationship;
    expect(endedRelationship).toMatchObject({ status: "Ended", effectiveTo: "2026-08-22" });
    expect(() => domain.updateOperationalRecord("national-coordinator", "organizationRelationships", endedRelationship.id, {
      expectedVersion: endedRelationship.version,
      patch: { role: "Direct grantee" },
      reason: "Attempt to rewrite completed history"
    })).toThrow(/immutable/i);

    const relationship = domain.createOperationalRecord("national-coordinator", "organizationRelationships", {
      status: "Superseded",
      organizationId: "ORG-KEN-001",
      relatedOrganizationId: "ORG-KEN-002",
      role: "Responsible party",
      effectiveFrom: "2026-08-23",
      evidenceVersionId: "DV-KEN-REG-001",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    }).result as typeof existingRelationship;
    expect(relationship.status).toBe("Active");
    expect(() => domain.createOperationalRecord("national-coordinator", "organizationRelationships", {
      organizationId: "ORG-KEN-001", relatedOrganizationId: "ORG-KEN-001", role: "Responsible party", effectiveFrom: "2026-08-23"
    })).toThrow(/itself/i);

    expect(() => domain.createOperationalRecord("national-coordinator", "conflictDeclarations", {
      status: "Resolved", committeeId: "COM-KEN-NSC", personId: "PER-KEN-002", decisionRecordId: "MISSING-DECISION",
      declaration: "No conflict", reason: "No conflict", declaredAt: "2026-08-23T12:00:00.000Z", evidenceVersionId: "DV-KEN-MEM-002"
    })).toThrow(/actual governed decision/i);
    const declaration = domain.createOperationalRecord("national-coordinator", "conflictDeclarations", {
      status: "Resolved", committeeId: "COM-KEN-NSC", personId: "PER-KEN-002", decisionRecordId: "KEN-DEC-2026-08",
      declaration: "No conflict", reason: "No conflict declared for the agenda item", declaredAt: "2020-01-01T00:00:00.000Z",
      evidenceVersionId: "DV-KEN-MEM-002", resolvedAt: "2020-01-01T00:00:00.000Z", resolvedBy: "forged"
    }).result as ReturnType<typeof initialOperationalState>["conflictDeclarations"][number];
    expect(declaration).toMatchObject({ status: "Active", declaredAt: expect.not.stringContaining("2020-01-01"), resolvedAt: undefined, resolvedBy: undefined });
    const resolved = domain.updateOperationalRecord("national-coordinator", "conflictDeclarations", declaration.id, {
      expectedVersion: declaration.version,
      patch: { status: "Resolved", resolvedAt: "2020-01-01T00:00:00.000Z", resolvedBy: "forged" },
      reason: "Conflict disposition recorded after the governed decision"
    }).result as typeof declaration;
    expect(resolved).toMatchObject({ status: "Resolved", resolvedBy: "demo-national-coordinator" });
    expect(resolved.resolvedAt).not.toBe("2020-01-01T00:00:00.000Z");
  });

  test("WF-003 lets only the effective assigned reviewer declare against a newly assigned review", () => {
    const reviewId = "KEN-REV-RUNTIME-CONFLICT";
    const { domain } = memoryDomain((draft) => {
      const source = draft.records.find((item) => item.id === "KEN-REV-014")!;
      draft.records.push({
        ...structuredClone(source), id: reviewId, version: 2, stageIndex: 0,
        values: { ...source.values, conflictStatus: "", conflictRecordId: "" },
        links: source.links.filter((link) => link.relationship !== "review authority").concat({ collection: "appointments", id: "APT-KEN-TAG-004", relationship: "review authority" })
      });
    });
    const reviewerSnapshot = domain.operationsSnapshot("reviewer");
    expect(reviewerSnapshot.committees.map((item) => item.id)).toEqual(["COM-KEN-NSC"]);

    const payload = {
      committeeId: "COM-KEN-NSC", personId: "PER-KEN-004", decisionRecordId: reviewId,
      declaration: "No conflict", reason: "No conflict identified for this exact independent assignment.",
      declaredAt: "2020-01-01T00:00:00.000Z", evidenceVersionId: "DV-KEN-APT-004",
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    };
    const declaration = domain.createOperationalRecord("reviewer", "conflictDeclarations", payload).result as ReturnType<typeof initialOperationalState>["conflictDeclarations"][number];
    expect(declaration).toMatchObject({
      status: "Active", personId: "PER-KEN-004", appointmentId: "APT-KEN-TAG-004",
      decisionRecordId: reviewId, evidenceVersionId: "DV-KEN-APT-004",
      scope: { programmeId: "PRG-KEN-OP8", recordIds: [reviewId] }
    });
    expect(declaration.declaredAt).not.toContain("2020-01-01");
    expect(domain.operationsSnapshot("reviewer").conflictDeclarations.map((item) => item.id)).toContain(declaration.id);
    expect(() => domain.createOperationalRecord("reviewer", "conflictDeclarations", payload)).toThrow(/active declaration already exists/i);
    expect(() => domain.createOperationalRecord("reviewer", "conflictDeclarations", { ...payload, decisionRecordId: "KEN-DEC-2026-08" })).toThrow(/governed review record/i);
    expect(() => domain.createOperationalRecord("reviewer", "conflictDeclarations", { ...payload, personId: "PER-KEN-005" })).toThrow(/their own effective governed review assignment/i);
    expect(() => domain.createOperationalRecord("reviewer", "conflictDeclarations", { ...payload, evidenceVersionId: "DV-KEN-APT-003" })).toThrow(/exact evidence/i);
  });

  test("ORG-AMR-STRUCTURE rejects unresolved nested references and unsafe public examples in backend and offline modes", () => {
    const { domain } = memoryDomain();
    const organization = domain.operationsSnapshot("national-coordinator").organizations.find((item) => item.id === "ORG-KEN-002")!;
    expect(() => domain.updateOperationalRecord("national-coordinator", "organizations", organization.id, {
      expectedVersion: organization.version,
      patch: { websites: ["javascript:alert(1)"], primaryContactPersonId: "PER-MISSING" },
      reason: "Attempt unresolved nested values"
    })).toThrow(/primary contact|website/i);
    expect(() => domain.performOperationalAction("national-coordinator", "organizations", organization.id, "eligibility", {
      expectedVersion: organization.version,
      status: "Eligible",
      ruleVersion: "KEN-OP8-ELIG-1",
      evidenceVersionIds: ["DV-MISSING"],
      reasons: ["Attempt unsupported decision"],
      reason: "Attempt unsupported decision"
    })).toThrow(/evidence is unresolved/i);

    const report = useOperationalStore.getState().countryReports[0];
    const unsafeExample = {
      ...report.representativeExampleDetails[0],
      consentStatus: "Conditional" as const,
      publicSafetyStatus: "Review required" as const,
      includeInPublicOutputs: true
    };
    expect(useOperationalStore.getState().updateRecord(
      "national-coordinator",
      "countryReports",
      report.id,
      report.version,
      { representativeExamples: [unsafeExample.projectId], representativeExampleDetails: [unsafeExample] },
      "Attempt public inclusion without clearance"
    )).toMatchObject({ ok: false, errors: expect.arrayContaining([expect.stringContaining("cannot enter public outputs")]) });
    const offlineOrganization = useOperationalStore.getState().organizations[0];
    expect(useOperationalStore.getState().updateRecord(
      "national-coordinator",
      "organizations",
      offlineOrganization.id,
      offlineOrganization.version,
      { contactLinks: [{ id: "CONTACT-INVALID", personId: "PER-MISSING", function: "Lead", startDate: "2026-08-23", primary: true, source: "User entry" }] },
      "Attempt unresolved contact"
    )).toMatchObject({ ok: false, errors: expect.arrayContaining([expect.stringContaining("must resolve to a person")]) });
  });

  test("OPS-REPORTING-GOVERNANCE forces safe shells, independent approvals and chronology", () => {
    const seeded = initialOperationalState();
    const cyclePayload = {
      ...seeded.reportingCycles[0],
      code: "AMR-2027-HOSTILE",
      status: "Open",
      reportingYear: 2027,
      periodStart: "2027-01-01",
      periodEnd: "2027-12-31",
      opensAt: "2027-07-01T00:00:00.000Z",
      draftDueAt: "2027-09-15T23:59:59.000Z",
      endorsementDueAt: "2027-09-30T23:59:59.000Z",
      countryDueAt: "2027-10-15T23:59:59.000Z",
      validationDueAt: "2027-10-31T23:59:59.000Z",
      locksAt: "2027-11-15T23:59:59.000Z",
      closesAt: "2027-12-15T23:59:59.000Z",
      programmeIds: ["PRG-KEN-OP8"],
      scopeCountries: ["KEN"],
      configurationVersion: 99,
      overrides: [{ countryCode: "KEN", field: "locksAt", value: "forged", reason: "forged", approvedBy: "forged", approvedAt: "2027-01-01T00:00:00.000Z" }],
      approvals: [{ actor: "forged-one", at: "2027-01-01T00:00:00.000Z", action: "Configuration approved" }],
      assignmentExceptions: [{ countryCode: "KEN", role: "Validator", appointmentId: "APT-FORGED", reason: "forged", approvedBy: "forged", approvedAt: "2027-01-01T00:00:00.000Z", expiresAt: "2027-12-31" }],
      materialChangeImpact: { assessedAt: "2027-01-01T00:00:00.000Z", countries: ["KEN"], reportIds: ["FORGED"], templateIds: ["FORGED"], decision: "Proceed", decidedBy: "forged", reason: "forged" },
      scope: { agencyId: "UNDP" }
    };
    const { domain } = memoryDomain();
    const created = domain.createOperationalRecord("platform-admin", "reportingCycles", cyclePayload).result as typeof seeded.reportingCycles[0];
    expect(created).toMatchObject({ status: "Draft", configurationVersion: 1, overrides: [], approvals: [], assignmentExceptions: [], materialChangeImpact: undefined });
    const first = domain.performOperationalAction("platform-admin", "reportingCycles", created.id, "approve-configuration", {
      expectedVersion: created.version, approverId: "admin.approver.one", reason: "Configuration rules and dates independently reviewed"
    }).result as typeof created;
    expect(first.approvals).toEqual([expect.objectContaining({ actor: "admin.approver.one", action: "Configuration approved" })]);
    expect(() => domain.performOperationalAction("platform-admin", "reportingCycles", created.id, "approve-configuration", {
      expectedVersion: first.version, approverId: "admin.approver.one", reason: "Duplicate approval attempt"
    })).toThrow(/already approved/i);
    const second = domain.performOperationalAction("platform-admin", "reportingCycles", created.id, "approve-configuration", {
      expectedVersion: first.version, approverId: "admin.approver.two", reason: "Second independent configuration review"
    }).result as typeof created;
    expect(new Set(second.approvals.map((item) => item.actor)).size).toBe(2);
    const edited = domain.updateOperationalRecord("platform-admin", "reportingCycles", created.id, {
      expectedVersion: second.version, patch: { title: "Annual Monitoring Report 2027 — revised draft" }, reason: "Configuration changed after approval"
    }).result as typeof created;
    expect(edited.approvals).toEqual([]);

    const invalidChronology = memoryDomain();
    const invalid = invalidChronology.domain.createOperationalRecord("platform-admin", "reportingCycles", {
      ...cyclePayload,
      code: "AMR-2028-INVALID-DATES",
      reportingYear: 2028,
      periodStart: "2028-01-01",
      periodEnd: "2028-12-31",
      opensAt: "2028-07-01T00:00:00.000Z",
      draftDueAt: "2028-09-15T23:59:59.000Z",
      endorsementDueAt: "2028-10-15T23:59:59.000Z",
      countryDueAt: "2028-09-30T23:59:59.000Z",
      validationDueAt: "2028-10-31T23:59:59.000Z",
      locksAt: "2028-11-15T23:59:59.000Z",
      closesAt: "2028-12-15T23:59:59.000Z"
    }).result as typeof seeded.reportingCycles[0];
    const scheduled = invalidChronology.domain.transitionOperationalRecord("platform-admin", "reportingCycles", invalid.id, {
      expectedVersion: invalid.version, status: "Scheduled", reason: "Schedule draft configuration"
    }).result as typeof invalid;
    expect(() => invalidChronology.domain.transitionOperationalRecord("platform-admin", "reportingCycles", invalid.id, {
      expectedVersion: scheduled.version, status: "Open", reason: "Attempt open with inverted country deadline"
    })).toThrow(/country due.*chronological/i);
  });

  test("OPS-AMR-HOSTILE-CREATE derives governed state and enforces cycle, year and assignment scope", () => {
    const seeded = initialOperationalState();
    const { domain } = memoryDomain((draft) => {
      draft.operations.countryReports = draft.operations.countryReports.filter((item) => item.programmeId !== "PRG-KEN-OP8");
    });
    const created = domain.createOperationalRecord("national-coordinator", "countryReports", {
      status: "Locked", programmeId: "PRG-KEN-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
      sourceProjects: [], narratives: { progress: "Draft", inclusion: "Draft", broaderContributions: "Draft" },
      candidateEvaluation: { ruleVersion: "forged", evaluatedAt: "2026-01-01", candidateProjectIds: ["FORGED"], systemExcludedProjectIds: [] },
      snapshot: { id: "FORGED" }, endorsement: { personId: "FORGED" }, validation: { appointmentId: "FORGED" },
      outputVersions: [{ id: "FORGED" }], reviewHistory: [{ type: "Locked" }],
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    }).result as typeof seeded.countryReports[0];
    expect(created).toMatchObject({ status: "Projects selected", snapshot: undefined, endorsement: undefined, validation: undefined, outputVersions: [], reviewHistory: [] });
    expect(created.candidateEvaluation).toMatchObject({ ruleVersion: "AMR-ELIG-2026.1", candidateProjectIds: [] });

    expect(() => domain.createOperationalRecord("national-coordinator", "countryReports", {
      status: "Projects selected", programmeId: "PRG-GEO-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
      sourceProjects: [], narratives: { progress: "", inclusion: "", broaderContributions: "" },
      scope: { countryCode: "GEO", programmeId: "PRG-GEO-OP8", agencyId: "UNDP" }
    })).toThrow(/outside the active appointment/i);

    const closedCycle = memoryDomain((draft) => {
      draft.operations.countryReports = draft.operations.countryReports.filter((item) => item.programmeId !== "PRG-KEN-OP8");
      draft.operations.reportingCycles[0].status = "Closed";
    });
    expect(() => closedCycle.domain.createOperationalRecord("national-coordinator", "countryReports", {
      status: "Projects selected", programmeId: "PRG-KEN-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026,
      sourceProjects: [], narratives: { progress: "", inclusion: "", broaderContributions: "" },
      scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8", agencyId: "UNDP" }
    })).toThrow(/only from an Open reporting cycle/i);
  });

  test("OPS-GOVERNANCE-MEMBERSHIP keeps PA terms Draft until NC activation and supports governed revocation", () => {
    expect(canPerformMembershipAction("programme-assistant", "Draft", "activate")).toBe(false);
    expect(canPerformMembershipAction("national-coordinator", "Draft", "activate")).toBe(true);
    expect(committeeMaintenanceIssues("programme-assistant", "Draft", { mandate: "Prepared mandate" })).toEqual([]);
    expect(committeeMaintenanceIssues("programme-assistant", "Active", { mandate: "Silent active rewrite" })).not.toEqual([]);
    const { domain } = memoryDomain();
    const draft = domain.performOperationalAction("programme-assistant", "committees", "COM-KEN-NSC", "members", {
      expectedVersion: 1, reason: "Prepare a new evidence-backed committee term", personId: "PER-KEN-003",
      seat: "Community observer", representation: "Civil society", expertise: ["Community engagement"], voting: false,
      functions: ["Observer"], startDate: "2026-08-23", endDate: "2027-06-30", evidenceVersionId: "DV-KEN-MEM-001"
    }).result as ReturnType<typeof initialOperationalState>["memberships"][number];
    expect(draft.status).toBe("Draft");
    const active = domain.performOperationalAction("national-coordinator", "memberships", draft.id, "activate", {
      expectedVersion: draft.version, reason: "National Coordinator verified mandate and term evidence"
    }).result as typeof draft;
    expect(active.status).toBe("Active");
    expect(() => domain.performOperationalAction("programme-assistant", "memberships", active.id, "revoke", {
      expectedVersion: active.version, reason: "Attempt to revoke active authority"
    })).toThrow(/cannot perform/i);
    const revoked = domain.performOperationalAction("national-coordinator", "memberships", active.id, "revoke", {
      expectedVersion: active.version, reason: "Term revoked following a governed country decision", effectiveAt: "2026-08-24"
    }).result as typeof draft;
    expect(revoked).toMatchObject({ status: "Revoked", endDate: "2026-08-24" });
  });

  test("OPS-AUTHORITY-MUTATION exposes one governed command path for appointments, memberships and delegations", () => {
    expect(canMutateCollection("programme-assistant", "appointments", "update")).toBe(false);
    expect(canMutateCollection("national-coordinator", "memberships", "update")).toBe(false);
    expect(canMutateCollection("platform-admin", "delegations", "update")).toBe(false);

    const { domain } = memoryDomain();
    expect(() => domain.updateOperationalRecord("programme-assistant", "appointments", "APT-KEN-PA-001", {
      expectedVersion: 1,
      patch: { authority: ["grant.manage"] },
      reason: "Attempt to bypass independent appointment approval"
    })).toThrow(/cannot update/i);
    expect(() => domain.updateOperationalRecord("national-coordinator", "memberships", "MEM-KEN-001", {
      expectedVersion: 1,
      patch: { voting: false },
      reason: "Attempt to rewrite an active decision roster"
    })).toThrow(/cannot update/i);
    expect(() => domain.updateOperationalRecord("platform-admin", "delegations", "DLG-KEN-NC-PA-001", {
      expectedVersion: 1,
      patch: { endDate: "2027-06-30" },
      reason: "Attempt to extend delegated authority outside the revoke command"
    })).toThrow(/cannot update/i);

    expect(() => domain.createOperationalRecord("programme-assistant", "appointments", {
      personId: "PER-KEN-003", roleCode: "PA", authority: ["application.prepare"],
      startDate: "2027-06-30", endDate: "2027-01-01", appointingBody: "UNDP Country Office",
      evidenceVersionId: "DV-KEN-APT-002", scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8" }
    })).toThrow(/valid effective period/i);

    const overlapping = memoryDomain((draft) => {
      const active = draft.operations.appointments.find((item) => item.id === "APT-KEN-PA-001")!;
      draft.operations.appointments.push({
        ...structuredClone(active), id: "APT-KEN-PA-PENDING", code: "KEN-PA-PENDING", status: "Pending approval",
        approved: false, version: 1, createdBy: "demo-programme-assistant", updatedBy: "demo-programme-assistant"
      });
    });
    expect(() => overlapping.domain.performOperationalAction("platform-admin", "appointments", "APT-KEN-PA-PENDING", "approve", {
      expectedVersion: 1,
      reason: "Attempt to approve an overlapping effective authority term"
    })).toThrow(/overlaps active term/i);
  });

  test("OPS-PROGRAMME-ACTIVATION uses the shared readiness contract and finite lifecycle transitions", () => {
    expect(programmeStatusTransitionIssues("Preparing strategy", "Active")).toEqual([]);
    expect(programmeStatusTransitionIssues("Closed", "Active")).not.toEqual([]);
    const seeded = initialOperationalState();
    const { domain } = memoryDomain();
    const created = domain.createOperationalRecord("national-coordinator", "programmes", {
      ...seeded.programmes[0],
      code: "KEN-OP9-HOSTILE",
      status: "Active",
      gefPhase: "OP9",
      effectiveFrom: "2031-07-01",
      effectiveTo: "2035-06-30",
      predecessorId: "PRG-KEN-OP8",
      successorId: undefined,
      strategy: { ...seeded.programmes[0].strategy, status: "Approved", approvedAt: "2031-01-01T00:00:00.000Z" },
      assurance: { status: "Confirmed", note: "Forged approval", agencyId: "UNDP" },
      scope: { countryCode: "KEN", agencyId: "UNDP" }
    }).result as typeof seeded.programmes[0];
    expect(created).toMatchObject({ status: "Preparing strategy", strategy: { status: "Draft", version: 1 }, assurance: { status: "Not reviewed" }, scope: { programmeId: created.id } });
    expect(() => domain.updateOperationalRecord("platform-admin", "programmes", created.id, {
      expectedVersion: created.version, patch: { status: "Active" }, reason: "Attempt activation before governance setup"
    })).toThrow(/activation prerequisites/i);

    const lifecycle = memoryDomain();
    const suspended = lifecycle.domain.updateOperationalRecord("platform-admin", "programmes", "PRG-KEN-OP8", {
      expectedVersion: 1, patch: { status: "Suspended" }, reason: "Temporarily suspend the programme"
    }).result as typeof seeded.programmes[0];
    const reactivated = lifecycle.domain.updateOperationalRecord("platform-admin", "programmes", suspended.id, {
      expectedVersion: suspended.version, patch: { status: "Active" }, reason: "All readiness requirements reconfirmed"
    }).result as typeof seeded.programmes[0];
    expect(reactivated.status).toBe("Active");
  });

  test("SYS-006 resolves canonical controlled vocabulary aliases while rejecting unknown and retired codes on writes", () => {
    expect(resolveControlledVocabulary("country", "Kenya")).toMatchObject({ code: "KEN", active: true, reason: "active" });
    expect(resolveControlledVocabulary("region", "AF", "2026-08-22T00:00:00.000Z")).toMatchObject({ code: "AF", active: false, reason: "retired" });
    expect(controlledVocabularyIssues("programmes", { countryCode: "ZZZ", regionCode: "AF", strategy: { focalAreas: ["Unknown focal area"] } }, "2026-08-22T00:00:00.000Z")).toEqual(expect.arrayContaining([
      "countryCode contains unknown country code ZZZ.",
      "regionCode contains retired region code AF; preserve it only on unchanged historical records.",
      "strategy.focalAreas contains unknown focalArea code Unknown focal area."
    ]));
    const historical = initialOperationalState().programmes[0];
    const historicalWithRetiredRegion = { ...historical, regionCode: "AF" };
    expect(validateOperationalPatch("programmes", historicalWithRetiredRegion, { countryName: "Historical programme retained" })).toEqual([]);
    expect(validateOperationalPatch("programmes", historical, { regionCode: "AF" })).toContain("regionCode contains retired region code AF; preserve it only on unchanged historical records.");
  });

  test("OPS-ORG-DUPLICATE ORG-007 requires human disposition and explains candidates", () => {
    const candidates = organizationDuplicateCandidates(initialOperationalState().organizations);
    expect(candidates).toHaveLength(1);
    expect(candidates[0].organizationIds).toEqual(["ORG-KEN-001", "ORG-KEN-002"]);
    expect(candidates[0].reasons).toContain("similar canonical or alias name");
  });

  test("ORG-008 retains a transactional merge manifest and restores every moved relationship on approved rollback", () => {
    let backendState = initialBackendState();
    let revision = 1;
    const database = {
      db: { exec: () => undefined },
      state: () => structuredClone(backendState),
      writeState: (next: typeof backendState) => {
        backendState = structuredClone(next); revision += 1;
        return { revision, updatedAt: "2026-08-22T12:00:00.000Z" };
      },
      audit: () => undefined
    } as unknown as ConstructorParameters<typeof BackendDomain>[0];
    const domain = new BackendDomain(database);
    const before = domain.operationsSnapshot("platform-admin");
    const survivor = before.organizations.find((item) => item.id === "ORG-KEN-001")!;
    const relationshipCount = before.organizationRelationships.length;
    const merged = domain.performOperationalAction("platform-admin", "organizations", survivor.id, "merge", {
      expectedVersion: survivor.version, duplicateId: "ORG-KEN-002", reason: "Authorized duplicate disposition"
    }, "TEST-ORG-MERGE").result as { survivor: typeof survivor; manifest: { id: string } };
    const afterMerge = domain.operationsSnapshot("platform-admin");
    expect(afterMerge.organizations.find((item) => item.id === "ORG-KEN-002")?.status).toBe("Merged");
    expect(afterMerge.organizationRelationships).toHaveLength(relationshipCount - 1);
    expect(afterMerge.organizationMergeManifests).toMatchObject([{ id: merged.manifest.id, status: "Rollback available", correlationId: "TEST-ORG-MERGE" }]);

    domain.performOperationalAction("platform-admin", "organizations", survivor.id, "rollback-merge", {
      expectedVersion: merged.survivor.version, manifestId: merged.manifest.id, reason: "Approved rollback before downstream lock"
    }, "TEST-ORG-ROLLBACK");
    const rolledBack = domain.operationsSnapshot("platform-admin");
    expect(rolledBack.organizations.find((item) => item.id === "ORG-KEN-002")?.status).toBe(before.organizations.find((item) => item.id === "ORG-KEN-002")?.status);
    expect(rolledBack.organizationRelationships).toHaveLength(relationshipCount);
    expect(rolledBack.organizationMergeManifests[0]).toMatchObject({ status: "Rolled back", rolledBackBy: "demo-platform-admin" });
    expect(rolledBack.auditEvents.map((event) => event.action)).toEqual(expect.arrayContaining(["organizations.merge.survivor", "organizations.merge.rollback.survivor"]));
  });

  test("OPS-ORG-MERGE repoints governed relationships without creating self-links", () => {
    const state = initialOperationalState();
    const repointed = repointOrganizationRelationships(state.organizationRelationships, "ORG-KEN-001", "ORG-KEN-002", "2026-08-20T10:00:00Z", "demo-platform-admin");
    expect(repointed).toEqual([]);
    const external = { ...state.organizationRelationships[0], id: "OREL-KEN-002", organizationId: "ORG-KEN-002", relatedOrganizationId: "ORG-EXT-001" };
    expect(repointOrganizationRelationships([external], "ORG-KEN-001", "ORG-KEN-002", "2026-08-20T10:00:00Z", "demo-platform-admin")[0]).toMatchObject({ organizationId: "ORG-KEN-001", relatedOrganizationId: "ORG-EXT-001", version: 2 });
  });

  test("OPS-SENSITIVE-DATA rejects nested financial credentials", () => {
    expect(containsSensitiveFinancialField({ profile: { iban: "prohibited" } })).toBe(true);
    expect(containsSensitiveFinancialField({ bankReadiness: { status: "Ready", evidenceVersionId: "DV-1" } })).toBe(false);
    expect(JSON.stringify(initialOperationalState())).not.toMatch(/bankAccount|routingNumber|password|credential/i);
  });

  test("OPS-EFFECTIVE-AUTHORITY and OPS-QUORUM reproduce historical authority", () => {
    const state = initialOperationalState();
    expect(effectiveOn("2025-01-01", "2025-12-31", "2025-06-01T00:00:00Z")).toBe(true);
    expect(effectiveOn("2025-01-01", "2025-12-31", "2026-01-01T00:00:00Z")).toBe(false);
    expect(committeeQuorum(state, "COM-KEN-NSC", "2026-08-20T10:00:00Z")).toMatchObject({ met: true, numerator: 4, denominator: 4, minimum: 3, ruleVersion: "KEN-NSC-Q1" });
    expect(committeeQuorum(state, "COM-KEN-NSC", "2026-08-20T10:00:00Z", [], "KEN-DEC-2026-08")).toMatchObject({ met: true, numerator: 3, denominator: 4, exclusions: ["PER-KEN-006"] });
    expect(committeeQuorum(state, "COM-KEN-NSC", "2026-08-20T10:00:00Z", ["PER-KEN-004"], "KEN-DEC-2026-08")).toMatchObject({ met: false, numerator: 2, denominator: 4, exclusions: ["PER-KEN-004", "PER-KEN-006"] });
  });

  test("OPS-EFFECTIVE-AUTHORITY revocation immediately removes business scope", () => {
    const state = initialOperationalState();
    expect(authorizationContextForState(state, "national-coordinator", "2026-08-20T10:00:00Z").appointmentIds).toEqual(["APT-KEN-NC-001"]);
    state.appointments[0] = { ...state.appointments[0], status: "Revoked", approved: false, endDate: "2026-08-19" };
    expect(authorizationContextForState(state, "national-coordinator", "2026-08-20T10:00:00Z").appointmentIds).toEqual([]);
    expect(operationalSnapshotForRole(state, "national-coordinator").programmes).toEqual([]);
  });

  test("OPS-EFFECTIVE-AUTHORITY applies delegation activation, expiry and early revocation", () => {
    const state = initialOperationalState();
    const active = authorizationContextForState(state, "programme-assistant", "2026-08-20T10:00:00Z");
    expect(active.delegationIds).toEqual(["DLG-KEN-NC-PA-001"]);
    expect(active.authority).toContain("report.endorse");
    expect(canTransitionOperationalRecord("programme-assistant", "countryReports", "Aggregated", "Country endorsed", undefined, active)).toBe(true);
    expect(authorizationContextForState(state, "programme-assistant", "2026-09-01T00:00:00Z").delegationIds).toEqual([]);
    state.delegations[0] = { ...state.delegations[0], status: "Revoked", revokedAt: "2026-08-19T12:00:00Z" };
    expect(authorizationContextForState(state, "programme-assistant", "2026-08-20T10:00:00Z").authority).not.toContain("report.endorse");
  });

  test("OPS-PROGRAMME-READINESS derives readiness from programme, governance and templates", () => {
    const state = initialOperationalState();
    expect(programmeReadiness(state, "PRG-KEN-OP8", "2026-08-03T09:00:00Z")).toEqual({ ready: true, blockers: [] });
    expect(programmeReadiness(state, "PRG-GEO-OP8", "2026-08-03T09:00:00Z")).toMatchObject({ ready: false });
  });

  test("OPS-CYCLE-DEPENDENCIES RCA-002 rejects overlapping programme and reporting-cycle identity scopes", () => {
    const state = initialOperationalState();
    expect(programmePeriodsOverlap(state.programmes[0], { ...state.programmes[0], effectiveFrom: "2026-01-01" })).toBe(true);
    expect(programmePeriodsOverlap(state.programmes[0], { ...state.programmes[0], countryCode: "GEO" })).toBe(false);
    expect(validateOperationalPatch("reportingCycles", state.reportingCycles[0], { title: "Changed after open" })).toContain("An open reporting cycle is immutable. Clone it to a new configuration version.");
  });

  test("OPS-CYCLE-STATE RCA-003 covers allowed and forbidden reporting transitions", () => {
    expect(allowedTransition("reportingCycles", "Draft", "Scheduled")).toBe(true);
    expect(allowedTransition("reportingCycles", "Draft", "Open")).toBe(false);
    expect(allowedTransition("reportingCycles", "Open", "Review")).toBe(true);
    expect(allowedTransition("reportingCycles", "Locked", "Draft")).toBe(false);
  });

  test("OPS-AMR-DETERMINISTIC SYS-010 excludes unsupported values without double counting", () => {
    const report = initialOperationalState().countryReports[0];
    const first = calculateAmrSnapshot(report, "2026-08-03T12:00:00Z");
    const second = calculateAmrSnapshot(report, "2026-08-03T12:00:00Z");
    expect(first).toEqual(second);
    expect(first).toMatchObject({ projectCount: 1, indicatorTotals: { "Hectares under improved community management": 120 }, cofinancingActual: 11000 });
    expect(first.includedProjectIds).not.toContain("KEN-GRT-009");
  });

  test("AMR-001 binds one active report to a cycle, programme and year and rejects a duplicate scope", () => {
    const { domain } = memoryDomain();
    const snapshot = domain.operationsSnapshot("platform-admin");
    const report = snapshot.countryReports[0];
    expect(report).toMatchObject({ programmeId: "PRG-KEN-OP8", cycleId: "CYC-AMR-2026", reportingYear: 2026 });
    expect(() => domain.createOperationalRecord("national-coordinator", "countryReports", { ...report, id: undefined, code: "KEN-AMR-2026-DUPLICATE" }, "TEST-AMR-DUPLICATE")).toThrow(/active country report already exists/i);
  });

  test("AMR-006 exposes exact coverage failures and remediation record fields", () => {
    const state = initialOperationalState();
    const reportWithInvalidCandidate = structuredClone(state.countryReports[0]);
    const invalidCandidate = reportWithInvalidCandidate.sourceProjects.find((source) => source.projectId === "KEN-GRT-009")!;
    invalidCandidate.eligible = true;
    let issues = countryReportCoverageIssues(state, reportWithInvalidCandidate);
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: "unvalidated-result", projectId: "KEN-GRT-009", fieldName: "validated", href: "/workspace/results/KEN-RES-009?field=validated" }),
      expect.objectContaining({ code: "unsupported-value", projectId: "KEN-GRT-009", fieldName: "evidenceVersionIds" })
    ]));
    const report = structuredClone(state.countryReports[0]);
    report.sourceProjects = report.sourceProjects.filter((source) => source.projectId !== "KEN-GRT-011");
    report.sourceProjects[0] = { ...report.sourceProjects[0], cofinancingActual: -1 };
    report.snapshot = calculateAmrSnapshot(state.countryReports[0], "2026-08-22T12:00:00.000Z", state.reportingCycles[0]);
    report.status = "Returned";
    issues = countryReportCoverageIssues(state, report);
    expect(issues.map((item) => item.code)).toEqual(expect.arrayContaining(["missing-project", "missing-cofinancing", "inconsistent-status"]));
  });

  test("AMR-008 keeps representative examples evidence-linked and independently omittable from public outputs", () => {
    const report = useOperationalStore.getState().countryReports[0];
    const example = report.representativeExampleDetails[0];
    expect(example).toMatchObject({ projectId: "KEN-GRT-014", resultRecordId: "KEN-RES-014", consentStatus: "Cleared", publicSafetyStatus: "Safe", includeInPublicOutputs: true });
    const omitted = { ...example, includeInPublicOutputs: false };
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "countryReports", report.id, report.version, { representativeExampleDetails: [omitted] }, "Omit this example from public outputs")).toMatchObject({ ok: true });
    const updated = useOperationalStore.getState().countryReports[0];
    expect(updated.representativeExampleDetails[0].includeInPublicOutputs).toBe(false);
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "countryReports", updated.id, updated.version, { representativeExampleDetails: [{ ...omitted, projectId: "MISSING" }] }, "Invalid source test")).toMatchObject({ ok: false });
  });

  test("GPD-021 excludes a validated result whose governed evidence lineage is missing", () => {
    const report = structuredClone(initialOperationalState().countryReports[0]);
    report.sourceProjects[0] = { ...report.sourceProjects[0], evidenceVersionIds: [] };
    const snapshot = calculateAmrSnapshot(report, "2026-08-03T12:00:00Z");
    expect(snapshot.includedProjectIds).not.toContain("KEN-GRT-014");
    expect(snapshot).toMatchObject({ projectCount: 0, indicatorTotals: {}, cofinancingActual: 0 });
  });

  test("OPS-AMR-AUTHORITY AMR-005 assigns explicit report states to distinct owners", () => {
    expect(canFreezeCountryReport("national-coordinator", "Projects selected")).toBe(true);
    expect(canFreezeCountryReport("national-coordinator", "Aggregated")).toBe(false);
    expect(canFreezeCountryReport("cpmt", "Projects selected")).toBe(false);
    expect(allowedTransition("countryReports", "Projects selected", "Aggregated")).toBe(false);
    expect(canTransitionOperationalRecord("national-coordinator", "countryReports", "Aggregated", "Country endorsed")).toBe(true);
    expect(canTransitionOperationalRecord("cpmt", "countryReports", "Aggregated", "Country endorsed")).toBe(false);
    expect(canTransitionOperationalRecord("cpmt", "countryReports", "Country endorsed", "CPMT validated")).toBe(true);
    expect(canTransitionOperationalRecord("national-coordinator", "countryReports", "CPMT validated", "Locked")).toBe(false);
    expect(canTransitionOperationalRecord("platform-admin", "countryReports", "CPMT validated", "Locked")).toBe(false);
    expect(canTransitionOperationalRecord("platform-admin", "reportingCycles", "Draft", "Scheduled")).toBe(true);
  });

  test("WF-008 enforces preparation, adjustment, freeze and transition authority in backend and offline policy", () => {
    const { domain } = memoryDomain();
    const report = domain.operationsSnapshot("national-coordinator").countryReports[0];
    expect(() => domain.updateOperationalRecord("cpmt", "countryReports", report.id, {
      expectedVersion: report.version, patch: { narratives: report.narratives }, reason: "Attempt country-authored narrative edit"
    })).toThrow(/cannot update this record type/i);
    expect(() => domain.updateOperationalRecord("platform-admin", "countryReports", report.id, {
      expectedVersion: report.version, patch: { narratives: report.narratives }, reason: "Attempt administrative narrative edit"
    })).toThrow(/cannot update this record type/i);
    expect(() => domain.updateOperationalRecord("programme-assistant", "countryReports", report.id, {
      expectedVersion: report.version, patch: { narratives: report.narratives }, reason: "Attempt delegated preparation edit"
    })).toThrow(/cannot update this record type/i);
    expect(() => domain.performOperationalAction("cpmt", "countryReports", report.id, "adjustments", {
      expectedVersion: report.version, projectId: report.sourceProjects[0].projectId, include: false,
      category: "Data-quality exclusion", evidenceVersionIds: ["DV-KEN-REG-001"], reason: "Attempt country basket adjustment"
    })).toThrow(/National Coordinator/i);
    expect(() => domain.transitionOperationalRecord("national-coordinator", "countryReports", report.id, {
      expectedVersion: report.version, status: "Aggregated", reason: "Attempt to bypass snapshot freeze"
    })).toThrow(/cannot transition/i);
    for (const role of ["programme-assistant", "cpmt", "platform-admin"] as const) {
      expect(() => domain.freezeCountryReport(role, report.id, { expectedVersion: report.version }, `${role}-freeze-denied`)).toThrow(/cannot freeze reporting data/i);
    }

    expect(useOperationalStore.getState().updateRecord("cpmt", "countryReports", report.id, report.version, { narratives: report.narratives }, "Attempt offline edit")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().updateRecord("platform-admin", "countryReports", report.id, report.version, { narratives: report.narratives }, "Attempt offline administrative edit")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().updateRecord("programme-assistant", "countryReports", report.id, report.version, { narratives: report.narratives }, "Attempt offline delegated preparation")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().transitionRecord("national-coordinator", "countryReports", report.id, report.version, "Aggregated", "Attempt offline bypass")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().freezeCountryReport("cpmt", report.id, report.version, "cpmt-freeze-denied")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().freezeCountryReport("platform-admin", report.id, report.version, "admin-freeze-denied")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().freezeCountryReport("programme-assistant", report.id, report.version, "pa-freeze-denied")).toMatchObject({ ok: false });
  });

  test("WF-008 allows a Programme Assistant only the active delegated endorsement", () => {
    const frozenState = initialBackendState();
    const source = frozenState.operations.countryReports[0];
    frozenState.operations.countryReports[0] = {
      ...source,
      status: "Aggregated",
      snapshot: calculateAmrSnapshot(source, "2026-08-23T10:00:00.000Z", frozenState.operations.reportingCycles[0])
    };
    frozenState.operations.delegations[0] = { ...frozenState.operations.delegations[0], startDate: "2020-01-01", endDate: "2099-12-31" };
    const { domain } = memoryDomain((backend) => { backend.operations = structuredClone(frozenState.operations); });
    const report = domain.operationsSnapshot("programme-assistant").countryReports[0];
    const endorsed = domain.transitionOperationalRecord("programme-assistant", "countryReports", report.id, {
      expectedVersion: report.version, status: "Country endorsed", reason: "Delegated country endorsement"
    }).result as typeof report;
    expect(endorsed.endorsement).toMatchObject({ personId: "PER-KEN-002", appointmentId: "APT-KEN-NC-001", delegationId: "DLG-KEN-NC-PA-001" });

    useOperationalStore.getState().replaceSnapshot(frozenState.operations);
    const offline = useOperationalStore.getState().countryReports[0];
    expect(useOperationalStore.getState().transitionRecord("programme-assistant", "countryReports", offline.id, offline.version, "Country endorsed", "Delegated offline endorsement")).toMatchObject({ ok: true });

    const revoked = memoryDomain((backend) => {
      backend.operations = structuredClone(frozenState.operations);
      backend.operations.delegations[0] = { ...backend.operations.delegations[0], status: "Revoked", revokedAt: "2026-08-22T00:00:00.000Z" };
    });
    const revokedReport = revoked.domain.operationsSnapshot("programme-assistant").countryReports[0];
    expect(() => revoked.domain.transitionOperationalRecord("programme-assistant", "countryReports", revokedReport.id, {
      expectedVersion: revokedReport.version, status: "Country endorsed", reason: "Expired authority attempt"
    })).toThrow(/authorized owner/i);
  });

  test("WF-008 denies National Coordinator validation and lock transitions", () => {
    const validation = memoryDomain((backend) => {
      const report = backend.operations.countryReports[0];
      backend.operations.countryReports[0] = {
        ...report, status: "Country endorsed",
        snapshot: calculateAmrSnapshot(report, "2026-08-23T10:00:00.000Z", backend.operations.reportingCycles[0])
      };
    });
    const endorsed = validation.domain.operationsSnapshot("national-coordinator").countryReports[0];
    expect(() => validation.domain.transitionOperationalRecord("national-coordinator", "countryReports", endorsed.id, {
      expectedVersion: endorsed.version, status: "CPMT validated", reason: "Attempt self-validation"
    })).toThrow(/authorized owner/i);

    const locking = memoryDomain((backend) => {
      const report = backend.operations.countryReports[0];
      backend.operations.countryReports[0] = {
        ...report, status: "CPMT validated",
        snapshot: calculateAmrSnapshot(report, "2026-08-23T10:00:00.000Z", backend.operations.reportingCycles[0])
      };
    });
    const validated = locking.domain.operationsSnapshot("national-coordinator").countryReports[0];
    expect(() => locking.domain.transitionOperationalRecord("national-coordinator", "countryReports", validated.id, {
      expectedVersion: validated.version, status: "Locked", reason: "Attempt country lock"
    })).toThrow(/authorized owner/i);
  });

  test("WF-008 reserves locked-output generation for CPMT", async () => {
    const { domain } = memoryDomain((backend) => {
      const report = backend.operations.countryReports[0];
      backend.operations.countryReports[0] = {
        ...report, status: "Locked",
        snapshot: calculateAmrSnapshot(report, "2026-08-22T10:00:00.000Z", backend.operations.reportingCycles[0])
      };
    });
    const report = domain.operationsSnapshot("cpmt").countryReports[0];
    await expect(domain.generateCountryReportOutputs("national-coordinator", report.id, {
      expectedVersion: report.version, reason: "Attempt country output generation"
    })).rejects.toThrow(/cannot generate annual-report outputs/i);
    await expect(domain.generateCountryReportOutputs("platform-admin", report.id, {
      expectedVersion: report.version, reason: "Attempt administrative output generation"
    })).rejects.toThrow(/cannot generate annual-report outputs/i);
  });

  test("OPS-AMR-EVIDENCE SYS-009 AMR-010 AMR-011 records evidence and effective independent appointments without fabricating committee action", () => {
    const report = useOperationalStore.getState().countryReports[0];
    expect(useOperationalStore.getState().freezeCountryReport("national-coordinator", report.id, report.version, "unit-amr-freeze")).toMatchObject({ ok: true });
    const frozen = useOperationalStore.getState().countryReports[0];
    expect(useOperationalStore.getState().transitionRecord("national-coordinator", "countryReports", frozen.id, frozen.version, "Country endorsed", "I attest that this frozen country result is complete.")).toMatchObject({ ok: true });
    const endorsed = useOperationalStore.getState().countryReports[0];
    expect(endorsed.endorsement).toMatchObject({ personId: "PER-KEN-001", appointmentId: "APT-KEN-NC-001", snapshotId: endorsed.snapshot?.id, attestation: "I attest that this frozen country result is complete." });
    expect(endorsed.endorsement?.committeeId).toBeUndefined();
    expect(useOperationalStore.getState().transitionRecord("cpmt", "countryReports", endorsed.id, endorsed.version, "CPMT validated", "Independent validation completed.")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().countryReports[0].validation).toMatchObject({ appointmentId: "APT-CPMT-ECA-001", findings: ["Independent validation completed."], snapshotId: endorsed.snapshot?.id });
    expect(useOperationalStore.getState().countryReports[0].reviewHistory.map((item) => item.type)).toEqual(["Endorsed", "Validated"]);
  });

  test("OPS-AMR-IDEMPOTENCY replays one frozen snapshot without duplicate audit events", () => {
    const report = useOperationalStore.getState().countryReports[0];
    expect(useOperationalStore.getState().freezeCountryReport("national-coordinator", report.id, report.version, "amr-idempotency-1")).toMatchObject({ ok: true });
    const version = useOperationalStore.getState().countryReports[0].version;
    const auditCount = useOperationalStore.getState().auditEvents.length;
    expect(useOperationalStore.getState().freezeCountryReport("national-coordinator", report.id, report.version, "amr-idempotency-1")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().countryReports[0].version).toBe(version);
    expect(useOperationalStore.getState().auditEvents).toHaveLength(auditCount);
  });

  test("AMR transition retries retain one endorsement and validation audit event", () => {
    const report = useOperationalStore.getState().countryReports[0];
    useOperationalStore.getState().freezeCountryReport("national-coordinator", report.id, report.version, "transition-freeze");
    const frozen = useOperationalStore.getState().countryReports[0];
    useOperationalStore.getState().transitionRecord("national-coordinator", "countryReports", frozen.id, frozen.version, "Country endorsed", "Attested frozen results", "transition-endorse");
    const endorsedVersion = useOperationalStore.getState().countryReports[0].version;
    const endorsedAuditCount = useOperationalStore.getState().auditEvents.length;
    useOperationalStore.getState().transitionRecord("national-coordinator", "countryReports", frozen.id, frozen.version, "Country endorsed", "Attested frozen results", "transition-endorse");
    expect(useOperationalStore.getState().countryReports[0].version).toBe(endorsedVersion);
    expect(useOperationalStore.getState().auditEvents).toHaveLength(endorsedAuditCount);
    const endorsed = useOperationalStore.getState().countryReports[0];
    useOperationalStore.getState().transitionRecord("cpmt", "countryReports", endorsed.id, endorsed.version, "CPMT validated", "Independent validation", "transition-validate");
    const validatedVersion = useOperationalStore.getState().countryReports[0].version;
    useOperationalStore.getState().transitionRecord("cpmt", "countryReports", endorsed.id, endorsed.version, "CPMT validated", "Independent validation", "transition-validate");
    expect(useOperationalStore.getState().countryReports[0].version).toBe(validatedVersion);
  });

  test("AMR-016 resolves active appointment and delegation recipients and deduplicates due events", () => {
    const state = initialOperationalState();
    const report = state.countryReports[0];
    state.reportingCycles[0] = { ...state.reportingCycles[0], endorsementDueAt: "2026-08-22T00:00:00.000Z", countryDueAt: "2026-08-22T00:00:00.000Z" };
    const recipients = countryReportNotificationRecipients(state, report, "country", "2026-08-15T00:00:00.000Z");
    expect(recipients.appointmentIds).toEqual(expect.arrayContaining(["APT-KEN-NC-001", "APT-KEN-PA-001"]));
    expect(recipients.delegationIds).toEqual(["DLG-KEN-NC-PA-001"]);
    expect(recipients.personIds).toEqual(expect.arrayContaining(["PER-KEN-001", "PER-KEN-002"]));
    const event = countryReportDueNotification(state, report.id, "2026-08-15T00:00:00.000Z");
    expect(event).toMatchObject({ type: "Due approaching", recipientDelegationIds: ["DLG-KEN-NC-PA-001"] });
    state.countryReports[0] = { ...report, events: [...report.events, event!] };
    expect(countryReportDueNotification(state, report.id, "2026-08-15T00:00:00.000Z")).toBeNull();
    state.appointments[0] = { ...state.appointments[0], status: "Inactive" };
    state.appointments[1] = { ...state.appointments[1], status: "Inactive" };
    state.countryReports[0] = report;
    expect(countryReportDueNotification(state, report.id, "2026-08-15T00:00:00.000Z")).toBeNull();
  });

  test("AMR-017 detects divergent offline drafts and never treats identical server versions as conflicts", () => {
    const server = initialOperationalState();
    const local = initialOperationalState();
    expect(countryReportDraftConflicts(local, server)).toEqual([]);
    local.countryReports[0] = {
      ...local.countryReports[0], version: local.countryReports[0].version + 1, updatedAt: "2026-08-22T12:00:00.000Z",
      narratives: { ...local.countryReports[0].narratives, progress: "Recovered offline narrative with cited local evidence." }
    };
    expect(countryReportDraftConflicts(local, server)).toMatchObject([{ id: "AMR-KEN-2026", local: { version: 2 }, server: { version: 1 } }]);
    server.countryReports[0] = { ...local.countryReports[0] };
    expect(countryReportDraftConflicts(local, server)).toEqual([]);
  });

  test("WF-019 OPS-REPORTING-FOUR-EYES blocks activation without two distinct approvals", () => {
    const state = initialOperationalState();
    state.reportingCycles[0] = { ...state.reportingCycles[0], status: "Scheduled", scopeCountries: ["KEN"], programmeIds: ["PRG-KEN-OP8"], approvals: [state.reportingCycles[0].approvals[0]] };
    useOperationalStore.getState().replaceSnapshot(state);
    const cycle = useOperationalStore.getState().reportingCycles[0];
    expect(useOperationalStore.getState().transitionRecord("platform-admin", "reportingCycles", cycle.id, cycle.version, "Open", "Activate annual cycle")).toMatchObject({ ok: false });
    useOperationalStore.getState().replaceSnapshot({ ...state, reportingCycles: [{ ...cycle, approvals: initialOperationalState().reportingCycles[0].approvals }] });
    expect(useOperationalStore.getState().transitionRecord("platform-admin", "reportingCycles", cycle.id, cycle.version, "Open", "Activate annual cycle")).toMatchObject({ ok: true });
  });

  test("RCA-009 resolves preparer, endorser, validator and escalation appointments with approved expiring exceptions", () => {
    const state = initialOperationalState();
    const cycle = { ...state.reportingCycles[0], status: "Draft", scopeCountries: ["KEN"], programmeIds: ["PRG-KEN-OP8"] };
    expect(reportingCycleAssignmentReadiness(state, cycle, "2026-08-22T00:00:00.000Z")).toMatchObject({ ready: true, countries: [{ countryCode: "KEN", missing: [] }] });
    state.appointments[0] = { ...state.appointments[0], status: "Revoked", approved: false };
    expect(reportingCycleAssignmentReadiness(state, cycle, "2026-08-22T00:00:00.000Z").countries[0].missing).toContain("Endorser");
    cycle.assignmentExceptions = [{ role: "Endorser", appointmentId: "APT-KEN-NSC-004", reason: "Approved temporary country endorsement coverage", approvedBy: "platform-admin", expiresAt: "2026-09-30" }];
    const exception = reportingCycleAssignmentReadiness(state, cycle, "2026-08-22T00:00:00.000Z");
    expect(exception).toMatchObject({ ready: true });
    expect(exception.countries[0].endorserAppointmentIds).toEqual(["APT-KEN-NSC-004"]);
    expect(reportingCycleAssignmentReadiness(state, cycle, "2026-10-01T00:00:00.000Z").countries[0].missing).toContain("Endorser");
  });

  test("WF-008 persists byte-checksummed AMR artifacts once and retains them through replay and supersession", async () => {
    const { domain, state, reportOutput } = memoryDomain((backend) => {
      const report = backend.operations.countryReports[0];
      const snapshot = calculateAmrSnapshot(report, "2026-08-22T10:00:00.000Z", backend.operations.reportingCycles[0]);
      backend.operations.countryReports[0] = { ...report, status: "Locked", snapshot };
    });
    const locked = domain.operationsSnapshot("cpmt").countryReports.find((item) => item.id === "AMR-KEN-2026")!;
    const generated = await domain.generateCountryReportOutputs("cpmt", locked.id, {
      expectedVersion: locked.version,
      reason: "Generate immutable report artifacts",
      idempotencyKey: "TEST-AMR-IMMUTABLE-OUTPUTS"
    }, "TEST-AMR-IMMUTABLE-OUTPUTS");
    const outputs = generated.result.manifest.outputs;
    expect(outputs.map((item) => item.format)).toEqual(["docx", "xlsx", "pdf", "json"]);
    for (const output of outputs) {
      const stored = reportOutput(output.id)!;
      expect(stored.reportId).toBe(locked.id);
      expect(stored.size).toBe(stored.content.length);
      expect(output).toMatchObject({
        checksum: `sha256:${createHash("sha256").update(stored.content).digest("hex")}`,
        size: stored.content.length,
        sourceReportVersion: locked.version
      });
    }
    const replay = await domain.generateCountryReportOutputs("cpmt", locked.id, {
      expectedVersion: locked.version,
      reason: "Replay immutable report artifacts",
      idempotencyKey: "TEST-AMR-IMMUTABLE-OUTPUTS"
    });
    expect(replay.result.manifest.idempotentReplay).toBe(true);
    expect(replay.result.manifest.outputs.map((item) => item.id)).toEqual(outputs.map((item) => item.id));
    const beforeSupersession = new Map(outputs.map((output) => [output.id, Buffer.from(reportOutput(output.id)!.content)]));
    const current = state().operations.countryReports.find((item) => item.id === locked.id)!;
    domain.performOperationalAction("platform-admin", "countryReports", current.id, "reopen", {
      expectedVersion: current.version,
      reason: "Open a governed successor without rewriting retained outputs"
    }, "TEST-AMR-IMMUTABLE-REOPEN");
    expect(state().operations.countryReports.find((item) => item.id === locked.id)?.status).toBe("Superseded");
    for (const output of outputs) expect(reportOutput(output.id)!.content).toEqual(beforeSupersession.get(output.id));
  });

  test("WF-008 repairs legacy metadata-only AMR output sets with transactionally stored bytes", async () => {
    const idempotencyKey = "TEST-AMR-LEGACY-OUTPUT-REPAIR";
    const { domain, state, reportOutput } = memoryDomain((backend) => {
      const report = backend.operations.countryReports[0];
      const snapshot = calculateAmrSnapshot(report, "2026-08-22T10:00:00.000Z", backend.operations.reportingCycles[0]);
      backend.operations.countryReports[0] = {
        ...report,
        status: "Locked",
        snapshot,
        outputVersions: [{
          id: "AMR-LEGACY-METADATA-ONLY",
          format: "json",
          generatedAt: "2026-08-22T10:05:00.000Z",
          snapshotId: snapshot.id,
          checksum: "sha256:legacy-input-hash",
          templateSetVersion: backend.operations.reportingCycles[0].templateSetVersion
        }]
      };
      backend.operations.idempotency[idempotencyKey] = { resultId: report.id, at: "2026-08-22T10:05:00.000Z" };
    });

    const locked = state().operations.countryReports[0];
    const repaired = await domain.generateCountryReportOutputs("cpmt", locked.id, {
      expectedVersion: locked.version,
      reason: "Repair an output set created before byte persistence",
      idempotencyKey
    });

    expect(repaired.result.manifest.idempotentReplay).toBeUndefined();
    expect(repaired.result.manifest.outputs).toHaveLength(4);
    expect(repaired.result.manifest.outputs.map((output) => output.id)).not.toContain("AMR-LEGACY-METADATA-ONLY");
    expect(state().operations.countryReports[0].outputVersions).toEqual(repaired.result.manifest.outputs);
    for (const output of repaired.result.manifest.outputs) {
      const stored = reportOutput(output.id)!;
      expect(`sha256:${createHash("sha256").update(stored.content).digest("hex")}`).toBe(output.checksum);
    }
  });

  test("AMR-012 AMR-014 reopens only by supersession and retains the locked snapshot, outputs, impact and chronological history", () => {
    const { domain } = memoryDomain((backend) => {
      const report = backend.operations.countryReports[0];
      const snapshot = calculateAmrSnapshot(report, "2026-08-22T10:00:00.000Z", backend.operations.reportingCycles[0]);
      backend.operations.countryReports[0] = { ...report, status: "Locked", snapshot, reviewHistory: [{ type: "Locked", at: "2026-08-22T10:00:00.000Z", actor: "demo-cpmt", appointmentId: "APT-CPMT-ECA-001", snapshotId: snapshot.id, reason: "Validated country report locked" }], outputVersions: [{ id: "AMR-PDF-LOCKED", format: "pdf", generatedAt: "2026-08-22T10:05:00.000Z", snapshotId: snapshot.id, checksum: "sha256:locked-output", templateSetVersion: "AMR-TPL-2026.1" }] };
    });
    const original = domain.operationsSnapshot("platform-admin").countryReports[0];
    const successor = domain.performOperationalAction("platform-admin", "countryReports", original.id, "reopen", { expectedVersion: original.version, reason: "Material correction requires a governed revision" }, "TEST-AMR-REOPEN").result as typeof original;
    const after = domain.operationsSnapshot("platform-admin");
    expect(after.countryReports.find((item) => item.id === original.id)).toMatchObject({ status: "Superseded", supersededById: successor.id, outputVersions: [{ id: "AMR-PDF-LOCKED" }] });
    expect(successor).toMatchObject({ status: "Returned", supersedesId: original.id, snapshot: undefined, reopenImpact: { sourceReportId: original.id, retainedOutputIds: ["AMR-PDF-LOCKED"], affectedRecordIds: [original.id, successor.id] } });
    expect(successor.reviewHistory.map((item) => item.type)).toEqual(["Locked", "Reopened"]);
    expect(after.auditEvents.filter((event) => event.correlationId === "TEST-AMR-REOPEN").map((event) => event.action)).toEqual(["countryReports.superseded", "countryReports.reopen.successor"]);
  });

  test("OPS-CONCURRENCY rejects stale master-data writes", () => {
    const before = useOperationalStore.getState().organizations[0];
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "organizations", before.id, before.version, { status: "Active applicant" }, "Current application opened")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "organizations", before.id, before.version, { status: "Inactive" }, "Stale change")).toMatchObject({ ok: false, conflict: true });
  });

  test("OPS-OFFLINE-GOVERNANCE matches committee, programme and reporting-cycle server safeguards", () => {
    const state = initialOperationalState();
    const draftCycle = { ...state.reportingCycles[0], status: "Draft", approvals: [...state.reportingCycles[0].approvals] };
    useOperationalStore.getState().replaceSnapshot({ ...state, reportingCycles: [draftCycle] });
    expect(useOperationalStore.getState().updateRecord("platform-admin", "reportingCycles", draftCycle.id, draftCycle.version, { title: "Edited offline configuration" }, "Material draft edit")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().reportingCycles[0].approvals).toEqual([]);

    const draftCommitteeState = initialOperationalState();
    draftCommitteeState.committees[0] = { ...draftCommitteeState.committees[0], status: "Draft" };
    useOperationalStore.getState().replaceSnapshot(draftCommitteeState);
    expect(useOperationalStore.getState().updateRecord("programme-assistant", "committees", "COM-KEN-NSC", 1, { mandate: "Prepared revised mandate" }, "Prepare governance record")).toMatchObject({ ok: true });
    const updatedDraft = useOperationalStore.getState().committees[0];
    expect(useOperationalStore.getState().updateRecord("programme-assistant", "committees", updatedDraft.id, updatedDraft.version, { status: "Active" }, "Attempt self-activation")).toMatchObject({ ok: false });

    const unready = initialOperationalState();
    unready.programmes[1] = { ...unready.programmes[1], status: "Preparing strategy" };
    useOperationalStore.getState().replaceSnapshot(unready);
    expect(useOperationalStore.getState().updateRecord("platform-admin", "programmes", unready.programmes[1].id, unready.programmes[1].version, { status: "Active" }, "Attempt unready activation")).toMatchObject({ ok: false, errors: expect.arrayContaining([expect.stringContaining("activation prerequisites")]) });
  });

  test("OPS-AUDIT appends immutable before/after evidence for each governed update", () => {
    const first = useOperationalStore.getState().organizations[0];
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "organizations", first.id, first.version, { status: "Active applicant" }, "Application opened")).toMatchObject({ ok: true });
    const firstEvent = useOperationalStore.getState().auditEvents[0];
    const second = useOperationalStore.getState().organizations[0];
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "organizations", second.id, second.version, { status: "Active grantee" }, "Grant activated")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().auditEvents[0]).toEqual(firstEvent);
    expect(useOperationalStore.getState().auditEvents.at(-1)).toMatchObject({ beforeVersion: 2, afterVersion: 3, targetId: first.id });
  });

  test("OPS-CORRECTION-SOD ACR-004 blocks the requester and permits an independent approver", () => {
    const correction = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("national-coordinator", "corrections", correction.id, correction.version, "Authorized", "Approve own request")).toMatchObject({ ok: false });
    expect(useOperationalStore.getState().transitionRecord("cpmt", "corrections", correction.id, correction.version, "Authorized", "Independent evidence and impact review complete")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().corrections[0]).toMatchObject({ status: "Evidence verified", approvals: [{ role: "cpmt", decision: "Approved" }] });
    expect(useOperationalStore.getState().auditEvents.at(-1)).toMatchObject({ action: "corrections.transition.Authorized", beforeVersion: 1, afterVersion: 2 });
    const partiallyApproved = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("platform-admin", "corrections", correction.id, partiallyApproved.version, "Authorized", "Second independent high-risk approval")).toMatchObject({ ok: true });
    expect(useOperationalStore.getState().corrections[0]).toMatchObject({ status: "Authorized", approvals: [{ role: "cpmt" }, { role: "platform-admin" }] });
  });

  test("ACR-002 creates a complete correction against one frozen target version and rejects stale originals", () => {
    let backendState = initialBackendState();
    const reportSource = backendState.operations.countryReports[0];
    const evidence = backendState.operations.documents.find((item) => item.versions.some((version) => version.id === "DV-KEN-D20-001"))!;
    evidence.scope = { ...evidence.scope, recordIds: [...(evidence.scope.recordIds || []), reportSource.id] };
    let revision = 1;
    const database = {
      db: { exec: () => undefined }, state: () => structuredClone(backendState),
      writeState: (next: typeof backendState) => { backendState = structuredClone(next); revision += 1; return { revision, updatedAt: "2026-08-22T12:00:00.000Z" }; }, audit: () => undefined
    } as unknown as ConstructorParameters<typeof BackendDomain>[0];
    const domain = new BackendDomain(database);
    const report = domain.operationsSnapshot("cpmt").countryReports.find((item) => item.id === reportSource.id)!;
    const created = domain.createOperationalRecord("cpmt", "corrections", {
      status: "Applied", approvals: [{ actor: "forged" }], reconciliation: [{ system: "forged", status: "Acknowledged" }], targetCollection: "countryReports", targetId: report.id, targetVersion: report.version,
      fieldName: "reportingYear", originalValue: String(report.reportingYear), proposedValue: "2025",
      reason: "Verified reporting-period correction", severity: "Medium", evidenceVersionIds: ["DV-KEN-D20-001"],
      impact: ["Country report", "Annual reporting outputs"], scope: report.scope
    }, "TEST-ACR-CREATE").result;
    expect(created).toMatchObject({ status: "Requested", approvals: [], reconciliation: [], requester: "PER-CPMT-ECA-001", requesterAppointmentId: "APT-CPMT-ECA-001", targetVersion: report.version, originalValue: String(report.reportingYear), evidenceVersionIds: ["DV-KEN-D20-001"] });
    expect(() => domain.createOperationalRecord("cpmt", "corrections", {
      status: "Requested", targetCollection: "countryReports", targetId: report.id, targetVersion: report.version - 1,
      fieldName: "reportingYear", originalValue: String(report.reportingYear), proposedValue: "2024", reason: "Stale request",
      severity: "Medium", evidenceVersionIds: ["DV-KEN-D20-001"], impact: ["Country report"], scope: report.scope
    })).toThrow(/stale/);
  });

  test("WF-012 ACR-006 ACR-007 applies one authorized correction atomically, idempotently and records every derived impact", () => {
    let backendState = initialBackendState();
    let revision = 1;
    const database = {
      db: { exec: () => undefined }, state: () => structuredClone(backendState),
      writeState: (next: typeof backendState) => { backendState = structuredClone(next); revision += 1; return { revision, updatedAt: "2026-08-22T12:00:00.000Z" }; }, audit: () => undefined
    } as unknown as ConstructorParameters<typeof BackendDomain>[0];
    const domain = new BackendDomain(database);
    const correction = domain.operationsSnapshot("cpmt").corrections[0];
    const firstApproval = domain.transitionOperationalRecord("cpmt", "corrections", correction.id, {
      expectedVersion: correction.version, status: "Authorized", reason: "Independent evidence review complete"
    }, "TEST-ACR-AUTH").result as CorrectionRequest;
    expect(firstApproval.status).toBe("Evidence verified");
    const authorized = domain.transitionOperationalRecord("platform-admin", "corrections", correction.id, {
      expectedVersion: firstApproval.version, status: "Authorized", reason: "Second independent high-risk approval"
    }, "TEST-ACR-AUTH-SECOND").result as CorrectionRequest;
    expect(authorized).toMatchObject({ status: "Authorized", approvals: [{ role: "cpmt" }, { role: "platform-admin" }] });
    const applied = domain.transitionOperationalRecord("platform-admin", "corrections", correction.id, {
      expectedVersion: authorized.version, status: "Applied", reason: "Apply source correction and enqueue derived refresh"
    }, "TEST-ACR-APPLY", "TEST-ACR-APPLY-ONCE").result as CorrectionRequest;
    const after = domain.operationsSnapshot("platform-admin");
    expect(after.corrections[0]).toMatchObject({ status: "Applied", appliedTargetVersion: 2, impactManifest: { correlationId: "TEST-ACR-APPLY", affectedCounts: { targetRecords: 1 }, recalculationResults: expect.any(Array) } });
    expect(backendState.records.find((item) => item.id === correction.targetId)?.values.project_status).toBe("Completed");
    const recordVersion = backendState.records.find((item) => item.id === correction.targetId)?.version;
    domain.transitionOperationalRecord("platform-admin", "corrections", correction.id, {
      expectedVersion: authorized.version, status: "Applied", reason: "Safe retry"
    }, "TEST-ACR-APPLY-RETRY", "TEST-ACR-APPLY-ONCE");
    expect(backendState.records.find((item) => item.id === correction.targetId)?.version).toBe(recordVersion);
    expect(domain.operationsSnapshot("platform-admin").corrections[0].version).toBe(applied.version);
  });

  test("ACR-008 preserves a locked report and its outputs while creating a corrected superseding report", () => {
    let backendState = initialBackendState();
    const source = backendState.operations.countryReports[0];
    const locked = {
      ...source, status: "Locked" as const, snapshot: calculateAmrSnapshot(source, "2026-08-22T12:00:00.000Z", backendState.operations.reportingCycles[0]),
      outputVersions: [{ id: "AMR-PDF-ORIGINAL", format: "pdf" as const, generatedAt: "2026-08-22T12:00:00.000Z", snapshotId: "SNP-ORIGINAL", checksum: "sha256:original", templateSetVersion: "AMR-TPL-2026.1" }]
    };
    backendState.operations.countryReports[0] = locked;
    backendState.operations.corrections[0] = {
      ...backendState.operations.corrections[0], id: "COR-LOCKED-AMR", code: "COR-LOCKED-AMR", status: "Authorized", targetCollection: "countryReports", targetId: locked.id,
      targetVersion: locked.version, fieldName: "reportingYear", originalValue: String(locked.reportingYear), proposedValue: "2025", minimumApprovals: 1, recalculationRequired: true
    };
    let revision = 1;
    const database = {
      db: { exec: () => undefined }, state: () => structuredClone(backendState),
      writeState: (next: typeof backendState) => { backendState = structuredClone(next); revision += 1; return { revision, updatedAt: "2026-08-22T12:00:00.000Z" }; }, audit: () => undefined
    } as unknown as ConstructorParameters<typeof BackendDomain>[0];
    const domain = new BackendDomain(database);
    domain.transitionOperationalRecord("platform-admin", "corrections", "COR-LOCKED-AMR", {
      expectedVersion: 1, status: "Applied", reason: "Apply through a superseding report without mutating the locked output"
    }, "TEST-ACR-LOCKED");
    const after = domain.operationsSnapshot("platform-admin");
    const original = after.countryReports.find((item) => item.id === locked.id)!;
    const successor = after.countryReports.find((item) => item.supersedesId === locked.id)!;
    expect(original).toMatchObject({ status: "Superseded", outputVersions: [{ id: "AMR-PDF-ORIGINAL", checksum: "sha256:original" }] });
    expect(successor).toMatchObject({ status: "Returned", reportingYear: 2025, outputVersions: [], supersedesId: locked.id });
  });

  test("ACR-012 rejects missing, withdrawn, inaccessible or unproven correction evidence", () => {
    const valid = initialOperationalState();
    expect(governedEvidenceIssues(valid, "cpmt", valid.corrections[0].evidenceVersionIds)).toEqual([]);

    const missing = initialOperationalState();
    missing.corrections[0] = { ...missing.corrections[0], evidenceVersionIds: ["DV-NOT-FOUND"] };
    useOperationalStore.getState().replaceSnapshot(missing);
    let correction = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("cpmt", "corrections", correction.id, correction.version, "Authorized", "Missing evidence must fail")).toMatchObject({ ok: false, errors: [expect.stringContaining("does not exist")] });

    const withdrawn = initialOperationalState();
    withdrawn.documents[0] = { ...withdrawn.documents[0], retentionState: "Withdrawn" };
    useOperationalStore.getState().replaceSnapshot(withdrawn);
    correction = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("cpmt", "corrections", correction.id, correction.version, "Authorized", "Withdrawn evidence must fail")).toMatchObject({ ok: false, errors: [expect.stringContaining("withdrawn")] });

    const inaccessible = initialOperationalState();
    inaccessible.documents[0] = { ...inaccessible.documents[0], scope: { agencyId: "OTHER" } };
    useOperationalStore.getState().replaceSnapshot(inaccessible);
    correction = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("cpmt", "corrections", correction.id, correction.version, "Authorized", "Out-of-scope evidence must fail")).toMatchObject({ ok: false, errors: [expect.stringContaining("authorized scope")] });

    const unproven = initialOperationalState();
    const citedEvidenceId = unproven.corrections[0].evidenceVersionIds[0];
    unproven.documents[0] = { ...unproven.documents[0], versions: unproven.documents[0].versions.map((version) => version.id === citedEvidenceId ? { ...version, checksum: "" } : version) };
    useOperationalStore.getState().replaceSnapshot(unproven);
    correction = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("cpmt", "corrections", correction.id, correction.version, "Authorized", "Checksum is required")).toMatchObject({ ok: false, errors: [expect.stringContaining("checksum")] });
  });

  test("OPS-CORRECTION-STATE ACR-001 ACR-003 ACR-005 ACR-009 ACR-014 enforces field policy, distinct states and source reconciliation", () => {
    expect(correctionFieldPolicy("workflowRecords", "approved_amount")).toMatchObject({ class: "finance", minimumApprovals: 2, recalculationRequired: true });
    expect(allowedTransition("corrections", "Evidence verified", "Authorized")).toBe(true);
    expect(allowedTransition("corrections", "Requested", "Applied")).toBe(false);
    const state = initialOperationalState();
    state.corrections[0] = { ...state.corrections[0], status: "Recalculation pending" };
    useOperationalStore.getState().replaceSnapshot(state);
    const correction = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("platform-admin", "corrections", correction.id, correction.version, "Reconciled", "Close despite pending source")).toMatchObject({ ok: false });
  });

  test("ACR-013 assigns governed SLA ownership, escalation and terminal reminder stop", () => {
    const correction = useOperationalStore.getState().corrections[0];
    expect(correctionWorkflowClass("countryReports", "snapshot", "Locked")).toBe("Locked-snapshot correction");
    expect(correctionWorkflowClass("organizations", "duplicate_merge", "Active")).toBe("Duplicate merge");
    expect(correctionSla("High", "2026-08-03T09:00:00.000Z")).toMatchObject({ dueAt: "2026-08-06T09:00:00.000Z", escalationAt: "2026-08-07T09:00:00.000Z" });
    expect(correction).toMatchObject({ ownerAppointmentId: "APT-CPMT-ECA-001", dueAt: "2026-08-06T09:00:00.000Z", escalationRecipientAppointmentIds: ["APT-CPMT-ECA-001"] });
    expect(correctionSlaState(correction, "2026-08-08T00:00:00.000Z")).toBe("Escalated");
    const terminalState = initialOperationalState();
    terminalState.corrections[0] = { ...terminalState.corrections[0], status: "Triaged", reconciliation: [] };
    useOperationalStore.getState().replaceSnapshot(terminalState);
    const triaged = useOperationalStore.getState().corrections[0];
    expect(useOperationalStore.getState().transitionRecord("cpmt", "corrections", triaged.id, triaged.version, "Rejected", "Evidence disproves proposed value", "correction-terminal")).toMatchObject({ ok: true });
    const rejected = useOperationalStore.getState().corrections[0];
    expect(correctionSlaState(rejected)).toBe("Stopped");
    expect(rejected.notificationEvents.filter((event) => event.type === "Stopped")).toHaveLength(1);
  });

  test("OPS-DOCUMENT-COVERAGE resolves one governed template for every D-code", () => {
    const state = initialOperationalState();
    expect(new Set(state.templates.flatMap((item) => item.documentCodes))).toEqual(new Set(DOCUMENT_CODES));
    expect(state.templates.every((item) => item.documentVersionId && item.lifecyclePhases.length > 0)).toBe(true);
  });

  test("OPS-DOCUMENT-VERSION preserves the cited immutable version", () => {
    const state = initialOperationalState();
    const original = documentVersionById(state, "DV-KEN-CPS-002");
    state.documents[0] = { ...state.documents[0], versions: [...state.documents[0].versions, { ...state.documents[0].versions[0], id: "DV-KEN-CPS-003", versionLabel: "3.0", checksum: "sha256:new", supersedesId: "DV-KEN-CPS-002" }] };
    expect(documentVersionById(state, "DV-KEN-CPS-002")?.version).toEqual(original?.version);
    expect(state.recordLinks[0].documentVersionId).toBe("DV-KEN-CPS-002");
  });

  test("SYS-003 SYS-005 PPC-014 audit attribution preserves canonical envelope and effective authority snapshot", () => {
    const organization = useOperationalStore.getState().organizations[0];
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "organizations", organization.id, organization.version, { status: "Active applicant" }, "Evidence-backed state change")).toMatchObject({ ok: true });
    const updated = useOperationalStore.getState().organizations[0];
    const audit = useOperationalStore.getState().auditEvents.at(-1);
    expect(updated).toMatchObject({ id: organization.id, code: organization.code, version: organization.version + 1, source: organization.source });
    expect(audit).toMatchObject({ actorPersonId: "PER-KEN-001", linkedUserAccountId: "demo-national-coordinator", appointmentIds: ["APT-KEN-NC-001"] });
    expect(audit?.authoritySnapshot).toContain("grant.manage");
    expect(audit?.correlationId).toMatch(/^CORR-/);
  });

  test("PPC-005 delegation is bounded and PPC-008 recusal removes protected record access while PPC-009 preserves quorum evidence", () => {
    const state = initialOperationalState();
    const recusedState = structuredClone(state);
    recusedState.conflictDeclarations = recusedState.conflictDeclarations.map((declaration) => declaration.personId === "PER-KEN-004" && declaration.decisionRecordId === "KEN-DEC-2026-08"
      ? { ...declaration, declaration: "Recused" }
      : declaration);
    const reviewer = authorizationContextForState(recusedState, "reviewer", "2026-08-20T10:00:00Z");
    expect(reviewer.deniedRecordIds).toContain("KEN-DEC-2026-08");
    expect(scopeAllows(reviewer, { id: "KEN-DEC-2026-08", scope: { countryCode: "KEN", programmeId: "PRG-KEN-OP8" } })).toBe(false);
    expect(state.delegations[0].authority.every((authority) => state.appointments.find((item) => item.id === state.delegations[0].delegatingAppointmentId)?.authority.includes(authority))).toBe(true);
    expect(state.delegations[0].startDate >= state.appointments[0].startDate && state.delegations[0].endDate <= (state.appointments[0].endDate || "9999-12-31")).toBe(true);
    expect(committeeQuorum(state, "COM-KEN-NSC", "2026-08-20T10:00:00Z", [], "KEN-DEC-2026-08")).toMatchObject({ met: true, numerator: 3, denominator: 4, ruleVersion: "KEN-NSC-Q1", exclusions: ["PER-KEN-006"] });
  });

  test("WF-017 ORG-002 ORG-003 ORG-004 ORG-005 ORG-010 ORG-013 retain structured identity, contacts, eligibility, relationships and safe bank readiness", () => {
    const state = initialOperationalState();
    const organization = state.organizations[0];
    expect(organization).toMatchObject({ typeCode: "CBO", registrationCountry: "KEN", bankReadiness: { status: "Ready" } });
    expect(organization.addresses[0]).toMatchObject({ type: "Registered", countryCode: "KEN" });
    expect(organization.contactLinks[0]).toMatchObject({ personId: "PER-KEN-003", primary: true });
    expect(organization.eligibility[0]).toMatchObject({ ruleVersion: "KEN-OP8-ELIG-1", evidenceVersionIds: ["DV-KEN-REG-001"] });
    expect(state.organizationRelationships[0]).toMatchObject({ role: "Responsible party", evidenceVersionId: "DV-KEN-REG-001" });
    expect(organization.identityProvenance.legalName).toMatchObject({ importBatch: "BATCH-KEN-2026-01", verificationStatus: "Verified" });
    expect(JSON.stringify(organization.bankReadiness)).not.toMatch(/account|routing|iban|swift/i);
  });

  test("ORG-009 ORG-014 preserves effective status history and derives resolvable quality issues", () => {
    const organization = useOperationalStore.getState().organizations[0];
    expect(useOperationalStore.getState().updateRecord("national-coordinator", "organizations", organization.id, organization.version, { status: "Former grantee" }, "Grant relationship ended after verified closure")).toMatchObject({ ok: true });
    const updated = useOperationalStore.getState().organizations[0];
    expect(updated.statusHistory.at(-1)).toMatchObject({ status: "Former grantee", reason: "Grant relationship ended after verified closure", actor: "demo-national-coordinator" });
    const state = initialOperationalState();
    expect(organizationQuality(state, "ORG-KEN-001")).toEqual(expect.arrayContaining([expect.objectContaining({ id: "duplicate", href: "/workspace/organizations/ORG-KEN-001?tab=quality" })]));
    expect(organizationQuality(state, "ORG-KEN-002")).toEqual(expect.arrayContaining([expect.objectContaining({ id: "eligibility" })]));
    state.organizations[0] = { ...state.organizations[0], contactLinks: [{ ...state.organizations[0].contactLinks[0], personId: "PER-MISSING" }] };
    expect(organizationQuality(state, "ORG-KEN-001")).toEqual(expect.arrayContaining([expect.objectContaining({ id: "contacts" })]));
  });

  test("WF-018 PPC-002 PPC-003 PPC-004 PPC-007 PPC-010 retains effective governance records while protecting contact fields", () => {
    const state = initialOperationalState();
    expect(state.people[0].affiliations[0]).toMatchObject({ organizationId: expect.any(String), title: expect.any(String), startDate: expect.any(String), source: expect.any(String), primary: true });
    expect(state.appointments[0]).toMatchObject({ personId: "PER-KEN-001", roleCode: "NC", authority: expect.arrayContaining(["grant.manage"]), startDate: expect.any(String), status: "Active", appointingBody: expect.any(String), evidenceVersionId: expect.any(String), approved: true });
    expect(state.memberships[0]).toMatchObject({ personId: expect.any(String), seat: expect.any(String), representation: expect.any(String), expertise: expect.any(Array), voting: expect.any(Boolean), functions: expect.any(Array), startDate: expect.any(String), evidenceVersionId: expect.any(String) });
    state.people[2] = { ...state.people[2], contactVisibility: "Restricted" };
    expect(operationalSnapshotForRole(state, "reviewer").people.find((item) => item.id === "PER-KEN-003")).toMatchObject({ email: undefined, phone: undefined });
    expect(operationalSnapshotForRole(state, "platform-admin").people.find((item) => item.id === "PER-KEN-003")?.email).toBe("fatuma.ali@example.invalid");
    state.appointments[0] = { ...state.appointments[0], endDate: "2026-09-01", evidenceVersionId: undefined };
    state.appointments.push({ ...state.appointments[0], id: "APT-KEN-NC-OVERLAP", personId: "PER-KEN-003", evidenceVersionId: "DV-KEN-APT-001" });
    const issues = governanceTermIssues(state, "PRG-KEN-OP8", "2026-08-22T00:00:00.000Z", 90);
    expect(issues).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "appointment-evidence-APT-KEN-NC-001" }),
      expect.objectContaining({ id: "appointment-expiry-APT-KEN-NC-001" }),
      expect.objectContaining({ id: "appointment-overlap-NC" })
    ]));
  });

  test("PPC-011 rejects deactivation while effective appointment or committee dependencies remain", () => {
    let backendState = initialBackendState();
    let revision = 1;
    const database = {
      db: { exec: () => undefined }, state: () => structuredClone(backendState),
      writeState: (next: typeof backendState) => { backendState = structuredClone(next); revision += 1; return { revision, updatedAt: "2026-08-22T12:00:00.000Z" }; },
      audit: () => undefined
    } as unknown as ConstructorParameters<typeof BackendDomain>[0];
    const domain = new BackendDomain(database);
    const snapshot = domain.operationsSnapshot("platform-admin");
    const person = snapshot.people.find((item) => item.id === "PER-KEN-001")!;
    const committee = snapshot.committees.find((item) => item.id === "COM-KEN-NSC")!;
    expect(() => domain.updateOperationalRecord("platform-admin", "people", person.id, {
      expectedVersion: person.version, patch: { status: "Inactive" }, reason: "End service with dependency check"
    })).toThrow(/active appointment/);
    expect(() => domain.updateOperationalRecord("platform-admin", "committees", committee.id, {
      expectedVersion: committee.version, patch: { status: "Inactive" }, reason: "End committee with dependency check"
    })).toThrow(/active membership/);
    expect(domain.operationsSnapshot("platform-admin").people.find((item) => item.id === person.id)?.status).toBe(person.status);
    expect(domain.operationsSnapshot("platform-admin").committees.find((item) => item.id === committee.id)?.status).toBe(committee.status);
  });

  test("WF-011 CPR-001 CPR-007 CPR-008 CPR-012 preserves effective programme versions and computes independent readiness signals", () => {
    const state = initialOperationalState();
    const programme = state.programmes[0];
    expect(programme).toMatchObject({ countryCode: "KEN", gefPhase: "OP8", agencyId: "UNDP", effectiveFrom: "2025-07-01" });
    expect(programme.strategyVersions.at(-1)).toMatchObject({ version: 2, status: "Approved" });
    expect(programmeReadiness(state, programme.id, "2026-08-22T00:00:00Z")).toEqual({ ready: true, blockers: [] });
    const draft = { ...state.calls[0], status: "Draft" };
    state.calls[0] = draft;
    expect(state.programmes.filter((item) => item.countryCode === "KEN" && item.gefPhase === "OP8" && item.agencyId === "UNDP")).toHaveLength(1);
  });

  test("CPR-009 enforces delegated preparation, independent validation, UNDP assurance and platform canonical ownership", () => {
    expect(programmeMaintenanceIssues("programme-assistant", { landscapeRationale: "Prepared update" })).toEqual([]);
    expect(programmeMaintenanceIssues("national-coordinator", { agencyId: "UNDP" })).toContainEqual(expect.stringContaining("canonical"));
    expect(programmeMaintenanceIssues("cpmt", { assurance: { status: "Confirmed" } })).toEqual([]);
    expect(programmeMaintenanceIssues("cpmt", { countryName: "Changed" })).toEqual(["CPMT users are read-only outside assigned assurance fields."]);
    expect(programmeMaintenanceIssues("reviewer", { landscapeRationale: "Changed" })).toEqual(["The active role cannot maintain country programme fields."]);
    expect(canPublishProgrammeStrategy("national-coordinator", "In review")).toBe(true);
    expect(canPublishProgrammeStrategy("national-coordinator", "Approved")).toBe(false);
    expect(canPublishProgrammeStrategy("cpmt", "Approved")).toBe(true);

    const assurance = memoryDomain();
    expect(() => assurance.domain.updateOperationalRecord("cpmt", "programmes", "PRG-KEN-OP8", { expectedVersion: 1, patch: { countryName: "Changed" }, reason: "Unauthorized canonical edit" })).toThrow(/read-only/);
    expect(assurance.domain.updateOperationalRecord("cpmt", "programmes", "PRG-KEN-OP8", { expectedVersion: 1, patch: { assurance: { status: "Confirmed", note: "Reviewed", agencyId: "UNDP" } }, reason: "Assigned assurance review" })).toMatchObject({ result: { assurance: { status: "Confirmed", note: "Reviewed" }, version: 2 } });

    const validation = memoryDomain();
    expect(() => validation.domain.performOperationalAction("national-coordinator", "programmes", "PRG-KEN-OP8", "strategy-versions", { expectedVersion: 1, reason: "Attempt self-approval", strategy: { status: "Approved" } })).toThrow(/cannot publish/);
    expect(validation.domain.performOperationalAction("cpmt", "programmes", "PRG-KEN-OP8", "strategy-versions", { expectedVersion: 1, reason: "Independent CPMT validation", strategy: { status: "Approved" } })).toMatchObject({ result: { strategy: { status: "Approved", version: 3 }, version: 2 } });
  });

  test("GPD-014 GPD-015 GPD-016 GPD-017 GPD-018 GPD-020 GPD-022 validates the complete grant delivery and closure contract", () => {
    const grant = WORKFLOW_SEEDS.find((item) => item.id === "KEN-GRT-014")!;
    expect(grantDeliveryValidation(grant.values, "Active")).toEqual([]);
    const closureIssues = grantDeliveryValidation(grant.values, "Closed");
    expect(closureIssues).toEqual(expect.arrayContaining([
      "Closure requires final technical report evidence.",
      "Open corrective actions must be closed or formally accepted before grant closure."
    ]));
    const closedValues = {
      ...grant.values, closureChecklist: "D22–D24 verified", closureEvidenceComplete: true,
      finalTechnicalReportVersionId: "DV-D22", finalFinancialReportVersionId: "DV-D23", finalIndicatorVersionId: "RES-v3",
      cofinancingActualEvidenceVersionId: "DV-D23", assetSustainabilityVersionId: "DV-D24", finalAcquittalEvidenceVersionId: "DV-ACQ",
      deliveryRisks: JSON.stringify(JSON.parse(String(grant.values.deliveryRisks)).map((item: Record<string, unknown>) => ({ ...item, status: "Closed", closureEvidenceVersionId: "DV-CLOSE", closureVerifiedByAppointmentId: "APT-CPMT-ECA-001" })))
    };
    expect(grantDeliveryValidation(closedValues, "Closed")).toEqual([]);
  });

  test("AMR-002 AMR-003 AMR-004 AMR-007 AMR-009 freezes evaluated candidates, governed adjustments and limited narratives", () => {
    const state = initialOperationalState();
    const report = state.countryReports[0];
    expect(report.candidateEvaluation).toMatchObject({ ruleVersion: state.reportingCycles[0].eligibilityRuleVersion, candidateProjectIds: ["KEN-GRT-014", "KEN-GRT-011", "KEN-GRT-009"] });
    expect(report.narrativeGovernance.progress).toMatchObject({ guidanceVersion: "AMR-NAR-2026.1", maxWords: 180 });
    expect(report.narrativeGovernance.progress.sourceLinks.length).toBeGreaterThan(0);
    const snapshot = calculateAmrSnapshot(report, "2026-08-22T00:00:00Z", state.reportingCycles[0]);
    expect(snapshot).toMatchObject({ eligibilityRuleVersion: "AMR-ELIG-2026.1", indicatorSetVersion: "SGP-IND-OP8.2", includedProjectIds: ["KEN-GRT-014"] });
    expect(validateOperationalPatch("countryReports", report, { narratives: { ...report.narratives, progress: Array(181).fill("word").join(" ") } })).toContain("progress exceeds its configured 180-word limit.");
  });

  test("WF-008 WF-019 AMR-013 produces valid DOCX, XLSX, PDF and JSON bytes from one locked snapshot and template version", async () => {
    const state = initialOperationalState();
    const source = state.countryReports[0];
    const report = { ...source, status: "Locked", snapshot: calculateAmrSnapshot(source, "2026-08-22T00:00:00Z", state.reportingCycles[0]) };
    const generatedAt = "2026-08-22T12:00:00.000Z";
    const [docx, xlsx, pdf, json] = await Promise.all(["docx", "xlsx", "pdf", "json"].map((format) => generateAmrOutput(report, state.reportingCycles[0], format as "docx" | "xlsx" | "pdf" | "json", generatedAt)));
    expect(docx.subarray(0, 4).toString("hex")).toBe("504b0304");
    expect(xlsx.subarray(0, 4).toString("hex")).toBe("504b0304");
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    const docxArchive = await JSZip.loadAsync(docx);
    const documentXml = await docxArchive.file("word/document.xml")!.async("string");
    expect(documentXml).toContain(report.code);
    expect(documentXml).toContain(report.snapshot.id);
    expect(documentXml).toContain("Indicator totals");
    const xlsxArchive = await JSZip.loadAsync(xlsx);
    const worksheetXml = await xlsxArchive.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(worksheetXml).toContain(report.code);
    expect(worksheetXml).toContain("Project count");
    expect(worksheetXml).toContain(String(report.snapshot.projectCount));
    expect(pdf.length).toBeGreaterThan(1_000);
    expect(pdf.toString("latin1")).toContain("/Title");
    expect(JSON.parse(json.toString())).toMatchObject({
      schemaVersion: "sgp-amr-output-v1",
      reportId: report.id,
      snapshot: { id: report.snapshot.id, projectCount: report.snapshot.projectCount },
      templateSetVersion: state.reportingCycles[0].templateSetVersion,
      reconciliation: { projectCount: report.snapshot.projectCount, indicatorTotals: report.snapshot.indicatorTotals }
    });
  });

  test("RCA-004 RCA-005 RCA-006 RCA-007 RCA-008 retains executable schedule, eligibility, section and validation configuration", () => {
    const cycle = initialOperationalState().reportingCycles[0];
    expect([cycle.opensAt, cycle.draftDueAt, cycle.endorsementDueAt, cycle.validationDueAt, cycle.locksAt, cycle.closesAt]).toEqual([...new Set([cycle.opensAt, cycle.draftDueAt, cycle.endorsementDueAt, cycle.validationDueAt, cycle.locksAt, cycle.closesAt])].sort());
    expect(cycle.eligibilityContract.predicates.length).toBeGreaterThan(0);
    expect(cycle.sectionConfiguration).toEqual(expect.arrayContaining([expect.objectContaining({ sectionCode: "progress", maxWords: 180 })]));
    expect(cycle.validationRules).toEqual(expect.arrayContaining([expect.objectContaining({ severity: "Blocking", blocking: true })]));
    expect(cycle.indicatorSetVersion).toMatch(/SGP-IND/);
  });

  test("DOC-002 DOC-003 DOC-004 DOC-005 DOC-006 DOC-007 DOC-008 separates document governance and precise version links", () => {
    const state = initialOperationalState();
    const agreement = state.documents.find((document) => document.documentCode === "D17")!;
    expect(agreement).toMatchObject({ classification: "Restricted", sensitivity: "Protected", rightsStatus: "Cleared", publicationStatus: "Withheld", apiExposure: "Excluded", aiEligibility: "Excluded" });
    expect(agreement.versions[0]).toMatchObject({ id: "DV-KEN-D17-001", mimeType: "application/pdf" });
    expect(state.recordLinks).toContainEqual(expect.objectContaining({ documentVersionId: "DV-KEN-D17-001", hostCollection: "workflowRecords", hostId: "KEN-GRT-014" }));
    expect(state.templates.every((template) => template.templateCode && template.effectiveFrom && template.documentVersionId)).toBe(true);
    expect(state.calls[0].requiredDocumentCodes).toContain("D16");

    const { domain } = memoryDomain();
    const existingVersion = agreement.versions[0];
    expect(() => domain.performOperationalAction("platform-admin", "documents", agreement.id, "versions", {
      expectedVersion: agreement.version,
      reason: "Attempt to append duplicate content",
      fileName: "duplicate.pdf",
      checksum: existingVersion.checksum,
      storageLocator: "controlled://documents/duplicate.pdf"
    })).toThrow(/checksum already exists/i);
  });

  test("GPD-006 keeps D05-D10 concept, baseline, consent, screening and planning evidence linked to the application", () => {
    const state = initialOperationalState();
    const planning = linkedDocuments(state, "workflowRecords", "KEN-PRP-014");
    expect(planning.map((item) => item.document.documentCode).sort()).toEqual(["D05", "D06", "D07", "D08", "D09", "D10"]);
    expect(planning.every((item) => item.version.checksum.startsWith("sha256:") && item.document.lifecyclePhases.includes("P03"))).toBe(true);
    const application = WORKFLOW_SEEDS.find((item) => item.id === "KEN-PRP-014")!;
    expect(application.values).toMatchObject({ conceptPaperOutcome: "Proceed to full proposal", baselineSiteStatus: "Verified", consultationConsentStatus: "Conditional", planningGrantOutcome: "Not requested" });
    expect(String(application.values.planningRevisionHistory)).toContain("v3");
  });
});
