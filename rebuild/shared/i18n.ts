/**
 * Interface languages. English is the source. Spanish and French cover the pages a grantee uses (i18n-grantee.ts). For the grant
 * steps SGP Mexico's system supplies the Spanish wording; everything else is a draft translation that waits for a reviewer.
 * A text with no translation is shown in English.
 */
import { GRANTEE_TEXTS } from './i18n-grantee';
export const LANGUAGES = [{ code: 'en', name: 'English', state: 'Source language' }, { code: 'es', name: 'Español', state: 'Grantee pages translated, in draft' }, { code: 'fr', name: 'Français', state: 'Grantee pages translated, in draft' }] as const;
export type LanguageCode = typeof LANGUAGES[number]['code'];
type Entry = { es: string; from: 'mexico' | 'draft' };
const m = (es: string): Entry => ({ es, from: 'mexico' }); const d = (es: string): Entry => ({ es, from: 'draft' });
export const DICTIONARY: Record<string, Entry> = {
  // Navigation
  'Dashboard': d('Inicio'), 'Grants': m('Proyectos de Donación'), 'Programme': d('Programa'), 'Help & resources': d('Ayuda y recursos'), 'Administration': d('Administración'), 'Integrations': d('Integraciones'), 'Guide': d('Guía'), 'Publishing': d('Publicaciones'),
  'Overview': d('Resumen'), 'Documents': d('Documentos'), 'History': d('Historial'), 'Grant steps': d('Pasos de la donación'),
  // Grant steps
  'Call and intake': d('Convocatoria y recepción'), 'Screening and NSC review': d('Revisión y Comité Directivo Nacional'), 'Agreement and setup': d('Convenio y registro'), 'Results matrix and activities': m('Resultados y Actividades'),
  'Activity reports': m('Reportes de actividad'), 'Reports, changes and payments': d('Informes, cambios y pagos'), 'Closure': d('Cierre'),
  'Done': d('Hecho'), 'In progress': m('En progreso'), 'Not started': m('Pendiente'), 'Not applicable': d('No aplica'), 'Completed': m('Completada'), 'Pending': m('Pendiente'),
  // Results matrix, from SGP Mexico
  'Results': m('Resultados'), 'Result': m('Resultado'), 'Activities': m('Actividades'), 'Activity': m('Actividad'), 'Means of verification': m('Método de Verificación'), 'Add result': m('Agregar resultado'), 'Add activity': m('Agregar actividad'),
  'Budget': m('Presupuesto'), 'Budget by category': d('Presupuesto por categoría'), 'Add a budget line': m('Agregar presupuesto'), 'Category': m('Categoría'), 'Description': m('Descripción'), 'Source': m('Fuente'), 'Amount': m('Monto'),
  'Grant': m('PPD'), 'Applicant': m('Aplicante'), 'Counterpart': m('Contrapartida'), 'Save': d('Guardar'), 'Cancel': m('Cancelar'), 'Remove': m('Eliminar'), 'Save changes': m('Guardar cambios'), 'Saving…': m('Guardando...'),
  // Record fields, from SGP Mexico's project form
  'Organization': m('Organización'), 'Title': m('Título'), 'Start': m('Fecha de Inicio'), 'End': m('Fecha de Término'), 'Approved grant': m('Monto de Donación'), 'Status': m('Estatus'), 'Programme lead': d('Responsable del programa'), 'Strategy': m('Estrategia'), 'Reviewers': m('Revisores'),
  'Required documents': d('Documentos requeridos'), 'Calendar': d('Calendario'), 'Payment requests': d('Solicitudes de pago'), 'Cofinancing': d('Cofinanciamiento'), 'Reconciliation': d('Conciliación'), 'Reports': d('Informes')
};
const KEY = 'sgp-language';
export function currentLanguage(): LanguageCode { try { const value = globalThis.localStorage?.getItem(KEY); return value === 'es' || value === 'fr' ? value : 'en'; } catch { return 'en'; } }
export function setLanguage(code: LanguageCode) { try { globalThis.localStorage?.setItem(KEY, code); } catch { /* the choice lasts for this page only */ } }
/** Translate an interface text. English and untranslated texts come back unchanged. */
export function tx(english: string, language: LanguageCode = currentLanguage()): string { return language === 'es' ? DICTIONARY[english]?.es || GRANTEE_TEXTS[english]?.[0] || english : language === 'fr' ? GRANTEE_TEXTS[english]?.[1] || english : english; }
/** Languages are offered where the pages are translated: to accounts that only apply for and run their own grants. */
export const languagesOffered = (account: { assignments: { role: string; active: boolean }[] }) => account.assignments.some(a => a.active) && account.assignments.filter(a => a.active).every(a => a.role === 'applicant-grantee');
export function coverage() { const entries = Object.values(DICTIONARY), keys = new Set([...Object.keys(DICTIONARY), ...Object.keys(GRANTEE_TEXTS)]), fromMexico = entries.filter(e => e.from === 'mexico').length; return { total: keys.size, fromMexico, draft: keys.size - fromMexico, french: Object.keys(GRANTEE_TEXTS).length }; }
