import { useEffect, useState } from 'react';
import type { Bootstrap, Report } from '../shared/model';
import { api } from './api';
import { Button, ErrorMessage, date } from './ui';
import './workplan.css';

/** A grant report in sections. Tables come from the record at the cutoff; the author writes or edits the prose sections before submitting. */
export function StructuredReport({ report, data, editable, refresh, onDirtyChange }: { report: Report; data: Bootstrap; editable: boolean; refresh: () => Promise<void>; onDirtyChange?: (dirty: boolean) => void }) {
  const structure = report.structure!; const initial = () => Object.fromEntries(structure.sections.filter(s => s.editable).map(s => [s.key, s.body || '']));
  const [draft, setDraft] = useState<Record<string, string>>(initial), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { setDraft(initial()); }, [report.version]);
  const dirty = structure.sections.some(s => s.editable && (draft[s.key] ?? '') !== (s.body || ''));
  useEffect(() => { if (editable) onDirtyChange?.(dirty); }, [dirty, editable]);
  async function save() {
    setBusy(true); setError('');
    try { await api(`/gms/${encodeURIComponent(report.projectIds[0])}/reports/${encodeURIComponent(report.id)}`, 'POST', { expectedVersion: report.version, sections: draft }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to save. Please try again.'); }
    finally { setBusy(false); }
  }
  const name = (id?: string | null) => data.accounts.find(x => x.id === id)?.name || '—', submitted = report.submittedVersions.at(-1);
  const certification = [{ label: 'Prepared by', value: name(report.ownerId) }, { label: 'Status', value: report.status }, { label: 'Submitted', value: submitted ? date(submitted.at) : 'Not yet submitted' }, { label: 'Approved by', value: report.status === 'Approved' ? name(report.approvedBy) : 'Not yet approved' }];
  return <div className="structured-report">
    <p className="muted step-hint">{structure.note}</p>
    {structure.sections.map((section, index) => <section key={section.key} data-source={section.editable ? 'author' : 'record'}>
      <header><span>{index + 1}</span><h3>{section.title}</h3><small>{section.editable ? 'Written by the author' : 'From the grant record'}</small></header>
      {section.key === 'certification' ? <dl className="report-facts">{certification.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl> : section.facts && <dl className="report-facts">{section.facts.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
      {section.table && (section.table.rows.length ? <div className="table-wrap"><table className="table step-table"><thead><tr>{section.table.columns.map((c, i) => <th key={c} className={section.table!.numeric?.includes(i) ? 'number' : undefined}>{c}</th>)}</tr></thead><tbody>{section.table.rows.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i} className={section.table!.numeric?.includes(i) ? 'number' : undefined}>{cell}</td>)}</tr>)}</tbody></table></div> : <p className="muted">No entries.</p>)}
      {section.editable && (editable ? <textarea aria-label={section.title} rows={Math.min(10, Math.max(3, (draft[section.key] || '').split('\n').length + 1))} placeholder={section.prompt} value={draft[section.key] ?? ''} onChange={e => setDraft(d => ({ ...d, [section.key]: e.target.value }))}/> : section.body ? <p className="report-prose">{section.body}</p> : <p className="muted">Not completed.</p>)}
    </section>)}
    <ErrorMessage error={error}/>
    {editable && <div className="row step-actions"><Button variant="secondary" disabled={busy || !dirty} onClick={() => void save()}>{busy ? 'Saving…' : 'Save sections'}</Button>{dirty && <span className="muted">Save the sections before submitting.</span>}</div>}
  </div>;
}
