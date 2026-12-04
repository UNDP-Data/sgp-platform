import type { Account, CoreState, OutboxMessage, Project } from '../../shared/model';
import { appointmentState } from '../../shared/records';
import { can } from '../../shared/policy';
import { grantCalendar } from '../../shared/calendar';
import { CoreError } from '../store';
import { now, uid } from '../domain';
import { integrationOf } from './state';

/**
 * Email. The build has one way to send a message, `queueMail`, and one place messages go, the outbox.
 * Locally the outbox holds them; in production the same call hands them to Azure Communication Services.
 * The first seven templates and their Spanish wording are SGP Mexico's (send-* functions and MJML templates).
 */
export interface MailTransport { name: string; deliver(message: OutboxMessage): OutboxMessage['status'] }
export const localOutbox: MailTransport = { name: 'Local outbox (stand-in for Azure Communication Services)', deliver: () => 'Held in the local outbox' };

type Vars = Record<string, string>;
type Template = { en: { subject: string; body: string; action: string }; es: { subject: string; body: string; action: string }; source: 'SGP Mexico' | 'Global' };
export const MAIL_TEMPLATES: Record<string, Template> = {
  'project-created': { source: 'SGP Mexico',
    es: { subject: 'Proyecto registrado con éxito - {{project}}', body: 'Hola {{name}}:\n\nNos es grato informarte que tu proyecto "{{project}}" ha sido dado de alta exitosamente en la plataforma de gestión.\n\nA partir de este momento, puedes acceder a tu panel de control para visualizar los detalles, consultar los periodos de aportaciones y comenzar con la configuración de tu matriz de actividades.', action: 'Ver mi proyecto' },
    en: { subject: 'Grant registered - {{project}}', body: 'Hello {{name}},\n\nYour grant "{{project}}" has been registered.\n\nYou can now open it to see its details and instalment dates, and to start on the results matrix.', action: 'Open my grant' } },
  'reviewer-assigned': { source: 'SGP Mexico',
    es: { subject: 'Proyecto asignado para revisión - {{project}}', body: 'Hola {{name}}:\n\nSe te ha asignado como Revisor del proyecto "{{project}}", perteneciente a la organización {{organization}}.\n\nTu rol dentro de este proyecto consiste en gestionar las actividades reportadas, aprobar o rechazar informes de verificación y realizar los apuntes internos necesarios para el seguimiento del mismo.', action: 'Acceder al proyecto asignado' },
    en: { subject: 'Grant assigned for review - {{project}}', body: 'Hello {{name}},\n\nYou have been assigned as reviewer of "{{project}}", a grant to {{organization}}.\n\nYou review the activity reports filed on it, accept or return them, and record your observations.', action: 'Open the grant' } },
  'reviewer-unassigned': { source: 'SGP Mexico',
    es: { subject: 'Has sido removido del proyecto - {{project}}', body: 'Hola {{name}}:\n\nHas sido removido como Revisor del proyecto "{{project}}", perteneciente a la organización {{organization}}.\n\nA partir de este momento ya no tendrás acceso a la revisión de este proyecto en la plataforma. Si consideras que esto es un error, comunícate con el equipo de gestión de proyectos.', action: '' },
    en: { subject: 'You are no longer reviewer - {{project}}', body: 'Hello {{name}},\n\nYou are no longer assigned as reviewer of "{{project}}", a grant to {{organization}}.\n\nIf this looks wrong, contact the country team.', action: '' } },
  'activity-report': { source: 'SGP Mexico',
    es: { subject: 'Nuevo reporte de actividades - {{project}}', body: 'Hola {{name}}:\n\nTe informamos que el usuario aplicante del proyecto "{{project}}" ha cargado nueva información y comprobantes financieros para su revisión.\n\nActividad: {{activity}}\nPeriodo: {{period}}', action: 'Revisar Reportes' },
    en: { subject: 'New activity report - {{project}}', body: 'Hello {{name}},\n\nThe grantee of "{{project}}" has filed a report for your review.\n\nActivity: {{activity}}\nPeriod: {{period}}', action: 'Review the report' } },
  'activity-comments': { source: 'SGP Mexico',
    es: { subject: 'Comentarios de revisión - {{project}}', body: 'Hola {{name}}:\n\nEl equipo revisor registró comentarios sobre las actividades de tu proyecto.\n\nActividad: {{activity}}\nComentario: {{comment}}', action: 'Revisar Reportes' },
    en: { subject: 'Review comments - {{project}}', body: 'Hello {{name}},\n\nThe reviewer has returned a report on your grant with comments.\n\nActivity: {{activity}}\nComment: {{comment}}', action: 'Open the report' } },
  'activity-validated': { source: 'SGP Mexico',
    es: { subject: 'Actualización de actividades - {{project}}', body: 'Hola {{name}}:\n\nTe informamos que se han realizado cambios en el estatus de las actividades reportadas para el proyecto "{{project}}".\n\nActividad validada: {{activity}}\n\nEs importante que ingreses a la plataforma para revisar los detalles y, en caso de ser necesario, realizar los ajustes correspondientes para continuar con el flujo de tu proyecto.', action: 'Ver actualización de actividades' },
    en: { subject: 'Activity accepted - {{project}}', body: 'Hello {{name}},\n\nA report on your grant "{{project}}" has been accepted.\n\nActivity: {{activity}}', action: 'See the activity' } },
  'project-summary-submitted': { source: 'SGP Mexico',
    es: { subject: 'Resumen General cargado - {{project}}', body: 'Estimado/a {{name}}:\n\nEl proyecto "{{project}}" ha llegado a su etapa final. El usuario aplicante ha cargado el Resumen General y la documentación de cierre.\n\nEs necesario realizar la validación final del cumplimiento de objetivos y montos ejercidos para proceder con el cierre administrativo en el sistema.', action: 'Ver resumen general' },
    en: { subject: 'Closing summary received - {{project}}', body: 'Hello {{name}},\n\nThe grantee of "{{project}}" has submitted the closing summary.\n\nThe remaining closure requirements can now be confirmed.', action: 'Open closure' } },
  'deadline': { source: 'Global',
    es: { subject: '{{label}}: {{date}} - {{project}}', body: 'Hola {{name}}:\n\n{{label}} del proyecto "{{project}}": {{date}}.\n{{detail}}', action: 'Abrir el proyecto' },
    en: { subject: '{{label}}: {{date}} - {{project}}', body: 'Hello {{name}},\n\n{{label}} on "{{project}}": {{date}}.\n{{detail}}', action: 'Open the grant' } },
  'newsletter': { source: 'Global',
    es: { subject: '{{project}}', body: 'Hola {{name}}:\n\n{{detail}}\n\nRecibes este boletín porque te suscribiste. Puedes cambiar tus preferencias en cualquier momento.', action: 'Leer el boletín' },
    en: { subject: '{{project}}', body: 'Hello {{name}},\n\n{{detail}}\n\nYou receive this newsletter because you subscribed. You can change your preferences at any time.', action: 'Read the newsletter' } },
  'grant-terminated': { source: 'Global',
    es: { subject: 'Proyecto terminado anticipadamente - {{project}}', body: 'Hola {{name}}:\n\nEl equipo de país registró la terminación anticipada de "{{project}}".\n\nMotivo: {{detail}}', action: 'Ver el proyecto' },
    en: { subject: 'Grant terminated - {{project}}', body: 'Hello {{name}},\n\nThe country team has recorded the early termination of "{{project}}".\n\nReason: {{detail}}', action: 'Open the grant' } },
  'decision': { source: 'Global',
    es: { subject: 'Decisión sobre tu solicitud - {{project}}', body: 'Hola {{name}}:\n\nEl Comité Directivo Nacional registró su decisión sobre "{{project}}": {{decision}}.', action: 'Ver la solicitud' },
    en: { subject: 'Decision on your application - {{project}}', body: 'Hello {{name}},\n\nThe National Steering Committee has recorded its decision on "{{project}}": {{decision}}.', action: 'Open the application' } }
};
const fill = (text: string, vars: Vars) => text.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? '');
/** The language a message goes out in: the person's own choice, else Spanish where the country programme works in it. */
const SPANISH = new Set(['MEX', 'PER', 'ARG', 'BOL', 'CHL', 'COL', 'CRI', 'CUB', 'DOM', 'ECU', 'SLV', 'GTM', 'HND', 'NIC', 'PAN', 'PRY', 'URY', 'VEN']);
export const mailLocale = (account: Account, countryCode?: string): 'en' | 'es' => (account as Account & { language?: string }).language === 'es' ? 'es' : (account as Account & { language?: string }).language ? 'en' : countryCode && SPANISH.has(countryCode) ? 'es' : 'en';

export function queueMail(state: CoreState, template: keyof typeof MAIL_TEMPLATES & string, recipients: Account[], vars: Vars, context: { href: string; countryCode?: string; projectId?: string; dedupe?: string }) {
  const outbox = (integrationOf(state).outbox ||= []); const definition = MAIL_TEMPLATES[template]; if (!definition) return 0; let queued = 0;
  for (const person of [...new Map(recipients.filter(r => r.email).map(r => [r.id, r])).values()]) {
    const key = context.dedupe ? `${context.dedupe}:${person.id}` : undefined; if (key && outbox.some(m => m.dedupe === key)) continue;
    const locale = mailLocale(person, context.countryCode), text = definition[locale], all = { ...vars, name: person.name.split(' ')[0] };
    const message: OutboxMessage = { id: uid('MAIL'), template, source: definition.source, locale, to: { accountId: person.id, name: person.name, email: person.email }, subject: fill(text.subject, all), body: fill(text.body, all), action: text.action, href: context.href, countryCode: context.countryCode || null, projectId: context.projectId || null, dedupe: key, at: now(), status: 'Queued' };
    message.status = localOutbox.deliver(message); outbox.push(message); queued++;
  }
  if (outbox.length > 2000) outbox.splice(0, outbox.length - 2000);
  return queued;
}
export const granteeAccounts = (state: CoreState, project: Project) => state.accounts.filter(a => a.assignments.some(x => x.role === 'applicant-grantee' && x.active && x.scope.organizationIds?.includes(project.organizationId)));
export const reviewersOf = (state: CoreState, project: Project) => state.accounts.filter(a => can(a, 'activity.review', project) && project.activities.some(x => x.reviewerId === a.id));
export const countryTeam = (state: CoreState, project: Project) => state.accounts.filter(a => can(a, 'project.edit', project) && can(a, 'project.close', project) && a.assignments.some(x => x.active && x.scope.countryCodes?.includes(project.countryCode)));

/** The daily reminder job, run on demand here: one message per person for each obligation that is due within the reminder window or overdue. */
export function runReminders(state: CoreState, account: Account, today = now().slice(0, 10)) {
  if (!account.assignments.some(a => ['programme-administrator', 'it-administrator'].includes(a.role))) throw new CoreError(403, 'Reminders are run by an administrator.', 'FORBIDDEN');
  let queued = 0, due = 0;
  for (const project of state.projects.filter(p => p.status !== 'Closed' && p.origin?.route !== 'external')) for (const item of grantCalendar(project, state.reports, today).filter(i => i.state === 'due' || i.state === 'overdue')) {
    due++; const people = [...(item.audience !== 'country' ? granteeAccounts(state, project) : []), ...(item.audience !== 'grantee' ? countryTeam(state, project) : [])];
    queued += queueMail(state, 'deadline', people, { project: project.title, label: item.state === 'overdue' ? `Overdue: ${item.label.toLowerCase()}` : item.label, date: item.date, detail: item.detail }, { href: `/core/projects/${project.id}?step=${item.step}`, countryCode: project.countryCode, projectId: project.id, dedupe: `${item.key}:${item.date}:${item.state}` });
  }
  // Committee terms ending within the reminder window go to the people who keep the country's directory.
  for (const person of state.people) { const s = appointmentState(person, today); if (s !== 'Ending soon') continue; due++;
    queued += queueMail(state, 'deadline', state.accounts.filter(a => can(a, 'programme.edit', person)), { project: `${person.name}, ${person.committee || person.title}`, label: 'Term ends', date: person.termEnd, detail: 'Renew the appointment or record a replacement in the directory.' }, { href: '/core/programme?view=people', countryCode: person.countryCode, dedupe: `term:${person.id}:${person.termEnd}` }); }
  integrationOf(state).reminderRuns = [...(integrationOf(state).reminderRuns || []), { at: now(), by: account.name, due, queued }].slice(-30);
  return { due, queued };
}
/** What a person may read of the outbox: their own messages, and for staff those of the grants they manage. Administrators see all. */
export function visibleOutbox(state: CoreState, account: Account) {
  const all = integrationOf(state).outbox || []; const admin = account.assignments.some(a => ['programme-administrator', 'it-administrator'].includes(a.role));
  return all.filter(m => admin || m.to.accountId === account.id || Boolean(m.countryCode) && can(account, 'programme.read', { agencyId: 'UNDP', countryCode: m.countryCode! }) && can(account, 'project.edit', { agencyId: 'UNDP', countryCode: m.countryCode! })).slice(-300).reverse();
}
