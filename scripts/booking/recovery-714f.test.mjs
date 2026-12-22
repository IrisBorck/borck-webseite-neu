import assert from 'node:assert/strict';
import test from 'node:test';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runtime} from '../../server/booking/runtime.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {SmoobuProvider} from '../../server/booking/provider.mjs';
import {reservationPayload} from '../../server/booking/domain.mjs';
import {trip,submit} from './fixtures-714.mjs';

// The one dispatch is always simulated. All subsequent requests use injected
// synthetic HTTP responses, exercising the real adapter and a fresh service.
async function lost(t,{priced=true,marker=true,missingResponseId=false}={}){
 const local=await runtime({});
 t.after(()=>local.close());
 const {store,db,provider:sim}=local;
 const original=new BookingService({...local,clock:()=>new Date('2026-12-14T10:00Z')});
 const input=submit(await original.offer({...trip(),...(priced?{discountCode:'TEST-10'}:{}),extras:{...trip().extras,linen:2}}));
 if(missingResponseId){
  const create=sim.create.bind(sim);
  sim.create=async booking=>{await create(booking);return undefined;};
 }else sim.fault='after_create';
 const b=await original.submit(input),id=b.id;
 assert.equal(b.state,'uncertain');
 assert.equal(b.reservationId,null);
 if(marker)await db.query('UPDATE aq_bookings SET pilot_marker=$2 WHERE id=$1',[id,randomUUID()]);
 const record=await store.get(id);
 const raw={...sim.records.get(900001),'price-paid':'No','prepayment-paid':'No',notice:reservationPayload(record).notice};
 const data={rows:[raw],detail:raw,calendar:{availableApartments:[],prices:{},errorMessages:{}},paths:[]};
 const provider=new SmoobuProvider({
  SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic',SMOOBU_CUSTOMER_ID:'100',
  SMOOBU_WEBSITE_CHANNEL_ID:String(sim.reservationChannelId),SMOOBU_PRICE_UNIT:'major'
 },async(url,init)=>{
  const path=url.pathname;
  data.paths.push([init.method,path]);
  if(path==='/api/reservations'&&init.method==='GET'){
   return Response.json({page:1,page_count:1,page_size:100,total_items:data.rows.length,bookings:data.rows});
  }
  if(path==='/api/reservations/'+raw.id&&init.method==='GET'&&url.searchParams.get('includePriceElements')==='true'){
   if(data.beforeRead)await data.beforeRead();
   return Response.json(data.detail);
  }
  if(path==='/booking/checkApartmentAvailability'&&init.method==='POST')return Response.json(data.calendar);
  throw Error('unexpected_request');
 });
 const restart=()=>new BookingService({store,provider});
 const service=restart();
 const held=async(nights=7)=>{
  const current=await store.get(id);
  assert.notEqual(current.state,'confirmed');
  assert.equal(current.reservation_id,null);
  assert.equal(current.create_attempts,1);
  assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[id])).rows.length,nights);
 };
 t.after(()=>{
  assert.equal(sim.calls,1);
  assert.ok(data.paths.every(([method,path])=>method==='GET'||(method==='POST'&&path==='/booking/checkApartmentAvailability')));
 });
 return {id,store,db,provider,service,restart,input,original,raw,data,held};
}

test('7.14-F lost reply, unique hit, missing email, restricted restart and complete resolution',async t=>{
 const {id,store,db,service,restart,input,original,raw,data,held}=await lost(t);
 data.detail={...raw,email:''};
 const review=await service.reconcile(id);
 assert.equal(review.state,'review');
 assert.equal(review.reason,'reservation_mismatch');
 await held();
 data.detail=raw;
 const fresh=restart(),calls=data.paths.length;
 assert.equal((await fresh.reconcile(id)).state,'review');
 assert.equal(data.paths.length,calls);
 const confirmed=await fresh.recheckReview(id);
 assert.equal(confirmed.state,'confirmed');
 assert.equal(confirmed.reservationId,raw.id);
 assert.equal((await original.submit(input)).id,id);
 assert.equal((await store.get(id)).create_attempts,1);
 assert.equal((await db.query("SELECT FROM aq_booking_events WHERE booking_id=$1 AND state='confirmed'",[id])).rows.length,1);
});

test('7.14-F manual hint resolves hidden list notice only after full readback and blocked calendar',async t=>{
 const {id,service,raw,data,held}=await lost(t,{missingResponseId:true});
 data.rows=[{...raw,notice:null}];
 assert.equal((await service.reconcile(id)).reason,'no_match_yet');
 assert.equal(data.paths.length,1);
 await service.recheckReview(id,raw.id+1);
 await held();
 assert.equal(data.paths.length,2);
 data.calendar.availableApartments=[raw.apartment.id];
 assert.equal((await service.recheckReview(id,raw.id)).reason,'calendar_not_verified');
 await held();
 data.calendar.availableApartments=[];
 data.detail={...raw,notice:''};
 assert.equal((await service.recheckReview(id,raw.id)).state,'review');
 await held();
 data.detail=raw;
 const ok=await service.recheckReview(id,String(raw.id));
 assert.equal(ok.state,'confirmed');
 assert.equal(ok.reservationId,raw.id);
 await assert.rejects(service.recheckReview(id,raw.id),{code:'review_not_eligible'});
});

test('7.14-F a supplied number cannot override identity, cancellation, guest, price or pilot marker',async t=>{
 const {id,raw,data,service,held}=await lost(t);
 data.rows=[{...raw,notice:undefined}];
 const changed=structuredClone(raw.priceElements);
 changed[0].amount+=1;changed[1].amount-=1;
 for(const change of [
  {id:raw.id+1},{type:'cancellation'},{cancelled:true},{'is-blocked-booking':true},
  {apartment:{id:99}},{channel:{id:70}},{arrival:raw.departure},{departure:raw.arrival},
  {email:''},{adults:3},{children:undefined},{notice:'Aquamarin booking '+id},
  {notice:raw.notice+'\nAquamarin booking '+randomUUID()},
  {'price-paid':'Yes'},{'prepayment-paid':undefined},{priceStatus:1},{price:raw.price+1},{prepayment:raw.prepayment+1},{priceElements:changed},{priceElements:undefined}
 ]){
  data.detail={...raw,...change};
  assert.equal((await service.recheckReview(id,raw.id)).state,'review');
  await held();
 }
 data.detail=raw;
 for(const change of [{type:'cancellation'},{status:'cancelled'},{'is-blocked-booking':true}]){
  data.rows=[{...raw,...change}];
  await service.recheckReview(id,raw.id);
  await held();
 }
 assert.ok(!data.paths.some(([method])=>method==='POST'));
});

test('7.14-F no empty-list inference, no partial prices, no unsafe manual input or write mode',async t=>{
 const {id,store,provider,raw,data,service,held}=await lost(t,{priced:false,marker:false});
 for(const value of [null,0,true,'',' 1','+1','01','1e3','1.0','0x10',-5,[raw.id],{},Number.MAX_SAFE_INTEGER+1]){
  await assert.rejects(service.recheckReview(id,value),{code:'invalid_reservation'});
 }
 const enabled=new BookingService({store,provider,env:{BOOKING_ENABLE_LIVE_WRITE:'yes'}});
 await assert.rejects(enabled.recheckReview(id,raw.id),{code:'disable_writes_before_review'});
 assert.equal(data.paths.length,0);
 data.rows=[];
 assert.equal((await service.recheckReview(id,raw.id)).state,'uncertain');
 await held();
 data.rows=[raw];
 assert.equal((await service.recheckReview(id,raw.id)).state,'review');
 await held();
});

test('7.14-F multiple matches remain locked even if the second row later disappears',async t=>{
 const {id,raw,data,service,held}=await lost(t);
 data.rows=[raw,{...raw,id:raw.id+1}];
 assert.equal((await service.recheckReview(id,raw.id)).reason,'multiple_reservations');
 data.rows=[raw];
 await assert.rejects(service.recheckReview(id,raw.id),{code:'review_not_eligible'});
 assert.equal((await service.reconcile(id)).state,'review');
 await held();
 assert.equal(data.paths.length,1);
});

test('7.14-F stored IDs are immutable and a stale detail cannot replace a concurrent decision',async t=>{
 const {id,raw,data,service,store,db}=await lost(t);
 const other=raw.id+1;
 const entered=Promise.withResolvers(),resume=Promise.withResolvers();
 data.beforeRead=async()=>{entered.resolve();await resume.promise;};
 const first=service.recheckReview(id,raw.id);
 await entered.promise;
 try{
  assert.ok(await store.transition(id,['uncertain'],'review','reservation_mismatch',other));
 }finally{resume.resolve();}
 await assert.rejects(first,{code:'booking_changed'});
 for(const value of [other,raw.id])await assert.rejects(service.recheckReview(id,value),{code:'reservation_already_linked'});
 assert.equal(await store.transition(id,['review'],'confirmed',null,raw.id),false);
 assert.equal((await store.get(id)).reservation_id,other);
 assert.equal((await db.query("SELECT FROM aq_booking_events WHERE state='confirmed'")).rows.length,0);
});

test('7.14-F parallel ambiguity takes precedence over a stale single result',async t=>{
 const {id,raw,data,service,held}=await lost(t);
 data.beforeRead=async()=>{
  data.rows=[raw,{...raw,id:raw.id+1}];
  assert.equal((await service.reconcile(id)).reason,'multiple_reservations');
 };
 await assert.rejects(service.recheckReview(id,raw.id),{code:'booking_changed'});
 await held();
});

test('7.14-F incomplete local holds cannot authorize a new link',async t=>{
 const {id,db,raw,service,held}=await lost(t);
 await db.query('DELETE FROM aq_stay_nights WHERE booking_id=$1 AND night=$2',[id,raw.arrival]);
 assert.equal((await service.recheckReview(id,raw.id)).reason,'night_lock_mismatch');
 await held(6);
});

test('7.14-F database unique conflict never links the second attempt or releases its nights',async t=>{
 const {id,db,raw,service,held}=await lost(t);
 const quoteId=randomUUID();
 await db.query('INSERT INTO aq_quotes(id,document,expires_at) VALUES ($1,$2,now())',[quoteId,{}]);
 await db.query(`INSERT INTO aq_bookings (id,quote_id,idempotency_key,request_hash,guest,state,reservation_id,create_attempts)
  VALUES ($1,$2,$3,'synthetic',$4,'confirmed',$5,1)`,[randomUUID(),quoteId,randomUUID(),{},raw.id]);
 assert.equal((await service.recheckReview(id,raw.id)).reason,'reservation_id_conflict');
 await assert.rejects(service.recheckReview(id,raw.id),{code:'review_not_eligible'});
 await held();
});

test('7.14-F operator rejects empty, extra or positional hints without printing IDs, input or stacks',()=>{
 const cli=fileURLToPath(new URL('admin.mjs',import.meta.url));
 const run=(args,input,env={})=>{
  const result=spawnSync(process.execPath,[cli,'recheck-review',randomUUID(),...args],{
   env:{BOOKING_MODE:'live',...env},input,encoding:'utf8',timeout:5000
  });
  assert.equal(result.status,1);
  assert.equal(result.stdout,'');
  return JSON.parse(result.stderr);
 };
 const flag=['--mit-nummer'];
 for(const text of ['','\n','01987','12\n34','1e4','9007199254740992',' 1987','1987 ']){
  assert.deepEqual(run(flag,text),{error:'invalid_reservation'});
 }
 for(const args of [['1987'],[...flag,'1987'],['--other']])assert.deepEqual(run(args,''),{error:'invalid_review_arguments'});
 assert.deepEqual(run(flag,'1987\n',{BOOKING_ENABLE_LIVE_WRITE:'on'}),{error:'disable_writes_before_preflight'});
 // No DATABASE_URL supplied. Even an unexpected runtime error prints a fixed code only.
 assert.deepEqual(run(flag,'1987\n'),{error:'admin_check_failed'});
});

test('7.14-F status warnings are fixed and throttled, response text and identifiers stay private',async t=>{
 const log=t.mock.method(console,'warn',()=>{});
 for(const status of [401,403,429,500]){
  for(let i=0;i<2;i++){
   const adapter=new SmoobuProvider({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async()=>
    new Response('private response body',{status,statusText:'private details'}));
   await assert.rejects(adapter.read(9876),{code:'provider_error',message:'provider_error',upstreamStatus:status});
  }
 }
 assert.deepEqual(log.mock.calls.map(c=>c.arguments),[['provider_auth_check'],['provider_access_check'],['provider_rate_limited']]);
});

test('7.14-F transport and malformed body errors carry no raw provider data',async()=>{
 for(const [code,fetch] of [
  ['provider_unavailable',async()=>{throw Error('private connection details');}],
  ['invalid_provider_response',async()=>new Response('private response body')]
 ]){
  const adapter=new SmoobuProvider({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},fetch);
  await assert.rejects(adapter.read(9876),error=>{
   assert.equal(error.code,code);
   assert.equal(error.message,code);
   assert.equal(error.cause,undefined);
   return true;
  });
 }
});

test('7.14-F access or rate errors keep the review lock and never generate a retry',async t=>{
 const {id,raw,data,db,provider,service,held,original,input}=await lost(t);
 data.detail={...raw,email:null};
 assert.equal((await service.reconcile(id)).state,'review');
 let requests=0;
 for(const status of [401,403,429]){
  provider.fetch=async()=>{requests++;return new Response('private failure',{status});};
  const result=await service.recheckReview(id,raw.id);
  assert.equal(result.checkReason,'verification_unavailable');
  assert.equal(result.reason,'reservation_mismatch');
  assert.equal(result.state,'review');
  await held();
 }
 assert.equal(requests,3);
 assert.equal((await original.submit(input)).state,'review');
 assert.equal((await db.query("SELECT FROM aq_booking_events WHERE reason LIKE '%private%'")).rows.length,0);
});

test('7.14-F.1 partial results, repeated IDs and a manual hint do not prove two own reservations',async t=>{
 const {id,raw,data,held,service}=await lost(t);
 const hidden={...raw,id:raw.id+1,notice:null};
 for(const [rows,hint] of [
  [[hidden],undefined],[[raw,hidden],undefined],[[hidden,raw],hidden.id],[[raw,{...raw,id:String(raw.id)}],raw.id],
  [[raw,{...raw,id:raw.id+1,arrival:'2027-03-09'}],undefined],
  [[raw,{...raw,id:raw.id+1,notice:raw.notice+' AQUAMARIN-TEST-invalid'}],undefined]
 ]){
  data.rows=rows;
  const result=await service.recheckReview(id,hint);
  assert.equal(result.state,'uncertain');
  assert.notEqual(result.reason,'multiple_reservations');
  await held();
 }
 assert.equal(data.paths.length,6);
 data.rows=[raw];
 assert.equal((await service.recheckReview(id,raw.id)).state,'confirmed');
});

test('7.14-F.1 manual search from mismatch persists two marked IDs even when the hinted note is hidden',async t=>{
 const {id,raw,data,service,held,original,input}=await lost(t);
 data.detail={...raw,email:null};
 assert.equal((await service.reconcile(id)).reason,'reservation_mismatch');
 data.detail=raw;
 const hint=raw.id+2;
 data.rows=[{...raw,id:hint,notice:null},raw,{...raw,id:raw.id+1}];
 assert.equal((await service.recheckReview(id,hint)).reason,'multiple_reservations');
 const requests=data.paths.length;
 data.rows=[raw];
 await assert.rejects(service.recheckReview(id,raw.id),{code:'review_not_eligible'});
 assert.equal((await service.reconcile(id)).reason,'multiple_reservations');
 assert.equal((await original.submit(input)).reason,'multiple_reservations');
 assert.equal(data.paths.length,requests);
 await held();
});

for(const outcome of ['no_match_yet','reservation_mismatch','confirmed']){
 test('7.14-F.1 parallel '+outcome+' cannot erase later proof for the same attempt',async t=>{
  const {id,raw,data,db,provider,service,store,original,input}=await lost(t);
  const started=Promise.withResolvers(),resume=Promise.withResolvers();
  const slow=new SmoobuProvider(provider.env,async()=>{
   started.resolve();await resume.promise;
   return Response.json({page:1,page_size:100,page_count:1,total_items:3,
    bookings:[raw,{...raw,id:raw.id+1},{...raw,id:raw.id+2,notice:null}]});
  });
  const result=new BookingService({store,provider:slow}).recheckReview(id);
  await started.promise;
  try{
   if(outcome==='no_match_yet')data.rows=[];
   if(outcome==='reservation_mismatch')data.detail={...raw,email:''};
   const earlier=await service.reconcile(id);
   assert.equal(earlier.reason??earlier.state,outcome);
  }finally{resume.resolve();}
  const b=await result;
  assert.equal(b.state,'review');
  assert.equal(b.reason,'multiple_reservations');
  assert.equal(b.reservationId,outcome==='confirmed'?raw.id:null);
  assert.equal((await original.submit(input)).reason,'multiple_reservations');
  assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[id])).rows.length,7);
  assert.equal((await db.query("SELECT FROM aq_booking_events WHERE booking_id=$1 AND reason='multiple_reservations'",[id])).rows.length,1);
  await assert.rejects(service.recheckReview(id,raw.id),{code:'review_not_eligible'});
 });
}

test('7.14-F.1 page interruption before proof stays retryable, proof ends pagination before a failing page',async t=>{
 const {id,raw,provider,service,held}=await lost(t);
 const requested=[];
 let second=false;
 provider.fetch=async(url,init)=>{
  const page=Number(url.searchParams.get('page'));
  requested.push([init.method,url.pathname,page]);
  if(page===1||(page===2&&second))return Response.json({
   page,page_count:3,page_size:1,total_items:3,bookings:[{...raw,id:raw.id+page-1}]
  });
  throw Error('synthetic interruption');
 };
 assert.equal((await service.reconcile(id)).reason,'verification_unavailable');
 await held();
 second=true;
 assert.equal((await service.recheckReview(id,raw.id)).reason,'multiple_reservations');
 assert.deepEqual(requested,[1,2,1,2].map(n=>['GET','/api/reservations',n]));
 await held();
});

test('7.14-F.1 a changed marker cannot inherit an earlier search result',async t=>{
 const {id,raw,provider,service,held,db,store}=await lost(t);
 provider.fetch=async()=>{
  await db.query('UPDATE aq_bookings SET pilot_marker=$2 WHERE id=$1',[id,randomUUID()]);
  return Response.json({page:1,page_count:1,page_size:100,total_items:2,bookings:[raw,{...raw,id:raw.id+1}]});
 };
 await assert.rejects(service.recheckReview(id),{code:'booking_changed'});
 assert.equal((await store.get(id)).reason,'create_result_unknown');
 await held();
});

test('7.14-F.1 concurrent duplicate evidence prevents a stale pilot cancellation from releasing nights',async t=>{
 const {verifyCancellation}=await import('../../server/booking/cancellation.mjs');
 const {id,raw,provider,service,store,db}=await lost(t);
 const started=Promise.withResolvers(),resume=Promise.withResolvers();
 provider.fetch=async()=>{
  started.resolve();await resume.promise;
  return Response.json({page:1,page_count:1,page_size:100,total_items:2,bookings:[raw,{...raw,id:raw.id+1}]});
 };
 const proof=service.reconcile(id);
 await started.promise;
 assert.ok(await store.transition(id,['uncertain'],'review','reservation_mismatch',raw.id));
 provider.read=async()=>{
  resume.resolve();
  await proof;
  return {...raw,type:'cancellation'};
 };
 await assert.rejects(verifyCancellation({store,provider},id,raw.id),{code:'booking_changed'});
 const locked=await store.get(id);
 assert.equal(locked.reason,'multiple_reservations');
 assert.equal(locked.reservation_id,raw.id);
 assert.equal(locked.create_attempts,1);
 assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[id])).rows.length,7);
 await assert.rejects(verifyCancellation({store,provider},id,raw.id),{code:'not_confirmed'});
});
