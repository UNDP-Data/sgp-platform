import { useState, type ReactNode } from 'react';
import { Button, ErrorMessage, Modal } from './ui';
import './structure.css';

const TONES: Record<string, string> = { Received: 'blue', Planned: 'blue', Proposed: 'blue', Draft: 'neutral', 'Not started': 'neutral', 'In preparation': 'blue', Submitted: 'amber', Recorded: 'amber', Endorsed: 'amber', Requested: 'amber', 'Follow-up': 'red', Returned: 'red', Rejected: 'red', Open: 'amber', Accepted: 'green', Approved: 'green', Validated: 'green', 'Signed off': 'green', Matched: 'green', Published: 'green', Closed: 'neutral', High: 'red', Serious: 'red', Medium: 'amber', Low: 'neutral', Paid: 'green', 'Waiting for the country': 'amber', 'Confirmed by the country': 'green', 'Correction asked': 'red', 'Not asked': 'neutral' };
export function Pill({ children, tone }: { children: string; tone?: string }) { return <span className={`sx-pill ${tone || TONES[children] || 'neutral'}`}>{children}</span>; }

/** A row of figures that opens a page. Each figure can filter the list below it. */
export function Figures({ items, selected, onSelect }: { items: { id: string; label: string; value: ReactNode; note?: string; tone?: string }[]; selected?: string; onSelect?: (id: string) => void }) {
  return <div className="sx-figures" role={onSelect ? 'group' : undefined}>{items.map(item => onSelect
    ? <button type="button" key={item.id} className={`sx-figure ${item.tone || ''}`} aria-pressed={selected === item.id} onClick={() => onSelect(selected === item.id ? '' : item.id)}><span>{item.label}</span><strong>{item.value}</strong>{item.note && <small>{item.note}</small>}</button>
    : <div key={item.id} className={`sx-figure ${item.tone || ''}`}><span>{item.label}</span><strong>{item.value}</strong>{item.note && <small>{item.note}</small>}</div>)}</div>;
}
/** Where a record stands among the steps it passes through. */
export function Steps({ steps, current, returned }: { steps: string[]; current: number; returned?: boolean }) {
  return <ol className="sx-steps" aria-label={`Step ${Math.min(current + 1, steps.length)} of ${steps.length}: ${steps[Math.min(current, steps.length - 1)]}`}>{steps.map((step, i) => <li key={step} data-state={i < current ? 'done' : i === current ? returned ? 'returned' : 'current' : 'todo'}><i aria-hidden="true">{i < current ? '✓' : i + 1}</i><span>{step}</span></li>)}</ol>;
}
/** One or two horizontal bars on a shared scale, for comparing amounts. */
export function Bars({ rows, max, format }: { rows: { label: string; value: number; compare?: number; note?: string }[]; max?: number; format: (n: number) => string }) {
  const top = max || Math.max(1, ...rows.flatMap(r => [r.value, r.compare || 0]));
  return <div className="sx-bars">{rows.map(row => <div className="sx-bar-row" key={row.label}><span className="sx-bar-label">{row.label}{row.note && <small>{row.note}</small>}</span><div className="sx-bar-track"><i style={{ width: `${Math.max(row.value ? 1.5 : 0, 100 * row.value / top)}%` }}/>{row.compare !== undefined && <i className="compare" style={{ width: `${Math.max(row.compare ? 1.5 : 0, 100 * row.compare / top)}%` }}/>}</div><span className="sx-bar-value">{format(row.value)}{row.compare !== undefined && <small>{format(row.compare)}</small>}</span></div>)}</div>;
}
/** Parts of a whole, drawn as one segmented bar with a key. */
export function Split({ parts, total }: { parts: { label: string; value: number; tone: string }[]; total: number }) {
  return <div className="sx-split"><div className="sx-split-bar" role="img" aria-label={parts.map(p => `${p.label} ${p.value}`).join(', ')}>{parts.map(p => <i key={p.label} className={p.tone} style={{ width: `${total ? 100 * p.value / total : 0}%` }}/>)}</div><div className="sx-split-key">{parts.map(p => <span key={p.label}><i className={p.tone}/>{p.label} <b>{p.value.toLocaleString('en-US')}</b></span>)}</div></div>;
}
export function Due({ date: value, done }: { date: string; done?: boolean }) {
  const n = Math.round((Date.parse(`${value.slice(0, 10)}T00:00:00Z`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`)) / 86400000), label = new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return <span className={`sx-due ${done ? 'done' : n < 0 ? 'late' : n <= 14 ? 'soon' : ''}`}>{label}{!done && <small>{n === 0 ? 'today' : n > 0 ? `in ${n} ${n === 1 ? 'day' : 'days'}` : `${-n} ${n === -1 ? 'day' : 'days'} late`}</small>}</span>;
}
/** A short form in a dialog. The dialog closes when the change is saved, and shows what went wrong when it is not. */
export function ActionDialog({ title, submit, onClose, onSubmit, children, intro, danger }: { title: string; submit: string; onClose: () => void; onSubmit: (form: Record<string, string>) => Promise<string>; children?: ReactNode; intro?: ReactNode; danger?: boolean }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  return <Modal title={title} onClose={onClose}><form className="sx-form" onSubmit={async event => { event.preventDefault(); setBusy(true); const message = await onSubmit(Object.fromEntries([...new FormData(event.currentTarget)].map(([k, v]) => [k, String(v)]))); setBusy(false); if (message) setError(message); else onClose(); }}>{intro && <p className="sx-intro">{intro}</p>}{children}<ErrorMessage error={error}/><div className="sx-form-actions"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Saving…' : submit}</Button></div></form></Modal>;
}
export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) { return <p className={`sx-notice ${tone}`} role="note">{children}</p>; }
export function Blank({ title, children }: { title: string; children?: ReactNode }) { return <div className="sx-blank"><strong>{title}</strong>{children && <span>{children}</span>}</div>; }
