import { createHash } from 'node:crypto';
import type { Account, CoreState, Project } from '../shared/model';
import { can } from '../shared/policy';
import { agreementOf, matrixOf } from '../shared/gms';
import { cofinancingSummary, toUsd } from '../shared/finance';
import { VALUE_THRESHOLDS, normalizeName } from '../shared/records';
import { readIntegration } from './integration/state';
import { CoreError } from './store';

type Disposition = { assigneeId?:string; dueDate?:string; id:string; recordId:string; field:string; decision:'Confirmed'|'Follow-up'; note:string; actorId:string; at:string; fingerprint?:string };
/** The rules, each with the stages it applies to. A finding carries its rule and the place where the value is corrected. */
export const QUALITY_RULES:Record<string,{label:string;stages:string}>={
 'R01':{label:'Grant amount recorded',stages:'All'},'R02':{label:'Dates in order',stages:'All'},'R03':{label:'Location coordinates',stages:'All'},'R04':{label:'Indicator values',stages:'All'},'R05':{label:'Finance feed current',stages:'All'},'R06':{label:'Original files available',stages:'All'},
 'R10':{label:'Title and summary complete',stages:'Active, Closing, Closed'},'R11':{label:'Ready for the first payment',stages:'Starting'},'R12':{label:'Signed agreement on record',stages:'Active, On hold, Closing'},'R13':{label:'Closure requirements resolved',stages:'Closing, Closed'},
 'R20':{label:'Grant amount within the usual range',stages:'All'},'R21':{label:'Co-financing within the usual range',stages:'All'},'R22':{label:'No duplicate project',stages:'All'}
};
export type QualityFinding = { rule:string; ruleLabel:string; target:string; assignee?:{id:string;name:string}|null; id:string; recordId:string; projectTitle:string; countryCode:string; field:string; issue:string; fingerprint:string; version:number; disposition:Disposition|null };
type QualityState=CoreState&{qualityDispositions?:Disposition[]};
/** Deterministic checks never rewrite imported or financial source values. */
export function qualityFindings(state:QualityState,account:Account):QualityFinding[] {
 const findings:QualityFinding[]=[];
 function add(p:Project,field:string,issue:string,value:unknown,rule='R01',target=`/core/projects/${p.id}`){
  const id=`${p.id}:${field}`,fingerprint=createHash('sha256').update(JSON.stringify({field,issue,value})).digest('hex');
  const disposition=[...(state.qualityDispositions||[])].reverse().find(d=>d.id===id&&d.fingerprint===fingerprint)||null;
  const assignee=disposition?.assigneeId?state.accounts.find(a=>a.id===disposition.assigneeId):undefined;
  findings.push({rule,ruleLabel:QUALITY_RULES[rule]?.label||rule,target,assignee:assignee?{id:assignee.id,name:assignee.name}:null,id,recordId:p.id,projectTitle:p.title,countryCode:p.countryCode,field,issue,fingerprint,version:p.version,disposition});
 }
 for(const p of state.projects.filter(p=>can(account,'project.read',p))){
  const step=(n:number)=>`/core/projects/${p.id}?step=${n}`;
  if(p.grantAmount===null)add(p,'grantAmount','Grant amount is missing',null,'R01',step(3));
  if(p.plannedStart>p.plannedEnd)add(p,'dates','End date precedes start date',[p.plannedStart,p.plannedEnd],'R02',step(3));
  if(!p.location.sensitive||can(account,'project.edit',p))if(p.location.latitude===null||p.location.longitude===null)add(p,'location','Coordinates are missing',p.location,'R03');
  for(const i of p.indicators)if(!i.observations.length||i.observations.every(o=>o.value===null))add(p,`indicator:${i.id}`,'No measured value is available',i.observations,'R04',step(4));
  if(can(account,'finance.read',p)&&p.finance.status!=='Current')add(p,'finance','Finance feed is '+p.finance.status.toLowerCase(),[p.finance.status,p.finance.asOf],'R05',step(6));
  for(const a of state.assets.filter(a=>a.projectId===p.id&&a.availability==='Missing'&&can(account,'file.read',a)))add(p,`asset:${a.id}`,'Original file is missing',a.availability,'R06',`/core/documents?asset=${encodeURIComponent(a.id)}`);
  // Stage rules: what a record needs depends on where the grant stands.
  if(['Active','Closing','Closed'].includes(p.status)&&(p.title.trim().length<5||p.summary.trim().length<20))add(p,'stage:summary',`${p.status} grant with ${p.title.trim().length<5?'no usable title':'a summary too short to publish'}`,[p.title,p.summary],'R10');
  if(p.status==='Starting'&&can(account,'finance.read',p)){
   const missing:string[]=[];const agreement=agreementOf(p);if(agreement.status!=='Signed'||agreement.derived)missing.push('signed agreement');if(!p.instalments.length)missing.push('instalment plan');
   if(!readIntegration(state).vendorIds[p.organizationId])missing.push('vendor ID');if(matrixOf(p).status!=='Approved')missing.push('approved results matrix');
   if(missing.length)add(p,'stage:first-payment',`Not ready for the first payment: ${missing.join(', ')}`,missing,'R11',step(3));
  }
  if(['Active','On hold','Closing'].includes(p.status)&&p.agreement&&p.agreement.status!=='Signed')add(p,'stage:agreement','Work has started and the agreement is still a draft',p.agreement.status,'R12',step(3));
  if(p.status==='Closed'&&!p.termination&&(!p.closure.technicalReportAccepted||!p.closure.financialClearance||!p.closure.assetsResolved))add(p,'stage:closure','Closed with closure requirements unresolved',p.closure,'R13',step(7));
  if(p.status==='Closing'&&(p.revisedEnd||p.plannedEnd)<new Date(Date.now()-90*86400000).toISOString().slice(0,10))add(p,'stage:closing-late','In closure more than 90 days after the end date',p.revisedEnd||p.plannedEnd,'R13',step(7));
  if(can(account,'finance.read',p)){
   const usd=toUsd(p.grantAmount,p.currency);const ceiling=p.grantType==='planning'?VALUE_THRESHOLDS.planningGrantCeilingUsd:VALUE_THRESHOLDS.grantCeilingUsd;
   if(usd!==null&&usd>ceiling)add(p,'value:grant',`Grant of USD ${usd.toLocaleString('en-US')} is above the usual ceiling of USD ${ceiling.toLocaleString('en-US')}`,[p.grantAmount,p.currency],'R20',step(3));
   const ratio=cofinancingSummary(p).ratio;if(ratio!==null&&ratio>VALUE_THRESHOLDS.cofinancingRatioHigh)add(p,'value:cofinancing',`Co-financing received is ${ratio.toFixed(1)} times the grant`,ratio,'R21',step(6));
  }
  const twin=state.projects.find(other=>other.id!==p.id&&other.countryCode===p.countryCode&&other.agencyId===p.agencyId&&normalizeName(other.title)===normalizeName(p.title)&&(other.organizationId===p.organizationId||other.plannedStart===p.plannedStart));
  if(twin&&can(account,'project.read',twin))add(p,`duplicate:${twin.id}`,`Possible duplicate of ${twin.id}: same title${twin.organizationId===p.organizationId?' and organization':' and start date'}`,[twin.id,p.title],'R22');
 }
 return findings;
}
export function resolveQualityFinding(state:QualityState,account:Account,body:Record<string,unknown>) {
 const finding=qualityFindings(state,account).find(f=>f.id===body.id);
 if(!finding)throw new CoreError(404,'Finding not found in your assignment.');
 const project=state.projects.find(p=>p.id===finding.recordId)!;
 if(!can(account,'project.edit',project))throw new CoreError(403,'Editing access is required to record a disposition.');
 if(body.expectedVersion!==project.version||body.fingerprint!==finding.fingerprint)throw new CoreError(409,'This finding changed. Reload before recording a decision.');
 if(!['Confirmed','Follow-up'].includes(String(body.decision))||typeof body.note!=='string'||!body.note.trim())throw new CoreError(422,'Choose a decision and explain the finding.');
 let assigneeId:string|undefined;let dueDate:string|undefined;
 if(body.assigneeId){const assignee=state.accounts.find(a=>a.id===body.assigneeId);if(!assignee||!can(assignee,'project.read',project))throw new CoreError(422,'Choose a person who works on this grant.');if(body.decision!=='Follow-up')throw new CoreError(422,'Only a follow-up is assigned to someone.');assigneeId=assignee.id;
  if(body.dueDate!==undefined&&body.dueDate!==''){if(typeof body.dueDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(body.dueDate))throw new CoreError(422,'Enter the due date.');dueDate=body.dueDate;}
  if(assignee.id!==account.id)state.notifications.push({id:`NTF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,accountId:assignee.id,title:'Data check assigned to you',detail:`${project.title}: ${finding.issue}`,href:finding.target,read:false,dueDate:dueDate||null,delivery:'In app',createdAt:new Date().toISOString()});}
 const disposition:Disposition={assigneeId,dueDate,id:finding.id,recordId:project.id,field:finding.field,decision:body.decision as Disposition['decision'],note:body.note.trim(),actorId:account.id,at:new Date().toISOString(),fingerprint:finding.fingerprint};
 (state.qualityDispositions||=[]).push(disposition);
 return {...finding,assignee:assigneeId?{id:assigneeId,name:state.accounts.find(a=>a.id===assigneeId)!.name}:null,disposition};
}

/** Follow-ups assigned to one person that are still raised: their data-quality worklist. */
export function qualityWorklist(state:QualityState,account:Account){
 const mine=(state.qualityDispositions||[]).filter(d=>d.assigneeId===account.id&&d.decision==='Follow-up');if(!mine.length)return [];
 const viewer=state.accounts.find(a=>a.id===account.id)||account;const live=qualityFindings(state,viewer);
 return live.filter(f=>f.disposition?.assigneeId===account.id&&f.disposition.decision==='Follow-up');
}
