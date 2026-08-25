import { describe, expect, test } from "vitest";
import { TEST_ROLES } from "../src/auth/roles";
import { migrateLearningProgress } from "../server/internalInfrastructure";
import { BackendDomain } from "../server/domain";
import { initialBackendState } from "../server/state";
import { LEARNING_CATALOGUE_VERSION } from "../src/workspace/learningContract";
import { workspaceConfigForRole } from "../src/workspace/workspaceConfig";

function memoryDomain() {
  let backendState = initialBackendState();
  let revision = 1;
  const database = {
    db: { exec: () => undefined },
    state: () => structuredClone(backendState),
    writeState: (next: typeof backendState) => {
      backendState = structuredClone(next);
      revision += 1;
      return { revision, updatedAt: "2026-08-23T12:00:00.000Z" };
    },
    audit: () => undefined
  } as unknown as ConstructorParameters<typeof BackendDomain>[0];
  return { domain: new BackendDomain(database), state: () => structuredClone(backendState) };
}

describe("account surface evidence", () => {
  test("every signed-in profile exposes an assignment ID, assignment version and access boundary", () => {
    for (const role of TEST_ROLES) {
      const config = workspaceConfigForRole(role);
      const scopeText = config.scope.map((item) => `${item.label}: ${item.value}`).join(" | ");

      expect(scopeText, `${role} assignment identifier`).toMatch(/\bAPT-[A-Z0-9-]+\b/);
      expect(scopeText, `${role} assignment version`).toMatch(/\bv\d+\b/);
      expect(scopeText, `${role} expiry or boundary`).toMatch(/through|expires|term|boundary|excluded|access review/i);
      expect(config.nav.some((item) => item.id === "profile" && item.href === "/workspace/profile"), `${role} profile destination`).toBe(true);
    }
  });

  test("learning progress persists the catalogue version used as completion evidence", () => {
    const { domain, state } = memoryDomain();
    expect(domain.learningProgress("national-coordinator").catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);

    const saved = domain.saveLearningProgress("national-coordinator", {
      expectedVersion: 0,
      progress: { "workspace-essentials": ["understand-scope"] }
    }).result;

    expect(saved.catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);
    expect(state().learningProgress["national-coordinator"]?.catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);
  });

  test("learning-progress migration preserves versioned evidence and labels legacy records", () => {
    const migrated = migrateLearningProgress({
      reviewer: {
        role: "reviewer",
        progress: { "workspace-essentials": ["understand-scope"] },
        catalogueVersion: LEARNING_CATALOGUE_VERSION,
        version: 2,
        updatedAt: "2026-08-23T12:00:00.000Z"
      },
      nsc: {
        role: "nsc",
        progress: { "workspace-essentials": [] },
        version: 1
      }
    });

    expect(migrated.reviewer?.catalogueVersion).toBe(LEARNING_CATALOGUE_VERSION);
    expect(migrated.nsc?.catalogueVersion).toBe("legacy-unversioned");
  });
});
