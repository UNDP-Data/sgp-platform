import type { Store } from './store';
import type { CoreState } from '../shared/model';

/**
 * The record as relational tables. The local build writes one document and derives these tables from it,
 * so the schema the Azure SQL database will carry can be read, queried and checked here.
 * In the live build the tables are the store itself; the document goes away.
 */
export const RELATIONAL_SCHEMA = `
CREATE TABLE IF NOT EXISTS rel_meta(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, built_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rel_organization(id TEXT PRIMARY KEY, country_code TEXT NOT NULL, agency_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT, registration_id TEXT, tax_id TEXT, identity_status TEXT, merged_into TEXT);
CREATE TABLE IF NOT EXISTS rel_application(id TEXT PRIMARY KEY, country_code TEXT NOT NULL, organization_id TEXT REFERENCES rel_organization(id), call_id TEXT, title TEXT NOT NULL, status TEXT NOT NULL, requested_amount REAL, currency TEXT, origin_route TEXT, version INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rel_project(id TEXT PRIMARY KEY, project_number TEXT, country_code TEXT NOT NULL, agency_id TEXT NOT NULL, organization_id TEXT REFERENCES rel_organization(id), application_id TEXT, title TEXT NOT NULL, status TEXT NOT NULL, theme TEXT, phase TEXT, funding TEXT, grant_type TEXT, planned_start TEXT, planned_end TEXT, revised_end TEXT, grant_amount REAL, currency TEXT, agreement_signed_at TEXT, terminated_at TEXT, closed_at TEXT, latitude REAL, longitude REAL, version INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rel_activity(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES rel_project(id), title TEXT NOT NULL, status TEXT NOT NULL, progress INTEGER, planned_start TEXT, planned_end TEXT, planned_cost REAL, result_id TEXT);
CREATE TABLE IF NOT EXISTS rel_budget_line(id TEXT NOT NULL, activity_id TEXT NOT NULL REFERENCES rel_activity(id), category TEXT NOT NULL, source TEXT NOT NULL, amount REAL NOT NULL, description TEXT, PRIMARY KEY(activity_id, id));
CREATE TABLE IF NOT EXISTS rel_activity_report(id TEXT PRIMARY KEY, activity_id TEXT NOT NULL REFERENCES rel_activity(id), period TEXT, status TEXT NOT NULL, claimed_amount REAL, submitted_at TEXT);
CREATE TABLE IF NOT EXISTS rel_instalment(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES rel_project(id), label TEXT, amount REAL NOT NULL, currency TEXT, due_date TEXT);
CREATE TABLE IF NOT EXISTS rel_payment_request(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES rel_project(id), instalment_id TEXT, amount REAL NOT NULL, currency TEXT, status TEXT NOT NULL, requested_at TEXT);
CREATE TABLE IF NOT EXISTS rel_transaction(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES rel_project(id), source_id TEXT, type TEXT NOT NULL, amount REAL NOT NULL, currency TEXT, date TEXT);
CREATE TABLE IF NOT EXISTS rel_cofinancing(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES rel_project(id), partner TEXT, kind TEXT, committed REAL, actual REAL, currency TEXT, evidence_id TEXT);
CREATE TABLE IF NOT EXISTS rel_indicator(id TEXT PRIMARY KEY, code TEXT, name TEXT NOT NULL, unit TEXT, framework TEXT, aggregation TEXT, country_code TEXT, active INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rel_project_indicator(id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES rel_project(id), indicator_id TEXT NOT NULL, baseline REAL, target REAL);
CREATE TABLE IF NOT EXISTS rel_observation(id TEXT NOT NULL, project_indicator_id TEXT NOT NULL REFERENCES rel_project_indicator(id), date TEXT, value REAL, method TEXT, PRIMARY KEY(project_indicator_id, id));
CREATE TABLE IF NOT EXISTS rel_document(id TEXT PRIMARY KEY, record_id TEXT NOT NULL, activity_id TEXT, country_code TEXT, name TEXT NOT NULL, kind TEXT, doc_type TEXT, classification TEXT, rights TEXT, consent TEXT, publication_status TEXT, availability TEXT, supersedes_id TEXT, source_channel TEXT, versions INTEGER NOT NULL, latest_checksum TEXT);
CREATE TABLE IF NOT EXISTS rel_report(id TEXT PRIMARY KEY, country_code TEXT, kind TEXT NOT NULL, title TEXT, status TEXT NOT NULL, period_start TEXT, cutoff TEXT, supersedes_id TEXT, version INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rel_report_project(report_id TEXT NOT NULL REFERENCES rel_report(id), project_id TEXT NOT NULL, PRIMARY KEY(report_id, project_id));
CREATE TABLE IF NOT EXISTS rel_person(id TEXT PRIMARY KEY, country_code TEXT, name TEXT NOT NULL, title TEXT, committee TEXT, term_start TEXT, term_end TEXT);
CREATE INDEX IF NOT EXISTS rel_project_country ON rel_project(country_code, status);
CREATE INDEX IF NOT EXISTS rel_transaction_project ON rel_transaction(project_id, type);
CREATE INDEX IF NOT EXISTS rel_document_record ON rel_document(record_id, doc_type);
`;
export const RELATIONAL_TABLES = [...RELATIONAL_SCHEMA.matchAll(/CREATE TABLE IF NOT EXISTS (rel_[a-z_]+)/g)].map(m => m[1]).filter(t => t !== 'rel_meta');

type Row = Record<string, unknown>;
/** Every row of every table, in insert order, built from the record. */
export function relationalRows(state: CoreState): { table: string; row: Row }[] {
  const out: { table: string; row: Row }[] = []; const insert = (table: string, row: Row) => { out.push({ table, row }); };
    for (const o of state.organizations) insert('rel_organization', { id: o.id, country_code: o.countryCode, agency_id: o.agencyId, name: o.name, type: o.type, registration_id: o.registrationId, tax_id: o.taxId, identity_status: o.identity?.status, merged_into: o.mergedInto });
    const orgs = new Set(state.organizations.map(o => o.id));
    for (const a of state.applications) insert('rel_application', { id: a.id, country_code: a.countryCode, organization_id: orgs.has(a.organizationId) ? a.organizationId : null, call_id: a.callId, title: a.title, status: a.status, requested_amount: a.requestedAmount, currency: a.currency, origin_route: a.origin?.route || 'frontend', version: a.version });
    for (const p of state.projects) {
      insert('rel_project', { id: p.id, project_number: p.sourceIds[0], country_code: p.countryCode, agency_id: p.agencyId, organization_id: orgs.has(p.organizationId) ? p.organizationId : null, application_id: p.applicationId, title: p.title, status: p.status, theme: p.theme, phase: p.phases[0], funding: p.funding || 'CORE', grant_type: p.grantType || 'implementation', planned_start: p.plannedStart, planned_end: p.plannedEnd, revised_end: p.revisedEnd, grant_amount: p.grantAmount, currency: p.currency, agreement_signed_at: p.agreement?.signedAt, terminated_at: p.termination?.date, closed_at: p.closure.closedAt, latitude: p.location.latitude, longitude: p.location.longitude, version: p.version });
      for (const a of p.activities) { insert('rel_activity', { id: a.id, project_id: p.id, title: a.title, status: a.status, progress: a.progress, planned_start: a.plannedStart, planned_end: a.plannedEnd, planned_cost: a.plannedCost, result_id: p.matrix?.activities[a.id]?.resultId });
        for (const line of p.matrix?.activities[a.id]?.lines || []) insert('rel_budget_line', { id: line.id, activity_id: a.id, category: line.category, source: line.source, amount: line.amount, description: line.description });
        for (const r of a.reports || []) insert('rel_activity_report', { id: r.id, activity_id: a.id, period: r.period, status: r.status, claimed_amount: r.claimedAmount, submitted_at: r.submittedAt }); }
      for (const i of p.instalments) insert('rel_instalment', { id: i.id, project_id: p.id, label: i.label, amount: i.amount, currency: i.currency, due_date: i.dueDate });
      for (const r of p.paymentRequests) insert('rel_payment_request', { id: r.id, project_id: p.id, instalment_id: r.instalmentId, amount: r.amount, currency: r.currency, status: r.status, requested_at: r.requestedAt });
      for (const t of p.finance.transactions) insert('rel_transaction', { id: `${p.id}:${t.id}`, project_id: p.id, source_id: t.sourceId, type: t.type, amount: t.amount, currency: t.currency, date: t.date });
      for (const c of p.cofinancing) insert('rel_cofinancing', { id: `${p.id}:${c.id}`, project_id: p.id, partner: c.partner, kind: c.kind, committed: c.committed, actual: c.actual, currency: c.currency, evidence_id: c.evidenceId });
      for (const i of p.indicators) { insert('rel_project_indicator', { id: `${p.id}:${i.id}`, project_id: p.id, indicator_id: i.definitionId, baseline: i.baseline, target: i.target }); for (const o of i.observations) insert('rel_observation', { id: o.id, project_indicator_id: `${p.id}:${i.id}`, date: o.date, value: o.value, method: o.method }); }
    }
    for (const i of state.indicators) insert('rel_indicator', { id: i.id, code: i.code, name: i.name, unit: i.unit, framework: i.framework, aggregation: i.aggregation, country_code: i.countryCode, active: i.active });
    for (const a of state.assets) insert('rel_document', { id: a.id, record_id: a.projectId, activity_id: a.activityId, country_code: a.countryCode, name: a.name, kind: a.kind, doc_type: a.docType, classification: a.classification, rights: a.rights, consent: a.consent, publication_status: a.publicationStatus, availability: a.availability, supersedes_id: a.supersedesId, source_channel: a.sourceChannel, versions: a.versions.length, latest_checksum: a.versions.at(-1)?.checksum });
    for (const r of state.reports) { insert('rel_report', { id: r.id, country_code: r.countryCode, kind: r.kind, title: r.title, status: r.status, period_start: r.periodStart, cutoff: r.cutoff, supersedes_id: r.supersedesId, version: r.version }); for (const id of new Set(r.projectIds)) insert('rel_report_project', { report_id: r.id, project_id: id }); }
    for (const person of state.people) insert('rel_person', { id: person.id, country_code: person.countryCode, name: person.name, title: person.title, committee: person.committee, term_start: person.termStart, term_end: person.termEnd });
  return out;
}
/** The key columns of each table, read from the schema, so the same rows count the same way with or without SQL. */
const PRIMARY_KEYS: Record<string, string[]> = Object.fromEntries([...RELATIONAL_SCHEMA.matchAll(/CREATE TABLE IF NOT EXISTS (rel_[a-z_]+)\((.*)\);/g)].map(m => { const composite = /PRIMARY KEY\(([^)]+)\)/.exec(m[2]); return [m[1], composite ? composite[1].split(',').map(x => x.trim()) : [/([a-z_]+) [A-Z]+ PRIMARY KEY/.exec(m[2])![1]]]; }));
/** Bring the tables up to the current revision of the record. Does nothing when they already match. */
export function syncRelational(store: Store): { revision: number; rebuilt: boolean } {
  const db = store.db; db.exec(RELATIONAL_SCHEMA); const revision = store.revision();
  const meta = db.prepare('SELECT revision FROM rel_meta WHERE id=1').get() as { revision: number } | undefined; if (meta?.revision === revision) return { revision, rebuilt: false };
  const state = store.read(); const n = (v: unknown) => v === undefined ? null : v as null | string | number;
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of [...RELATIONAL_TABLES].reverse()) db.exec(`DELETE FROM ${table}`);
    for (const { table, row } of relationalRows(state)) { const keys = Object.keys(row); db.prepare(`INSERT OR REPLACE INTO ${table}(${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...keys.map(k => { const v = row[k]; return typeof v === 'boolean' ? Number(v) : n(v); })); }
    db.prepare('INSERT INTO rel_meta(id,revision,built_at) VALUES (1,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision, built_at=excluded.built_at').run(revision, new Date().toISOString());
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
  return { revision, rebuilt: true };
}
/** Table sizes and a few totals read with SQL, for the operations screen. */
export function relationalSummary(store: Store) {
  if (!(store as { db?: unknown }).db) return memorySummary(store);
  const sync = syncRelational(store); const db = store.db; const count = (table: string) => Number((db.prepare(`SELECT COUNT(*) c FROM ${table}`).get() as { c: number }).c);
  return { ...sync, tables: RELATIONAL_TABLES.map(name => ({ name, rows: count(name) })),
    byCountry: db.prepare(`SELECT p.country_code country, COUNT(*) grants, ROUND(SUM(CASE WHEN p.currency='USD' THEN p.grant_amount ELSE 0 END),2) approved_usd, (SELECT ROUND(COALESCE(SUM(t.amount),0),2) FROM rel_transaction t JOIN rel_project q ON q.id=t.project_id WHERE q.country_code=p.country_code AND t.type='Payment' AND t.currency='USD') paid_transactions_usd FROM rel_project p GROUP BY p.country_code ORDER BY p.country_code`).all(),
    note: NOTE };
}

const NOTE = 'These tables are derived from the local record on demand. They carry the schema planned for the Azure SQL database.';
/** The same summary without a SQL engine, for the browser preview where the record is held in memory. */
export function memorySummary(store: Pick<Store, 'read' | 'revision'>) {
  const tables = new Map<string, Map<string, Row>>(RELATIONAL_TABLES.map(name => [name, new Map()]));
  for (const { table, row } of relationalRows(store.read())) tables.get(table)!.set(PRIMARY_KEYS[table].map(k => String(row[k])).join('\u0000'), row);
  const projects = [...tables.get('rel_project')!.values()], transactions = [...tables.get('rel_transaction')!.values()], countryOf = new Map(projects.map(p => [p.id, p.country_code])), round = (v: number) => Math.round(v * 100) / 100;
  const byCountry = [...new Set(projects.map(p => String(p.country_code)))].sort().map(country => ({ country, grants: projects.filter(p => p.country_code === country).length,
    approved_usd: round(projects.filter(p => p.country_code === country).reduce((sum, p) => sum + (p.currency === 'USD' ? Number(p.grant_amount || 0) : 0), 0)),
    paid_transactions_usd: round(transactions.filter(t => countryOf.get(t.project_id) === country && t.type === 'Payment' && t.currency === 'USD').reduce((sum, t) => sum + Number(t.amount || 0), 0)) }));
  return { revision: store.revision(), rebuilt: true, tables: RELATIONAL_TABLES.map(name => ({ name, rows: tables.get(name)!.size })), byCountry, note: NOTE };
}
