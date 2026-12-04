import {createHash} from 'node:crypto';
import type {Organization,Project} from '../shared/model';
import {createFixtures} from '../shared/fixtures';
type LegacyRecord={id:string;section:string;title:string;summary:string;version:number;createdAt:string;updatedAt:string;scope:{agencyId?:string;countryCode?:string;programmeId?:string};values:Record<string,unknown>;attachments?:{id:string;name:string}[]};
export type LegacyBackup={schemaVersion:number;records:LegacyRecord[];operations:{organizations:any[]};[key:string]:unknown};
const parseRows=(value:unknown):Record<string,any>[]=>{if(typeof value!=='string')return [];try{const rows=JSON.parse(value);return Array.isArray(rows)?rows:[];}catch{return [];}};
/** A repeatable rehearsal of awarded legacy grant records. The complete input stays archived.
 * Unknown semantics are exceptions for review; old account roles never become new grants. */
export function migrateLegacyBackup(source:LegacyBackup){
 if(source.schemaVersion!==13||!Array.isArray(source.records)||!Array.isArray(source.operations?.organizations))throw Error('Expected a schema 13 legacy backup.');
 const checksum=createHash('sha256').update(JSON.stringify(source)).digest('hex');
 const state=createFixtures();state.projects=[];state.applications=[];state.calls=[];state.assets=[];state.reports=[];state.publications=[];state.notifications=[];state.people=[];state.strategies=[];state.organizations=[];state.indicators=[];state.audit=[];state.support=[];state.qualityDispositions=[];
 const exceptions:{sourceId:string;field:string;reason:string}[]=[];
 for(const o of source.operations.organizations){
  if(!o.id||!o.scope?.countryCode){exceptions.push({sourceId:o.id||'unknown',field:'organization',reason:'No confirmed country scope; retained in source archive.'});continue;}
  const organization:Organization={id:o.id,agencyId:o.scope.agencyId||'UNDP',countryCode:o.scope.countryCode,name:o.legalName||o.displayName,aliases:[...new Set([...(o.aliases||[]),...(o.legacyIds||[])])],type:o.typeCode||'',registrationId:o.registrationId||'',contact:'',email:o.generalEmail||'',description:''};state.organizations.push(organization);
 }
 const sourceGrants=source.records.filter(r=>r.section==='grants');const seen=new Set<string>();
 for(const r of sourceGrants){
  if(seen.has(r.id))throw Error('Duplicate source grant ID: '+r.id);seen.add(r.id);
  const parties=parseRows(r.values.deliveryParties),workplan=parseRows(r.values.deliveryWorkplan),tranches=parseRows(r.values.deliveryTranches);
  const orgId=parties.find(p=>p.role==='Grantee')?.organizationId;const org=state.organizations.find(o=>o.id===orgId);
  const country=r.scope.countryCode;if(!country||!org||org.countryCode!==country){exceptions.push({sourceId:r.id,field:'identity',reason:'Country/organization relationship requires confirmation; record retained in archive.'});continue;}
  const currencies=[...new Set(tranches.map(t=>t.currency).filter(Boolean))];const currency=typeof r.values.currency==='string'?r.values.currency:currencies.length===1?currencies[0]:'';
  if(!currency){exceptions.push({sourceId:r.id,field:'currency',reason:'No unambiguous currency; record retained in archive.'});continue;}
  const amount=typeof r.values.amount==='number'?r.values.amount:null;
  const start=String(r.values.startDate||'');const end=String(r.values.endDate||'');
  if(!end)exceptions.push({sourceId:r.id,field:'plannedEnd',reason:'Approved project end date absent; activity due dates were not substituted.'});
  const p:Project={id:r.id,sourceIds:[r.id,String(r.values.grantCode||r.id)],agencyId:r.scope.agencyId||'UNDP',countryCode:country,countryName:country==='KEN'?'Kenya':country,programmeId:r.scope.programmeId||'',programme:r.scope.programmeId||'',organizationId:org.id,title:r.title,summary:r.summary,lead:'',status:'Starting',applicationId:null,donors:[],phases:[],theme:'',plannedStart:start,plannedEnd:end,revisedEnd:null,grantAmount:amount,currency,location:{name:'',latitude:null,longitude:null,sensitive:true},activities:workplan.map(w=>({id:`${r.id}:${w.id}`,title:w.activity||'',description:w.milestone||'',owner:w.responsiblePartyId||'',plannedStart:w.effectiveFrom||start,plannedEnd:w.due||'',plannedCost:null,progress:0,status:'Draft',reviewerId:null,evidenceIds:[],evidenceRationale:'',comments:[],version:1})),indicators:[],cofinancing:[],instalments:tranches.map(t=>({id:`${r.id}:${t.id}`,label:t.label,amount:t.plannedAmount,currency:t.currency,dueDate:t.due,condition:t.condition||''})),paymentRequests:[],finance:{source:'Legacy backup — source reconciliation required',asOf:r.updatedAt,status:'Unavailable',error:'No confirmed financial source mapping.',allocation:null,commitment:null,obligation:null,expenditure:null,payment:null,transactions:[],discrepancies:[]},visits:[],issues:[],changes:[],closure:{technicalReportAccepted:false,financialClearance:false,assetsResolved:false,closedAt:null,note:''},strategyId:null,version:1,createdAt:r.createdAt,updatedAt:r.updatedAt,history:[{id:`migration:${r.id}`,at:r.updatedAt,actorId:'migration',actorName:'Fixture migration',assignmentId:'migration-review',action:'import',summary:'Imported legacy grant; original record and history retained in source archive.',before:{sourceId:r.id,sourceVersion:r.version,sourceChecksum:checksum},after:{id:r.id,grantAmount:amount,currency}}]};state.projects.push(p);
  for(const a of r.attachments||[]){state.assets.push({id:a.id,agencyId:p.agencyId,countryCode:country,organizationId:org.id,projectId:p.id,activityId:null,name:a.name,description:'Legacy attachment reference; original bytes require reconciliation.',kind:'Document',tags:[],credit:'',rights:'Pending',consent:'Pending',classification:'Restricted',sourceUrl:'',sourceChannel:'Legacy backup',availability:'Missing',versions:[],publicationStatus:'Internal',version:1,createdAt:r.createdAt,updatedAt:r.updatedAt,history:[]});exceptions.push({sourceId:a.id,field:'originalFile',reason:'Original bytes not included in JSON backup.'});}
  exceptions.push({sourceId:r.id,field:'status',reason:'Legacy stage retained in archive; activation and closure require authorized confirmation.'});
 }
 const totals=(rows:{currency:string;grantAmount:number|null}[])=>rows.reduce<Record<string,number>>((out,p)=>{if(p.grantAmount!==null)out[p.currency]=(out[p.currency]||0)+p.grantAmount;return out;},{});
 return {state,archive:structuredClone(source),reconciliation:{sourceChecksum:checksum,sourceGrantCount:sourceGrants.length,importedGrantCount:state.projects.length,sourceOrganizationCount:source.operations.organizations.length,importedOrganizationCount:state.organizations.length,totalsByCurrency:totals(state.projects),importedSourceIds:state.projects.flatMap(p=>p.sourceIds),exceptions,unmappedCollections:'The full source backup, including submissions, financial rows, history, governance and superseded workbenches, is retained in the migration archive. It is not exposed through Core APIs.'}};
}
