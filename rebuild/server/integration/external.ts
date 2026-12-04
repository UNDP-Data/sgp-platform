import type { Account, Application, CoreState, ExternalBatch, ExternalRecordResult, Organization } from '../../shared/model';
import { can } from '../../shared/policy';
import { CoreError } from '../store';
import { now, uid } from '../domain';
import { EXTERNAL_SAMPLE_BATCHES, checksum, integrationOf, vendorIdFor, type ExternalPayloadRecord } from './state';

const STATUS = { aprovado: 'Approved', nao_aprovado: 'Unsuccessful', em_analise: 'In review' } as const;
const isDate = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Who may bring a batch in: programme administration for the system's country, or technical operations. */
export function canOperateIntegrations(account: Account) { return can(account, 'account.manage') || can(account, 'system.read'); }

function validate(state: CoreState, countryCode: string, record: ExternalPayloadRecord) {
  const reasons: string[] = [];
  if (!record.id_proposta) reasons.push('The record has no source ID.');
  if (!record.titulo?.trim()) reasons.push('Title is missing.');
  const call = state.calls.find(c => c.id === record.edital && c.countryCode === countryCode);
  if (!call) reasons.push(`Call ${record.edital || '(none)'} is not a call of this country programme.`);
  if (!record.proponente?.registro) reasons.push('The organization has no registration ID, so it cannot be matched or registered.');
  if (record.valor_solicitado == null || !Number.isFinite(record.valor_solicitado) || record.valor_solicitado <= 0) reasons.push('Requested amount is missing.');
  else if (call && record.moeda === call.currency && record.valor_solicitado > call.maximumAmount) reasons.push(`Requested amount is above the call ceiling of ${call.currency} ${call.maximumAmount.toLocaleString('en-US')}.`);
  if (!/^[A-Z]{3}$/.test(record.moeda || '')) reasons.push('Currency must be a three-letter code.');
  if (!isDate(record.inicio) || !isDate(record.fim) || record.fim < record.inicio) reasons.push('Start and end dates are missing or out of order.');
  if (record.parecer && !(record.parecer.resultado in STATUS)) reasons.push('The decision value is not one the adapter recognises.');
  return { reasons, call };
}

/**
 * Take in the next sample batch from the external system through the adapter.
 * Accepted records become applications that are read-only in the platform; rejected ones are returned
 * to the system as exceptions through the data API. Sending a record again updates it in place.
 */
export function receiveExternalBatch(state: CoreState, account: Account): ExternalBatch {
  if (!canOperateIntegrations(account)) throw new CoreError(403, 'Receiving a batch needs programme administration or technical operations access.', 'FORBIDDEN');
  const integration = integrationOf(state); const system = integration.systems[0];
  const payload = EXTERNAL_SAMPLE_BATCHES[integration.batches.length];
  if (!payload) throw new CoreError(409, 'All sample batches have been received. Reset the demonstration data to run them again.', 'NO_SAMPLE_LEFT');
  const batchId = `EXB-${String(integration.batches.length + 1).padStart(3, '0')}`; const receivedAt = now();
  const origin = (sourceId: string) => ({ route: 'external' as const, systemId: system.id, systemName: system.name, sourceId, batchId, receivedAt });
  const results: ExternalRecordResult[] = [];
  for (const record of payload) {
    const { reasons, call } = validate(state, system.countryCode, record);
    if (reasons.length || !call) { results.push({ sourceId: record.id_proposta || '(no ID)', title: record.titulo || '(untitled)', outcome: 'Rejected', reasons }); continue; }
    let organization: Organization | undefined = state.organizations.find(o => !o.mergedInto && o.countryCode === system.countryCode && o.registrationId === record.proponente.registro);
    if (!organization) {
      organization = { id: uid('ORG'), agencyId: system.agencyId, countryCode: system.countryCode, sourceIds: [`${system.id}:${record.proponente.registro}`], name: record.proponente.nome, aliases: [], type: record.proponente.tipo, registrationId: record.proponente.registro!, contact: record.proponente.contato, email: record.proponente.email, description: `Registered from ${system.name}.` };
      state.organizations.push(organization); integration.vendorIds[organization.id] = vendorIdFor(organization.id);
    }
    const status: Application['status'] = record.parecer ? STATUS[record.parecer.resultado] : 'Submitted';
    const existing = state.applications.find(a => a.origin?.systemId === system.id && a.origin.sourceId === record.id_proposta);
    const fields = {
      callId: call.id, callVersion: call.formVersion, callSnapshot: { title: call.title, formVersion: call.formVersion, criteria: [...call.criteria], closesAt: call.closesAt, maximumAmount: call.maximumAmount, currency: call.currency },
      organizationId: organization.id, title: record.titulo.trim(), summary: record.resumo || '', rationale: record.justificativa || '', objectives: record.objetivos || '', requestedAmount: record.valor_solicitado, currency: record.moeda, startDate: record.inicio, endDate: record.fim,
      contactName: record.proponente.contato, contactEmail: record.proponente.email, status,
      workplan: record.atividades.map((a, i) => ({ id: `${record.id_proposta}-A${i + 1}`, title: a.titulo, startDate: a.inicio, endDate: a.fim, cost: a.custo })),
      budget: record.atividades.map((a, i) => ({ id: `${record.id_proposta}-B${i + 1}`, category: 'Activities', amount: a.custo, currency: record.moeda })),
      meetings: record.parecer ? [{ id: `${record.id_proposta}-MEETING`, date: record.parecer.data, attendees: record.parecer.participantes, minutes: record.parecer.ata, decision: status, enteredBy: system.name, at: receivedAt }] : [],
      reviews: record.parecer?.nota_media != null ? [{ id: `${record.id_proposta}-REVIEW`, reviewerId: system.id, recommendation: status === 'Approved' ? 'Support' as const : status === 'Unsuccessful' ? 'Do not support' as const : 'Revise' as const, comment: `Average score from ${system.name}.`, score: record.parecer.nota_media, applicationVersion: 1, at: receivedAt }] : [],
      decisionNote: record.parecer && status !== 'In review' ? record.parecer.ata : ''
    };
    if (existing) {
      Object.assign(existing, fields, { origin: origin(record.id_proposta), version: existing.version + 1, updatedAt: receivedAt });
      existing.history.push({ id: uid('EVT'), at: receivedAt, actorId: account.id, actorName: system.name, assignmentId: '', action: 'external.update', summary: `Updated from ${system.name}, batch ${batchId}` });
      results.push({ sourceId: record.id_proposta, title: fields.title, outcome: 'Updated', recordId: existing.id, decision: status, reasons: [] }); continue;
    }
    const application: Application = {
      id: `APP-EXT-${record.id_proposta.replace(/[^A-Za-z0-9]/g, '').slice(-8)}`, agencyId: system.agencyId, countryCode: system.countryCode, ownerId: '', version: 1, createdAt: receivedAt, updatedAt: receivedAt,
      history: [{ id: uid('EVT'), at: receivedAt, actorId: account.id, actorName: system.name, assignmentId: '', action: 'external.receive', summary: `Received from ${system.name}, batch ${batchId}` }],
      origin: origin(record.id_proposta), ...fields, enteredBy: system.id, onBehalfOf: '', reviewerIds: [], comments: [], evidenceIds: [],
      screening: call.criteria.map(rule => ({ rule, outcome: 'Pending' as const, note: `Screened in ${system.name}; not repeated here.` })), submittedVersions: [], projectId: null, recusals: [], results: []
    };
    state.applications.push(application);
    results.push({ sourceId: record.id_proposta, title: fields.title, outcome: 'Accepted', recordId: application.id, decision: status, reasons: [] });
  }
  const batch: ExternalBatch = { id: batchId, systemId: system.id, receivedAt, receivedBy: account.name, checksum: checksum(payload), results, payload };
  integration.batches.push(batch);
  const accepted = results.filter(r => r.outcome !== 'Rejected').length;
  for (const editor of state.accounts.filter(a => can(a, 'application.manage', { agencyId: system.agencyId, countryCode: system.countryCode })))
    state.notifications.push({ id: uid('NTF'), accountId: editor.id, title: `${accepted} record${accepted === 1 ? '' : 's'} received from ${system.name}`, detail: `Batch ${batchId}: ${results.filter(r => r.outcome === 'Rejected').length} returned to the system as exceptions.`, href: '/core/integrations?view=external', read: false, dueDate: null, delivery: 'In app', createdAt: receivedAt });
  return batch;
}
