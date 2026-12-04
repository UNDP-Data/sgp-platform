import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createReviewDataset } from '../testing/review';
import { validateReviewDataset } from '../testing/validate';
import { Store } from '../server/store';
import { bootstrap } from '../server/domain';
import { publicProjection } from '../server/publishing';
import { REVIEW_EXPECTATIONS } from '../testing/expectations';
import { can } from '../shared/policy';

const directories:string[]=[];
afterEach(()=>{for(const directory of directories.splice(0))rmSync(directory,{recursive:true,force:true});});
describe('Complete review dataset',()=>{
  it('is reproducible with one manifest for app and test loading',()=>{
    const first=createReviewDataset(), second=createReviewDataset();
    expect(first.manifest).toEqual(second.manifest);
    expect(first.state).toEqual(second.state);
    expect(first.manifest.counts.projects).toBe(34);
    expect(first.manifest.counts.applications).toBe(69);
    expect(first.manifest.counts.countries).toBe(6);
    expect(first.manifest.coverage.roles).toHaveLength(8);
    expect(first.manifest.checks.every(c=>c.passed)).toBe(true);
  });
  it('detects broken awards, file corruption and unreconciled payment requests',()=>{
    const {state,files}=createReviewDataset();
    const linked=state.projects.find(p=>p.applicationId)!;
    state.applications.find(a=>a.id===linked.applicationId)!.projectId='NO-SUCH-PROJECT';
    files[0].bytes=Buffer.from('corrupt original');
    const request=state.projects.flatMap(p=>p.paymentRequests).find(r=>r.status==='Matched')!;
    request.amount+=1;
    const errors=validateReviewDataset(state,files).flatMap(c=>c.errors);
    expect(errors.some(e=>e.includes('bidirectional'))).toBe(true);
    expect(errors.some(e=>e.includes('checksum mismatch'))).toBe(true);
    expect(errors.some(e=>e.includes('does not reconcile'))).toBe(true);
  });
  it('matches independent country, stage and currency acceptance totals',()=>{
    const {state}=createReviewDataset();
    const counts=(values:string[])=>values.reduce<Record<string,number>>((out,key)=>{out[key]=(out[key]||0)+1;return out;},{});
    const totals=(projects:typeof state.projects)=>projects.reduce<Record<string,number>>((out,p)=>{out[p.currency]=(out[p.currency]||0)+(p.grantAmount||0);return out;},{});
    expect(state.accounts).toHaveLength(REVIEW_EXPECTATIONS.accounts);
    expect(counts(state.projects.map(p=>p.countryCode))).toEqual(REVIEW_EXPECTATIONS.countries);
    expect(counts(state.projects.map(p=>p.status))).toEqual(REVIEW_EXPECTATIONS.projectStages);
    expect(counts(state.applications.map(a=>a.status))).toEqual(REVIEW_EXPECTATIONS.applicationStages);
    expect(totals(state.projects)).toEqual(REVIEW_EXPECTATIONS.approvedGrantTotalsByCurrency);
    expect(totals(state.projects.filter(p=>p.agencyId==='UNDP'))).toEqual(REVIEW_EXPECTATIONS.undpGrantTotalsByCurrency);
    for(const [country,expected] of Object.entries(REVIEW_EXPECTATIONS.countryGrantTotalsByCurrency))expect(totals(state.projects.filter(p=>p.countryCode===country))).toEqual(expected);
  });
  it('preserves review edits, sessions and exact file bytes across a database restart',()=>{
    const root=mkdtempSync(path.join(tmpdir(),'sgp-review-persistence-'));directories.push(root);
    const database=path.join(root,'review.sqlite'), dataset=createReviewDataset();
    let store=new Store(database,()=>dataset);
    const session=store.createSession('amina');
    store.mutate(session.account,'test.edit','KEN-001',state=>{state.projects.find(p=>p.id==='KEN-001')!.summary='Review notes saved by the user.';});
    store.close();
    let reseeded=false;
    store=new Store(database,()=>{reseeded=true;return createReviewDataset();});
    expect(reseeded).toBe(false);
    expect(store.read().projects.find(p=>p.id==='KEN-001')!.summary).toBe('Review notes saved by the user.');
    expect(store.account(session.token).id).toBe('amina');
    for(const file of dataset.files)expect(store.file(file.id)?.bytes.equals(file.bytes)).toBe(true);
    const stored=store.db.prepare('SELECT manifest FROM core_dataset WHERE id=1').get() as {manifest:string};
    expect(JSON.parse(stored.manifest).sha256).toBe(dataset.manifest.sha256);
    store.close();
  });
  it('gives every sample account its independently expected project scope',()=>{
    const store=new Store(':memory:',createReviewDataset);
    const expected:Record<string,number>={amina:5,nino:5,viewer:33,grantee:1,reviewer:1,content:33,combined:33,admin:33,it:0,public:0,'npl-editor':6,'per-editor':7,'sen-editor':6,'fji-editor':4,grantee2:1,'editor-no-approval':5,expired:0,revoked:0,agency:1,'regional-reviewer':33,'npl-grantee':1,'fji-grantee':1,'nsc-chair':5,'nsc-member':5};
    try{
      const state=store.read();expect(Object.keys(expected).sort()).toEqual(state.accounts.map(a=>a.id).sort());
      for(const account of state.accounts){
        const view=bootstrap(store,account);expect(view.projects,account.id).toHaveLength(expected[account.id]);
        expect(view.projects.every(p=>p.agencyId===(account.id==='agency'?'UNOPS':'UNDP')),account.id).toBe(true);
        if(account.id==='content')expect(view.projects.every(p=>p.grantAmount===null&&p.finance.transactions.length===0)).toBe(true);
      }
    }finally{store.close();}
  });
  it('loads the full dataset through scoped views and exposes only frozen public content',()=>{
    const dataset=createReviewDataset(),store=new Store(':memory:',()=>dataset);
    try{
      const state=store.read();
      const amina=bootstrap(store,state.accounts.find(a=>a.id==='amina')!);
      expect(amina.projects).toHaveLength(5);expect(amina.projects.every(p=>p.countryCode==='KEN'&&p.agencyId==='UNDP')).toBe(true);
      const nino=bootstrap(store,state.accounts.find(a=>a.id==='nino')!);
      expect(nino.projects).toHaveLength(5);expect(nino.projects.every(p=>p.countryCode==='GEO')).toBe(true);
      const itView=bootstrap(store,state.accounts.find(a=>a.id==='it')!);
      expect(itView.projects).toEqual([]);expect(itView.assets).toEqual([]);expect(itView.reports).toEqual([]);expect(itView.technical).not.toBeNull();
      const publicView=bootstrap(store,state.accounts.find(a=>a.id==='public')!);
      expect(publicView.projects).toEqual([]);expect(publicView.assets).toEqual([]);expect(publicView.publications).toEqual([]);
      const released=publicProjection(state);expect(released.length).toBeGreaterThan(0);
      const json=JSON.stringify(released);expect(json).not.toContain('fileKey');expect(json).not.toContain('contactEmail');expect(json).not.toContain('paymentRequests');
      for(const item of released)for(const asset of item.assets)expect(state.assets.find(a=>a.id===asset.id)?.classification).not.toBe('Restricted');
    }finally{store.close();}
  });
  it('includes linked reference context for project-only assignments without widening their authority',()=>{
    const store=new Store(':memory:',createReviewDataset);
    try{
      const state=store.read();
      for(const id of ['agency','reviewer']){
        const account=state.accounts.find(a=>a.id===id)!,view=bootstrap(store,account),p=view.projects[0];
        expect(view.organizations.map(o=>o.id)).toEqual([p.organizationId]);
        expect(view.strategies.some(s=>s.id===p.strategyId&&s.agencyId===p.agencyId)).toBe(true);
        const award=state.applications.find(a=>a.id===p.applicationId)!;
        expect(view.calls.some(c=>c.id===award.callId&&c.agencyId===p.agencyId)).toBe(true);
        expect(view.calls.every(c=>c.agencyId===p.agencyId&&c.countryCode===p.countryCode)).toBe(true);
        expect(view.organizations.every(o=>!can(account,'programme.edit',o))).toBe(true);
      }
    }finally{store.close();}
  });
});

describe('sample data on a later date', () => {
  it('moves with the reference date, so nothing becomes late only because time has passed', async () => {
    const { grantCalendar } = await import('../shared/calendar');
    const late = (reference: string) => { const { state } = createReviewDataset(reference); return state.projects.filter(p => p.status !== 'Closed').flatMap(p => grantCalendar(p, state.reports, reference).filter(i => i.state === 'overdue').map(i => `${p.id}:${i.kind}`)).sort(); };
    const written = late('2026-10-21'), later = late('2027-03-05');
    expect(later).toEqual(written);
    expect(written.filter(row => row.endsWith('-report'))).toEqual(['KEN-001:interim-report', 'KEN-003:interim-report', 'NPL-003:interim-report']);
    const moved = createReviewDataset('2027-03-05');
    expect(moved.manifest.referenceDate).toBe('2027-03-05'); expect(moved.manifest.checks.every(check => check.passed)).toBe(true);
    expect(moved.state.projects.find(p => p.id === 'KEN-001')!.plannedStart).toBe('2025-11-13');
    expect(moved.state.projects.map(p => p.id)).toEqual(createReviewDataset().state.projects.map(p => p.id));
  });
});
