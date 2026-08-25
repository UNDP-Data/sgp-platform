#!/usr/bin/env node

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(SCRIPT_DIR, "..");
const RUNTIME_MODULES = "/Users/ben/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules";
const { instance } = await import(`${RUNTIME_MODULES}/@viz-js/viz/dist/viz.cjs`);
const sharpModule = await import(`${RUNTIME_MODULES}/sharp/dist/index.mjs`);
const sharp = sharpModule.default;

const evidencePath = path.resolve(process.argv[2] || path.join(ROOT, "docs/end-to-end-workflow-evidence.json"));
const outputDir = path.resolve(process.argv[3] || "/private/tmp/sgp-workflow-handbook/assets");

const COLORS = {
  navy: "#0B2545",
  blue: "#1F4D78",
  accent: "#2E74B5",
  undp: "#0468B1",
  slate: "#344054",
  muted: "#667085",
  pale: "#EAF1F7",
  paler: "#F5F9FC",
  amber: "#FDF0D5",
  amberLine: "#C17A18",
  green: "#E6F4EF",
  greenLine: "#2E7D5B",
  red: "#FDECEC",
  redLine: "#B54747",
  border: "#B8CAD9",
  external: "#E7E9ED"
};

const ROLE_COLORS = [
  [/programme assistant/i, "#FFB81C"],
  [/national coordinator/i, "#00A5A8"],
  [/reviewer|technical|verifier/i, "#6C63FF"],
  [/nsc|committee/i, "#F28E2B"],
  [/cpmt|global|regional|gm approver/i, "#0468B1"],
  [/platform administrator|platform admin/i, "#0B2545"],
  [/source owner|source preparer|external/i, "#667085"],
  [/signed-in|learner|requester|applicant|grantee/i, "#2E7D5B"]
];

const GROUPS = [
  {
    id: "I",
    title: "Programme foundations and authority",
    workflows: ["WF-011", "WF-017", "WF-018", "WF-019", "WF-030"]
  },
  {
    id: "II",
    title: "Intake, assessment and award",
    workflows: ["WF-001", "WF-002", "WF-003", "WF-004", "WF-015"]
  },
  {
    id: "III",
    title: "Agreement, resources and delivery",
    workflows: ["WF-013", "WF-026", "WF-028", "WF-005"]
  },
  {
    id: "IV",
    title: "Monitoring, results and data quality",
    workflows: ["WF-006", "WF-007", "WF-012", "WF-029"]
  },
  {
    id: "V",
    title: "Finance and authoritative data exchange",
    workflows: ["WF-027", "WF-014", "WF-016"]
  },
  {
    id: "VI",
    title: "Reporting, analytics and knowledge publication",
    workflows: ["WF-008", "WF-031", "WF-010", "WF-009"]
  },
  {
    id: "VII",
    title: "User support and platform stewardship",
    workflows: ["WF-020", "WF-021", "WF-022", "WF-023", "WF-024"]
  },
  {
    id: "VIII",
    title: "Integrated lifecycle capstone",
    workflows: ["WF-025"]
  }
];

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function wrapWords(value, limit = 58) {
  const words = String(value).replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (!line) {
      line = word;
    } else if (`${line} ${word}`.length <= limit) {
      line += ` ${word}`;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.map(escapeHtml).join('<BR ALIGN="LEFT"/>');
}

function roleColor(actor) {
  return ROLE_COLORS.find(([pattern]) => pattern.test(actor))?.[1] || COLORS.accent;
}

function stepLabel(step, index) {
  const actor = escapeHtml(step.actor);
  const action = wrapWords(step.action, 58);
  const result = wrapWords(step.systemResult, 62);
  const tagColor = roleColor(step.actor);
  return `<<TABLE BORDER="0" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="750">
    <TR><TD WIDTH="750" BGCOLOR="${tagColor}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="9"><FONT COLOR="white" POINT-SIZE="13"><B>STEP ${index + 1}  ·  ${actor}</B></FONT></TD></TR>
    <TR><TD WIDTH="750" BGCOLOR="white" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="12"><FONT COLOR="${COLORS.navy}" POINT-SIZE="14"><B>${action}</B></FONT></TD></TR>
    <TR><TD WIDTH="750" BGCOLOR="${COLORS.pale}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="11"><FONT COLOR="${COLORS.slate}" POINT-SIZE="12"><B>SYSTEM CONFIRMATION</B><BR ALIGN="LEFT"/>${result}</FONT></TD></TR>
  </TABLE>>`;
}

function listLabel(items, limit = 70) {
  return items.map((item) => `&#8226; ${wrapWords(item, limit)}`).join('<BR ALIGN="LEFT"/>');
}

function workflowDot(workflow, links) {
  const nodeLines = [];
  const edgeLines = [];
  const preconditions = workflow.preconditions?.length
    ? listLabel(workflow.preconditions, 72)
    : "No workflow-specific preconditions beyond an effective assignment and scope.";
  nodeLines.push(`start [shape=plain, label=<<TABLE BORDER="1" COLOR="${COLORS.border}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="770"><TR><TD WIDTH="770" BGCOLOR="${COLORS.paler}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="12"><FONT COLOR="${COLORS.navy}" POINT-SIZE="12"><B>ENTRY CONDITIONS</B><BR ALIGN="LEFT"/>${preconditions}</FONT></TD></TR></TABLE>>];`);

  workflow.steps.forEach((step, index) => {
    nodeLines.push(`s${index + 1} [shape=plain, label=${stepLabel(step, index)}];`);
    edgeLines.push(index === 0 ? `start -> s1;` : `s${index} -> s${index + 1};`);
  });

  const last = `s${workflow.steps.length}`;
  nodeLines.push(`gate [shape=diamond, width=3.2, height=0.9, fixedsize=false, style="filled", fillcolor="${COLORS.amber}", color="${COLORS.amberLine}", penwidth=1.8, fontname="Arial Bold", fontsize=13, fontcolor="${COLORS.navy}", label="Evidence, scope and\nauthority gate"];`);
  edgeLines.push(`${last} -> gate;`);

  const failureText = workflow.failurePaths?.length
    ? listLabel(workflow.failurePaths, 64)
    : "Validation or authorization failure returns the record without an unauthorized terminal write.";
  nodeLines.push(`failure [shape=plain, label=<<TABLE BORDER="1" COLOR="${COLORS.redLine}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="690"><TR><TD WIDTH="690" BGCOLOR="${COLORS.red}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="11"><FONT COLOR="${COLORS.redLine}" POINT-SIZE="12"><B>RETURN, REJECT OR REWORK</B><BR ALIGN="LEFT"/>${failureText}</FONT></TD></TR></TABLE>>];`);
  nodeLines.push(`terminal [shape=plain, label=<<TABLE BORDER="1" COLOR="${COLORS.greenLine}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="690"><TR><TD WIDTH="690" BGCOLOR="${COLORS.green}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="13"><FONT COLOR="${COLORS.greenLine}" POINT-SIZE="13"><B>COMPLETION</B><BR ALIGN="LEFT"/>${wrapWords(workflow.terminalOutcome, 64)}</FONT></TD></TR></TABLE>>];`);
  edgeLines.push(`gate -> terminal [label="PASS", color="${COLORS.greenLine}", fontcolor="${COLORS.greenLine}"];`);
  edgeLines.push(`gate -> failure [label="BLOCK", color="${COLORS.redLine}", fontcolor="${COLORS.redLine}", style=dashed];`);
  edgeLines.push(`failure -> s1 [label="CORRECT / RESUBMIT", color="${COLORS.redLine}", fontcolor="${COLORS.redLine}", style=dashed, constraint=false];`);

  let tail = "terminal";
  if (workflow.exportArtifacts?.length) {
    const exportText = listLabel(workflow.exportArtifacts, 64);
    nodeLines.push(`exports [shape=plain, label=<<TABLE BORDER="1" COLOR="${COLORS.accent}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="690"><TR><TD WIDTH="690" BGCOLOR="${COLORS.pale}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="11"><FONT COLOR="${COLORS.blue}" POINT-SIZE="12"><B>OUTPUTS AND EXPORTS</B><BR ALIGN="LEFT"/>${exportText}</FONT></TD></TR></TABLE>>];`);
    edgeLines.push(`terminal -> exports;`);
    tail = "exports";
  }

  const outgoing = links.filter((link) => link.from === workflow.id);
  if (outgoing.length) {
    const downstream = outgoing.map((link) => `${link.to} · ${link.enforcement.replaceAll("-", " ")} · ${link.handoff}`);
    nodeLines.push(`downstream [shape=plain, label=<<TABLE BORDER="1" COLOR="${COLORS.border}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="690"><TR><TD WIDTH="690" BGCOLOR="${COLORS.paler}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="11"><FONT COLOR="${COLORS.slate}" POINT-SIZE="11"><B>DOWNSTREAM CONNECTIONS</B><BR ALIGN="LEFT"/>${listLabel(downstream, 76)}</FONT></TD></TR></TABLE>>];`);
    edgeLines.push(`${tail} -> downstream [style=dashed, color="${COLORS.muted}"];`);
  }

  return `digraph "${workflow.id}" {
    graph [rankdir=TB, bgcolor="white", pad="0.18", nodesep="0.24", ranksep="0.34", splines=polyline, outputorder=edgesfirst];
    node [fontname="Arial", color="${COLORS.border}"];
    edge [fontname="Arial Bold", fontsize=10, color="${COLORS.accent}", penwidth=1.7, arrowsize=0.72];
    ${nodeLines.join("\n    ")}
    ${edgeLines.join("\n    ")}
  }`;
}

function overviewDot(workflowsById) {
  const groupNodes = GROUPS.map((group, index) => {
    const codes = group.workflows.join(" · ");
    const titles = group.workflows.map((id) => workflowsById.get(id)?.family || id);
    return `g${index + 1} [shape=plain, label=<<TABLE BORDER="1" COLOR="${COLORS.border}" CELLBORDER="0" CELLSPACING="0" CELLPADDING="0" WIDTH="430"><TR><TD WIDTH="430" BGCOLOR="${index === 7 ? COLORS.green : COLORS.pale}" ALIGN="LEFT" BALIGN="LEFT" CELLPADDING="11"><FONT COLOR="${COLORS.navy}" POINT-SIZE="13"><B>PART ${group.id} · ${escapeHtml(group.title)}</B></FONT><BR ALIGN="LEFT"/><FONT COLOR="${COLORS.blue}" POINT-SIZE="10">${escapeHtml(codes)}</FONT><BR ALIGN="LEFT"/><FONT COLOR="${COLORS.slate}" POINT-SIZE="9">${wrapWords(titles.join(" · "), 54)}</FONT></TD></TR></TABLE>>];`;
  });
  return `digraph overview {
    graph [rankdir=TB, bgcolor="white", pad="0.2", nodesep="0.30", ranksep="0.38", splines=ortho, outputorder=edgesfirst];
    node [fontname="Arial"];
    edge [color="${COLORS.accent}", penwidth=1.9, arrowsize=0.75];
    ${groupNodes.join("\n    ")}
    { rank=same; g1; g2; }
    { rank=same; g3; g4; }
    { rank=same; g5; g6; }
    { rank=same; g7; g8; }
    g1 -> g2;
    g2 -> g3;
    g3 -> g4;
    g4 -> g5;
    g5 -> g6;
    g6 -> g8;
    g7 -> g1 [style=dashed, color="${COLORS.muted}", constraint=false];
    g7 -> g3 [style=dashed, color="${COLORS.muted}", constraint=false];
    g7 -> g6 [style=dashed, color="${COLORS.muted}", constraint=false];
  }`;
}

async function renderPng(viz, dot, outputPath) {
  const svg = viz.renderString(dot, { format: "svg", engine: "dot" });
  await sharp(Buffer.from(svg), { density: 96, limitInputPixels: false })
    .resize({ width: 2400, withoutEnlargement: false })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .withMetadata({ density: 300 })
    .toFile(outputPath);
  const metadata = await sharp(outputPath).metadata();
  if (metadata.width !== 2400 || !metadata.height || metadata.height < 500) {
    throw new Error(`Unexpected diagram geometry for ${outputPath}: ${metadata.width}x${metadata.height}`);
  }
  const bytes = await readFile(outputPath);
  return {
    width: metadata.width,
    height: metadata.height,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex")
  };
}

async function main() {
  await mkdir(outputDir, { recursive: true });
  const evidence = JSON.parse(await readFile(evidencePath, "utf8"));
  const workflowsById = new Map(evidence.workflows.map((workflow) => [workflow.id, workflow]));
  const expected = GROUPS.flatMap((group) => group.workflows);
  if (expected.length !== 31 || new Set(expected).size !== 31 || evidence.workflows.length !== 31) {
    throw new Error("Workflow handbook grouping must contain every one of the 31 workflows exactly once.");
  }
  for (const id of expected) {
    if (!workflowsById.has(id)) throw new Error(`Missing workflow ${id}.`);
  }

  const viz = await instance();
  const manifest = {
    schema: "sgp-workflow-handbook-diagrams-v1",
    source: path.relative(ROOT, evidencePath),
    sourceSchema: evidence.schemaVersion,
    widthPixels: 2400,
    densityDpi: 300,
    diagrams: []
  };

  const overviewPath = path.join(outputDir, "workflow-overview.png");
  const overviewMeta = await renderPng(viz, overviewDot(workflowsById), overviewPath);
  manifest.diagrams.push({ id: "overview", file: path.basename(overviewPath), ...overviewMeta });

  for (const workflow of evidence.workflows) {
    const outputPath = path.join(outputDir, `workflow-${workflow.id}.png`);
    const dot = workflowDot(workflow, evidence.workflowLinks || []);
    const metadata = await renderPng(viz, dot, outputPath);
    manifest.diagrams.push({
      id: workflow.id,
      file: path.basename(outputPath),
      steps: workflow.steps.length,
      ...metadata
    });
  }

  const undpSvg = path.join(ROOT, "public/brand/agencies/undp.svg");
  const undpPng = path.join(outputDir, "undp-logo.png");
  await sharp(await readFile(undpSvg), { density: 300 })
    .resize({ width: 360 })
    .png({ compressionLevel: 9 })
    .toFile(undpPng);

  await writeFile(path.join(outputDir, "diagram-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(`Rendered ${manifest.diagrams.length} handbook diagrams to ${outputDir}.\n`);
}

await main();
