import test from 'node:test';
import assert from 'node:assert/strict';
import {runtime,migration} from '../../server/booking/runtime.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {manage} from '../../server/booking/management.mjs';
import {verifyCancellation} from '../../server/booking/cancellation.mjs';
import {statistics} from '../../server/statistics/service.mjs';
import {comparePrices} from '../../server/booking/price-readback.mjs';
import {reservationPayload} from '../../server/booking/domain.mjs';
import {trip,submit} from './fixtures-714.mjs';

async function fixture(t){
 const local=await runtime({});
 t.after(()=>local.close());
 const service=new BookingService({...local,clock:()=>new Date('2026-12-14T10:00Z')});
 const {db,store,provider}=local;
 const book=async selection=>service.submit(submit(await service.offer(selection)));
 const b=await book({...trip(),discountCode:'TEST-10',extras:{...trip().extras,linen:2}});
 const raw=provider.records.get(b.reservationId);
 const check=()=>verifyCancellation(local,b.id,b.reservationId);
 const locks=async()=>(await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[b.id])).rows.length;
 return {db,store,service,provider,b,raw,check,locks,book};
}
test('7.14-B cancellation is read-only, scoped, terminal and excluded from confirmed totals',async t=>{
 const {db,store,service,provider,b,raw,check,locks,book}=await fixture(t);
 const stats=statistics(db,'test');
 const total=async()=>(await stats.report({preset:'today'})).bookings;
 assert.equal((await total()).count,'1');
 const other=await book({...trip(),arrival:'2027-03-15',departure:'2027-03-22'});
 await assert.rejects(verifyCancellation(service,b.id,other.reservationId),/wrong_reservation/);
 assert.equal(await locks(),7);
 raw.type='cancellation';
 assert.equal(await check(),'cancelled');
 assert.equal(await check(),'cancelled');
 assert.equal(await locks(),0);
 assert.equal((await service.reconcile(b.id)).state,'cancelled');
 assert.equal((await manage(store,'search',{filter:'cancelled'}))[0].id,b.id);
 assert.deepEqual((await stats.report({preset:'today'})).reversals,{cancelled:1,pending:0});
 assert.equal((await manage(store,'tasks',{})).invoice,1);
 assert.deepEqual(await total(),{count:'1',cents:String(other.quote.price.totalCents)});
 await assert.rejects(manage(store,'customer-export',{id:b.id}),/not_confirmed/);
 await assert.rejects(manage(store,'work',{id:b.id}),/booking_closed/);
 await db.exec(await migration());
 assert.equal(await locks(),0);
 assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[other.id])).rows.length,7);
 assert.equal((await book(trip())).state,'confirmed');
 assert.equal(provider.calls,3);
});
test('7.14-B unclear cancellation, changed identity or damaged locks never free remaining nights',async t=>{
 const {provider,raw,check,locks,db,b,store}=await fixture(t);
 provider.fault='read';
 assert.equal(await check(),'cancel_review');
 provider.fault=null;
 for(const patch of [{type:'reservation'},{id:1},{channel:{id:5}},{apartment:{id:133683}},
  {arrival:'2027-03-07'},{email:'other@example.invalid'},{notice:''},{status:'confirmed'},{cancelled:false}]){
  provider.read=async()=>({...raw,type:'cancellation',...patch});
  assert.equal(await check(),'cancel_review');
  assert.equal(await locks(),7);
 }
 provider.read=async()=>({...raw,type:'cancellation'});
 await db.query("UPDATE aq_stay_nights SET apartment='rubin' WHERE booking_id=$1 AND night='2027-03-08'",[b.id]);
 assert.equal(await check(),'cancel_review');
 assert.equal((await store.get(b.id)).reason,'night_lock_mismatch');
 assert.equal(await locks(),7);
});
test('7.14-B equal totals cannot disguise swapped extras, discounts, tax or conflicting currencies',async t=>{
 const {raw,store,b}=await fixture(t);
 const payload=reservationPayload(await store.get(b.id));
 assert.equal(comparePrices(raw,payload),'complete');
 assert.equal(comparePrices({...raw,priceElements:[...raw.priceElements].reverse()},payload),'complete');
 for(const patch of [{price:1},{prepayment:1},{currency:'USD'},{price:null},{prepayment:0.001}])
  assert.equal(comparePrices({...raw,...patch},payload),'total_mismatch');
 for(const change of [{name:'Andere Leistung'},{amount:1},{currencyCode:'USD'},{quantity:3},{priceIncludedInId:42},{type:'unknown'}]){
  const copy=structuredClone(raw);
  Object.assign(copy.priceElements.find(e=>e.type==='addon'),change);
  assert.notEqual(comparePrices(copy,payload),'complete');
 }
 const copy=structuredClone(raw);
 copy.priceElements[0].amount++;
 copy.priceElements[1].amount--;
 assert.equal(comparePrices(copy,payload),'elements_mismatch');
 assert.equal(comparePrices({...raw,priceElements:undefined},payload),'elements_unverified');
 const rows=[['basePrice',400],['longStayDiscount',-40],['coupon',-10],['addon',85,'Kurzreisezuschlag'],['addon',28,'Kurabgabe']]
  .map(([type,amount,name])=>({type,name,amount,currencyCode:'EUR'}));
 const four={price:463,prepayment:50,priceElements:rows};
 assert.equal(comparePrices(four,four),'complete');
 assert.equal(comparePrices({...four,priceElements:rows.slice(0,-1)},four),'elements_mismatch');
});
test('7.14-B upgrade of a populated 004 schema and recovery without changing original records',async t=>{
 const {PGlite}=await import('@electric-sql/pglite');
 const {readFile}=await import('node:fs/promises');
 const db=new PGlite();t.after(()=>db.close());
 for(const v of ['001','002','003','004'])
  await db.exec(await readFile(new URL('../../server/booking/migrations/'+v+'.sql',import.meta.url),'utf8'));
 const id=crypto.randomUUID(),q=crypto.randomUUID();
 await db.query("INSERT INTO aq_quotes(id,document,expires_at) VALUES($1,$2,now())",[q,{selection:trip()}]);
 await db.query("INSERT INTO aq_bookings(id,quote_id,idempotency_key,request_hash,guest,state,reservation_id,create_attempts) VALUES($1,$2,$3,'test','{}','confirmed',714,1)",[id,q,crypto.randomUUID()]);
 await db.query("INSERT INTO aq_stay_nights VALUES('saphir','2027-03-08',$1)",[id]);
 const backup=await db.dumpDataDir();
 const restore=new PGlite({loadDataDir:backup});t.after(()=>restore.close());
 await db.exec(await migration());await db.exec(await migration());
 const sql=`SELECT to_jsonb(b)-'pilot_marker' AS booking,q.document,n.night::text FROM aq_bookings b
  JOIN aq_quotes q ON q.id=b.quote_id JOIN aq_stay_nights n ON n.booking_id=b.id`;
 assert.deepEqual((await db.query(sql)).rows,(await restore.query(sql)).rows);
 assert.equal((await restore.query('SELECT max(version) AS v FROM aq_booking_schema')).rows[0].v,4);
 assert.equal((await db.query('SELECT max(version) AS v FROM aq_booking_schema')).rows[0].v,5);
});
