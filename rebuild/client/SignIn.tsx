import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { USER_TYPES } from '../shared/demo';
import { api, setSessionToken } from './api';
import { appLocation } from './base';
import { isPreview } from './preview';
import { SgpLogo } from './ui';
import './signin.css';

type Summary = { grants: number; countries: number; approvedUsd: number; published: number };
const GROUPS: [string, string[]][] = [
  ['Grantees', ['grantee']],
  ['Country team', ['editor-no-approval', 'amina']],
  ['Review and decision', ['nsc-member', 'nsc-chair', 'reviewer']],
  ['Global programme', ['admin', 'viewer', 'content', 'it']]
];

/** The opening page. The demonstration has no passwords: a visitor signs in by choosing the user type to see the portal as. */
export function SignIn() {
  const [summary, setSummary] = useState<Summary | null>(null), [busy, setBusy] = useState(''), [error, setError] = useState(''), [last] = useState(() => { try { return localStorage.getItem('sgp-core-account') || ''; } catch { return ''; } });
  useEffect(() => { document.title = 'UNDP SGP Backend · sign in'; fetch('/api/core/public/summary').then(response => response.ok ? response.json() : null).then(setSummary).catch(() => undefined); }, []);
  async function signIn(account: string) {
    setBusy(account); setError('');
    try { const session = await api<{ token: string }>('/session', 'POST', { accountId: account }); setSessionToken(session.token); try { localStorage.setItem('sgp-core-account', account); } catch { /* storage is off */ } appLocation.assign('/core/work'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to sign in.'); setBusy(''); }
  }
  return <div className="signin">
    <header className="signin-hero">
      <div className="signin-logo"><SgpLogo white/></div>
      <div className="signin-intro"><p className="signin-eyebrow">UNDP SGP Backend · demonstration</p>
      <h1>Sign in</h1>
      <p className="signin-lede">Choose a user type to open the portal as that person. Everything here is sample data{isPreview() ? ', and what you save stays in this browser' : ''}.</p></div>
      {summary && <dl className="signin-figures"><div><dt>Grants</dt><dd>{summary.grants}</dd></div><div><dt>Countries</dt><dd>{summary.countries}</dd></div><div><dt>Approved</dt><dd>${summary.approvedUsd.toLocaleString('en-US')}</dd></div><div><dt>Published stories</dt><dd>{summary.published}</dd></div></dl>}
    </header>
    <main className="signin-main">
      {error && <p className="signin-error" role="alert">{error}</p>}
      <div className="signin-grid" role="group" aria-label="User types">{GROUPS.flatMap(([label, accounts], group) => accounts.map(account => { const type = USER_TYPES.find(t => t.account === account)!; return <button type="button" key={account} className={`signin-card is-group-${group}`} disabled={Boolean(busy)} onClick={() => void signIn(account)} aria-label={`Sign in as ${type.label}`}>
        <span className="signin-card-group">{label}{account === last && <em>Last used</em>}</span>
        <strong>{type.label}</strong>
        <span className="signin-card-detail">{type.detail}</span>
        <span className="signin-card-go">{busy === account ? 'Opening…' : 'Sign in'}<ArrowRight size={15}/></span>
      </button>; }))}</div>
      <footer className="signin-foot"><a href="/updates">Public pages, no sign-in <ArrowUpRight size={15}/></a><span>Once inside, the account menu switches user type and the page map shows what each one sees.</span></footer>
    </main>
  </div>;
}
