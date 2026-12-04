import type { Account, CoreState, Organization, Person, Project } from '../shared/model';
import { FOCAL_AREAS } from '../shared/gms-catalogs';
import { APPOINTMENT_RULES, BANK_RECORD_STATES, IDENTITY_STATES, ORGANIZATION_TYPES, RESTRICTED_ORGANIZATION_FIELDS, appointmentState, termProblem } from '../shared/records';
import { can, isOnlyApplicant } from '../shared/policy';
import { CoreError } from './store';
import { qualityWorklist } from './quality';

type Body = Record<string, unknown>;
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const stamp = () => new Date().toISOString();

/** Who may see the fields that identify an organization to finance: the country team, and the organization's own people. */
export function seesOrganizationIdentity(account: Account, o: Organization) {
  return can(account, 'programme.edit', o) || can(account, 'project.edit', o) && can(account, 'programme.read', o) || can(account, 'finance.read', o) && can(account, 'programme.read', o) || account.assignments.some(a => a.active && a.scope.organizationIds?.includes(o.id));
}
export function organizationView(account: Account, o: Organization): Organization {
  if (seesOrganizationIdentity(account, o)) return o; const copy = { ...o }; for (const field of RESTRICTED_ORGANIZATION_FIELDS) delete copy[field]; return copy;
}
/** The identity fields added to an organization record, validated. Bank details stay in Quantum; only their status is kept here. */
export function organizationIdentityPatch(body: Body, current?: Organization): Partial<Organization> {
  const patch: Partial<Organization> = {}; const keep = (key: 'acronym' | 'taxId' | 'address' | 'phone' | 'website' | 'legalRepresentative', max: number) => { if (body[key] !== undefined) patch[key] = text(body[key]).slice(0, max) || undefined; else if (current?.[key]) patch[key] = current[key]; };
  keep('acronym', 30); keep('taxId', 60); keep('address', 300); keep('phone', 50); keep('website', 200); keep('legalRepresentative', 120);
  if (patch.website && !/^https?:\/\//i.test(patch.website)) throw new CoreError(422, 'Enter the website as a full address starting with https://.');
  if (body.type !== undefined && text(body.type) && !(ORGANIZATION_TYPES as readonly string[]).includes(text(body.type)) && text(body.type) !== current?.type) throw new CoreError(422, 'Choose an organization type from the list.');
  if (body.bankRecord !== undefined && text(body.bankRecord)) { if (!(BANK_RECORD_STATES as readonly string[]).includes(text(body.bankRecord))) throw new CoreError(422, 'Choose the status of the bank record.'); patch.bankRecord = text(body.bankRecord) as Organization['bankRecord']; } else if (current?.bankRecord) patch.bankRecord = current.bankRecord;
  if (body.active !== undefined) patch.active = body.active !== false && body.active !== 'false'; else if (current?.active !== undefined) patch.active = current.active;
  // A changed registration number or tax ID is checked again against the source.
  if (current?.identity) patch.identity = (patch.taxId !== current.taxId || body.registrationId !== undefined && text(body.registrationId) !== current.registrationId) && current.identity.status === 'Verified' ? { ...current.identity, status: 'Not checked', note: 'Identity fields changed after verification.' } : current.identity;
  return patch;
}
/** The country team records that it has checked an organization's identity against its registration documents or the vendor record. */
export function verifyOrganization(state: CoreState, account: Account, id: string, body: Body): Organization {
  const o = state.organizations.find(x => x.id === id); if (!o || !can(account, 'programme.read', o) && !can(account, 'project.read', o)) throw new CoreError(404, 'Organization not found.');
  if (!can(account, 'programme.edit', o) && !(can(account, 'project.edit', o) && can(account, 'programme.read', o))) throw new CoreError(403, 'Identity is checked by the country team.', 'FORBIDDEN');
  const status = text(body.status); if (!(IDENTITY_STATES as readonly string[]).includes(status)) throw new CoreError(422, 'Choose the outcome of the check.');
  const source = text(body.source); if (status !== 'Not checked' && source.length < 3) throw new CoreError(422, 'Say what the identity was checked against.');
  if (status === 'Verified' && !o.registrationId && !o.taxId) throw new CoreError(422, 'Record a registration number or tax ID before verifying.');
  if (status === 'Mismatch' && text(body.note).length < 10) throw new CoreError(422, 'Describe what does not match.');
  o.identity = { status: status as NonNullable<Organization['identity']>['status'], source: source.slice(0, 200), note: text(body.note).slice(0, 600), by: account.id, byName: account.name, at: stamp() };
  return o;
}

/** A changed term closes the earlier appointment into the person's history, so past membership stays on record. */
export function appointmentPatch(account: Account, body: Body, current: Person | undefined, next: Pick<Person, 'title' | 'committee' | 'termStart' | 'termEnd'>): Pick<Person, 'appointments' | 'termException'> {
  const appointments = [...(current?.appointments || [])];
  if (current && current.termStart && current.termEnd && (current.termStart !== next.termStart && current.termEnd !== next.termEnd || current.committee !== next.committee))
    appointments.push({ title: current.title, committee: current.committee, termStart: current.termStart, termEnd: current.termEnd, endedAt: stamp(), recordedBy: account.name });
  const exception = text(body.termException) || undefined; const problem = termProblem({ ...next, appointments });
  if (problem && !exception) throw new CoreError(422, `${problem} Record the reason for an exception to save this term.`);
  return { appointments: appointments.length ? appointments : undefined, termException: problem ? exception : undefined };
}

type WorkItem = { id: string; title: string; parent: string; action: string; href: string; date?: string };
/** Work the server assigns to a person that the screens cannot work out from the records alone. */
export function serverWorklist(state: CoreState, account: Account): WorkItem[] {
  const items: WorkItem[] = []; const today = stamp().slice(0, 10);
  for (const f of qualityWorklist(state, account)) items.push({ id: `quality:${f.id}`, title: f.issue, parent: f.projectTitle, action: 'Check the record', href: f.target, date: f.disposition?.dueDate });
  for (const person of state.people.filter(p => can(account, 'programme.edit', p))) { const s = appointmentState(person, today); if (s === 'Ending soon' || s === 'Ended' && person.termEnd > new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10)) items.push({ id: `appointment:${person.id}`, title: `${person.name}: term ${s === 'Ended' ? 'ended' : 'ends'} ${person.termEnd}`, parent: person.committee || person.title, action: 'Renew or replace', href: '/core/programme?view=people', date: person.termEnd }); }
  for (const request of state.support.filter(r => r.status === 'Open' && r.assigneeId === account.id)) items.push({ id: `support:${request.id}`, title: request.subject, parent: 'Support request', action: 'Answer', href: '/core/help?view=requests', date: request.dueDate });
  return items;
}

/**
 * Suggested metadata corrections, worked out by rule. A person accepts or dismisses each one;
 * a dismissed suggestion is kept as an override, so the value stays as it is when the check runs again.
 */
export type MetadataSuggestion = { id: string; projectId: string; projectTitle: string; countryCode: string; version: number; field: 'theme' | 'strategyId' | 'lead'; current: string; suggested: string; suggestedLabel: string; reason: string };
const plain = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');
export function metadataSuggestions(state: CoreState, account: Account): MetadataSuggestion[] {
  const out: MetadataSuggestion[] = []; const kept = state.metadataOverrides || [];
  const add = (p: Project, field: MetadataSuggestion['field'], current: string, suggested: string, suggestedLabel: string, reason: string) => { if (current === suggested || kept.some(o => o.projectId === p.id && o.field === field && o.kept === current && o.suggested === suggested)) return; out.push({ id: `${p.id}:${field}`, projectId: p.id, projectTitle: p.title, countryCode: p.countryCode, version: p.version, field, current, suggested, suggestedLabel, reason }); };
  for (const p of state.projects.filter(p => can(account, 'project.edit', p) && !isOnlyApplicant(account, p) && p.status !== 'Closed')) {
    // A theme that is a focal-area code, or a focal-area name typed differently, is offered in its standard spelling.
    const standard = FOCAL_AREAS.find(f => f.code !== 'MF' && (p.theme.trim().toUpperCase() === f.code || plain(p.theme) === plain(f.name)))?.name;
    if (standard && p.theme !== standard) add(p, 'theme', p.theme, standard, standard, 'Standard spelling of the focal area');
    const strategies = state.strategies.filter(s => s.countryCode === p.countryCode && s.agencyId === p.agencyId && !state.strategies.some(next => next.supersedesId === s.id));
    if (!p.strategyId && strategies.length === 1) add(p, 'strategyId', '', strategies[0].id, strategies[0].title, 'The country has one current strategy');
    const superseding = p.strategyId ? state.strategies.find(s => s.supersedesId === p.strategyId && s.countryCode === p.countryCode && s.agencyId === p.agencyId) : undefined;
    if (superseding) add(p, 'strategyId', p.strategyId!, superseding.id, superseding.title, 'The linked strategy has been superseded');
  }
  return out;
}
export function dismissSuggestion(state: CoreState, account: Account, body: Body) {
  const suggestion = metadataSuggestions(state, account).find(s => s.id === body.id); if (!suggestion) throw new CoreError(404, 'Suggestion not found in your assignment.');
  const note = text(body.note); if (note.length < 5) throw new CoreError(422, 'Say why the current value is right.');
  (state.metadataOverrides ||= []).push({ id: suggestion.id, projectId: suggestion.projectId, field: suggestion.field, kept: suggestion.current, suggested: suggestion.suggested, note, by: account.id, byName: account.name, at: stamp() });
  return { dismissed: suggestion.id };
}
export { APPOINTMENT_RULES };
