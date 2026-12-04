import type { Account, Asset, CoreState, Project } from '../../shared/model';
import { DOCUMENT_TYPES, INTAKE_CHANNELS, documentType, requiredDocuments, typeOf } from '../../shared/documents';
import { agreementOf, matrixOf, matrixTotals } from '../../shared/gms';
import { budgetCategory } from '../../shared/gms-catalogs';
import { CoreError } from '../store';

/**
 * Stand-ins for the two Azure services documents depend on.
 * Files are kept by the local store in place of Blob Storage, and this scanner takes the place of the malware scan that runs on upload.
 * The live build supplies another `FileScanner`; nothing else changes.
 */
export interface FileScanner { name: string; scan(bytes: Buffer, name: string): { status: 'Clean' | 'Blocked'; reason?: string } }
const TEST_SIGNATURE = 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE';
export const localScanner: FileScanner = {
  name: 'Local scan stand-in',
  scan(bytes, name) {
    if (bytes.subarray(0, 4096).toString('latin1').includes(TEST_SIGNATURE)) return { status: 'Blocked', reason: 'The file matches a known malware test signature.' };
    if (/\.(exe|bat|cmd|scr|js|vbs|ps1)$/i.test(name)) return { status: 'Blocked', reason: 'Program files are not accepted.' };
    return { status: 'Clean' };
  }
};
export function scanUpload(bytes: Buffer, name: string): NonNullable<Asset['scan']> {
  const result = localScanner.scan(bytes, name); if (result.status === 'Blocked') throw new CoreError(422, `The file was not accepted. ${result.reason}`, 'SCAN_BLOCKED');
  return { status: 'Clean', engine: localScanner.name, at: new Date().toISOString() };
}

type Body = Record<string, unknown>; const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
/** Type, date, supersession and intake details of a document. Called from the asset update with the fields it owns. */
export const DOCUMENT_FIELDS = ['docType', 'documentDate', 'supersedesId', 'intake', 'intakeResolution'];
export function applyDocumentFields(state: CoreState, account: Account, asset: Asset, body: Body) {
  if (body.docType !== undefined) { const key = text(body.docType); if (key && !documentType(key)) throw new CoreError(422, 'Choose a document type from the list.'); asset.docType = key || undefined; }
  if (body.documentDate !== undefined) { const value = text(body.documentDate); if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new CoreError(422, 'Enter the document date.'); asset.documentDate = value || undefined; }
  if (body.supersedesId !== undefined) {
    const id = text(body.supersedesId);
    if (!id) asset.supersedesId = undefined; else {
      const earlier = state.assets.find(a => a.id === id); if (!earlier || earlier.projectId !== asset.projectId || earlier.id === asset.id) throw new CoreError(422, 'Choose another document of the same record.');
      for (let cursor: Asset | undefined = earlier, hops = 0; cursor; cursor = state.assets.find(a => a.id === cursor!.supersedesId), hops++) if (cursor.id === asset.id || hops > 50) throw new CoreError(422, 'That would make the documents replace each other.');
      const taken = state.assets.find(a => a.supersedesId === id && a.id !== asset.id); if (taken) throw new CoreError(409, `${taken.name} already replaces that document.`);
      asset.supersedesId = id;
    }
  }
  if (body.intake !== undefined) {
    const input = (body.intake && typeof body.intake === 'object' ? body.intake : {}) as Body; const channel = text(input.channel);
    if (!(INTAKE_CHANNELS as readonly string[]).includes(channel)) throw new CoreError(422, 'Choose how the document was received.');
    if (channel !== 'Upload' && !text(input.sender)) throw new CoreError(422, 'Record who sent the document.');
    const receivedAt = text(input.receivedAt) || new Date().toISOString().slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedAt)) throw new CoreError(422, 'Enter the date the document was received.');
    asset.intake = { ...(asset.intake || {}), channel, sender: text(input.sender).slice(0, 120), receivedAt, note: text(input.note).slice(0, 500), recordedBy: account.name }; asset.sourceChannel = channel;
  }
  if (body.intakeResolution !== undefined) {
    if (!asset.intake?.duplicateOf) throw new CoreError(409, 'This document is not waiting for a duplicate review.');
    if (body.intakeResolution !== 'Kept' && body.intakeResolution !== 'Duplicate') throw new CoreError(422, 'Choose whether to keep the document.');
    asset.intake.resolution = body.intakeResolution;
  }
}
/** A file whose bytes are already held on the same record is marked for a duplicate review. */
export function markDuplicate(state: CoreState, asset: Asset, checksum: string) {
  const twin = state.assets.find(a => a.id !== asset.id && a.projectId === asset.projectId && a.versions.some(v => v.checksum === checksum)); if (!twin) return;
  asset.intake = { channel: asset.intake?.channel || asset.sourceChannel || 'Upload', sender: asset.intake?.sender || '', receivedAt: asset.intake?.receivedAt || new Date().toISOString().slice(0, 10), note: asset.intake?.note || '', recordedBy: asset.intake?.recordedBy || '', duplicateOf: twin.id };
}

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const money = (n: number | null | undefined, currency: string) => n == null ? 'Not recorded' : `${currency} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:15px/1.5 Georgia,serif;max-width:760px;margin:40px auto;padding:0 24px;color:#1b2430}h1{font-size:24px}h2{font-size:17px;margin-top:28px;border-bottom:1px solid #ccd3da;padding-bottom:4px}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #ccd3da;padding:6px 8px;text-align:left;vertical-align:top;font-size:14px}.sample{background:#fff4d6;border:1px solid #e0b84a;padding:10px 14px;font:14px/1.4 Arial,sans-serif}.blank{display:inline-block;min-width:220px;border-bottom:1px solid #1b2430}.muted{color:#5b6673}</style></head><body>${body}</body></html>`;

/**
 * A draft grant agreement filled from the approved record. The layout is a sample:
 * the official memorandum of agreement template has not been supplied, and its clauses are left as numbered placeholders.
 */
export function agreementDraft(state: CoreState, project: Project): string {
  const organization = state.organizations.find(o => o.id === project.organizationId); const agreement = agreementOf(project); const matrix = matrixOf(project, id => state.indicators.find(d => d.id === id)?.name); const totals = matrixTotals(matrix);
  const end = project.revisedEnd || project.plannedEnd; const rows = project.instalments.map(i => `<tr><td>${esc(i.label)}</td><td>${esc(money(i.amount, i.currency))}</td><td>${esc(i.dueDate)}</td><td>${esc(i.condition || '')}</td></tr>`).join('');
  return page(`Grant agreement draft, ${project.title}`, `
<p class="sample"><strong>Sample layout.</strong> The official memorandum of agreement template is not yet available. This draft carries the approved figures from the record; the standard clauses are placeholders.</p>
<h1>Memorandum of agreement</h1>
<p>Between the United Nations Development Programme, on behalf of the GEF Small Grants Programme in ${esc(project.countryName)}, and <strong>${esc(organization?.name || 'the grantee')}</strong>${organization?.registrationId ? `, registration number ${esc(organization.registrationId)}` : ''}.</p>
<h2>1. The project</h2>
<table><tr><th>Project title</th><td>${esc(project.title)}</td></tr><tr><th>Project number</th><td>${esc(project.sourceIds[0] || project.id)}</td></tr><tr><th>Agreement reference</th><td>${esc(agreement.reference || 'To be assigned')}</td></tr><tr><th>NSC approval</th><td>${esc(agreement.nscApprovalDate || 'Not recorded')}</td></tr><tr><th>Grant type</th><td>${esc(project.grantType || 'implementation')}, ${esc(project.funding || 'CORE')} funds, ${esc(project.phases[0] || 'OP8')}</td></tr><tr><th>Focal area</th><td>${esc(project.theme)}</td></tr><tr><th>Period</th><td>${esc(project.plannedStart)} to ${esc(end)}</td></tr><tr><th>Location</th><td>${esc(project.location.sensitive ? 'Withheld' : project.location.name || 'Not recorded')}</td></tr></table>
<p>${esc(project.summary)}</p>
<h2>2. The grant</h2>
<p>The grant amounts to <strong>${esc(money(project.grantAmount, project.currency))}</strong>. The grantee and its partners contribute ${esc(money(totals.applicant + totals.counterpart, project.currency))} in cash or in kind.</p>
<table><tr><th>Instalment</th><th>Amount</th><th>Due</th><th>Released when</th></tr>${rows || '<tr><td colspan="4">No instalments planned yet.</td></tr>'}</table>
<h2>3. Results and activities</h2>
<table><tr><th>Result</th><th>Activities</th></tr>${matrix.results.map(r => `<tr><td>${esc(r.statement)}</td><td>${project.activities.filter(a => matrix.activities[a.id]?.resultId === r.id).map(a => esc(a.title)).join('<br>') || ''}</td></tr>`).join('') || '<tr><td colspan="2">The results matrix has not been drafted.</td></tr>'}</table>
<h2>4. Budget by category</h2>
<table><tr><th>Category</th><th>Grant</th></tr>${Object.entries(project.activities.flatMap(a => matrix.activities[a.id]?.lines || []).filter(l => l.source === 'grant').reduce<Record<string, number>>((sum, l) => { sum[l.category] = (sum[l.category] || 0) + l.amount; return sum; }, {})).map(([key, amount]) => `<tr><td>${esc(budgetCategory(key)?.en || key)}</td><td>${esc(money(amount, project.currency))}</td></tr>`).join('') || '<tr><td colspan="2">No budget lines recorded.</td></tr>'}</table>
<h2>5. Reporting</h2><p class="muted">[Standard clause on progress and financial reports: placeholder]</p>
<h2>6. General conditions</h2><p class="muted">[Standard clauses: placeholder]</p>
<h2>Signatures</h2>
<table><tr><th>For UNDP</th><th>For the grantee</th></tr><tr><td><br><span class="blank">&nbsp;</span><br>Name and title<br><br>Date</td><td><br><span class="blank">&nbsp;</span><br>${esc(organization?.legalRepresentative || organization?.contact || 'Name and title')}<br><br>Date</td></tr></table>`);
}

/** A summary of a grant that reads without the application: the record, its plan, its money and its documents. Included in the package export. */
export function projectSummaryHtml(state: CoreState, project: Project, assets: Asset[], finance: boolean): string {
  const organization = state.organizations.find(o => o.id === project.organizationId); const required = requiredDocuments(project, assets);
  return page(`${project.title}, record summary`, `
<h1>${esc(project.title)}</h1><p class="muted">${esc(project.sourceIds[0] || project.id)} · ${esc(project.countryName)} · ${esc(project.status)} · exported ${esc(new Date().toISOString().slice(0, 10))}</p>
<p>${esc(project.summary)}</p>
<h2>Record</h2><table><tr><th>Grantee</th><td>${esc(organization?.name || '')}</td></tr><tr><th>Programme lead</th><td>${esc(project.lead)}</td></tr><tr><th>Theme</th><td>${esc(project.theme)}</td></tr><tr><th>Period</th><td>${esc(project.plannedStart)} to ${esc(project.revisedEnd || project.plannedEnd)}</td></tr>${finance ? `<tr><th>Grant</th><td>${esc(money(project.grantAmount, project.currency))}</td></tr><tr><th>Paid</th><td>${esc(money(project.finance.payment, project.currency))} (as of ${esc(project.finance.asOf?.slice(0, 10) || 'no feed')})</td></tr>` : ''}</table>
<h2>Activities</h2><table><tr><th>Activity</th><th>Dates</th><th>Status</th><th>Progress</th></tr>${project.activities.map(a => `<tr><td>${esc(a.title)}</td><td>${esc(a.plannedStart)} to ${esc(a.plannedEnd)}</td><td>${esc(a.status)}</td><td>${a.progress}%</td></tr>`).join('')}</table>
<h2>Indicators</h2><table><tr><th>Indicator</th><th>Baseline</th><th>Target</th><th>Latest</th></tr>${project.indicators.map(i => { const d = state.indicators.find(x => x.id === i.definitionId); const latest = [...i.observations].sort((a, b) => a.date.localeCompare(b.date)).at(-1); return `<tr><td>${esc(d?.name || i.definitionId)} (${esc(d?.unit || '')})</td><td>${esc(i.baseline ?? '')}</td><td>${esc(i.target ?? '')}</td><td>${esc(latest?.value ?? 'No value')}${latest ? ` on ${esc(latest.date)}` : ''}</td></tr>`; }).join('')}</table>
<h2>Documents</h2><table><tr><th>Document</th><th>Type</th><th>Versions</th><th>In this package</th></tr>${assets.map(a => `<tr><td>${esc(a.name)}</td><td>${esc(documentType(typeOf(a).key)?.label)}</td><td>${a.versions.length}</td><td>${a.availability === 'Available' && a.versions.length ? 'Yes' : esc(a.availability)}</td></tr>`).join('') || '<tr><td colspan="4">None</td></tr>'}</table>
<h2>Required documents</h2><table><tr><th>Stage</th><th>Document</th><th>Held</th></tr>${required.map(r => `<tr><td>${esc(r.stage)}</td><td>${esc(r.label)}</td><td>${r.assetName ? esc(r.assetName) : 'Missing'}</td></tr>`).join('')}</table>`);
}
export { DOCUMENT_TYPES };
