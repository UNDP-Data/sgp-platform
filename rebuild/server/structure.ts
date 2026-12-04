import type { Account, CoreState, Project } from '../shared/model';
import { can } from '../shared/policy';
import { CONSENT_STATES, DECLARATION_OUTCOMES, EMPTY_EXTRAS, ENQUIRY_CHANNELS, RISK_KINDS, SEVERITIES, WORKPLAN_CATEGORIES, closesRisk, inCountryTeam, isAdministrator, isCoordinator, ownsGrant, seesCountry, type AllocationChange, type AnnualCycle, type ApplicationExtras, type Enquiry, type MonitoringVisit, type ProfilePrefs, type RiskCase, type StoryCheck, type StructureState, type WorkPlan } from '../shared/structure';
import { applicationReadable, createApplication, now, uid } from './domain';
import { CoreError } from './store';

type Body = Record<string, unknown>;
const text = (value: unknown, max = 2000) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const isDate = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const amount = (value: unknown) => { const n = Number(value); return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN; };
const one = <T extends string>(value: unknown, list: readonly T[], message: string): T => { if (!list.includes(value as T)) throw new CoreError(422, message); return value as T; };
const need = (value: string, message: string) => { if (!value) throw new CoreError(422, message); return value; };
const forbid = (message: string): never => { throw new CoreError(403, message, 'FORBIDDEN'); };
const day = (offset: number) => { const d = new Date(now()); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10); };
const stamp = (offset: number) => `${day(offset)}T09:00:00.000Z`;

function seedStoryChecks(state: CoreState): StoryCheck[] {
  const editor = state.accounts.find(a => a.id === 'content')?.name || 'Content editor', coordinator = state.accounts.find(a => a.id === 'amina')?.name || 'National Coordinator';
  return ([
    ['PUB-KEN-STORY-REVIEW', 'Requested', -2, 'Please confirm the name of the monitoring group and that the restoration decisions are described as the community took them.', ''],
    ['PUB-KEN-STORY-RETURNED', 'Correction requested', -8, 'Are the enterprise and income figures right?', 'The grant supports 8 enterprises, not 12; see the validated results. The income figure is the cooperative’s own estimate and should say so.'],
    ['PUB-KEN-STORY-APPROVED', 'Confirmed', -15, 'Please confirm the date of the maintenance agreement and who signed it.', 'Checked against the signed agreement on file.']
  ] as const).flatMap(([publicationId, status, offset, question, note]) => { const p = state.publications.find(x => x.id === publicationId); return p ? [{ publicationId, countryCode: p.countryCode, status, question, requestedByName: editor, requestedAt: stamp(offset), ...(status !== 'Requested' ? { note, decidedByName: coordinator, decidedAt: stamp(offset + 2) } : {}) }] : []; });
}

/** Sample records so every page opens on realistic work. Dates are set around the day the records are first used. */
function seed(state: CoreState): StructureState {
  const year = Number(day(0).slice(0, 4)), project = (id: string) => state.projects.find(p => p.id === id), has = (id: string) => Boolean(project(id));
  const name = (id: string) => state.accounts.find(a => a.id === id)?.name || 'Country team', editor = (code: string) => name({ KEN: 'amina', GEO: 'nino', NPL: 'npl-editor', PER: 'per-editor', SEN: 'sen-editor', FJI: 'fji-editor' }[code] || 'amina');
  const codes = [...new Set(state.projects.filter(p => p.agencyId === 'UNDP').map(p => p.countryCode))];
  const enquiries: Enquiry[] = ([
    ['KEN', -3, 'WhatsApp', 'Message to the programme phone', 'Tana Delta Fishers Group', 'Halima Abdi, chairperson', 'Biodiversity', 'A fishers’ group asks whether restoring a mangrove creek and a landing site would qualify, and how to apply without internet access.', 'Received', ''],
    ['KEN', -9, 'Email', 'kenya-sgp inbox, subject “Solar for dispensary”', 'Kitui Women Solar Circle', 'Ruth Mwende', 'Climate change', 'A women’s savings group proposes solar power for a village dispensary and a phone-charging business.', 'Received', ''],
    ['KEN', -24, 'In person', 'Visit to the UNDP office', 'Nairobi Youth Recyclers', 'Brian Ouma', 'Waste and chemicals', 'A youth group collecting plastic in two settlements asked about equipment for sorting.', 'Closed', 'Outside this call: the group is registered as a company. Referred to the county enterprise fund.'],
    ['KEN', -16, 'Phone', 'Call logged by the programme assistant', 'Coastal Women Collective', 'Mwanaisha Juma, secretary', 'Climate change', 'The collective asked whether rainwater tanks and a repaired well for three villages could be funded under this call.', 'Accepted', ''],
    ['PER', -5, 'UNDP Country Office', 'Referral from the governance team', 'Asociación de Mujeres Tejedoras de Chinchero', 'Lucía Mamani', 'Land restoration', 'Weavers want to replant native dye plants on eroded communal land.', 'Received', ''],
    ['NPL', -12, 'Phone', 'Call logged by the programme assistant', 'Dolpo Herders Committee', 'Tsering Lama', 'Biodiversity', 'Herders report snow leopard losses and ask about predator-proof corrals.', 'Received', ''],
    ['SEN', -18, 'Email', 'senegal-sgp inbox', 'GIE Femmes de Joal', 'Awa Ndiaye', 'Biodiversity', 'Women oyster harvesters ask for support to restore a mangrove nursery.', 'Closed', 'Already covered by the Casamance mangrove grant; put in touch with the grantee.']
  ] as const).filter(([code]) => codes.includes(code)).map(([countryCode, offset, channel, reference, organizationName, contact, theme, summary, status, note], i) => ({ id: `ENQ-${countryCode}-${String(i + 1).padStart(3, '0')}`, agencyId: 'UNDP', countryCode, receivedAt: day(offset), channel, reference, organizationName, contact, theme, summary, status, note, recordedByName: editor(countryCode), ...(status === 'Closed' ? { decidedByName: editor(countryCode), decidedAt: stamp(offset + 2) } : {}), ...(status === 'Accepted' ? { decidedByName: editor(countryCode), decidedAt: stamp(offset + 3), ...(state.applications.some(a => a.id === 'APP-KEN-002') ? { applicationId: 'APP-KEN-002' } : {}) } : {}) }));
  const visits: MonitoringVisit[] = ([
    ['KEN-001', 18, 'Planned', 'Check the replanted mangrove plots before the second instalment.', 'reviewer', true, '', []],
    ['KEN-002', -6, 'Recorded', 'Confirm that the energy systems are commissioned and in use.', 'amina', true, 'All four systems run daily. The cooperative keeps a log, but the maintenance fund has no signed rules and two members have not been trained on the inverter.', [['Sign the maintenance fund rules with the cooperative board', 'Green Energy Cooperative', 12], ['Train two more members on inverter resets', 'Green Energy Cooperative', 20]]],
    ['KEN-003', 30, 'Planned', 'Meet the community on site access before field work restarts.', 'amina', false, '', []],
    ['GEO-001', -20, 'Signed off', 'Mid-term visit to the reedbed sites.', 'nino', true, 'Reed cutting followed the agreed zones. Nesting areas are marked and respected. No follow-up needed beyond the next seasonal count.', [['Share the bird count with the municipality', 'Colchis Wetlands Association', -5]]],
    ['NPL-001', 9, 'Planned', 'Verify the repaired intake tanks after the monsoon.', 'npl-editor', true, '', []],
    ['NPL-003', -11, 'Recorded', 'Review access after the landslide and agree what can restart.', 'npl-editor', false, 'The upper village is reachable on foot only. Seed banks in two of three villages are intact. The third store was damaged and its stock moved to a school.', [['Agree a temporary store with the school committee', 'Mountain Seed Exchange', 6], ['Revise the planting calendar', 'Programme team', 15]]],
    ['PER-001', -35, 'Signed off', 'First-year visit to cacao plots.', 'per-editor', true, 'Shade trees established in 31 of 40 plots. Pruning training completed. Producers asked for a second session on grafting.', [['Schedule grafting session', 'Bosque Vivo Cacao Circle', -8]]],
    ['SEN-001', 14, 'Planned', 'Check oyster garlands and the mangrove nursery.', 'sen-editor', true, '', []],
    ['FJI-001', -4, 'Recorded', 'Visit tabu areas with the village committee.', 'fji-editor', true, 'Markers are in place at three of four tabu areas. Youth monitors have started monthly counts. One marker was lost in a storm.', [['Replace the lost marker buoy', 'Ridge Reef Stewardship Circle', 10]]]
  ] as const).filter(([id]) => has(id)).map(([projectId, offset, status, purpose, assignedTo, shared, findings, actions], i) => { const p = project(projectId)!; return { id: `VISIT-${projectId}-${i + 1}`, projectId, plannedDate: day(offset), purpose, assignedTo, assignedName: name(assignedTo), status, shared, findings: findings || undefined, visitDate: status === 'Planned' ? undefined : day(offset), recordedByName: status === 'Planned' ? undefined : name(assignedTo), createdByName: editor(p.countryCode), actions: actions.map(([t, owner, due], n) => ({ id: `VISIT-${projectId}-${i + 1}-A${n + 1}`, text: t, owner, dueDate: day(due), ...(status === 'Signed off' ? { closedAt: stamp(due), closedByName: editor(p.countryCode), note: 'Done and confirmed.' } : {}) })), ...(status === 'Signed off' ? { signedOffByName: editor(p.countryCode), signedOffAt: stamp(offset + 4) } : {}) }; });
  const risks: RiskCase[] = ([
    ['KEN-003', 'Safeguard', 'High', 'Access to the grazing corridor is disputed with a neighbouring group', 'No field work in the corridor until both groups sign an access agreement witnessed by the county office.', 'Amboseli Community Trust', 21, 'Open', 'First joint meeting held. Minutes on file; agreement not yet signed.'],
    ['KEN-001', 'Risk', 'Medium', 'Seedling losses at high tide may delay replanting', 'Move the nursery above the spring-tide line and replant losses within the season.', 'Coastal Women Collective', 28, 'Open', ''],
    ['KEN-002', 'Risk', 'Low', 'Battery warranty expires before the grant closes', 'Register the warranty in the cooperative’s name and budget for replacement.', 'Green Energy Cooperative', -15, 'Closed', 'Warranty transferred; replacement fund agreed.'],
    ['NPL-003', 'Safeguard', 'High', 'Households displaced by the landslide have not been consulted on the revised plan', 'Hold a consultation with displaced households and record their consent before planting restarts.', 'Mountain Seed Exchange', 10, 'Open', ''],
    ['GEO-003', 'Risk', 'Medium', 'Terrace repair depends on a road that closes in winter', 'Bring materials up before the first snow.', 'Mountain Farmers Network', 40, 'Open', ''],
    ['PER-003', 'Safeguard', 'Medium', 'Riverbank plots overlap with an untitled family holding', 'Agree and record use rights with the family before replanting.', 'Riverbank Forest Collective', 16, 'Open', 'Family met twice; draft agreement shared.'],
    ['SEN-003', 'Risk', 'Medium', 'Firebreaks must be finished before the dry season', 'Complete firebreaks around the three priority forests.', 'Eastern Woodland Stewards', 25, 'Open', ''],
    ['FJI-003', 'Risk', 'Low', 'Cyclone season may interrupt riverbank planting', 'Stage planting in two periods and keep seedlings in the upland nursery.', 'River Catchment Recovery Group', 60, 'Open', '']
  ] as const).filter(([id]) => has(id)).map(([projectId, kind, severity, title, condition, owner, due, status, evidence], i) => { const p = project(projectId)!; return { id: `RISK-${projectId}-${i + 1}`, projectId, kind, severity, title, condition, owner, dueDate: day(due), status, evidence, raisedByName: editor(p.countryCode), raisedAt: stamp(due - 45), ...(status === 'Closed' ? { closedByName: editor(p.countryCode), closedAt: stamp(due), closureNote: evidence } : {}) }; });
  const planLines = (base: number) => WORKPLAN_CATEGORIES.slice(0, 5).map((category, i) => ({ id: `L${i + 1}`, category, description: ['New grants under the open call and second instalments', 'Proposal-writing clinics and grantee training', 'Two visits to each active grant', 'Stories, a newsletter and the country page', 'Three NSC meetings and the programme assistant'][i], amount: Math.round(base * [0.74, 0.07, 0.06, 0.04, 0.09][i] / 500) * 500, lastYear: Math.round(base * [0.7, 0.08, 0.07, 0.05, 0.1][i] * 0.93 / 500) * 500 }));
  const planStatus: Record<string, WorkPlan['status']> = { KEN: 'Draft', GEO: 'Submitted', NPL: 'Approved', PER: 'Approved', SEN: 'Submitted', FJI: 'Draft' };
  const workPlans: WorkPlan[] = codes.map((countryCode, i) => { const status = planStatus[countryCode] || 'Draft'; return { id: `AWP-${countryCode}-${year + 1}`, agencyId: 'UNDP', countryCode, year: year + 1, status, lines: planLines(210000 + i * 22000), note: status === 'Draft' ? 'Grant line assumes the open call awards five grants.' : '', preparedByName: editor(countryCode), ...(status !== 'Draft' ? { submittedByName: editor(countryCode), submittedAt: stamp(-14 + i) } : {}), ...(status === 'Approved' ? { approvedByName: name('admin'), approvedAt: stamp(-6 + i) } : {}) }; });
  const allocationChanges: AllocationChange[] = ([['KEN', 'OP8', 'CORE', 'Increase', 50000, '', 'Additional OP8 core resources released after the mid-year review.', 'Proposed', -2], ['PER', 'OP8', 'STAR', 'Increase', 100000, '', 'STAR endorsement letter received from the operational focal point.', 'Approved', -30], ['SEN', 'OP7', 'CORE', 'Transfer', 20000, 'NPL', 'Unprogrammed OP7 balance moved before the phase closes.', 'Proposed', -4]] as const).filter(([code]) => codes.includes(code)).map(([countryCode, phase, funding, kind, value, to, reason, status, offset], i) => ({ id: `ALC-${i + 1}`, countryCode, phase, funding, kind, amount: value, ...(to ? { toCountryCode: to } : {}), reason, status, proposedBy: 'cpmt-finance', proposedByName: 'Marta Lindqvist, CPMT finance', proposedAt: stamp(offset), ...(status === 'Approved' ? { decidedByName: name('admin'), decidedAt: stamp(offset + 3), decisionNote: 'Checked against the endorsement letter.' } : {}) }));
  const subStatus: Record<string, AnnualCycle['submissions'][number]['status']> = { KEN: 'In preparation', GEO: 'Endorsed', NPL: 'Validated', PER: 'Not started', SEN: 'Returned', FJI: 'Not started' };
  const cycles: AnnualCycle[] = [{ id: `AMR-${year}`, year, title: `Annual monitoring report ${year}`, opensAt: day(-40), dueAt: day(35), status: 'Open', submissions: codes.map(countryCode => { const status = subStatus[countryCode] || 'Not started', grants = state.projects.filter(p => p.countryCode === countryCode && p.agencyId === 'UNDP' && p.status !== 'Starting').map(p => p.id); return { countryCode, status, projectIds: status === 'Not started' ? [] : status === 'In preparation' ? grants.slice(0, 3) : grants, narrative: status === 'Not started' ? '' : status === 'In preparation' ? 'Draft. Mangrove replanting and the energy cooperative account for most of the year’s results. Field work in Amboseli stopped in October over access to the grazing corridor and restarts once the two groups sign an agreement.' : 'The year’s results came mainly from restoration and community enterprises. The figures are the validated indicator values; the account of each grant draws on its accepted activity reports.', ...(status !== 'Not started' ? { preparedByName: editor(countryCode) } : {}), ...(['Endorsed', 'Validated'].includes(status) ? { endorsedByName: editor(countryCode), endorsedAt: stamp(-9) } : {}), ...(status === 'Validated' ? { validatedByName: name('admin'), validatedAt: stamp(-3) } : {}), ...(status === 'Returned' ? { endorsedByName: editor(countryCode), endorsedAt: stamp(-12), returnNote: 'Two closed grants are missing final beneficiary figures. Please add them and endorse again.' } : {}) }; }) }];
  const declarations = state.accounts.filter(a => ['nsc-chair', 'nsc-member'].includes(a.id)).map((a, i) => ({ id: `DOI-${i + 1}`, accountId: a.id, name: a.name, countryCode: 'KEN', subject: 'Kenya community grants call', nature: i ? 'Sits on the board of a cooperative that may apply under a later call. No link to current applicants.' : 'No personal, financial or organisational interest in any applicant under this call.', outcome: (i ? 'Declared, taking part' : 'No conflict') as typeof DECLARATION_OUTCOMES[number], declaredAt: stamp(-30 + i) }));
  const resultChecks = state.projects.flatMap(p => p.indicators.flatMap(ind => ind.observations.slice(0, 1).filter(o => o.value != null).map(o => ({ observationId: o.id, projectId: p.id, validatedByName: editor(p.countryCode), validatedAt: `${o.date}T16:30:00.000Z` }))));
  const disaggregation = state.projects.flatMap(p => p.indicators.filter(ind => ind.definitionId === 'IND-PEOPLE').flatMap(ind => ind.observations.filter(o => typeof o.value === 'number' && o.value > 0).map(o => { const v = o.value as number, women = Math.round(v * 0.54); return { observationId: o.id, projectId: p.id, women, men: v - women, youth: Math.round(v * 0.31), indigenous: Math.round(v * (p.countryCode === 'PER' || p.countryCode === 'NPL' ? 0.4 : 0.08)) }; })));
  const extras: Record<string, ApplicationExtras> = Object.fromEntries(state.applications.filter(a => a.status !== 'Draft').map(a => [a.id, { affected: 'Households that use the sites for fishing, grazing or collecting wood. Access during the work is agreed with each user group before it starts.', inclusion: 'Women lead two of the three activity committees. Young people are trained as monitors and paid for monitoring days.', consent: 'Held and recorded' as const, risks: 'No resettlement and no restriction of access beyond what the community has agreed. Seasonal flooding is managed through the planting calendar.', monitoring: 'A community monitoring team records the indicators each quarter and reviews them with the committee.', sustainability: 'A maintenance agreement names who looks after each site, and a small fund from enterprise income pays for upkeep.', lessons: 'Monitoring results are shared at a community meeting each season and with neighbouring groups.' }]));
  return { version: 1, enquiries, visits, risks, workPlans, allocationChanges, cycles, declarations, resultChecks, disaggregation, extras, prefs: {}, storyChecks: seedStoryChecks(state) };
}
export const structureOf = (state: CoreState): StructureState => { const s = state.structure ||= seed(state); s.storyChecks ||= seedStoryChecks(state); return s; };
const read = (state: CoreState): StructureState => state.structure || seed(state);

const projectOf = (state: CoreState, id: string): Project => state.projects.find(p => p.id === id) || (() => { throw new CoreError(404, 'Grant not found.'); })();
const seesGrant = (account: Account, p: Project) => can(account, 'project.read', p);

export type StructureView = ReturnType<typeof structureView>;
/** Everything in these records that the signed-in person may see. A grantee sees only what was shared with them. */
export function structureView(state: CoreState, account: Account) {
  const s = read(state), grant = (id: string) => state.projects.find(p => p.id === id);
  const onCase = (p: Project) => seesCountry(account, p.countryCode) || can(account, 'activity.review', p);
  const visits = s.visits.filter(v => { const p = grant(v.projectId); return p && (ownsGrant(account, p) ? v.shared : onCase(p)); }).map(v => { const p = grant(v.projectId)!; return ownsGrant(account, p) ? { ...v, findings: v.status === 'Signed off' ? v.findings : undefined } : v; });
  const risks = s.risks.filter(r => { const p = grant(r.projectId); return p && (ownsGrant(account, p) || inCountryTeam(account, p.countryCode) || isAdministrator(account, p.countryCode) || can(account, 'activity.review', p)); });
  const cycles = s.cycles.map(c => ({ ...c, submissions: c.submissions.filter(x => seesCountry(account, x.countryCode)) })).filter(c => c.submissions.length);
  return {
    enquiries: s.enquiries.filter(e => inCountryTeam(account, e.countryCode) || isAdministrator(account, e.countryCode)),
    visits, risks,
    workPlans: s.workPlans.filter(w => seesCountry(account, w.countryCode)),
    allocationChanges: s.allocationChanges.filter(c => seesCountry(account, c.countryCode) || Boolean(c.toCountryCode && seesCountry(account, c.toCountryCode))),
    cycles,
    declarations: s.declarations.filter(d => d.accountId === account.id || inCountryTeam(account, d.countryCode) || isAdministrator(account, d.countryCode)),
    resultChecks: s.resultChecks.filter(c => { const p = grant(c.projectId); return p && seesGrant(account, p); }),
    disaggregation: s.disaggregation.filter(c => { const p = grant(c.projectId); return p && seesGrant(account, p); }),
    extras: Object.fromEntries(Object.entries(s.extras).filter(([id]) => { const a = state.applications.find(x => x.id === id); return a && applicationReadable(account, a); })),
    prefs: s.prefs[account.id] || { email: true, digest: 'Daily' } as ProfilePrefs,
    translationReviews: isAdministrator(account) || can(account, 'system.read', {}) ? s.translationReviews || {} : {},
    // The country team reads the story here even without a publishing role, so the text travels with the check.
    storyChecks: (s.storyChecks || seedStoryChecks(state)).flatMap(c => { const p = state.publications.find(x => x.id === c.publicationId); if (!p || !(inCountryTeam(account, c.countryCode) || isAdministrator(account, c.countryCode) || can(account, 'content.read', p))) return []; return [{ ...c, title: p.title, summary: p.summary, body: p.body, publicationStatus: p.status, projectTitle: state.projects.find(x => x.id === p.projectId)?.title || '' }]; })
  };
}

function enquiryAction(state: CoreState, account: Account, id: string | undefined, action: string | undefined, body: Body) {
  const s = structureOf(state);
  if (!id) {
    const countryCode = text(body.countryCode, 3); if (!inCountryTeam(account, countryCode)) forbid('Enquiries are recorded by the country team.');
    const enquiry: Enquiry = { id: uid('ENQ'), agencyId: 'UNDP', countryCode, receivedAt: isDate(body.receivedAt) ? body.receivedAt : now().slice(0, 10), channel: one(body.channel, ENQUIRY_CHANNELS, 'Choose how the enquiry arrived.'), reference: text(body.reference, 200), organizationName: need(text(body.organizationName, 200), 'Enter the name of the organisation or group.'), contact: text(body.contact, 200), theme: text(body.theme, 80), summary: need(text(body.summary), 'Describe what was asked or proposed.'), status: 'Received', note: '', recordedByName: account.name };
    if (enquiry.receivedAt > now().slice(0, 10)) throw new CoreError(422, 'The date received cannot be in the future.');
    s.enquiries.unshift(enquiry); return enquiry;
  }
  const enquiry = s.enquiries.find(e => e.id === id); if (!enquiry) throw new CoreError(404, 'Enquiry not found.');
  if (!isCoordinator(account, enquiry.countryCode)) forbid('The National Coordinator decides what happens to an enquiry.');
  if (enquiry.status !== 'Received') throw new CoreError(409, 'This enquiry has already been decided.');
  if (action === 'close') { enquiry.note = need(text(body.note), 'Say why the enquiry is closed, or where it was referred.'); enquiry.status = 'Closed'; }
  else if (action === 'accept') {
    const organization = state.organizations.find(o => o.id === body.organizationId && o.countryCode === enquiry.countryCode && !o.mergedInto); if (!organization) throw new CoreError(422, 'Match the enquiry to an organisation on record. Add the organisation first if it is new.');
    const call = state.calls.find(c => c.id === body.callId && c.countryCode === enquiry.countryCode && c.status === 'Open'); if (!call) throw new CoreError(422, 'Choose an open call in this country.');
    const application = createApplication(state, account, { callId: call.id, organizationId: organization.id, title: text(body.title, 200) || enquiry.organizationName, onBehalfOf: `${organization.name} (${enquiry.channel.toLowerCase()})` });
    application.summary = enquiry.summary;
    enquiry.status = 'Accepted'; enquiry.organizationId = organization.id; enquiry.applicationId = application.id; enquiry.note = text(body.note);
  } else throw new CoreError(404, 'Endpoint not found.');
  enquiry.decidedByName = account.name; enquiry.decidedAt = now(); return enquiry;
}

function visitAction(state: CoreState, account: Account, id: string | undefined, action: string | undefined, body: Body) {
  const s = structureOf(state);
  if (!id) {
    const p = projectOf(state, text(body.projectId, 60)); if (!inCountryTeam(account, p.countryCode)) forbid('Visits are planned by the country team.');
    if (!isDate(body.plannedDate)) throw new CoreError(422, 'Enter the planned date.');
    const assignee = state.accounts.find(a => a.id === body.assignedTo && (inCountryTeam(a, p.countryCode) || can(a, 'activity.review', p))); if (!assignee) throw new CoreError(422, 'Choose who will make the visit: a member of the country team or a reviewer assigned to the grant.');
    const visit: MonitoringVisit = { id: uid('VISIT'), projectId: p.id, plannedDate: body.plannedDate, purpose: need(text(body.purpose, 500), 'Say what the visit is for.'), assignedTo: assignee.id, assignedName: assignee.name, status: 'Planned', shared: body.shared !== false, actions: [], createdByName: account.name };
    s.visits.unshift(visit); return visit;
  }
  const visit = s.visits.find(v => v.id === id); if (!visit) throw new CoreError(404, 'Visit not found.'); const p = projectOf(state, visit.projectId), team = inCountryTeam(account, p.countryCode);
  if (action === 'record') {
    if (!team && visit.assignedTo !== account.id) forbid('The visit is written up by the person who made it, or by the country team.');
    if (visit.status === 'Signed off') throw new CoreError(409, 'This visit has been signed off.');
    if (!isDate(body.visitDate) || body.visitDate > now().slice(0, 10)) throw new CoreError(422, 'Enter the date the visit took place. It cannot be in the future.');
    visit.visitDate = body.visitDate; visit.findings = need(text(body.findings, 4000), 'Write what was found.'); visit.status = 'Recorded'; visit.recordedByName = account.name;
    const actions = Array.isArray(body.actions) ? body.actions as Body[] : [];
    visit.actions = actions.filter(a => text(a.text)).slice(0, 12).map((a, i) => { if (!isDate(a.dueDate)) throw new CoreError(422, `Give follow-up action ${i + 1} a due date.`); return { id: text(a.id, 60) || uid('ACT'), text: text(a.text, 300), owner: need(text(a.owner, 120), `Say who owns follow-up action ${i + 1}.`), dueDate: a.dueDate }; });
  } else if (action === 'sign-off') {
    if (!isCoordinator(account, p.countryCode)) forbid('The National Coordinator signs off a visit.');
    if (visit.status !== 'Recorded') throw new CoreError(409, 'A visit is signed off once it has been written up.');
    visit.status = 'Signed off'; visit.signedOffByName = account.name; visit.signedOffAt = now();
  } else if (action === 'actions') {
    if (!team) forbid('Follow-up actions are closed by the country team.');
    const item = visit.actions.find(a => a.id === body.actionId); if (!item) throw new CoreError(404, 'Follow-up action not found.');
    if (item.closedAt) throw new CoreError(409, 'This action is already closed.');
    item.note = need(text(body.note, 500), 'Say how the action was completed.'); item.closedAt = now(); item.closedByName = account.name;
  } else if (action === 'reschedule') {
    if (!team) forbid('Visits are rescheduled by the country team.'); if (visit.status !== 'Planned') throw new CoreError(409, 'Only a planned visit can be moved.');
    if (!isDate(body.plannedDate)) throw new CoreError(422, 'Enter the new date.'); visit.plannedDate = body.plannedDate;
  } else throw new CoreError(404, 'Endpoint not found.');
  return visit;
}

function riskAction(state: CoreState, account: Account, id: string | undefined, action: string | undefined, body: Body) {
  const s = structureOf(state);
  if (!id) {
    const p = projectOf(state, text(body.projectId, 60)); if (!inCountryTeam(account, p.countryCode)) forbid('Risks and safeguards are recorded by the country team.');
    if (!isDate(body.dueDate)) throw new CoreError(422, 'Enter the date by which the condition should be met.');
    const risk: RiskCase = { id: uid('RISK'), projectId: p.id, kind: one(body.kind, RISK_KINDS, 'Choose risk or safeguard.'), severity: one(body.severity, SEVERITIES, 'Choose the severity.'), title: need(text(body.title, 200), 'Describe the risk in a sentence.'), condition: need(text(body.condition, 1000), 'Say what has to happen.'), owner: need(text(body.owner, 120), 'Say who owns the condition.'), dueDate: body.dueDate, status: 'Open', evidence: '', raisedByName: account.name, raisedAt: now() };
    s.risks.unshift(risk); return risk;
  }
  const risk = s.risks.find(r => r.id === id); if (!risk) throw new CoreError(404, 'Case not found.'); const p = projectOf(state, risk.projectId);
  if (risk.status === 'Closed') throw new CoreError(409, 'This case is closed.');
  if (action === 'evidence') {
    if (!inCountryTeam(account, p.countryCode) && !ownsGrant(account, p)) forbid('Evidence is added by the grantee or the country team.');
    risk.evidence = need(text(body.evidence, 2000), 'Describe the evidence.');
  } else if (action === 'close') {
    if (!closesRisk(account, p.countryCode, risk.severity)) forbid(risk.severity === 'High' ? 'A serious case is closed by the programme administrator.' : 'The National Coordinator closes this case.');
    risk.closureNote = need(text(body.note, 1000), 'Say how the condition was met.'); risk.status = 'Closed'; risk.closedAt = now(); risk.closedByName = account.name;
  } else throw new CoreError(404, 'Endpoint not found.');
  return risk;
}

function workPlanAction(state: CoreState, account: Account, id: string | undefined, action: string | undefined, body: Body) {
  const s = structureOf(state); const plan = s.workPlans.find(w => w.id === id); if (!plan) throw new CoreError(404, 'Work plan not found.');
  if (action === 'lines') {
    if (!inCountryTeam(account, plan.countryCode)) forbid('The work plan is drafted by the country team.');
    if (plan.status !== 'Draft') throw new CoreError(409, 'The plan has been submitted. It can be changed again if it is returned.');
    const lines = Array.isArray(body.lines) ? body.lines as Body[] : []; if (!lines.length) throw new CoreError(422, 'Add at least one line.');
    plan.lines = lines.slice(0, 30).map((line, i) => { const value = amount(line.amount); if (Number.isNaN(value)) throw new CoreError(422, `Enter an amount for line ${i + 1}.`); return { id: text(line.id, 40) || uid('L'), category: one(line.category, WORKPLAN_CATEGORIES, `Choose a category for line ${i + 1}.`), description: need(text(line.description, 300), `Describe line ${i + 1}.`), amount: value, lastYear: plan.lines.find(x => x.id === line.id)?.lastYear || 0 }; });
    plan.note = text(body.note, 1000); plan.preparedByName = account.name;
  } else if (action === 'submit') {
    if (!isCoordinator(account, plan.countryCode)) forbid('The National Coordinator submits the work plan.');
    if (plan.status !== 'Draft') throw new CoreError(409, 'The plan is already submitted.');
    plan.status = 'Submitted'; plan.submittedByName = account.name; plan.submittedAt = now(); plan.returnNote = undefined;
  } else if (action === 'approve' || action === 'return') {
    if (!isAdministrator(account, plan.countryCode)) forbid('The programme administrator approves the work plan.');
    if (plan.status !== 'Submitted') throw new CoreError(409, 'Only a submitted plan can be approved or returned.');
    if (action === 'approve') { plan.status = 'Approved'; plan.approvedByName = account.name; plan.approvedAt = now(); }
    else { plan.returnNote = need(text(body.note, 1000), 'Say what needs to change.'); plan.status = 'Draft'; }
  } else throw new CoreError(404, 'Endpoint not found.');
  return plan;
}

function allocationAction(state: CoreState, account: Account, id: string | undefined, action: string | undefined, body: Body) {
  const s = structureOf(state);
  if (!id) {
    const countryCode = text(body.countryCode, 3); if (!isAdministrator(account, countryCode)) forbid('Allocation changes are recorded by the programme administrator.');
    const kind = one(body.kind, ['Increase', 'Decrease', 'Transfer'] as const, 'Choose the kind of change.'), value = amount(body.amount); if (!value) throw new CoreError(422, 'Enter an amount above zero.');
    const to = kind === 'Transfer' ? text(body.toCountryCode, 3) : ''; if (kind === 'Transfer' && (!to || to === countryCode || !state.projects.some(p => p.countryCode === to))) throw new CoreError(422, 'Choose the country the amount moves to.');
    const change: AllocationChange = { id: uid('ALC'), countryCode, phase: need(text(body.phase, 10), 'Choose the operational phase.'), funding: one(body.funding, ['CORE', 'STAR'] as const, 'Choose the funding window.'), kind, amount: value, ...(to ? { toCountryCode: to } : {}), reason: need(text(body.reason, 1000), 'Give the reason and the authority for the change.'), status: 'Proposed', proposedBy: account.id, proposedByName: account.name, proposedAt: now() };
    s.allocationChanges.unshift(change); return change;
  }
  const change = s.allocationChanges.find(c => c.id === id); if (!change) throw new CoreError(404, 'Change not found.');
  if (!isAdministrator(account, change.countryCode)) forbid('Allocation changes are decided by the programme administrator.');
  if (change.status !== 'Proposed') throw new CoreError(409, 'This change has already been decided.');
  if (change.proposedBy === account.id) throw new CoreError(403, 'A second administrator decides a change you recorded.', 'SECOND_PERSON');
  if (action !== 'approve' && action !== 'reject') throw new CoreError(404, 'Endpoint not found.');
  change.decisionNote = action === 'reject' ? need(text(body.note, 1000), 'Say why the change is rejected.') : text(body.note, 1000); change.status = action === 'approve' ? 'Approved' : 'Rejected'; change.decidedByName = account.name; change.decidedAt = now(); return change;
}

function cycleAction(state: CoreState, account: Account, id: string | undefined, action: string | undefined, extra: string | undefined, body: Body) {
  const s = structureOf(state); const cycle = s.cycles.find(c => c.id === id); if (!cycle) throw new CoreError(404, 'Reporting cycle not found.');
  if (action === 'publish') {
    if (!isAdministrator(account)) forbid('The programme administrator publishes the annual report.'); if (cycle.status === 'Published') throw new CoreError(409, 'This report is already published.');
    const waiting = cycle.submissions.filter(x => x.status !== 'Validated'); if (waiting.length) throw new CoreError(422, `${waiting.length} ${waiting.length === 1 ? 'country is' : 'countries are'} not yet validated.`);
    cycle.status = 'Published'; cycle.publishedAt = now(); cycle.publishedByName = account.name; return cycle;
  }
  const sub = cycle.submissions.find(x => x.countryCode === action); if (!sub) throw new CoreError(404, 'Country submission not found.');
  if (cycle.status === 'Published') throw new CoreError(409, 'The report is published and can no longer change.');
  if (extra === 'save') {
    if (!inCountryTeam(account, sub.countryCode)) forbid('The country team prepares the submission.'); if (['Endorsed', 'Validated'].includes(sub.status)) throw new CoreError(409, 'The submission has been endorsed.');
    const ids = Array.isArray(body.projectIds) ? body.projectIds.map(String) : []; const allowed = new Set(state.projects.filter(p => p.countryCode === sub.countryCode).map(p => p.id));
    sub.projectIds = [...new Set(ids.filter(x => allowed.has(x)))]; sub.narrative = text(body.narrative, 6000); sub.status = 'In preparation'; sub.preparedByName = account.name;
  } else if (extra === 'endorse') {
    if (!isCoordinator(account, sub.countryCode)) forbid('The National Coordinator endorses the submission.'); if (!['In preparation', 'Returned'].includes(sub.status)) throw new CoreError(409, 'There is nothing to endorse.');
    if (!sub.projectIds.length) throw new CoreError(422, 'Select the grants the report covers.'); if (sub.narrative.trim().length < 40) throw new CoreError(422, 'Write the country narrative before endorsing.');
    sub.status = 'Endorsed'; sub.endorsedByName = account.name; sub.endorsedAt = now(); sub.returnNote = undefined;
  } else if (extra === 'validate' || extra === 'return') {
    if (!isAdministrator(account, sub.countryCode)) forbid('The programme administrator validates a submission.'); if (sub.status !== 'Endorsed') throw new CoreError(409, 'Only an endorsed submission can be validated or returned.');
    if (extra === 'validate') { sub.status = 'Validated'; sub.validatedByName = account.name; sub.validatedAt = now(); } else { sub.returnNote = need(text(body.note, 1000), 'Say what the country needs to change.'); sub.status = 'Returned'; }
  } else throw new CoreError(404, 'Endpoint not found.');
  return sub;
}

function resultAction(state: CoreState, account: Account, observationId: string | undefined, action: string | undefined, body: Body) {
  const s = structureOf(state); const p = state.projects.find(x => x.indicators.some(i => i.observations.some(o => o.id === observationId))); if (!p || !can(account, 'project.read', p)) throw new CoreError(404, 'Reported value not found.');
  const observation = p.indicators.flatMap(i => i.observations).find(o => o.id === observationId)!;
  if (action === 'validate') {
    if (!isCoordinator(account, p.countryCode)) forbid('The National Coordinator validates reported values.'); if (observation.value == null) throw new CoreError(422, 'There is no value to validate.');
    if (s.resultChecks.some(c => c.observationId === observationId)) throw new CoreError(409, 'This value is already validated.');
    const check = { observationId: observationId!, projectId: p.id, validatedByName: account.name, validatedAt: now() }; s.resultChecks.push(check); return check;
  }
  if (action === 'disaggregation') {
    if (!can(account, 'project.edit', p)) forbid('The breakdown is entered by the grantee or the country team.'); if (s.resultChecks.some(c => c.observationId === observationId)) throw new CoreError(409, 'The value is validated. Ask the National Coordinator to reopen it.');
    const women = amount(body.women), men = amount(body.men), youth = amount(body.youth), indigenous = amount(body.indigenous); if ([women, men, youth, indigenous].some(Number.isNaN)) throw new CoreError(422, 'Enter whole numbers.');
    if (typeof observation.value === 'number' && women + men !== observation.value) throw new CoreError(422, `Women and men should add up to the reported ${observation.value}.`);
    if (youth > women + men || indigenous > women + men) throw new CoreError(422, 'Youth and Indigenous Peoples are counted within the total.');
    const row = { observationId: observationId!, projectId: p.id, women, men, youth, indigenous }; s.disaggregation = [...s.disaggregation.filter(d => d.observationId !== observationId), row]; return row;
  }
  throw new CoreError(404, 'Endpoint not found.');
}

function storyAction(state: CoreState, account: Account, id: string, action: string | undefined, body: Body) {
  const s = structureOf(state), checks = s.storyChecks ||= [], story = state.publications.find(p => p.id === id && p.kind === 'Story'); if (!story) throw new CoreError(404, 'Story not found.');
  const check = checks.find(c => c.publicationId === id);
  if (action === 'request') {
    if (!can(account, 'content.edit', story)) forbid('A country check is asked for by the content editor.');
    if (story.status === 'Published') throw new CoreError(409, 'This story is already published.');
    const next: StoryCheck = { publicationId: id, countryCode: story.countryCode, status: 'Requested', question: need(text(body.question, 1000), 'Say what the country team should check.'), requestedByName: account.name, requestedAt: now() };
    if (check) Object.assign(check, next, { note: undefined, decidedByName: undefined, decidedAt: undefined }); else checks.unshift(next);
    return check || next;
  }
  if (!check) throw new CoreError(404, 'No country check has been asked for on this story.');
  if (!isCoordinator(account, check.countryCode)) forbid('The National Coordinator answers a country check.');
  if (check.status !== 'Requested') throw new CoreError(409, 'This check has been answered.');
  if (action === 'confirm') { check.status = 'Confirmed'; check.note = text(body.note, 1000); }
  else if (action === 'correct') { check.note = need(text(body.note, 1000), 'Say what needs correcting.'); check.status = 'Correction requested'; }
  else throw new CoreError(404, 'Endpoint not found.');
  check.decidedByName = account.name; check.decidedAt = now(); return check;
}

export function structureMutation(state: CoreState, account: Account, route: string[], body: Body) {
  const [, area, id, action, extra] = route; const s = structureOf(state);
  if (area === 'enquiries') return enquiryAction(state, account, id, action, body);
  if (area === 'visits') return visitAction(state, account, id, action, body);
  if (area === 'risks') return riskAction(state, account, id, action, body);
  if (area === 'work-plans') return workPlanAction(state, account, id, action, body);
  if (area === 'allocations') return allocationAction(state, account, id, action, body);
  if (area === 'cycles') return cycleAction(state, account, id, action, extra, body);
  if (area === 'results') return resultAction(state, account, id, action, body);
  if (area === 'stories' && id) return storyAction(state, account, id, action, body);
  if (area === 'translations') {
    if (!isAdministrator(account)) forbid('Translations are reviewed by the programme administrator.');
    const language = one(body.language, ['es', 'fr'] as const, 'Choose Spanish or French.'), texts = Array.isArray(body.texts) ? body.texts.map(x => text(x, 600)).filter(Boolean).slice(0, 2000) : []; if (!texts.length) throw new CoreError(422, 'Choose the texts that were reviewed.');
    const reviews = s.translationReviews ||= {}; for (const english of texts) { const key = `${language}|${english}`; if (id === 'unmark') delete reviews[key]; else reviews[key] = { byName: account.name, at: now() }; }
    return { language, count: texts.length };
  }
  if (area === 'declarations') {
    const reviews = state.applications.some(a => a.reviewerIds.includes(account.id)) || account.assignments.some(a => a.active && ['project-reviewer', 'programme-editor'].includes(a.role)); if (!reviews) forbid('Declarations are made by people who review or decide on applications.');
    const application = body.applicationId ? state.applications.find(a => a.id === body.applicationId && applicationReadable(account, a)) : undefined; const countryCode = application?.countryCode || account.assignments.find(a => a.active)?.scope.countryCodes?.[0] || state.projects.find(p => can(account, 'project.read', p))?.countryCode || '';
    const declaration = { id: uid('DOI'), accountId: account.id, name: account.name, countryCode, ...(application ? { applicationId: application.id } : {}), subject: application ? application.title : need(text(body.subject, 200), 'Say what the declaration covers.'), nature: need(text(body.nature, 1000), 'Describe the interest, or state that you have none.'), outcome: one(body.outcome, DECLARATION_OUTCOMES, 'Choose what follows from the declaration.'), declaredAt: now() };
    s.declarations.unshift(declaration); return declaration;
  }
  if (area === 'extras' && id) {
    const application = state.applications.find(a => a.id === id); if (!application || !can(account, 'application.edit', application)) throw new CoreError(404, 'Application not found in your assignment.');
    if (!['Draft', 'Changes requested'].includes(application.status)) throw new CoreError(409, 'The application has been submitted.');
    const current = s.extras[id] || EMPTY_EXTRAS; const next: ApplicationExtras = { ...current };
    for (const key of ['affected', 'inclusion', 'risks', 'monitoring', 'sustainability', 'lessons'] as const) if (body[key] !== undefined) next[key] = text(body[key], 3000);
    if (body.consent !== undefined) next.consent = body.consent === '' ? '' : one(body.consent, CONSENT_STATES, 'Choose the state of consultation and consent.');
    s.extras[id] = next; return next;
  }
  if (area === 'prefs') { const prefs: ProfilePrefs = { email: body.email !== false, digest: one(body.digest, ['As it happens', 'Daily', 'Weekly'] as const, 'Choose how often to be notified.') }; s.prefs[account.id] = prefs; return prefs; }
  throw new CoreError(404, 'Endpoint not found.');
}
