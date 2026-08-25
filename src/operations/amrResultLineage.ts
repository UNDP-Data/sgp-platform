import {
  documentVersionById,
  type AmrProjectSource,
  type CountryReport,
  type OperationalState,
  type RecordScope,
  type ReportingCycle
} from "./operationalData";
import {
  workflowFrozenVersionChecksum,
  type WorkflowFrozenVersion,
  type WorkflowRecord
} from "../workspace/workflowModel";

export type AmrResultSourceResolution = {
  record: WorkflowRecord;
  version: WorkflowFrozenVersion;
  source: AmrProjectSource;
};

export type AmrResultSourceOption = AmrResultSourceResolution & {
  label: string;
};

export type AmrResultSourceResolutionResult =
  | { ok: true; value: AmrResultSourceResolution }
  | { ok: false; errors: string[] };

function exactScope(left: RecordScope, right: RecordScope) {
  return Boolean(
    left.countryCode && right.countryCode && left.countryCode === right.countryCode
    && left.programmeId && right.programmeId && left.programmeId === right.programmeId
    && left.agencyId && right.agencyId && left.agencyId === right.agencyId
    && left.agencyId === "UNDP"
  );
}

function exactReportScope(report: CountryReport, scope: RecordScope) {
  return Boolean(
    report.scope.countryCode && scope.countryCode && report.scope.countryCode === scope.countryCode
    && report.scope.programmeId && scope.programmeId && report.scope.programmeId === scope.programmeId
    && report.scope.agencyId && scope.agencyId && report.scope.agencyId === scope.agencyId
    && report.programmeId === scope.programmeId
    && scope.agencyId === "UNDP"
  );
}

function text(value: unknown) {
  return String(value ?? "").trim();
}

function numberValue(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function parseDisaggregation(value: unknown): Record<string, string> {
  const raw = text(value);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.fromEntries(Object.entries(parsed as Record<string, unknown>).map(([key, item]) => [key, text(item)]).filter(([, item]) => Boolean(item)));
    }
  } catch {
    // Legacy free text remains a named, exportable disaggregation value.
  }
  return { category: raw };
}

function evidenceIssues(
  operations: OperationalState,
  result: WorkflowRecord,
  version: WorkflowFrozenVersion,
  evidenceVersionIds: string[],
  grantRecordId: string
) {
  const issues: string[] = [];
  if (!evidenceVersionIds.length) return [`Frozen result ${version.id} has no governed evidence version.`];
  for (const versionId of evidenceVersionIds) {
    const resolved = documentVersionById(operations, versionId);
    if (!resolved) {
      issues.push(`Result evidence ${versionId} does not resolve to a governed document version.`);
      continue;
    }
    if (!exactScope(result.scope, resolved.document.scope)) issues.push(`Result evidence ${versionId} is outside the exact country, programme and UNDP result scope.`);
    if (resolved.document.status !== "Active" || resolved.document.retentionState !== "Active") issues.push(`Result evidence ${versionId} is not an active retained source.`);
    if (!resolved.version.checksum.startsWith("sha256:") || !resolved.document.source.recordId || !resolved.document.source.observedAt) {
      issues.push(`Result evidence ${versionId} is missing checksum or source provenance.`);
    }
    const governedOwnerIds = [result.id, grantRecordId];
    const linked = governedOwnerIds.some((id) => resolved.document.ownerIds.includes(id) || Boolean(resolved.document.scope.recordIds?.includes(id)))
      || operations.recordLinks.some((link) => link.hostCollection === "workflowRecords" && governedOwnerIds.includes(link.hostId) && link.documentVersionId === versionId);
    if (!linked) issues.push(`Result evidence ${versionId} is not linked to result ${result.id} or grant ${grantRecordId}.`);
  }
  return issues;
}

/**
 * Resolve one AMR basket source only from an immutable, current country-validated
 * result version. The caller supplies an ID, never client-derived amounts or
 * checksums; backend and offline mutations share this exact rule.
 */
export function resolveAmrResultSource(
  report: CountryReport,
  cycle: ReportingCycle,
  operations: OperationalState,
  records: WorkflowRecord[],
  resultVersionId: string
): AmrResultSourceResolutionResult {
  const errors: string[] = [];
  const record = records.find((candidate) => candidate.section === "results"
    && candidate.frozenVersions.some((version) => version.id === resultVersionId));
  const version = record?.frozenVersions.find((candidate) => candidate.id === resultVersionId);
  if (!record || !version) return { ok: false, errors: [`Result version ${resultVersionId || "(missing)"} does not resolve to an immutable result.`] };

  if (record.stageIndex !== 3) errors.push(`Result ${record.id} is not currently Reporting ready.`);
  if (record.frozenVersions.at(-1)?.id !== version.id) errors.push(`Result version ${version.id} is superseded by a newer frozen result version.`);
  if (version.checksum !== workflowFrozenVersionChecksum(version)) errors.push(`Result version ${version.id} does not match its frozen checksum.`);
  if (!exactReportScope(report, record.scope)) errors.push(`Result ${record.id} does not match the exact country, programme and UNDP scope of report ${report.id}.`);

  const grantRecordId = text(version.values.grantRecordId);
  const grant = records.find((candidate) => candidate.id === grantRecordId && candidate.section === "grants");
  if (!grant || !exactReportScope(report, grant.scope)) errors.push(`Frozen result ${version.id} does not resolve to a canonical grant in this exact report scope.`);
  if (!version.links.some((link) => link.collection === "workflowRecords" && link.id === grantRecordId && link.relationship === "grant delivery")) {
    errors.push(`Frozen result ${version.id} does not retain its canonical grant-delivery link.`);
  }

  const reportingPeriod = text(version.values.reportingPeriod);
  if (!reportingPeriod.includes(String(report.reportingYear)) || report.reportingYear !== cycle.reportingYear) {
    errors.push(`Result ${version.id} does not belong to reporting year ${report.reportingYear}.`);
  }
  if (version.values.countryValidated !== true) errors.push(`Result ${version.id} is not country validated.`);
  if (!text(version.values.sourceChecksum)) errors.push(`Result ${version.id} has no source-system checksum.`);
  if (text(version.values.validationRuleVersion) !== cycle.validationRuleVersion) errors.push(`Result ${version.id} does not use validation rules ${cycle.validationRuleVersion}.`);
  if (text(version.values.indicatorVersion) !== cycle.indicatorSetVersion) errors.push(`Result ${version.id} does not use indicator set ${cycle.indicatorSetVersion}.`);

  const value = numberValue(version.values.reportedValue);
  if (!Number.isFinite(value)) errors.push(`Result ${version.id} has no finite reported value.`);
  const cofinancingValue = numberValue(version.values.cofinancingActual);
  if (!Number.isFinite(cofinancingValue) || cofinancingValue < 0) errors.push(`Result ${version.id} has no valid co-financing actual.`);
  const evidenceVersionIds = [...new Set([
    ...version.documentVersionIds,
    text(version.values.evidenceVersionId)
  ].filter(Boolean))].sort();
  errors.push(...evidenceIssues(operations, record, version, evidenceVersionIds, grantRecordId));
  if (errors.length || !grant) return { ok: false, errors: [...new Set(errors)] };

  return {
    ok: true,
    value: {
      record,
      version,
      source: {
        projectId: grant.id,
        resultRecordId: record.id,
        resultVersionId: version.id,
        resultVersion: version.version,
        sourceChecksum: version.checksum,
        evidenceVersionIds,
        indicatorCode: text(version.values.indicator),
        indicatorVersion: text(version.values.indicatorVersion),
        reportingPeriod,
        disaggregation: parseDisaggregation(version.values.disaggregation),
        value,
        unit: text(version.values.unit),
        cofinancingActual: cofinancingValue,
        validated: true,
        eligible: true
      }
    }
  };
}

export function amrResultSourceOptions(
  report: CountryReport,
  cycle: ReportingCycle | undefined,
  operations: OperationalState,
  records: WorkflowRecord[]
): AmrResultSourceOption[] {
  if (!cycle) return [];
  return records.filter((record) => record.section === "results" && record.frozenVersions.length > 0).flatMap((record) => {
    const version = record.frozenVersions.at(-1)!;
    const resolved = resolveAmrResultSource(report, cycle, operations, records, version.id);
    return resolved.ok ? [{ ...resolved.value, label: `${record.title} · ${version.id}` }] : [];
  }).sort((left, right) => left.record.title.localeCompare(right.record.title));
}

export function resolveAmrResultSources(
  report: CountryReport,
  cycle: ReportingCycle,
  operations: OperationalState,
  records: WorkflowRecord[],
  resultVersionIds: string[]
) {
  const uniqueIds = [...new Set(resultVersionIds.map(text).filter(Boolean))];
  const resolutions = uniqueIds.map((id) => resolveAmrResultSource(report, cycle, operations, records, id));
  const errors = resolutions.flatMap((result) => result.ok ? [] : result.errors);
  const values = resolutions.flatMap((result) => result.ok ? [result.value] : []);
  const duplicateProjects = values.map((item) => item.source.projectId).filter((projectId, index, all) => all.indexOf(projectId) !== index);
  if (duplicateProjects.length) errors.push(`Only one frozen result version may be selected for grant ${[...new Set(duplicateProjects)].join(", ")}.`);
  return errors.length ? { ok: false as const, errors: [...new Set(errors)] } : { ok: true as const, values };
}

export function mergeAmrResultSources(report: CountryReport, incoming: AmrProjectSource[]) {
  const projectIds = new Set(incoming.map((source) => source.projectId));
  const sourceProjects = [...report.sourceProjects.filter((source) => !projectIds.has(source.projectId)), ...incoming]
    .sort((left, right) => left.projectId.localeCompare(right.projectId));
  return {
    sourceProjects,
    candidateEvaluation: {
      ...report.candidateEvaluation,
      candidateProjectIds: [...new Set([...report.candidateEvaluation.candidateProjectIds, ...incoming.map((source) => source.projectId)])].sort(),
      systemExcludedProjectIds: report.candidateEvaluation.systemExcludedProjectIds.filter((projectId) => !projectIds.has(projectId))
    }
  };
}

/** Re-derive every governed-version source and reject any drift or forged value. */
export function amrResultSourceLineageIssues(
  report: CountryReport,
  cycle: ReportingCycle,
  operations: OperationalState,
  records: WorkflowRecord[]
) {
  const adjustments = new Map(report.adjustments.map((item) => [item.projectId, item.include]));
  return report.sourceProjects.flatMap((source) => {
    const included = adjustments.has(source.projectId) ? adjustments.get(source.projectId) === true : source.eligible;
    if (!included) return [];
    if (!source.resultVersionId) return [`Eligible AMR source ${source.resultRecordId} is a migrated source without an exact frozen result version.`];
    const resolved = resolveAmrResultSource(report, cycle, operations, records, source.resultVersionId);
    if (!resolved.ok) return resolved.errors;
    return JSON.stringify(source) === JSON.stringify(resolved.value.source)
      ? []
      : [`AMR source ${source.resultRecordId} does not match exact frozen version ${source.resultVersionId}.`];
  });
}
