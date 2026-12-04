/**
 * Catalogues of the GMS module, carried over from SGP Mexico's system (ppd-gestor-donaciones):
 * its budget categories, funding sources, activity states and grant types, with its Spanish and English names.
 * A country can extend them; the keys are stable.
 */
export type Localized = { en: string; es: string };

export const BUDGET_CATEGORIES = [
  { key: 'transportation', en: 'Transport and travel', es: 'Transportación y viáticos' },
  { key: 'equipment', en: 'Equipment and infrastructure', es: 'Equipo e infraestructura' },
  { key: 'supplies', en: 'Supplies and materials', es: 'Insumos y materiales' },
  { key: 'technical', en: 'Technical assistance', es: 'Asistencia técnica' },
  { key: 'training', en: 'Training', es: 'Capacitación' },
  { key: 'personnel', en: 'Personnel and contracts', es: 'Personal / Contratos' },
  { key: 'communications', en: 'Communications', es: 'Comunicaciones' },
  { key: 'labor', en: 'Labour', es: 'Mano de obra' },
  { key: 'maintenance', en: 'Maintenance', es: 'Mantenimiento' },
  { key: 'shielding', en: 'Project safeguarding', es: 'Blindaje del Proyecto' },
  { key: 'other', en: 'Other', es: 'Otros' }
] as const;
export type BudgetCategoryKey = typeof BUDGET_CATEGORIES[number]['key'];
export const budgetCategory = (key: string) => BUDGET_CATEGORIES.find(c => c.key === key) || BUDGET_CATEGORIES[BUDGET_CATEGORIES.length - 1];

/** Who pays for a budget line. Mexico's `ppd`, `applicant`, `counterpart`; `grant` is the SGP grant. */
export const FUNDING_SOURCES = [
  { key: 'grant', en: 'SGP grant', es: 'PPD' },
  { key: 'applicant', en: 'Applicant', es: 'Aplicante' },
  { key: 'counterpart', en: 'Counterpart', es: 'Contrapartida' }
] as const;
export type FundingSourceKey = typeof FUNDING_SOURCES[number]['key'];

/** An activity is pending until its first report, in progress until it is validated, then completed. */
export const ACTIVITY_STAGES = [
  { key: 'pending', en: 'Pending', es: 'Pendiente' },
  { key: 'in_progress', en: 'In progress', es: 'En proceso' },
  { key: 'completed', en: 'Completed', es: 'Completada' }
] as const;
export type ActivityStageKey = typeof ACTIVITY_STAGES[number]['key'];

export const GRANT_TYPES = [
  { key: 'planning', en: 'Planning grant', es: 'Planificación' },
  { key: 'implementation', en: 'Implementation grant', es: 'Implementación' }
] as const;
export type GrantTypeKey = typeof GRANT_TYPES[number]['key'];

/** Mexico's six project states, and the state of this build each corresponds to. */
export const GMS_PROJECT_STATES = [
  { key: 'not_active_yet', en: 'Not active yet', es: 'Aún no activo', core: 'Starting' },
  { key: 'currently_under_execution', en: 'Under execution', es: 'En ejecución', core: 'Active' },
  { key: 'project_activities_completed', en: 'Activities completed', es: 'Actividades completadas', core: 'Closing' },
  { key: 'final_report_pending', en: 'Final report pending', es: 'Informe final pendiente', core: 'Closing' },
  { key: 'satisfactorily_completed', en: 'Satisfactorily completed', es: 'Completado satisfactoriamente', core: 'Closed' },
  { key: 'project_terminated_before_completion', en: 'Terminated before completion', es: 'Terminado antes de completarse', core: 'Closed' }
] as const;

/** GEF focal areas and the two-letter codes used in project numbers. */
export const FOCAL_AREAS = [
  { code: 'BD', name: 'Biodiversity', match: /biodivers|conserv|ecosystem|forest|mangrove|wildlife|restor/i },
  { code: 'CC', name: 'Climate change', match: /climate|energy|solar|renewable|emission|adapt/i },
  { code: 'LD', name: 'Land degradation', match: /land|soil|agro|farm|rangeland|degrad/i },
  { code: 'IW', name: 'International waters', match: /water|river|marine|coast|fisher|ocean/i },
  { code: 'CW', name: 'Chemicals and waste', match: /chemical|waste|plastic|recycl|pollut/i },
  { code: 'MF', name: 'Multifocal', match: /./ }
] as const;
export const focalAreaCode = (theme: string) => (FOCAL_AREAS.find(f => f.name.toLowerCase() === theme.trim().toLowerCase()) || (/\bland\b/i.test(theme) ? FOCAL_AREAS[2] : FOCAL_AREAS.find(f => f.match.test(theme)))!).code;

/**
 * The project number of the technical note (section 4.5): country, funding source, operational phase, OP year,
 * CORE or STAR, focal area, calendar year of NSC approval and a sequence. The OP year turns on 1 July.
 * Example: NEP/SGP/OP8/Y1/CORE/CC/2026/01.
 */
export function opYear(approval: string, firstYearEnds = '2025-06-30') {
  const end = new Date(`${firstYearEnds}T00:00:00Z`), at = new Date(`${approval.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(at.getTime()) || at <= end) return 1;
  let year = 1; const cursor = new Date(end); while (at > cursor) { cursor.setUTCFullYear(cursor.getUTCFullYear() + 1); year++; }
  return year;
}
export function projectNumber(input: { countryCode: string; approval: string; theme: string; funding?: 'CORE' | 'STAR'; phase?: string; partnership?: string; sequence: number }) {
  const year = input.approval.slice(0, 4), seq = String(input.sequence).padStart(2, '0');
  if (input.partnership) return `${input.countryCode}/${input.partnership}/${year}/${seq}`;
  return `${input.countryCode}/SGP/${input.phase || 'OP8'}/Y${opYear(input.approval)}/${input.funding || 'CORE'}/${focalAreaCode(input.theme)}/${year}/${seq}`;
}
