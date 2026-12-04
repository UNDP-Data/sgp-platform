import type { Account, CoreState, IndicatorDefinition, Project, Report } from '../shared/model';
import { toUsd } from '../shared/finance';
import { CoreError } from './store';
import { reportContent, readReport } from './reporting';

/**
 * Report layouts. Each one arranges an approved or draft snapshot the way that kind of report is read.
 * They are samples: the official AMR, donor and factsheet templates have not been supplied,
 * so section names and their order are placeholders, and every layout lists what its template would still need.
 */
export const REPORT_LAYOUTS: Record<string, { name: string; sections: string[]; needs: (project: Project) => string[] }> = {
  AMR: { name: 'Annual monitoring report (sample layout)', sections: ['Portfolio in the period', 'Results against indicators', 'Financial delivery', 'Information still needed'], needs: p => [...(p.location.latitude === null ? ['location coordinates'] : []), ...(!p.strategyId ? ['country strategy link'] : []), ...(p.indicators.some(i => i.target === null) ? ['indicator targets'] : [])] },
  Donor: { name: 'Donor expenditure report (sample layout)', sections: ['Funds received and spent', 'Expenditure by project', 'Co-financing', 'Information still needed'], needs: p => [...(p.finance.expenditure === null ? ['expenditure from the finance feed'] : []), ...(p.finance.status !== 'Current' ? ['a current finance feed'] : []), ...(!p.donors.length ? ['donor'] : [])] },
  Factsheet: { name: 'Country factsheet (sample layout)', sections: ['At a glance', 'Results', 'Project examples', 'Information still needed'], needs: p => [...(p.summary.trim().length < 40 ? ['a project summary long enough to print'] : []), ...(p.location.sensitive ? [] : p.location.name ? [] : ['location name'])] },
  Interim: { name: 'Grant progress report (sample layout)', sections: ['Progress', 'Results', 'Finance', 'Information still needed'], needs: () => [] },
  Final: { name: 'Grant final report (sample layout)', sections: ['Achievements', 'Results', 'Finance', 'Information still needed'], needs: () => [] }
};
const esc = (value: unknown) => String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const usd = (n: number) => `USD ${Math.round(n).toLocaleString('en-US')}`;
const inPeriod = (date: string, start: string | undefined, end: string) => date <= end && (!start || date >= start);

/** Indicator results within the reporting period: the change between the last value before the period and the last value in it. */
export function periodResults(projects: Project[], definitions: IndicatorDefinition[], start: string | undefined, end: string) {
  const rows = new Map<string, { name: string; unit: string; inPeriod: number; cumulative: number; target: number; projects: number; mappings: string }>();
  for (const project of projects) for (const indicator of project.indicators) {
    const definition = definitions.find(d => d.id === indicator.definitionId); if (!definition) continue; const valued = indicator.observations.filter(o => o.value !== null && o.date <= end).sort((a, b) => a.date.localeCompare(b.date));
    if (!valued.length) continue; const latest = valued.at(-1)!.value!; const before = start ? valued.filter(o => o.date < start).at(-1)?.value ?? indicator.baseline ?? 0 : indicator.baseline ?? 0;
    const key = definition.sourceDefinitionId || definition.id; const row = rows.get(key) || { name: definition.name, unit: definition.unit, inPeriod: 0, cumulative: 0, target: 0, projects: 0, mappings: (definition.mappings || []).map(m => `${m.framework} ${m.code}`).join(', ') };
    row.cumulative += latest; row.inPeriod += valued.some(o => inPeriod(o.date, start, end)) ? latest - before : 0; row.target += indicator.target || 0; row.projects += 1; rows.set(key, row);
  }
  return [...rows.values()];
}

export function reportLayoutHtml(state: CoreState, account: Account, reportId: string): string {
  const content = reportContent(state, account, reportId); const report = readReport(state, account, reportId); const layout = REPORT_LAYOUTS[report.kind] || REPORT_LAYOUTS.Interim;
  const projects = report.snapshot!.projects; const definitions = (report.snapshot as unknown as { indicatorDefinitions?: IndicatorDefinition[] }).indicatorDefinitions || state.indicators;
  const period = `${report.periodStart ? `${report.periodStart} to ` : 'Through '}${report.cutoff}`; const results = periodResults(projects, definitions, report.periodStart, report.cutoff);
  const total = (pick: (p: Project) => number | null) => projects.reduce((s, p) => s + (toUsd(pick(p), p.currency) || 0), 0);
  const needs = projects.map(p => ({ p, items: layout.needs(p) })).filter(x => x.items.length);
  const earlier = report.supersedesId ? state.reports.find(r => r.id === report.supersedesId) : undefined; const later = report.supersededBy ? state.reports.find(r => r.id === report.supersededBy) : undefined;
  const table = (head: string[], rows: unknown[][]) => `<table><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${head.length}">Nothing to show for this period.</td></tr>`}</table>`;
  const resultsTable = table(['Indicator', 'Unit', 'In the period', 'To date', 'Target', 'Projects', 'Framework codes'], results.map(r => [r.name, r.unit, r.inPeriod, r.cumulative, r.target || '', r.projects, r.mappings]));
  const financeTable = table(['Project', 'Grant', 'Committed', 'Spent', 'Paid', 'Feed as of'], projects.map(p => [p.title, p.grantAmount == null ? '' : `${p.currency} ${p.grantAmount.toLocaleString('en-US')}`, p.finance.commitment ?? '', p.finance.expenditure ?? '', p.finance.payment ?? '', p.finance.asOf?.slice(0, 10) || 'No feed']));
  const examples = (report.examples?.length ? projects.filter(p => report.examples!.includes(p.id)) : projects.slice(0, 3));
  const sections: Record<string, string> = {
    'Portfolio in the period': table(['Projects', 'Countries', 'Approved grants', 'Active', 'Closed'], [[projects.length, new Set(projects.map(p => p.countryCode)).size, usd(total(p => p.grantAmount)), projects.filter(p => p.status === 'Active').length, projects.filter(p => p.status === 'Closed').length]]),
    'At a glance': table(['Projects', 'Approved grants', 'Paid', 'Co-financing received'], [[projects.length, usd(total(p => p.grantAmount)), usd(total(p => p.finance.payment)), usd(projects.reduce((s, p) => s + p.cofinancing.reduce((x, c) => x + (toUsd(c.actual, c.currency) || 0), 0), 0))]]),
    'Results against indicators': resultsTable, 'Results': resultsTable, 'Progress': `<p>${esc(report.narrative)}</p>`, 'Achievements': `<p>${esc(report.narrative)}</p>`,
    'Financial delivery': financeTable, 'Finance': financeTable, 'Expenditure by project': financeTable,
    'Funds received and spent': table(['Approved grants', 'Committed', 'Spent', 'Paid', 'Delivery'], [[usd(total(p => p.grantAmount)), usd(total(p => p.finance.commitment)), usd(total(p => p.finance.expenditure)), usd(total(p => p.finance.payment)), total(p => p.grantAmount) ? `${Math.round(100 * total(p => p.finance.expenditure) / total(p => p.grantAmount))}%` : '']]),
    'Co-financing': table(['Project', 'Partner', 'Type', 'Committed', 'Received'], projects.flatMap(p => p.cofinancing.map(c => [p.title, c.partner, c.kind, c.committed == null ? '' : `${c.currency} ${c.committed.toLocaleString('en-US')}`, c.actual == null ? '' : `${c.currency} ${c.actual.toLocaleString('en-US')}`]))),
    'Project examples': examples.map(p => `<h3>${esc(p.title)}</h3><p class="muted">${esc(p.countryName)} · ${esc(p.theme)} · ${esc(p.status)}</p><p>${esc(p.summary)}</p>`).join('') || '<p>No examples selected.</p>',
    'Information still needed': needs.length || content.measures.missing.length ? `<ul>${needs.map(x => `<li><strong>${esc(x.p.title)}</strong>: ${esc(x.items.join(', '))}</li>`).join('')}${content.measures.missing.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` : '<p>Nothing is missing for this layout.</p>'
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(report.title)}</title><style>body{font:15px/1.5 Georgia,serif;max-width:860px;margin:40px auto;padding:0 24px;color:#1b2430}h1{font-size:25px;margin-bottom:4px}h2{font-size:17px;margin-top:30px;border-bottom:1px solid #ccd3da;padding-bottom:4px}h3{font-size:15px;margin:16px 0 2px}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #ccd3da;padding:6px 8px;text-align:left;vertical-align:top;font-size:13.5px}.sample{background:#fff4d6;border:1px solid #e0b84a;padding:10px 14px;font:14px/1.4 Arial,sans-serif}.muted{color:#5b6673}</style></head><body>
<p class="sample"><strong>${esc(layout.name)}.</strong> The official template is not yet available; the sections and their order are placeholders. Figures come from the snapshot taken ${esc(content.capturedAt.slice(0, 10))} (checksum ${esc(content.sourceChecksum.slice(0, 12))}).</p>
<h1>${esc(report.title)}</h1><p class="muted">${esc(report.kind)} · ${esc(period)} · ${esc(report.status)} · version ${report.version}${earlier ? ` · corrects “${esc(earlier.title)}”: ${esc(report.correctionReason)}` : ''}${later ? ` · replaced by “${esc(later.title)}”` : ''}</p>
${['Interim', 'Final'].includes(report.kind) ? '' : `<p>${esc(report.narrative)}</p>`}
${layout.sections.map(name => `<h2>${esc(name)}</h2>${sections[name] || ''}`).join('\n')}
</body></html>`;
}

/** Add an indicator to a grant already under way, so a definition created later can still be reported against. */
export function assignIndicator(state: CoreState, account: Account, project: Project, body: Record<string, unknown>, staff: boolean): Project {
  if (!staff) throw new CoreError(403, 'Indicators are added by the country team.', 'FORBIDDEN'); if (project.status === 'Closed') throw new CoreError(409, 'A closed grant keeps its indicators.');
  const definition = state.indicators.find(d => d.id === body.definitionId && d.active); if (!definition || definition.countryCode && definition.countryCode !== project.countryCode) throw new CoreError(422, 'Choose an active indicator of this country programme.');
  if (project.indicators.some(i => i.definitionId === definition.id)) throw new CoreError(409, 'The grant already reports against this indicator.');
  const number = (value: unknown, label: string) => { if (value === '' || value == null) return null; const n = Number(value); if (!Number.isFinite(n)) throw new CoreError(422, `Enter ${label} as a number.`); return n; };
  const reason = typeof body.reason === 'string' ? body.reason.trim() : ''; if (reason.length < 10) throw new CoreError(422, 'Say why the indicator is added now.');
  project.indicators.push({ id: `PI-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, definitionId: definition.id, baseline: number(body.baseline, 'the baseline'), target: number(body.target, 'the target'), observations: [], revisions: [{ at: new Date().toISOString(), by: account.id, byName: account.name, reason: `Added after start: ${reason}`, baseline: { from: null, to: number(body.baseline, 'the baseline') }, target: { from: null, to: number(body.target, 'the target') } }] });
  return project;
}
