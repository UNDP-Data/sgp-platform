import type { IndicatorDefinition, Project } from './model';
import { FOCAL_AREAS, focalAreaCode } from './gms-catalogs';
import { toUsd, round2 } from './finance';

/** SGP regions by country. A working list for the countries in this build; the reference list is managed with the other reference data. */
const REGION_BY_COUNTRY: Record<string, string> = {
  KEN: 'Africa', SEN: 'Africa', GHA: 'Africa', TZA: 'Africa', UGA: 'Africa', ZAF: 'Africa', NGA: 'Africa', ETH: 'Africa', MAR: 'Arab States', EGY: 'Arab States', JOR: 'Arab States', TUN: 'Arab States',
  NPL: 'Asia and the Pacific', FJI: 'Asia and the Pacific', IND: 'Asia and the Pacific', IDN: 'Asia and the Pacific', PHL: 'Asia and the Pacific', VNM: 'Asia and the Pacific', THA: 'Asia and the Pacific',
  GEO: 'Europe and the CIS', ARM: 'Europe and the CIS', KAZ: 'Europe and the CIS', TUR: 'Europe and the CIS', UKR: 'Europe and the CIS',
  PER: 'Latin America and the Caribbean', MEX: 'Latin America and the Caribbean', BRA: 'Latin America and the Caribbean', COL: 'Latin America and the Caribbean', ECU: 'Latin America and the Caribbean', CRI: 'Latin America and the Caribbean', JAM: 'Latin America and the Caribbean'
};
export const regionOf = (countryCode: string) => REGION_BY_COUNTRY[countryCode] || 'Region not set';
export type PortfolioFilters = { region?: string; phase?: string; donor?: string; funding?: string; status?: string };
export function applyPortfolioFilters<T extends Project>(projects: T[], f: PortfolioFilters): T[] {
  return projects.filter(p => (!f.region || regionOf(p.countryCode) === f.region) && (!f.phase || p.phases.includes(f.phase)) && (!f.donor || p.donors.includes(f.donor)) && (!f.funding || (p.funding || 'CORE') === f.funding) && (!f.status || p.status === f.status));
}
export const filterOptions = (projects: Project[]) => ({ regions: [...new Set(projects.map(p => regionOf(p.countryCode)))].sort(), phases: [...new Set(projects.flatMap(p => p.phases))].sort(), donors: [...new Set(projects.flatMap(p => p.donors))].sort(), statuses: [...new Set(projects.map(p => p.status))].sort() });

export type HeadlineMeasure = { key: 'people' | 'hectares'; label: string; value: number; reporting: number; expected: number; state: 'Reported by grantees' | 'No values yet' };
const MEASURE_UNITS: { key: HeadlineMeasure['key']; label: string; match: RegExp }[] = [{ key: 'people', label: 'People reached', match: /people|person|beneficiar|household|member|women|youth/i }, { key: 'hectares', label: 'Hectares under improved management', match: /hectare|\bha\b/i }];
/** Headline results summed from the latest value of each matching indicator, with how many grants the figure rests on. */
export function headlineMeasures(projects: Project[], definitions: IndicatorDefinition[]): HeadlineMeasure[] {
  return MEASURE_UNITS.map(measure => {
    let value = 0, reporting = 0, expected = 0;
    for (const p of projects) { const matching = p.indicators.filter(i => { const d = definitions.find(x => x.id === i.definitionId); return d && measure.match.test(`${d.unit} ${d.name}`); }); if (!matching.length) continue; expected++;
      const latest = matching.map(i => [...i.observations].filter(o => o.value !== null).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.value).filter((v): v is number => typeof v === 'number'); if (latest.length) { reporting++; value += latest.reduce((s, v) => s + v, 0); } }
    return { key: measure.key, label: measure.label, value: round2(value), reporting, expected, state: reporting ? 'Reported by grantees' as const : 'No values yet' as const };
  });
}

/** Sample criteria for a country that needs attention. To be agreed with the regional focal points. */
export const DELIVERY_CRITERIA = { paidBehindElapsedBy: 0.25, pastEndShare: 0.2, sample: true };
export type CountryDelivery = { countryCode: string; countryName: string; region: string; grants: number; open: number; approvedUsd: number; committedShare: number | null; paidShare: number | null; elapsedShare: number | null; pastEnd: number; longestOverdueDays: number; flags: string[] };
/** Delivery by country: how much of the approved amount is committed and paid, set against the time that has passed, and grants running past their end date. */
export function deliveryByCountry(projects: Project[], today: string): CountryDelivery[] {
  const day = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / 86400000;
  return [...new Set(projects.map(p => p.countryCode))].sort().map(countryCode => {
    const grants = projects.filter(p => p.countryCode === countryCode); const open = grants.filter(p => p.status !== 'Closed'); const usd = (pick: (p: Project) => number | null) => grants.reduce((s, p) => s + (toUsd(pick(p), p.currency) || 0), 0);
    const approvedUsd = round2(usd(p => p.grantAmount)); const known = grants.filter(p => p.finance.status !== 'Unavailable'); const knownApproved = known.reduce((s, p) => s + (toUsd(p.grantAmount, p.currency) || 0), 0);
    const share = (pick: (p: Project) => number | null) => knownApproved ? round2(known.reduce((s, p) => s + (toUsd(pick(p), p.currency) || 0), 0) / knownApproved) : null;
    const elapsed = open.map(p => { const start = day(p.plannedStart), end = day(p.revisedEnd || p.plannedEnd); return end > start ? Math.min(1, Math.max(0, (day(today) - start) / (end - start))) : 1; });
    const elapsedShare = elapsed.length ? round2(elapsed.reduce((s, v) => s + v, 0) / elapsed.length) : null;
    const late = open.filter(p => (p.revisedEnd || p.plannedEnd) < today); const openPaid = (() => { const o = open.filter(p => p.finance.status !== 'Unavailable'); const a = o.reduce((s, p) => s + (toUsd(p.grantAmount, p.currency) || 0), 0); return a ? o.reduce((s, p) => s + (toUsd(p.finance.payment, p.currency) || 0), 0) / a : null; })();
    const flags: string[] = [];
    if (openPaid !== null && elapsedShare !== null && elapsedShare - openPaid > DELIVERY_CRITERIA.paidBehindElapsedBy) flags.push(`Payments on open grants at ${Math.round(openPaid * 100)}% with ${Math.round(elapsedShare * 100)}% of the time passed`);
    if (open.length && late.length / open.length > DELIVERY_CRITERIA.pastEndShare) flags.push(`${late.length} of ${open.length} open grants past their end date`);
    return { countryCode, countryName: grants[0].countryName, region: regionOf(countryCode), grants: grants.length, open: open.length, approvedUsd, committedShare: share(p => p.finance.commitment), paidShare: share(p => p.finance.payment), elapsedShare, pastEnd: late.length, longestOverdueDays: late.length ? Math.max(...late.map(p => Math.round(day(today) - day(p.revisedEnd || p.plannedEnd)))) : 0, flags };
  });
}

export type CoverageRow = { countryCode: string; countryName: string; grants: number; located: number; missingCoordinates: number; withheld: number; focalAreas: { code: string; name: string; grants: number }[]; gaps: string[] };
/** Coverage by country: which focal areas have no open grant, and how many grants cannot be placed on the map. */
export function coverageByCountry(projects: Project[]): CoverageRow[] {
  const areas = FOCAL_AREAS.filter(f => f.code !== 'MF');
  return [...new Set(projects.map(p => p.countryCode))].sort().map(countryCode => {
    const grants = projects.filter(p => p.countryCode === countryCode); const open = grants.filter(p => p.status !== 'Closed');
    const focalAreas = areas.map(f => ({ code: f.code, name: f.name, grants: open.filter(p => focalAreaCode(p.theme) === f.code).length }));
    const missing = grants.filter(p => p.location.latitude === null || p.location.longitude === null); const withheld = grants.filter(p => p.location.sensitive).length;
    return { countryCode, countryName: grants[0].countryName, grants: grants.length, located: grants.length - missing.length, missingCoordinates: missing.length, withheld, focalAreas, gaps: focalAreas.filter(f => !f.grants).map(f => f.name) };
  });
}
