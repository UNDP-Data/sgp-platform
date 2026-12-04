import { useState } from 'react';
import { ArrowUpRight, Building2, Mail, MessageCircle, Phone, Plus, UserRound } from 'lucide-react';
import type { Bootstrap } from '../shared/model';
import { ENQUIRY_CHANNELS, inCountryTeam, isCoordinator, type Enquiry } from '../shared/structure';
import { FOCAL_AREAS } from '../shared/gms-catalogs';
import { Button, date } from './ui';
import { ActionDialog, Blank, Pill } from './structure-ui';
import { days, today, type StructureView } from './structure-api';

const CHANNEL_ICONS = { Email: Mail, 'In person': UserRound, Phone, WhatsApp: MessageCircle, 'UNDP Country Office': Building2 } as const;
const ago = (value: string) => { const n = days(value, today()); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };

/** Enquiries and proposals that arrive before an application exists. Accepting one opens a draft application for the organisation. */
export function Enquiries({ data, view, act }: { data: Bootstrap; view: StructureView; act: (path: string, body?: unknown) => Promise<string> }) {
  const [dialog, setDialog] = useState<{ kind: 'new' } | { kind: 'accept' | 'close'; enquiry: Enquiry } | null>(null);
  const countries = [...new Map(data.projects.map(p => [p.countryCode, p.countryName])).entries()].filter(([code]) => inCountryTeam(data.account, code));
  const countryName = (code: string) => data.projects.find(p => p.countryCode === code)?.countryName || code, many = new Set(view.enquiries.map(e => e.countryCode)).size > 1;
  const columns: [Enquiry['status'], string, string][] = [['Received', 'Waiting for a decision', 'Nothing is waiting.'], ['Accepted', 'Became an application', 'None yet.'], ['Closed', 'Closed or referred', 'None yet.']];
  const waiting = view.enquiries.filter(e => e.status === 'Received'), oldest = waiting.reduce((n, e) => Math.max(n, days(e.receivedAt, today())), 0);
  return <div className="sx-page">
    <div className="sx-head"><div><h2>Enquiries</h2><p>What reaches the country team by email, phone, WhatsApp or in person before an application exists. Each one is either accepted, which opens a draft application, or closed with a reason.</p></div>{countries.length > 0 && <Button onClick={() => setDialog({ kind: 'new' })}><Plus size={16}/>Record an enquiry</Button>}</div>
    <div className="sx-board">{columns.map(([status, title, empty]) => { const list = view.enquiries.filter(e => e.status === status).sort((a, b) => status === 'Received' ? a.receivedAt.localeCompare(b.receivedAt) : (b.decidedAt || '').localeCompare(a.decidedAt || '')); return <section className="sx-column" key={status} aria-label={title}>
      <header><span style={{ color: 'inherit' }}>{title}{status === 'Received' && oldest > 7 && <small style={{ display: 'block', fontWeight: 500, color: '#8a5a12' }}>Oldest received {oldest} days ago</small>}</span><span>{list.length}</span></header>
      {list.map(e => { const Icon = CHANNEL_ICONS[e.channel] || Mail; return <article className="sx-card" key={e.id}>
        <div className="sx-meta"><span><Icon size={14}/>{e.channel}</span><span>{date(e.receivedAt)} · {ago(e.receivedAt)}</span>{many && <span>{countryName(e.countryCode)}</span>}</div>
        <h3>{e.organizationName}</h3>
        <p>{e.summary}</p>
        <div className="sx-meta">{e.theme && <span className="sx-tag">{e.theme}</span>}{e.contact && <span>{e.contact}</span>}{e.reference && <span>{e.reference}</span>}</div>
        {e.status !== 'Received' && <p className="sx-quote">{e.status === 'Accepted' ? `Accepted by ${e.decidedByName}.` : e.note}{e.status === 'Closed' && e.decidedByName ? ` ${e.decidedByName}, ${date(e.decidedAt)}.` : ''}</p>}
        {e.applicationId && <div className="sx-card-actions"><a className="button secondary" href={`/core/applications/${encodeURIComponent(e.applicationId)}`}>Open the application <ArrowUpRight size={15}/></a></div>}
        {e.status === 'Received' && (isCoordinator(data.account, e.countryCode) ? <div className="sx-card-actions"><Button onClick={() => setDialog({ kind: 'accept', enquiry: e })}>Accept</Button><Button variant="secondary" onClick={() => setDialog({ kind: 'close', enquiry: e })}>Close</Button></div> : <div className="sx-meta"><Pill>Received</Pill><span>Recorded by {e.recordedByName}. The National Coordinator decides.</span></div>)}
      </article>; })}
      {!list.length && <Blank title={empty}/>}
    </section>; })}</div>
    {dialog?.kind === 'new' && <ActionDialog title="Record an enquiry" submit="Record" onClose={() => setDialog(null)} onSubmit={form => act('enquiries', form)}>
      {countries.length > 1 ? <label>Country<select name="countryCode" required>{countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label> : <input type="hidden" name="countryCode" value={countries[0]?.[0] || ''}/>}
      <div className="two"><label>How it arrived<select name="channel" required>{ENQUIRY_CHANNELS.map(c => <option key={c}>{c}</option>)}</select></label><label>Date received<input type="date" name="receivedAt" defaultValue={today()} max={today()} required/></label></div>
      <label>Organisation or group<input name="organizationName" required maxLength={200}/></label>
      <div className="two"><label>Contact person<input name="contact" maxLength={200}/></label><label>Focal area<select name="theme"><option value="">Not clear yet</option>{FOCAL_AREAS.map(f => <option key={f.code}>{f.name}</option>)}</select></label></div>
      <label>Where to find it <small>The message, inbox or note it came from</small><input name="reference" maxLength={200}/></label>
      <label>What was asked or proposed<textarea name="summary" required maxLength={2000}/></label>
    </ActionDialog>}
    {dialog?.kind === 'accept' && <ActionDialog title="Accept into the country process" submit="Accept and open a draft application" intro={`A draft application is opened for the organisation, entered on its behalf. ${dialog.enquiry.organizationName} can complete it online or with the country team.`} onClose={() => setDialog(null)} onSubmit={form => act(`enquiries/${dialog.enquiry.id}/accept`, form)}>
      <label>Organisation on record <small>Add the organisation under Programme first if it is new</small><select name="organizationId" required defaultValue=""><option value="" disabled>Choose an organisation</option>{data.organizations.filter(o => o.countryCode === dialog.enquiry.countryCode && !o.mergedInto).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      <label>Call<select name="callId" required>{data.calls.filter(c => c.countryCode === dialog.enquiry.countryCode && c.status === 'Open').map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
      <label>Working title<input name="title" defaultValue={dialog.enquiry.organizationName} maxLength={200}/></label>
    </ActionDialog>}
    {dialog?.kind === 'close' && <ActionDialog title="Close this enquiry" submit="Close" onClose={() => setDialog(null)} onSubmit={form => act(`enquiries/${dialog.enquiry.id}/close`, form)}>
      <label>Reason, or where it was referred<textarea name="note" required maxLength={2000}/></label>
    </ActionDialog>}
  </div>;
}
