/** Test-only server wrapper. These reset/restart endpoints are never mounted by the application. */
import {createServer, type RequestListener} from 'node:http';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createCoreServer} from '../server/app';
import {Store} from '../server/store';
import {seedReviewStore} from '../testing/load';
const NativeDate=Date;let testTime=NativeDate.parse('2026-10-21T12:00:00.000Z');
globalThis.Date=new Proxy(NativeDate,{construct(target,args){return Reflect.construct(target,args.length?args:[testTime]);},get(target,key,receiver){return key==='now'?()=>testTime:Reflect.get(target,key,receiver);}});
const directory=mkdtempSync(path.join(tmpdir(),'sgp-review-e2e-'));
const database=path.join(directory,'review.sqlite');
let store:Store;let application:RequestListener;
async function open(reset:boolean){
 if(store)store.close();
 if(reset)testTime=NativeDate.parse('2026-10-21T12:00:00.000Z');
 if(reset)for(const suffix of ['','-wal','-shm'])rmSync(database+suffix,{force:true});
 store=new Store(database);
 if(reset)await seedReviewStore(store);
 application=createCoreServer(store).server.listeners('request')[0] as RequestListener;
}
await open(true);
const server=createServer(async(req,res)=>{
 const pathname=new URL(req.url||'/','http://127.0.0.1').pathname;
 if(pathname.startsWith('/api/core/__test/')){
  if(req.method!=='POST'||req.headers['x-sgp-e2e']!=='isolated-review-tests'){res.writeHead(403).end();return;}
  try{
   if(pathname==='/api/core/__test/reset')await open(true);
   else if(pathname==='/api/core/__test/restart')await open(false);
   else if(pathname==='/api/core/__test/time'){let raw='';for await(const chunk of req)raw+=chunk;const value=NativeDate.parse(JSON.parse(raw).date);if(!Number.isFinite(value))throw Error('Invalid test time');testTime=value;}
   else{res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,storage:'temporary-file-backed-sqlite'}));
  }catch(error){console.error(error);res.writeHead(500,{'Content-Type':'application/json'}).end(JSON.stringify({error:String(error)}));}
  return;
 }
 application(req,res);
});
server.listen(8793,'127.0.0.1');
process.once('SIGTERM',()=>server.close(()=>{store.close();rmSync(directory,{recursive:true,force:true});process.exit(0);}));
