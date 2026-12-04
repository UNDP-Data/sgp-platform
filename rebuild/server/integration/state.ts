import { createHash } from 'node:crypto';
import type { CoreState, ExternalSystem, IntegrationState } from '../../shared/model';

/**
 * Placeholder integration records for the demonstration build.
 * Each adapter here stands in for a real connection named in the joint workplan: an external country
 * system behind the GMS interface, and the daily PIMS+ copy of Quantum transactions.
 * Everything is synthetic and deterministic, so the three end-to-end paths can be repeated after a reset.
 */
export const SAMPLE_EXTERNAL_SYSTEM: ExternalSystem = {
  id: 'EXT-SAMPLE-PER', name: 'Sample external GMS', operator: 'Sample NGO partner (synthetic)', countryCode: 'PER', agencyId: 'UNDP',
  steps: [1, 2], adapterVersion: '0.1-sample', connection: 'Sample records'
};
export const checksum = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
/** A stable Quantum-style vendor ID for each organization, standing in for the ID held once a grantee is contracted. */
export function vendorIdFor(organizationId: string) { return `V-${(parseInt(checksum(organizationId).slice(0, 8), 16) % 900000 + 100000)}`; }

export function emptyIntegration(state: CoreState): IntegrationState {
  return { version: 1, systems: [structuredClone(SAMPLE_EXTERNAL_SYSTEM)], batches: [], feedRuns: [], feedRows: [], vendorIds: Object.fromEntries(state.organizations.filter(o => !o.mergedInto).map(o => [o.id, vendorIdFor(o.id)])) };
}
/** Integration records are created on first use, so a database prepared before this build opens unchanged. */
export function integrationOf(state: CoreState): IntegrationState { return state.integration ||= emptyIntegration(state); }
/** Read-only view for requests that must not write: the stored records, or the empty starting state. */
export function readIntegration(state: CoreState): IntegrationState { return state.integration || emptyIntegration(state); }

/**
 * Sample batches as the external system would send them, in its own field names.
 * The adapter maps them to the programme data model; nothing here is edited by hand afterwards.
 */
export type ExternalPayloadRecord = {
  id_proposta: string; edital: string; titulo: string; resumo: string; justificativa: string; objetivos: string;
  proponente: { nome: string; registro: string | null; tipo: string; contato: string; email: string };
  valor_solicitado: number | null; moeda: string; inicio: string; fim: string;
  atividades: { titulo: string; inicio: string; fim: string; custo: number }[];
  parecer?: { resultado: 'aprovado' | 'nao_aprovado' | 'em_analise'; data: string; ata: string; participantes: string[]; nota_media: number | null };
};
export const EXTERNAL_SAMPLE_BATCHES: ExternalPayloadRecord[][] = [
  [
    { id_proposta: 'EXT-2026-0141', edital: 'CALL-PER-2026', titulo: 'Agroforestry corridors with highland producers', resumo: 'Three producer associations restore native shade trees along stream corridors and agree shared rules for harvest and maintenance.', justificativa: 'Stream margins have lost tree cover and producers lack a common plan for restoration and upkeep.', objetivos: 'Restore 60 hectares of corridor and set up a community maintenance fund.',
      proponente: { nome: 'Native Seed Learning Association', registro: 'REVIEW-PER-2025-005', tipo: 'Community organization', contato: 'Rosa Quispe', email: 'ext-0141@example.test' }, valor_solicitado: 38000, moeda: 'USD', inicio: '2027-01-15', fim: '2028-06-30',
      atividades: [{ titulo: 'Map corridors and agree planting plans', inicio: '2027-01-15', fim: '2027-03-31', custo: 6000 }, { titulo: 'Establish nurseries and plant native species', inicio: '2027-04-01', fim: '2027-12-15', custo: 24000 }, { titulo: 'Set up the maintenance fund and monitoring', inicio: '2028-01-10', fim: '2028-06-30', custo: 8000 }],
      parecer: { resultado: 'aprovado', data: '2026-11-18', ata: 'Selection committee approved the proposal with a request to document land-use agreements before the first instalment.', participantes: ['Selection committee chair', 'Technical reviewer', 'Community representative'], nota_media: 86 } },
    { id_proposta: 'EXT-2026-0142', edital: 'CALL-PER-2026', titulo: 'Community water monitoring in the upper basin', resumo: 'Youth monitors measure water quality monthly and report to the basin committee.', justificativa: 'No regular community data exists for the upper basin.', objetivos: 'Train 24 monitors and publish quarterly basin reports.',
      proponente: { nome: 'Riverbank Forest Collective', registro: 'REVIEW-PER-2023-003', tipo: 'Community trust', contato: 'Elmer Huamán', email: 'ext-0142@example.test' }, valor_solicitado: 27500, moeda: 'USD', inicio: '2027-02-01', fim: '2028-01-31',
      atividades: [{ titulo: 'Train monitors and agree sampling points', inicio: '2027-02-01', fim: '2027-04-30', custo: 9500 }, { titulo: 'Monthly monitoring and basin reports', inicio: '2027-05-01', fim: '2028-01-31', custo: 18000 }],
      parecer: { resultado: 'nao_aprovado', data: '2026-11-18', ata: 'Not approved in this round: overlaps with an ongoing grant to the same organization. The committee invited a revised proposal next year.', participantes: ['Selection committee chair', 'Technical reviewer', 'Community representative'], nota_media: 61 } },
    { id_proposta: 'EXT-2026-0143', edital: 'CALL-PER-2026', titulo: 'Women-led recycling enterprise', resumo: 'A new cooperative collects and sorts plastics in two districts.', justificativa: 'Informal collectors work without shared equipment or buyers.', objetivos: 'Set up one sorting centre and sign two buyer agreements.',
      proponente: { nome: 'Mujeres Recicladoras del Valle', registro: null, tipo: 'Community cooperative', contato: 'Carmen Flores', email: 'ext-0143@example.test' }, valor_solicitado: 31000, moeda: 'USD', inicio: '2027-01-15', fim: '2028-01-14',
      atividades: [{ titulo: 'Set up the sorting centre', inicio: '2027-01-15', fim: '2027-06-30', custo: 21000 }, { titulo: 'Buyer agreements and training', inicio: '2027-07-01', fim: '2028-01-14', custo: 10000 }] }
  ],
  [
    { id_proposta: 'EXT-2026-0143', edital: 'CALL-PER-2026', titulo: 'Women-led recycling enterprise', resumo: 'A new cooperative collects and sorts plastics in two districts.', justificativa: 'Informal collectors work without shared equipment or buyers.', objetivos: 'Set up one sorting centre and sign two buyer agreements.',
      proponente: { nome: 'Mujeres Recicladoras del Valle', registro: 'EXT-REG-PER-0143', tipo: 'Community cooperative', contato: 'Carmen Flores', email: 'ext-0143@example.test' }, valor_solicitado: 31000, moeda: 'USD', inicio: '2027-01-15', fim: '2028-01-14',
      atividades: [{ titulo: 'Set up the sorting centre', inicio: '2027-01-15', fim: '2027-06-30', custo: 21000 }, { titulo: 'Buyer agreements and training', inicio: '2027-07-01', fim: '2028-01-14', custo: 10000 }],
      parecer: { resultado: 'em_analise', data: '2026-11-25', ata: 'Registration received; technical review under way.', participantes: ['Technical reviewer'], nota_media: null } }
  ]
];
/** How each field of the external payload maps to the programme data model, shown beside the records it produced. */
export const EXTERNAL_FIELD_MAP: [string, string, string][] = [
  ['id_proposta', 'Application · source ID', 'Kept on the record so it can be traced to the external system'],
  ['edital', 'Application · call', 'Must be an open or closed call of the same country'],
  ['titulo, resumo, justificativa, objetivos', 'Application · title, summary, rationale, objectives', 'Taken as sent'],
  ['proponente.registro', 'Organization registry · registration ID', 'Matched to an existing organization, or a new one is registered'],
  ['valor_solicitado, moeda', 'Application · requested amount and currency', 'Stored in the currency sent'],
  ['atividades[]', 'Application · workplan', 'One workplan line per activity'],
  ['parecer.resultado', 'Application · status', 'aprovado → Approved; nao_aprovado → Unsuccessful; em_analise → In review'],
  ['parecer.ata, participantes', 'NSC meeting · minutes and attendees', 'Recorded as a meeting on the application'],
  ['parecer.nota_media', 'Review · score', 'Kept as the average score of the external review']
];
