import type { Bootstrap } from '../shared/model';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type DashboardVisit = { kind:'project'|'application'|'publication'; id:string };
export const DASHBOARD_SHORTCUT_LIMIT = 6;
function browserStorage():StorageLike|undefined { try{return globalThis.localStorage;}catch{return undefined;} }
const shortcutKey=(account:string,level:string)=>`sgp-dashboard-shortcuts:v1:${account}:${level}`;
const visitKey=(account:string)=>`sgp-dashboard-visits:v1:${account}`;

export function readShortcuts(account:string,level:string,storage=browserStorage()):string[]|null {
  try {const value=JSON.parse(storage?.getItem(shortcutKey(account,level))||'null');return Array.isArray(value)&&value.every(id=>typeof id==='string')?[...new Set<string>(value)].slice(0,DASHBOARD_SHORTCUT_LIMIT):null;}catch{return null;}
}
/** Preferences select only from currently authorized destinations; a saved label is never authority. */
export function selectedShortcuts(saved:string[]|null,available:string[],defaults:string[]):string[] {
  const allowed=new Set(available);const selected=[...new Set(saved??defaults)].filter(id=>allowed.has(id)).slice(0,DASHBOARD_SHORTCUT_LIMIT);
  return selected.length?selected:defaults.filter(id=>allowed.has(id)).slice(0,DASHBOARD_SHORTCUT_LIMIT);
}
export function saveShortcuts(account:string,level:string,ids:string[],storage=browserStorage()):boolean {
  try {if(!storage)return false;storage.setItem(shortcutKey(account,level),JSON.stringify([...new Set(ids)].slice(0,DASHBOARD_SHORTCUT_LIMIT)));return true;}catch{return false;}
}
export function resetShortcuts(account:string,level:string,storage=browserStorage()):boolean {
  try{if(!storage)return false;storage.removeItem(shortcutKey(account,level));return true;}catch{return false;}
}
export function readDashboardVisits(account:string,storage=browserStorage()):DashboardVisit[] {
  try{const value=JSON.parse(storage?.getItem(visitKey(account))||'[]');return Array.isArray(value)?value.filter((v):v is DashboardVisit=>v&&typeof v.id==='string'&&['project','application','publication'].includes(v.kind)).slice(0,12):[];}catch{return [];}
}
export function visibleDashboardVisits(data:Bootstrap,visits=readDashboardVisits(data.account.id)) {
  return visits.flatMap(visit=>{
    const record=visit.kind==='project'?data.projects.find(p=>p.id===visit.id):visit.kind==='application'?data.applications.find(a=>a.id===visit.id):data.publications.find(p=>p.id===visit.id);
    return record?[{...visit,title:record.title,status:record.status,href:visit.kind==='project'?`/core/projects/${encodeURIComponent(visit.id)}`:visit.kind==='application'?`/core/applications/${encodeURIComponent(visit.id)}`:`/core/publishing?item=${encodeURIComponent(visit.id)}`}]:[];
  }).slice(0,4);
}
export function rememberDashboardVisit(data:Bootstrap,url:string,storage=browserStorage()) {
  try{
    const target=new URL(url,'https://sgp.invalid'),parts=target.pathname.split('/');let visit:DashboardVisit|undefined;
    if(parts[2]==='projects'&&parts[3])visit={kind:'project',id:decodeURIComponent(parts[3])};
    if(parts[2]==='applications'&&parts[3])visit={kind:'application',id:decodeURIComponent(parts[3])};
    if(parts[2]==='publishing'&&target.searchParams.get('item'))visit={kind:'publication',id:target.searchParams.get('item')!};
    if(!visit||!visibleDashboardVisits(data,[visit]).length||!storage)return;
    storage.setItem(visitKey(data.account.id),JSON.stringify([visit,...readDashboardVisits(data.account.id,storage).filter(item=>item.kind!==visit.kind||item.id!==visit.id)].slice(0,12)));
  }catch{/* Browsing remains available when local preferences cannot be saved. */}
}
