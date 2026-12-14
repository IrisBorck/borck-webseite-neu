import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {apartmentBooking} from '../../src/data/booking-policy.mjs';
import {guestEntryURL} from '../../src/lib/saphir-handoff.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {statistics} from '../../server/statistics/service.mjs';
import {runtime,migration} from '../../server/booking/runtime.mjs';
import {PostgresStore} from '../../server/booking/store.mjs';
import {SimulationProvider,SmoobuProvider} from '../../server/booking/provider.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {manage} from '../../server/booking/management.mjs';
import {termsVersion} from '../../server/booking/direct.mjs';
import {assignedUnit,reservationPayload} from '../../server/booking/domain.mjs';
import {rehearsalSchema,rehearseOnce} from '../../server/booking/pilot-plan.mjs';

const now=new Date('2026-12-14T12:00Z');
const trip=(apartment='saphir')=>({apartment,arrival:'2027-03-08',departure:'2027-03-15',
 adults16:2,children3to15:0,infants2:0,categories:['regular','regular'],
 extras:{dogs:0,linen:0,towels:0,cot:0,chair:0}});
function submit(q){
 const lead={firstName:'Test',lastName:'Simulation',street:'Testweg',postalCode:'00000',city:'Testort',country:'Deutschland',email:randomUUID()+'@example.invalid'};
 return {quoteId:q.id,key:randomUUID(),accepted:true,guest:{lead,payment:'transfer',termsVersion,
  travellers:['Test','Zwei'].map(firstName=>({firstName,lastName:lead.lastName,birthDate:'1980-01-01'})),
  guestCard:'paper',digitalConsent:false,dogNames:[],wishes:''}};
}
async function fixture(t){
 const db=new PGlite(),store=new PostgresStore(db),provider=new SimulationProvider({simulateRubin:true});
 t.after(()=>db.close());
 await db.exec(await migration());
 const service=new BookingService({store,provider,clock:()=>now});
 return {service,store,provider,db};
}
test('7.14-A inventory and trust boundaries',async t=>{
 const {service,provider,store}=await fixture(t);
 assert.deepEqual(Object.values(apartmentBooking).map(a=>[a.id,a.providerId,a.guests]),[
  ['saphir',133655,4],['rubin',133683,4],['opal',133658,4],['tuerkis',133656,4],
  ['topas',133657,5],['bernstein',133660,2],['smaragd',133659,2]]);
 const normal=new BookingService({provider:new SimulationProvider(),store,clock:()=>now});
 await assert.rejects(normal.offer(trip('rubin')),/invalid_apartment/);
 const rubin=await service.offer(trip('rubin'));
 await assert.rejects(normal.submit(submit(rubin)),/invalid_apartment/);
 assert.throws(()=>guestEntryURL(rubin.selection,{}),/invalid_apartment/);
 for(const patch of [{apartment:'opal'},{apartment:'__proto__'},{apartment:['rubin']},{providerId:133655},
  {apartmentId:133683},{adults16:5,categories:Array(5).fill('regular')},{extras:{...trip().extras,linen:1}}])
  await assert.rejects(service.offer({...trip('rubin'),...patch}));
 assert.throws(()=>assignedUnit({...rubin.selection,providerId:133655}),/invalid_apartment/);
 assert.throws(()=>assignedUnit({...rubin.selection,apartment:'saphir'}),/invalid_apartment/);
 const q=await service.offer(trip());
 await assert.rejects(service.submit({...submit(q),apartment:'rubin'}),/invalid_submission/);
 provider.availability=async()=>({id:'saphir',baseCents:10000,currency:'EUR',status:'available'});
 await assert.rejects(service.offer(trip('rubin')),/wrong_offer_apartment/);
 assert.equal((await service.submit(submit(rubin))).state,'rejected');
 assert.equal(provider.calls,0);
});
test('7.14-A simultaneous stays, overlaps, management, rollback and restored historical quotes',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'aq-714-'));
 const local=await runtime({BOOKING_SIMULATION_DIRECTORY:join(dir,'db')});
 t.after(async()=>{await local.close();await rm(dir,{recursive:true,force:true});});
 const {store,provider,db}=local;
 provider.simulateRubin=true;
 const service=new BookingService({...local,clock:()=>now});
 const [s,r,overlap]=await Promise.all([trip(),trip('rubin'),{...trip(),arrival:'2027-03-10'}].map(x=>service.offer(x)));
 assert.deepEqual(s.price,r.price);
 // Existing direct quotes predate the server-side ID snapshot.
 await db.query("UPDATE aq_quotes SET document=document #- '{selection,providerId}' WHERE id=$1",[s.id]);
 const [one,two]=await Promise.all([s,r].map(q=>service.submit(submit(q))));
 assert.deepEqual([one.state,two.state],['confirmed','confirmed']);
 assert.notEqual(one.reservationId,two.reservationId);
 for(const [result,id,name] of [[one,133655,'Saphir'],[two,133683,'Rubin']]){
  assert.equal((await provider.read(result.reservationId)).apartment.id,id);
  assert.equal(reservationPayload(await store.get(result.id)).apartmentId,id);
  assert.equal((await manage(store,'detail',{id:result.id})).apartmentName,name);
 }
 await assert.rejects(service.submit(submit(overlap)),/pilot_already_used/);
 assert.equal(provider.calls,2);
 const locks="SELECT apartment,count(*)::int AS nights FROM aq_stay_nights GROUP BY apartment ORDER BY apartment";
 assert.deepEqual((await db.query(locks)).rows,[{apartment:'rubin',nights:7},{apartment:'saphir',nights:7}]);
 const stats=statistics(db,'test',()=>now);
 await stats.form('saphir');await stats.form('rubin');
 assert.equal((await stats.report({preset:'today'})).totals.length,2);
 await db.query("INSERT INTO aq_wishes(id,apartment,journey,email,owner_hash,consent_at,expires_at,cancel_hash) VALUES ($1,'rubin',$2,'test@example.invalid','synthetic',now(),now()+interval '1 day','synthetic')",[randomUUID(),trip('rubin')]);
 const dump=await db.dumpDataDir();
 const copy=new PGlite({loadDataDir:dump});t.after(()=>copy.close());
 await copy.exec(await migration());
 const tables=(await db.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")).rows;
 assert.equal(tables.length,19);
 for(const {tablename:table} of tables){
  assert.match(table,/^aq_[a-z_]+$/);
  const sql='SELECT to_jsonb(x)::text FROM '+table+' x ORDER BY 1';
  assert.deepEqual((await copy.query(sql)).rows,(await db.query(sql)).rows);
 }
 assert.equal((await service.offer({...trip(),arrival:'2027-03-15',departure:'2027-03-22'})).selection.guests,2);
});
test('7.14-A parallel overlap and lost response keep only one reservation, independently of other apartment',async t=>{
 const {service,provider}=await fixture(t);
 const a=submit(await service.offer(trip('rubin')));
 const b=submit(await service.offer({...trip('rubin'),arrival:'2027-03-09'}));
 provider.fault='after_create';
 const results=await Promise.allSettled([service.submit(a),service.submit(b)]);
 const i=results.findIndex(r=>r.status==='fulfilled');
 assert.equal(results[i].value.state,'uncertain');
 assert.equal(results[1-i].reason.code,'pilot_already_used');
 const retry=await service.submit([a,b][i]);
 assert.equal((await service.reconcile(retry.id)).state,'confirmed');
 assert.equal(provider.calls,1);
 await assert.rejects(service.offer(trip('rubin')),/not_available/);
 const next=await service.offer(trip());
 await assert.rejects(service.submit({...submit(next),key:[a,b][i].key}),/idempotency_conflict/);
 provider.create=async()=>900001;
 const duplicate=await service.submit(submit(next));
 assert.equal(duplicate.state,'review');
 assert.equal(duplicate.reservationId,null);
});
test('7.14-A wrong provider apartment on readback and replay',async t=>{
 const {service,provider}=await fixture(t);
 const read=provider.read.bind(provider);
 provider.read=async id=>({...await read(id),apartment:{id:133655}});
 const body=submit(await service.offer(trip('rubin')));
 assert.equal((await service.submit(body)).reason,'reservation_mismatch');
 assert.equal((await service.submit(body)).state,'review');
 assert.equal(provider.calls,1);
});
test('7.14-A dry run is separate, bounded and single-use across restart, historical adapter cannot write',async t=>{
 const {service,db}=await fixture(t);
 const quote=await service.offer(trip());
 const plan={marker:randomUUID(),quoteId:quote.id,apartment:'saphir',providerId:133655,
  arrival:trip().arrival,departure:trip().departure,adults:2,start:+now,end:+now+600000};
 await assert.rejects(db.exec(rehearsalSchema),/empty rehearsal database/);
 const ledger=new PGlite();t.after(()=>ledger.close());await ledger.exec(rehearsalSchema);
 for(const patch of [{marker:''},{apartment:'rubin'},{providerId:133683},{adults:3},{arrival:'2026-11-09'},
  {start:+now+1},{end:+now},{end:+now+600001},{quoteId:randomUUID()}])
  await assert.rejects(rehearseOnce(ledger,{...plan,...patch},quote,now));
 const pair=await Promise.allSettled([1,2].map(()=>rehearseOnce(ledger,plan,quote,now)));
 assert.deepEqual(pair.map(p=>p.status).sort(),['fulfilled','rejected']);
 assert.equal(pair.find(p=>p.value).value.writeEnabled,false);
 const copy=new PGlite({loadDataDir:await ledger.dumpDataDir()});t.after(()=>copy.close());
 await assert.rejects(rehearseOnce(copy,{...plan,marker:randomUUID()},quote,now),/test_slot_unavailable/);
 let calls=0;
 const adapter=new SmoobuProvider({BOOKING_ENABLE_LIVE_WRITE:'SAPHIR-09-14-NOV-2026',SMOOBU_WEBSITE_CHANNEL_ID:'159139'},()=>calls++);
 await assert.rejects(adapter.create({}),/historical_pilot_closed/);
 await assert.rejects(adapter.call('POST','/api/reservations',{}),/invalid_provider_target/);
 assert.equal(calls,0);
});
test('7.14-A adapter binds the requested unit and rejects unrelated availability as calendar proof',async()=>{
 let foreign=false;
 const adapter=new SmoobuProvider({SMOOBU_CUSTOMER_ID:'1',SMOOBU_PRICE_UNIT:'major',
  SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async(url,init)=>{
  assert.equal(url.pathname,'/booking/checkApartmentAvailability');
  assert.deepEqual(JSON.parse(init.body).apartments,[133683]);
  const id=foreign?133655:133683;
  return Response.json({availableApartments:[id],prices:{[id]:{price:123,currency:'EUR'}},errorMessages:[]});
 });
 const s={...trip('rubin'),providerId:133683,guests:2};
 assert.equal((await adapter.availability(s)).baseCents,12300);
 foreign=true;
 await assert.rejects(adapter.availability(s),/wrong_offer_apartment/);
});
