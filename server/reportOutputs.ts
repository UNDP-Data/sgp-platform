import JSZip from "jszip";
import { jsPDF } from "jspdf";
import { createHash } from "node:crypto";
import type { CountryReport, ReportingCycle } from "../src/operations/operationalData";

export type AmrOutputFormat = "docx" | "xlsx" | "pdf" | "json";

function escapeXml(value: unknown) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function reportRows(report: CountryReport, cycle: ReportingCycle) {
  const snapshot = report.snapshot;
  return [
    ["Report", report.code], ["Reporting year", report.reportingYear], ["Reporting cycle", cycle.code],
    ["Report version", report.version], ["Snapshot", snapshot?.id || "Unavailable"], ["Snapshot version", snapshot?.version || "Unavailable"],
    ["Template set", cycle.templateSetVersion], ["Eligibility rules", snapshot?.eligibilityRuleVersion || cycle.eligibilityRuleVersion],
    ["Project count", snapshot?.projectCount || 0], ["Co-financing actual", snapshot?.cofinancingActual || 0],
    ...report.sourceProjects.map((source) => [
      `Result source ${source.projectId}`,
      `${source.resultVersionId || `${source.resultRecordId}-V${source.resultVersion} (migrated)`} · ${source.sourceChecksum}`
    ])
  ];
}

function manifest(report: CountryReport, cycle: ReportingCycle, generatedAt: string) {
  return {
    schemaVersion: "sgp-amr-output-v1", reportId: report.id, reportCode: report.code, reportVersion: report.version,
    scope: report.scope, reportingYear: report.reportingYear, cycleId: cycle.id, snapshot: report.snapshot,
    narratives: report.narratives, narrativeGovernance: report.narrativeGovernance,
    representativeExamples: report.representativeExampleDetails, templateSetVersion: cycle.templateSetVersion,
    resultSources: report.sourceProjects.map((source) => ({
      projectId: source.projectId,
      resultRecordId: source.resultRecordId,
      resultVersionId: source.resultVersionId,
      resultVersion: source.resultVersion,
      resultChecksum: source.sourceChecksum,
      evidenceVersionIds: source.evidenceVersionIds,
      indicatorCode: source.indicatorCode,
      indicatorVersion: source.indicatorVersion,
      reportingPeriod: source.reportingPeriod,
      eligible: source.eligible,
      validated: source.validated
    })),
    generatedAt,
    reconciliation: {
      projectCount: report.snapshot?.projectCount || 0,
      indicatorTotals: report.snapshot?.indicatorTotals || {},
      cofinancingActual: report.snapshot?.cofinancingActual || 0
    }
  };
}

async function docx(report: CountryReport, cycle: ReportingCycle, generatedAt: string) {
  const zip = new JSZip();
  const date = new Date(generatedAt);
  const add = (name: string, value: string) => zip.file(name, value, { date });
  add("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  add("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  const paragraphs = [
    `${report.code} — Annual Monitoring Report ${report.reportingYear}`,
    ...reportRows(report, cycle).map(([key, value]) => `${key}: ${value}`),
    "Progress", report.narratives.progress, "Inclusion", report.narratives.inclusion,
    "Broader contributions", report.narratives.broaderContributions,
    "Indicator totals", ...Object.entries(report.snapshot?.indicatorTotals || {}).map(([key, value]) => `${key}: ${value}`),
    `Generated ${generatedAt} from locked snapshot ${report.snapshot?.id || "Unavailable"}.`
  ].map((value) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(value)}</w:t></w:r></w:p>`).join("");
  add("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs}<w:sectPr/></w:body></w:document>`);
  return Buffer.from(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
}

async function xlsx(report: CountryReport, cycle: ReportingCycle, generatedAt: string) {
  const zip = new JSZip();
  const date = new Date(generatedAt);
  const add = (name: string, value: string) => zip.file(name, value, { date });
  add("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
  add("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  add("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="AMR reconciliation" sheetId="1" r:id="rId1"/></sheets></workbook>`);
  add("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`);
  const rows = [["Field", "Value"], ...reportRows(report, cycle), ...Object.entries(report.snapshot?.indicatorTotals || {}).map(([key, value]) => [`Indicator ${key}`, value])];
  const cells = rows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => typeof value === "number" ? `<c r="${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}"><v>${value}</v></c>` : `<c r="${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}" t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`).join("")}</row>`).join("");
  add("xl/worksheets/sheet1.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${cells}</sheetData></worksheet>`);
  return Buffer.from(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
}

function pdf(report: CountryReport, cycle: ReportingCycle, generatedAt: string) {
  const document = new jsPDF({ unit: "pt", format: "a4", compress: true });
  document.setProperties({ title: `${report.code} AMR ${report.reportingYear}`, subject: `Locked snapshot ${report.snapshot?.id}`, creator: "SGP KLP" });
  document.setCreationDate(new Date(generatedAt));
  document.setFontSize(16); document.text(`${report.code} — Annual Monitoring Report ${report.reportingYear}`, 48, 54);
  document.setFontSize(10);
  const lines = [...reportRows(report, cycle).map(([key, value]) => `${key}: ${value}`), "", "Progress", report.narratives.progress, "", "Inclusion", report.narratives.inclusion, "", "Broader contributions", report.narratives.broaderContributions];
  let y = 78;
  for (const line of lines.flatMap((line) => document.splitTextToSize(String(line), 500))) {
    if (y > 790) { document.addPage(); y = 48; }
    document.text(line, 48, y); y += 14;
  }
  return Buffer.from(document.output("arraybuffer"));
}

export async function generateAmrOutput(report: CountryReport, cycle: ReportingCycle, format: AmrOutputFormat, generatedAt: string) {
  if (!report.snapshot || report.status !== "Locked") throw new Error("A locked report snapshot is required.");
  if (format === "json") return Buffer.from(JSON.stringify(manifest(report, cycle, generatedAt), null, 2));
  if (format === "docx") return docx(report, cycle, generatedAt);
  if (format === "xlsx") return xlsx(report, cycle, generatedAt);
  return pdf(report, cycle, generatedAt);
}

export type AmrOutputArtifact = {
  metadata: CountryReport["outputVersions"][number];
  fileName: string;
  mimeType: string;
  bytes: Buffer;
};

/**
 * Materialize the complete output set once. Callers persist these bytes and
 * their metadata in the same transaction; downloads never reconstruct a
 * historical artifact from mutable report or cycle state.
 */
export async function generateAmrOutputArtifacts(
  report: CountryReport,
  cycle: ReportingCycle,
  generatedAt: string,
  outputIds: Record<AmrOutputFormat, string>
): Promise<AmrOutputArtifact[]> {
  const formats: AmrOutputFormat[] = ["docx", "xlsx", "pdf", "json"];
  const bytesByFormat = await Promise.all(formats.map((format) => generateAmrOutput(report, cycle, format, generatedAt)));
  return formats.map((format, index) => {
    const bytes = bytesByFormat[index];
    return {
      metadata: {
        id: outputIds[format],
        format,
        generatedAt,
        snapshotId: report.snapshot!.id,
        checksum: `sha256:${createHash("sha256").update(bytes).digest("hex")}`,
        templateSetVersion: cycle.templateSetVersion,
        sourceReportVersion: report.version,
        size: bytes.length
      },
      fileName: `${report.code}-${report.reportingYear}-${report.snapshot!.id}.${format}`,
      mimeType: AMR_OUTPUT_MIME[format],
      bytes
    };
  });
}

export const AMR_OUTPUT_MIME: Record<AmrOutputFormat, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
  json: "application/json"
};
