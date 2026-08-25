import { existsSync, statSync } from "node:fs";
import { backendConfig } from "./config";
import { ContentRepository } from "./content";
import { BackendDatabase } from "./database";
import { CANONICAL_GENERIC_WORKFLOW_SEEDS, workflowSeedIntegrityIssues } from "./state";

const command = process.argv[2] || "doctor";
const config = backendConfig();
const database = new BackendDatabase(config);

try {
  if (command === "reset") {
    database.reset();
    console.log(`Temporary backend reset: ${config.databasePath}`);
  } else if (command === "seed") {
    database.seed();
    console.log(`Temporary backend seeded: ${config.databasePath}`);
  } else if (command === "doctor") {
    const content = new ContentRepository(config);
    const state = database.state();
    const required = [
      "public/generated/knowledge/archive-index.json",
      "public/generated/knowledge/editorial-index.json",
      "public/generated/portfolio/data/projects.runtime.json",
      "public/generated/provenance.json"
    ];
    const missing = required.filter((relative) => !existsSync(`${config.rootDir}/${relative}`));
    if (missing.length) throw new Error(`Missing generated backend sources: ${missing.join(", ")}`);
    const workflowIssues = workflowSeedIntegrityIssues(state.records);
    if (workflowIssues.length) throw new Error(`Workflow seed integrity check failed: ${workflowIssues.join(" ")}`);
    console.log(JSON.stringify({
      status: "ready", database: config.databasePath, databaseBytes: statSync(config.databasePath).size,
      journalMode: "wal", workflows: state.records.length, canonicalWorkflowSeeds: CANONICAL_GENERIC_WORKFLOW_SEEDS.length,
      files: database.fileStats(), content: content.stats(), revision: database.revision()
    }, null, 2));
  } else {
    throw new Error(`Unknown command: ${command}`);
  }
} finally {
  database.close();
}
