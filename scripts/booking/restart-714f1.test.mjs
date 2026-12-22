import assert from 'node:assert/strict';
import test from 'node:test';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runtime} from '../../server/booking/runtime.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {SmoobuProvider} from '../../server/booking/provider.mjs';
import {verifiedNightCount} from '../../server/booking/store.mjs';
import {trip,submit} from './fixtures-714.mjs';

const clock=()=>new Date('2026-12-14T10:00Z');
const open=directory=>runtime({BOOKING_MODE:'simulation',BOOKING_SIMULATION_DIRECTORY:directory});

// Reuse the simulated original row, with the real list parser and no network.
function lookup({store,provider:sim}){
 assert.equal(sim.calls,1);
 assert.equal(sim.records.size,1);
 const [row]=sim.records.values();
 const data={rows:[row],calls:[]};
 const provider=new SmoobuProvider({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async(url,init)=>{
  data.calls.push([init.method,url.pathname]);
  assert.equal(init.method,'GET');
  assert.equal(url.pathname,'/api/reservations');
  return Response.json({page:1,page_count:1,page_size:100,total_items:data.rows.length,bookings:data.rows});
 });
 return {row,data,service:new BookingService({store,provider,clock})};
}

async function locked({store,db,provider},id){
 const b=await store.get(id);
 assert.equal(b.state,'review');
 assert.equal(b.reason,'multiple_reservations');
 assert.equal(b.reservation_id,null);
 assert.equal(b.create_attempts,1);
 assert.equal(provider.calls,1);
 assert.equal(await store.transaction(tx=>verifiedNightCount(tx,id,b.quote.selection)),7);
 const {rows}=await db.query('SELECT state,reason FROM aq_booking_events WHERE booking_id=$1 ORDER BY id',[id]);
 assert.equal(rows.filter(r=>r.state==='submitting').length,1);
 assert.equal(rows.some(r=>r.state==='confirmed'),false);
 assert.deepEqual(rows.at(-1),{state:'review',reason:'multiple_reservations'});
}

if(process.argv[2]==='--after-restart'){
 // Only the isolated database and the original synthetic submission survive.
 const {directory,id,input}=JSON.parse(readFileSync(0,'utf8'));
 const local=await open(directory);
 try{
  await locked(local,id);
  const {row,data,service}=lookup(local);
  assert.equal((await service.reconcile(id)).reason,'multiple_reservations');
  for(const hint of [undefined,row.id]){
   await assert.rejects(service.recheckReview(id,hint),{code:'review_not_eligible'});
  }
  assert.deepEqual(data.calls,[]);
  const replay=await new BookingService({...local,clock}).submit(input);
  assert.equal(replay.id,id);
  assert.equal(replay.reason,'multiple_reservations');
  await locked(local,id);
 }finally{await local.close();}
 process.stdout.write('restart verified');
}else test('7.14-F.1 proven duplicates survive a process restart, a single remaining row and a manual hint',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'aq-714f1-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const local=await open(directory);
 let id,input;
 try{
  const original=new BookingService({...local,clock});
  input=submit(await original.offer(trip()));
  local.provider.fault='after_create';
  const lost=await original.submit(input);
  id=lost.id;
  assert.equal(lost.state,'uncertain');
  const {row,data,service}=lookup(local);
  const hidden={...row,id:row.id+2,notice:null};
  data.rows=[hidden];
  const incomplete=await service.reconcile(id);
  assert.equal(incomplete.state,'uncertain');
  assert.notEqual(incomplete.reason,'multiple_reservations');
  data.rows=[row,{...row,id:row.id+1},hidden];
  assert.equal((await service.reconcile(id)).reason,'multiple_reservations');
  assert.deepEqual(data.calls,[['GET','/api/reservations'],['GET','/api/reservations']]);
  await locked(local,id);
 }finally{await local.close();}
 const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--after-restart'],{
  input:JSON.stringify({directory,id,input}),encoding:'utf8',env:{},timeout:30000
 });
 assert.ifError(child.error);
 assert.equal(child.status,0,child.stderr);
 assert.equal(child.stdout,'restart verified');
});
