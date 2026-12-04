import type { Organization, Person, Project } from './model';

/** Organization types, from SGP Mexico's organization record and the SGP grantee categories. */
export const ORGANIZATION_TYPES = ['Community organization', 'Civil society organization', 'Indigenous Peoples organization', 'Cooperative', 'Women\'s group', 'Youth group', 'Academic institution', 'Other'] as const;
export const BANK_RECORD_STATES = ['Not on file', 'On file in Quantum', 'Verified in Quantum'] as const;
export const IDENTITY_STATES = ['Not checked', 'Verified', 'Mismatch'] as const;
/** Fields that identify an organization to finance. They are shown to the country team and to the organization itself. */
export const RESTRICTED_ORGANIZATION_FIELDS = ['taxId', 'address', 'phone', 'bankRecord', 'identity', 'legalRepresentative'] as const;

/**
 * Appointment rules for National Steering Committee members.
 * These are a sample: the operational guidelines set terms per country, and the live build reads them from programme settings.
 */
export const APPOINTMENT_RULES = { maxTermYears: 3, maxConsecutiveTerms: 2, remindDaysBefore: 60, sample: true };
export type AppointmentState = 'Current' | 'Ending soon' | 'Ended' | 'No term set' | 'Not started';
export function appointmentState(person: Pick<Person, 'termStart' | 'termEnd'>, today: string): AppointmentState {
  if (!person.termEnd) return 'No term set'; if (person.termEnd < today) return 'Ended'; if (person.termStart && person.termStart > today) return 'Not started';
  const days = Math.round((Date.parse(person.termEnd) - Date.parse(today)) / 86400000); return days <= APPOINTMENT_RULES.remindDaysBefore ? 'Ending soon' : 'Current';
}
/** Why a term breaks the appointment rules, or null when it is within them. */
export function termProblem(person: Pick<Person, 'termStart' | 'termEnd' | 'committee'> & { appointments?: unknown[] }): string | null {
  if (!person.termStart || !person.termEnd || !/steering|nsc/i.test(person.committee || '')) return null;
  const years = (Date.parse(person.termEnd) - Date.parse(person.termStart)) / (365.25 * 86400000);
  if (years > APPOINTMENT_RULES.maxTermYears + 0.01) return `A committee term runs up to ${APPOINTMENT_RULES.maxTermYears} years.`;
  if ((person.appointments?.length || 0) >= APPOINTMENT_RULES.maxConsecutiveTerms) return `A member serves up to ${APPOINTMENT_RULES.maxConsecutiveTerms} consecutive terms.`;
  return null;
}

/** Thresholds for values worth a second look. Samples until the OP8 grant ceilings are confirmed for each grant type. */
export const VALUE_THRESHOLDS = { grantCeilingUsd: 50000, planningGrantCeilingUsd: 5000, cofinancingRatioHigh: 3, sample: true };
export const normalizeName = (value: string) => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function organizationIdentityGaps(o: Organization): string[] {
  const gaps: string[] = []; if (!o.registrationId) gaps.push('registration number'); if (!o.taxId) gaps.push('tax ID'); if (!o.contact) gaps.push('contact person'); if (!o.email) gaps.push('email');
  return gaps;
}
export const projectStage = (p: Project) => p.status;
