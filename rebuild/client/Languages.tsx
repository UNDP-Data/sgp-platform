import { useMemo, useState } from 'react';
import { ArrowDownToLine, Check, Search } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { DICTIONARY, LANGUAGES } from '../shared/i18n';
import { GRANTEE_TEXTS } from '../shared/i18n-grantee';
import { isAdministrator } from '../shared/structure';
import { Button, Empty, PageTitle, date } from './ui';
import { Notice, Pill } from './structure-ui';
import { useStructure } from './structure-api';

type Code = 'es' | 'fr'; type State = 'missing' | 'draft' | 'reviewed' | 'in-use';
const STATE_TEXT: Record<State, string> = { missing: 'Not translated', draft: 'Draft, to review', reviewed: 'Reviewed', 'in-use': 'In use in Mexico' };
const STATE_TONE: Record<State, string> = { missing: 'red', draft: 'amber', reviewed: 'green', 'in-use': 'green' };

/** Every interface text offered in Spanish and French, with where each translation stands. The programme administrator marks texts as reviewed. */
export function Languages({ data }: { data: Bootstrap }) {
  const structure = useStructure(data.account.id, data.revision), reviews = structure.view?.translationReviews || {}, admin = isAdministrator(data.account);
  const [language, setLanguage] = useState<Code>('es'), [filter, setFilter] = useState<'all' | State>('draft'), [q, setQ] = useState(''), [shown, setShown] = useState(40), [picked, setPicked] = useState<Set<string>>(new Set()), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const rows = useMemo(() => [...new Set([...Object.keys(DICTIONARY), ...Object.keys(GRANTEE_TEXTS)])].sort((a, b) => a.localeCompare(b)).map(english => { const es = DICTIONARY[english]?.es || GRANTEE_TEXTS[english]?.[0] || '', fr = GRANTEE_TEXTS[english]?.[1] || ''; return { english, es, fr, mexico: DICTIONARY[english]?.from === 'mexico' }; }), []);
  if (!admin && !data.account.assignments.some(a => a.active && a.role === 'it-administrator')) return <Empty title="Access required"/>;
  const stateOf = (row: typeof rows[number], code: Code): State => !row[code] ? 'missing' : code === 'es' && row.mexico ? 'in-use' : reviews[`${code}|${row.english}`] ? 'reviewed' : 'draft';
  const count = (code: Code, state: State) => rows.filter(r => stateOf(r, code) === state).length;
  const visible = rows.filter(r => (filter === 'all' || stateOf(r, language) === filter) && (!q.trim() || `${r.english} ${r.es} ${r.fr}`.toLowerCase().includes(q.trim().toLowerCase())));
  const page = visible.slice(0, shown), drafts = page.filter(r => stateOf(r, language) === 'draft'), chosen = drafts.filter(r => picked.has(r.english));
  const mark = async (texts: string[], path = 'translations') => { if (!texts.length) return; setBusy(true); const problem = await structure.act(path, { language, texts }); setBusy(false); setError(problem); if (!problem) setPicked(new Set()); };
  const download = () => { const cell = (v: string) => `"${v.replace(/"/g, '""')}"`, lines = [['English', 'Español', 'Status (es)', 'Français', 'Status (fr)'].map(cell).join(','), ...rows.map(r => [r.english, r.es, STATE_TEXT[stateOf(r, 'es')], r.fr, STATE_TEXT[stateOf(r, 'fr')]].map(cell).join(','))]; const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })); link.download = 'sgp-interface-texts.csv'; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); };
  const name = (code: Code) => LANGUAGES.find(l => l.code === code)!.name;
  return <div className="sx-page languages-page">
    <PageTitle eyebrow="Administration" title="Languages" actions={<Button variant="secondary" onClick={download}><ArrowDownToLine size={16}/>Download all texts</Button>}><span className="area-lede">Spanish and French are offered to applicants and grantees on the pages they use. A translation is a draft until a reviewer has marked it.</span></PageTitle>
    <div className="lang-cards">{(['es', 'fr'] as Code[]).map(code => { const done = count(code, 'reviewed') + count(code, 'in-use'), draft = count(code, 'draft'), missing = count(code, 'missing'), total = rows.length; return <button type="button" key={code} className={`lang-card${language === code ? ' is-active' : ''}`} aria-pressed={language === code} onClick={() => { setLanguage(code); setPicked(new Set()); setShown(40); }}>
      <span className="lang-name">{name(code)}<small>{Math.round(100 * done / total)}% reviewed</small></span>
      <span className="lang-bar" role="img" aria-label={`${name(code)}: ${done} reviewed, ${draft} in draft, ${missing} not translated, of ${total} texts`}>{done > 0 && <i className="is-done" style={{ flexGrow: done }}/>}{draft > 0 && <i className="is-draft" style={{ flexGrow: draft }}/>}{missing > 0 && <i className="is-missing" style={{ flexGrow: missing }}/>}</span>
      <span className="lang-key"><span><i className="is-done"/>{done} reviewed{code === 'es' ? `, ${count('es', 'in-use')} of them in use in SGP Mexico’s system` : ''}</span><span><i className="is-draft"/>{draft} in draft</span><span><i className="is-missing"/>{missing} not translated</span></span>
    </button>; })}
      <div className="lang-card is-source"><span className="lang-name">English<small>Source language</small></span><p>{rows.length} interface texts on the pages offered in other languages. Staff pages are in English.</p></div></div>
    {error && <Notice tone="warn">{error}</Notice>}
    <div className="lang-tools"><div className="sx-filter" role="group" aria-label="Texts shown">{([['draft', 'To review'], ['missing', 'Not translated'], ['reviewed', 'Reviewed'], ['all', 'All']] as const).map(([id, label]) => <button type="button" key={id} className="sx-chip" aria-pressed={filter === id} onClick={() => { setFilter(id); setShown(40); setPicked(new Set()); }}>{label} <b>{id === 'all' ? rows.length : id === 'reviewed' ? count(language, 'reviewed') + count(language, 'in-use') : count(language, id)}</b></button>)}</div>
      <div className="search-box"><Search size={17}/><input aria-label="Search texts" placeholder="Search in any language" value={q} onChange={e => { setQ(e.target.value); setShown(40); }}/></div></div>
    {admin && drafts.length > 0 && <div className="lang-actions"><label className="lang-all"><input type="checkbox" checked={chosen.length === drafts.length} onChange={e => setPicked(e.target.checked ? new Set(drafts.map(r => r.english)) : new Set())}/> Select the {drafts.length} drafts shown</label><Button disabled={busy || !chosen.length} onClick={() => mark(chosen.map(r => r.english))}><Check size={16}/>{chosen.length ? `Mark ${chosen.length} as reviewed` : 'Mark as reviewed'}</Button></div>}
    {page.length ? <div className="table-wrap" role="region" aria-label={`${name(language)} texts`} tabIndex={0}><table className="sx-table lang-table"><thead><tr>{admin && <th><span className="sr-only">Select</span></th>}<th>English</th><th>{name(language)}</th><th>Status</th></tr></thead>
      <tbody>{page.map(r => { const state = stateOf(r, language), review = reviews[`${language}|${r.english}`]; return <tr key={r.english}>{admin && <td className="lang-pick">{state === 'draft' && <input type="checkbox" aria-label={`Select “${r.english}”`} checked={picked.has(r.english)} onChange={e => setPicked(prev => { const next = new Set(prev); if (e.target.checked) next.add(r.english); else next.delete(r.english); return next; })}/>}</td>}<td>{r.english}</td><td lang={language} className={r[language] ? '' : 'muted'}>{r[language] || '—'}</td><td><Pill tone={STATE_TONE[state]}>{STATE_TEXT[state]}</Pill>{review && <small className="block muted">{review.byName}, {date(review.at)}{admin && <> · <button type="button" className="sx-inline-link" style={{ margin: 0, padding: 0 }} onClick={() => mark([r.english], 'translations/unmark')}>Undo</button></>}</small>}</td></tr>; })}</tbody></table></div> : <Empty title="No text matches"/>}
    {visible.length > shown && <div><Button variant="ghost" onClick={() => setShown(shown + 80)}>Show more · {visible.length - shown} left</Button></div>}
  </div>;
}
