import type { IndicatorAuditBreakdown, IndicatorAuditPayload } from "../services/content";

function total(rows: IndicatorAuditBreakdown[], key: keyof IndicatorAuditBreakdown) {
  return rows.reduce((sum, row) => sum + (typeof row[key] === "number" ? Number(row[key]) : 0), 0);
}

function rate(numerator: number, denominator: number) {
  return denominator > 0 ? Math.round((numerator / denominator) * 10_000) / 100 : null;
}

/**
 * Produce the smallest honest indicator-audit projection supported by the
 * aggregate source. Country rows can be scoped exactly; region, phase, status
 * and focal-area totals cannot be safely re-aggregated without source rows and
 * are therefore omitted instead of leaking the global portfolio.
 */
export function scopeIndicatorAudit(audit: IndicatorAuditPayload, countryNames: string[]): IndicatorAuditPayload {
  const allowed = new Set(countryNames.map((value) => value.trim().toLocaleUpperCase()).filter(Boolean));
  const country = audit.breakdowns.country.filter((row) => allowed.has(String(row.country || "").toLocaleUpperCase()));
  const portfolioProjects = total(country, "portfolio_projects");
  const eligibleProjects = total(country, "eligible_projects");
  const projectsReporting = total(country, "projects_with_indicators");
  const targetDue = total(country, "target_due_projects");
  const targetsComplete = total(country, "target_complete_projects");
  const achievementDue = total(country, "achievement_due_projects");
  const achievementsComplete = total(country, "achievement_complete_projects");
  const fullyComplete = total(country, "fully_complete_projects");
  const qualityIssues = total(country, "quality_issue_count");

  return {
    ...audit,
    summary: {
      ...audit.summary,
      source: {
        ...audit.summary.source,
        projects: portfolioProjects,
        indicator_rows_extracted: 0,
        indicator_projects: projectsReporting,
        indicator_rows_matched: 0,
        indicator_rows_unmatched: 0,
        indicator_join_rate_pct: null,
        audit_rows_after_denominator_join: portfolioProjects,
        path: "assignment-scoped indicator audit projection"
      },
      population: {
        ...audit.summary.population,
        portfolio_projects: portfolioProjects,
        eligible_projects: eligibleProjects,
        excluded_projects: Math.max(0, portfolioProjects - eligibleProjects),
        exclusion_reasons: {},
        target_due_projects: targetDue,
        achievement_due_projects: achievementDue
      },
      completeness: {
        ...audit.summary.completeness,
        projects_with_indicator_reporting: projectsReporting,
        project_reporting_coverage_pct: rate(projectsReporting, eligibleProjects),
        target_complete_projects: targetsComplete,
        target_completeness_pct: rate(targetsComplete, targetDue),
        achievement_complete_projects: achievementsComplete,
        achievement_completeness_pct: rate(achievementsComplete, achievementDue),
        operationally_complete_projects: fullyComplete,
        operational_completeness_pct: rate(fullyComplete, eligibleProjects),
        formal_requirements_assessable_projects: 0,
        formal_requirements_complete_projects: 0,
        formal_requirements_complete_pct: null
      },
      field_quality: {
        scope_status: "Country rows are exact; non-country aggregate dimensions are suppressed because the source does not support safe re-aggregation."
      },
      quality_issues: {
        total: qualityIssues,
        by_severity: {},
        by_code: {},
        projects_with_issues: 0
      },
      interpretation: {
        ...audit.summary.interpretation,
        assignment_scope: `This payload contains only ${[...allowed].join(", ") || "the active assignment"}; global region, phase, status, focal-area and project-level issue rows are omitted.`
      }
    },
    breakdowns: { country, region: [], phase: [], status: [], focal_area: [] },
    topIssues: []
  };
}
