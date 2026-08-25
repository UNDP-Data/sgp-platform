import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROLE_LABELS, TEST_ROLES } from "../src/auth/roles";
import { ADMIN_CONFIGS } from "../src/admin/adminConfig";
import {
  workspaceConfigForRole, type WorkspaceDestinationId
} from "../src/workspace/workspaceConfig";
import { roleTabScope, workspaceTabContract } from "../src/workspace/workspaceTabModel";

const lines: string[] = [
  "# Role-by-role workspace tab specification",
  "",
  "This register is generated from the same role, navigation and workflow contracts used by the application. It distinguishes a visible navigation tab from the deeper list/detail routes that implement its records and handoffs.",
  "",
  "## Product rules",
  "",
  "- A tab appears only when the active role has a defined task or purpose-bound view.",
  "- Visibility does not replace record, assignment, field, lifecycle or separation-of-duties authorization.",
  "- Every work tab names its workflow, record outcome, handoff and completion evidence.",
  "- Official reporting publication remains a governed CPMT responsibility; country roles work through Results and AMR, while Platform Administration is limited to technical and control-plane oversight.",
  "- Reviewer reference tabs are immutable, assignment-bound context rather than master-data maintenance.",
  ""
];

for (const role of TEST_ROLES) {
  const workspace = workspaceConfigForRole(role);
  lines.push(`## ${ROLE_LABELS[role]}`, "", workspace.intro, "");
  if (role === "platform-admin") {
    lines.push("| Group | Tab | Route | Purpose | Completion |", "| --- | --- | --- | --- | --- |");
    for (const section of ADMIN_CONFIGS[0].sections) {
      const route = section.id === "overview" ? ADMIN_CONFIGS[0].basePath : `${ADMIN_CONFIGS[0].basePath}/${section.id}`;
      lines.push(`| Administration | ${section.label} | \`${route}\` | ${section.description} | ${section.completion} |`);
    }
    lines.push("| Account | Profile | `/workspace/profile` | Review account preferences and assignment boundary. | Saved preference version is confirmed. |", "");
    continue;
  }

  lines.push("| Group | Tab | WF | Mode | Record outcome | Handoff | Complete when |", "| --- | --- | --- | --- | --- | --- | --- |");
  for (const item of workspace.nav) {
    const id = (item.href === "/workspace" ? "overview" : item.href.split("/")[2]) as WorkspaceDestinationId;
    const contract = workspaceTabContract(id);
    const scope = roleTabScope(role, id);
    lines.push(`| ${item.cluster || item.group} | ${item.label} | ${contract.workflowId} | ${scope.modeLabel} | ${contract.outcome} | ${scope.handoff} | ${scope.completeWhen} |`);
  }
  lines.push("");
}

const output = resolve(process.cwd(), "docs/WORKSPACE_TAB_SPECIFICATION.md");
writeFileSync(output, `${lines.join("\n")}\n`);
console.log(`Generated ${output}`);
