// The only reservations in this suite live in a temporary in-memory test DB.
// No external configuration, guest records, mail transport or network calls.
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runtime} from '../../server/booking/runtime.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {GuestService,GuestSimulationProvider} from '../../server/booking/guest-service.mjs';
import {SmoobuProvider} from '../../server/booking/provider.mjs';
import {termsVersion} from '../../server/booking/direct.mjs';
import {reservationPayload} from '../../server/booking/domain.mjs';
import {accommodationElements} from '../../server/booking/price-readback.mjs';
import {extraLines} from '../../src/data/extras.mjs';
import {trip,submit} from './fixtures-714.mjs';

const inventory={saphir:4,rubin:4,opal:4,tuerkis:4,topas:5,bernstein:2,smaragd:2};
const rooms=Object.keys(inventory);
const clock=()=>new Date('2026-12-23T12:00Z');
const five=id=>({...trip(id),departure:'2027-03-13'});
const line=(q,key)=>q.price.lines.find(l=>l.key===key).cents;
const row=(type,amount)=>({type,amount,currencyCode:'EUR'});
function body(q){
 const b=submit(q),s=q.selection;
 b.guest.lead.phone='+49 0000 00000';
 b.guest.dogNames=Array(s.extras.dogs).fill('');
 const people=[];
 for(const [key,birthDate] of [['adults16','1980-01-01'],['children3to15','2017-01-01'],['infants2','2026-01-01']]){
  for(let n=0;n<s[key];n++)people.push({firstName:people.length?key:'Test',lastName:'Simulation',birthDate});
 }
 b.guest.travellers=people;
 return b;
}
async function fixture(t){
 const local=await runtime({});
 await local.db.exec(await readFile(new URL('../../server/booking/migrations/006.sql',import.meta.url),'utf8'));
 t.after(()=>local.close());
 const provider=new GuestSimulationProvider();
 const options={provider,clock,store:local.store,apartments:rooms};
 return {...local,provider,service:new GuestService(options),options};
}

test('7.14-G · all seven accept their maximum regular party plus infant, reject excess and forged requests',async t=>{
 const {service,db,store,provider}=await fixture(t);
 for(const [id,max] of Object.entries(inventory)){
  const s={...five(id),adults16:1,children3to15:max-1,infants2:1,categories:['regular'],
   extras:{...trip().extras,linen:max,towels:8,dogs:2}};
  for(const patch of [{children3to15:max},{infants2:-1},{categories:['gdb80']},{categories:[]},
    {providerId:133655},{guestMode:'live'},{apartment:['opal']},{apartment:'__proto__'}]){
   await assert.rejects(service.offer({...s,...patch}));
  }
  for(const invalid of [{linen:max+1},{towels:9},{dogs:3},{dogs:-1},{towels:1.5},{cot:2},{chair:'1'}]){
   await assert.rejects(service.offer({...s,extras:{...s.extras,...invalid}}),{code:'invalid_extras'});
  }
  for(const key of ['chair','cot']){
   const extras={...s.extras,[key]:1};
   assert.equal(extraLines(extras).find(l=>l.key===key).cents,500);
   await assert.rejects(service.offer({...s,extras}),{code:'personal_request_required'});
  }
  const q=await service.offer(s);
  assert.equal(q.selection.guests,max);
  assert.equal(q.selection.totalPeople,max+1);
  assert.equal(line(q,'visitorTax'),1680);
  assert.equal(line(q,'towels'),7200);
  assert.equal(line(q,'linen'),1200*max);
  const out=await service.submit(body(q));
  assert.equal(out.state,'confirmed');
  const sent=reservationPayload(await store.get(out.id));
  assert.equal(sent.apartmentId,q.selection.providerId);
  assert.equal(sent.adults,1);
  assert.equal(sent.children,max);
  assert.equal(sent.price,q.price.totalCents/100);
  assert.equal(sent.prepayment,50);
  assert.equal(sent.priceElements.filter(r=>r.name?.startsWith('Kurabgabe')).length,1);
 }
 assert.equal(provider.calls,7);
 const locks=await db.query('SELECT apartment, count(*)::int AS nights FROM aq_stay_nights GROUP BY apartment');
 assert.equal(locks.rows.length,7);
 assert.ok(locks.rows.every(r=>rooms.includes(r.apartment)&&r.nights===5));
});

test('7.14-G · report prices, exact dates, seasons, exemptions, requested quantities and provider surcharges',async t=>{
 const {service,provider}=await fixture(t);
 for(const [id,price] of Object.entries({rubin:460,opal:375,tuerkis:600,topas:450,bernstein:345,smaragd:345})){
  provider.baseCents=price*100;
  const s=five(id);
  for(const [dogs,fee] of [[0,0],[1,4600],[2,6900]]){
   const q=await service.offer({...s,extras:{...s.extras,dogs}});
   assert.equal(line(q,'visitorTax'),3360);
   assert.equal(line(q,'shortStay'),0);
   assert.equal(q.price.totalCents-3360,price*100+fee);
   if(id==='rubin'&&dogs===2)assert.equal(q.price.totalCents,56260);
  }
  for(const towels of [2,5,6,8]){
   const q=await service.offer({...s,extras:{...s.extras,linen:2,towels}});
   assert.equal(line(q,'linen')+line(q,'towels'),2400+900*towels);
  }
  const four=await service.offer({...s,departure:'2027-03-12'});
  assert.equal(line(four,'shortStay'),8500);
  assert.equal(four.price.totalCents,price*100+8500+2800);
 }
 const mixed=await service.offer({...trip('bernstein'),arrival:'2027-03-31',departure:'2027-04-01',categories:['reduced','exempt']});
 assert.equal(line(mixed,'visitorTax'),480);
 const three={...five('topas'),adults16:3,categories:['regular','regular','regular']};
 const previous=provider.availability.bind(provider);
 provider.availability=async s=>provider.overlaps(s)?{status:'unavailable'}:{
  status:'available',baseCents:52500,currency:'EUR',priceElements:[row('additionalGuestFee',75),row('basePrice',450)]};
 const topas=await service.offer(three);
 assert.equal(line(topas,'accommodation'),52500);
 assert.equal(topas.price.totalCents,52500+5040);
 assert.equal((await service.submit(body(topas))).state,'confirmed');
 provider.availability=async s=>{
  provider.baseCents=s.departure==='2027-03-13'?37500:45000;
  return previous(s);
 };
 const opal=five('opal');
 assert.equal((await service.offer(opal)).price.totalCents,40860);
 const changed=await service.offer({...opal,departure:'2027-03-14',extras:{...opal.extras,dogs:2}});
 assert.equal(changed.price.totalCents,45000+6900+3920);
});

test('7.14-G · ambiguous provider breakdown never produces a binding quote or dispatch',async t=>{
 const {service,provider}=await fixture(t);
 const base=row('basePrice',460),addon={...row('addon',69),name:'Hundepauschale'};
 const s=five('rubin');s.extras.dogs=2;
 assert.deepEqual(accommodationElements([row('basePrice',46000)],46000,undefined,'minor'),[{...base,quantity:1}]);
 const offer={status:'available',currency:'EUR',baseCents:46000};
 provider.availability=async()=>offer;
 for(const rows of [undefined,[],[row('basePrice',391),addon],[base,{...addon,amount:0}],
  [row('basePrice',230),row('basePrice',230)],[row('basePrice',459.99)],
  [row('basePrice',500),row('coupon',-40)],[{...base,priceIncludedInId:42}],
  [{...base,currencyCode:'USD'}],[{...base,amount:460.001}],[row('unknown',460)]]){
  offer.priceElements=rows;
  await assert.rejects(service.offer(s),{code:'price_elements_required'});
 }
 offer.priceElements=[base];
 const quote=await service.offer(s);
 offer.priceElements=undefined;
 assert.equal((await service.submit(body(quote))).state,'rejected');
 assert.equal(provider.calls,0);
});

test('7.14-G · closed by default, date cutoff inclusive, distinct guest and pilot sessions, explicit new acceptance',async t=>{
 const {options,service,provider}=await fixture(t);
 const closed=new GuestService({...options,apartments:[]});
 const pilot=new BookingService(options);
 const s=five('saphir');
 await assert.rejects(closed.offer(s),{code:'apartment_disabled'});
 const env={BOOKING_MODE:'live',BOOKING_ENABLE_LIVE_WRITE:'AQUAMARIN-DIRECT',BOOKING_APPROVED_TERMS:termsVersion};
 let hits=0;
 const actual=new GuestService({...options,env,provider:new SmoobuProvider(env,async()=>{hits++;throw Error('forbidden');})});
 await assert.rejects(actual.offer(s));
 assert.equal(hits,0);
 const q=await service.offer(s),input=body(q);
 await assert.rejects(service.dispatch({quote:q},service.clock().getTime()),{code:'dispatch_not_claimed'});
 for(const patch of [{phone:''},{phone:'.....'},{email:'guest@example.invalid\r\nBcc: other@example.invalid'},
   {email:'guest@example.invalid,'},{firstName:'Test\n'}]){
  await assert.rejects(service.submit({...input,guest:{...input.guest,lead:{...input.guest.lead,...patch}}}),{code:'invalid_guest'});
 }
 const child=body(q);child.guest.travellers[1].birthDate='2025-01-01';
 await assert.rejects(service.submit(child),{code:'party_changed'});
 await assert.rejects(pilot.submit(input),{code:'invalid_apartment'});
 await assert.rejects(service.submit(body(await pilot.offer(s))),{code:'invalid_guest_quote'});
 await assert.rejects(closed.submit(input),{code:'apartment_disabled'});
 const atCutoff=new GuestService({...options,clock:()=>new Date('2027-03-07T15:00:00Z')});
 const last=await atCutoff.offer(s);
 assert.deepEqual(last.price.payments,[{kind:'full',cents:last.price.totalCents,due:'2027-03-07'}]);
 atCutoff.clock=()=>new Date('2027-03-07T15:00:00.001Z');
 await assert.rejects(atCutoff.offer(s),{code:'personal_request_required'});
 assert.equal((await atCutoff.submit(body(last))).state,'rejected');
 provider.baseCents+=100;
 assert.equal((await service.submit(input)).state,'price_changed');
 const fresh=body(await service.offer(s));
 await assert.rejects(service.submit({...fresh,accepted:false}),{code:'invalid_submission'});
 assert.equal(provider.calls,0);
 assert.equal((await service.submit(fresh)).state,'confirmed');
 assert.equal(provider.calls,1);
});

test('7.14-G · concurrent pairs, delayed acknowledgement, missing id and duplicate matches keep one dispatch',async t=>{
 const {service,provider,store,db,options}=await fixture(t);
 const first=body(await service.offer(five('tuerkis')));
 const batch=await Promise.all([service.submit(first),service.submit(first)]);
 assert.equal(batch[0].id,batch[1].id);
 assert.equal(provider.calls,1);
 const attempts=await Promise.all([service.offer(five('rubin')),service.offer({...five('rubin'),arrival:'2027-03-09'})]);
 const outcomes=await Promise.allSettled(attempts.map(q=>service.submit(body(q))));
 assert.equal(outcomes.filter(r=>r.status==='fulfilled'&&r.value.state==='confirmed').length,1);
 assert.equal(provider.calls,2);
 provider.fault='after_create';
 const lost=await service.submit(body(await service.offer(five('opal'))));
 assert.equal(lost.state,'uncertain');
 assert.equal(lost.reservationId,null);
 const restarted=new GuestService(options);
 assert.equal((await restarted.reconcile(lost.id)).state,'confirmed');
 assert.equal(provider.calls,3);
 provider.fault=null;
 const send=provider.create.bind(provider);
 provider.create=async b=>{await send(b);return undefined;};
 const input=body(await service.offer(five('topas')));
 const missing=await service.submit(input);
 assert.equal(missing.state,'uncertain');
 const [id,record]=[...provider.records].at(-1);
 provider.records.set(id+100,{...record,id:id+100});
 assert.equal((await restarted.reconcile(missing.id)).reason,'multiple_reservations');
 provider.records.delete(id+100);
 const admin=new BookingService({store,clock,provider});
 assert.equal((await admin.reconcile(missing.id)).reason,'multiple_reservations');
 await assert.rejects(admin.recheckReview(missing.id,id),{code:'review_not_eligible'});
 assert.equal((await service.submit(input)).state,'review');
 assert.equal(provider.calls,4);
 assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[missing.id])).rows.length,5);
});

test('7.14-G · known number requires exact contact, all price lines and open payment even on administrative review',async t=>{
 const {service,provider,store,db}=await fixture(t);
 provider.fault='read';
 const s=five('smaragd');
 s.extras.towels=2;
 const input=body(await service.offer(s));
 const booking=await service.submit(input);
 assert.equal(booking.state,'uncertain');
 const id=booking.reservationId;
 assert.ok(id);
 provider.fault=null;
 const raw=provider.records.get(id);
 const changed=structuredClone(raw.priceElements);
 changed[0].amount+=1;
 changed[1].amount-=1;
 const admin=new BookingService({provider,store,clock});
 provider.records.set(id,{...raw,'price-paid':'Yes'});
 assert.equal((await service.reconcile(booking.id)).state,'review');
 for(const patch of [{'prepayment-paid':'Yes'},{priceStatus:1},{'price-paid':undefined},{priceElements:undefined},
  {priceElements:changed},{prepayment:raw.prepayment+1},{price:raw.price+1},{email:''},{firstname:''},
  {lastname:'Other'},{phone:'12345'},{arrival:raw.departure},{children:3},{channel:{id:70}}]){
  provider.records.set(id,{...raw,...patch});
  const result=await admin.recheckReview(booking.id);
  assert.equal(result.state,'review');
  assert.equal(result.reservationId,id);
 }
 await assert.rejects(admin.recheckReview(booking.id,id+1),{code:'reservation_already_linked'});
 assert.equal((await db.query('SELECT FROM aq_stay_nights WHERE booking_id=$1',[booking.id])).rows.length,5);
 provider.records.set(id,raw);
 assert.equal((await admin.recheckReview(booking.id)).state,'confirmed');
 assert.equal(provider.calls,1);
});
