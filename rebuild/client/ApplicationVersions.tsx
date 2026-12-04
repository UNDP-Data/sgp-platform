import './records-design.css';
import { useState } from 'react';
import type { Application } from '../shared/model';
import { date, Field, SectionTitle } from './ui';
import { applicationComparison, snapshotRows, scalarFields } from '../shared/application-comparison';

export function ApplicationVersions({ application }: { application: Application }) {
  const versions = application.submittedVersions;
  const [selected, setSelected] = useState<number>(versions.at(-1)?.version || 0);
  const [compare, setCompare] = useState<string>(versions.length > 1 ? String(versions.at(-2)!.version) : 'none');
  if (!versions.length) return null;
  const current = versions.find(v => v.version === selected) || versions.at(-1)!;
  const previous = compare === 'current' ? application as unknown as Record<string, unknown> : versions.find(v => String(v.version) === compare)?.data;
  const differences = previous ? applicationComparison(previous, current.data) : [];
  const changeFor = (section: string, id: string, field: string) => differences.find(change => change.section === section && change.id === id && change.field === field);
  return <section className="application-versions stack" aria-label="Submitted application versions">
    <SectionTitle title="Submitted versions"/>
    <div className="field-grid version-toolbar">
      <Field label="View submitted version"><select value={current.version} onChange={e => { setSelected(Number(e.target.value)); if(compare===e.target.value)setCompare('none'); }}>{versions.map(v => <option key={v.version} value={v.version}>Version {v.version} · {date(v.at)}</option>)}</select></Field>
      <Field label="Compare with"><select value={compare} onChange={e => setCompare(e.target.value)}><option value="none">No comparison</option>{versions.filter(v => v.version !== current.version).map(v => <option key={v.version} value={v.version}>Version {v.version} · {date(v.at)}</option>)}{['Draft', 'Changes requested'].includes(application.status) && <option value="current">Current revision</option>}</select></Field>
    </div>
    {previous && <p className="muted" role="status">{differences.length ? `${differences.length} changed fields` : 'No differences'} · comparison → selected submission</p>}
    <dl className="version-details">{scalarFields.map(([key, label]) => { const change = changeFor('details', '', key); return <div key={key} className={`${change ? 'version-change' : ''} ${['summary','rationale','objectives'].includes(key) ? 'version-narrative' : ''}`}><dt>{label}</dt><dd>{change && <><del>{format(change.before)}</del><span aria-hidden="true"> → </span></>}<span>{format(current.data[key])}</span></dd></div>; })}</dl>
    {(['workplan', 'budget', 'results'] as const).map(section => {
      const schema = section === 'workplan' ? [['title','Activity'],['startDate','Start'],['endDate','End'],['cost','Cost']] : section === 'budget' ? [['category','Budget item'],['amount','Amount'],['currency','Currency']] : [['indicator','Indicator'],['unit','Unit'],['baseline','Baseline'],['target','Target']];
      const rows = snapshotRows(current.data, section), old = previous ? snapshotRows(previous, section) : [];
      const removed = old.filter(row => !rows.some(r => r.id === row.id));
      return <section className="version-section stack" key={section}><h3>{section === 'workplan' ? 'Submitted workplan' : section === 'budget' ? 'Submitted budget' : 'Submitted results'}</h3>{rows.length || removed.length ? <div className="table-wrap" role="region" aria-label={`Submitted ${section} table`} tabIndex={0}><table className="table"><thead><tr>{schema.map(([key,label]) => <th key={key}>{label}</th>)}</tr></thead><tbody>{rows.map(row => <tr key={String(row.id)}>{schema.map(([key]) => { const change = changeFor(section,String(row.id),key), added = previous && !old.some(r => r.id === row.id); return <td key={key} className={change || added ? 'version-change' : undefined}>{added && key === schema[0][0] && <small>Added in selected submission</small>}{change && <><del>{format(change.before)}</del><span aria-hidden="true"> → </span></>}<span>{format(row[key])}</span></td>; })}</tr>)}{removed.map(row => <tr key={'removed-'+row.id} className="version-removed">{schema.map(([key],i) => <td key={key}>{i === 0 && <small>Removed from selected submission</small>}<del>{format(row[key])}</del></td>)}</tr>)}</tbody></table></div> : <p className="muted">No rows in this submission.</p>}</section>;
    })}
    <details className="version-documents"><summary>Submitted documents</summary><ul>{snapshotRows(current.data,'evidenceVersions').map((record,index) => <li key={String(record.assetId || index)}>{String(record.assetId)} · {String(record.versionId || 'Version unavailable')}</li>)}</ul></details>
  </section>;
}
function format(value: unknown) { return value === undefined || value === null || value === '' ? '—' : String(value); }
