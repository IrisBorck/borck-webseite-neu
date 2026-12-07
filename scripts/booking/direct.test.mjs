import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {migration} from '../../server/booking/runtime.mjs';
import {PostgresStore} from '../../server/booking/store.mjs';
import {SimulationProvider,SmoobuProvider} from '../../server/booking/provider.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {manage} from '../../server/booking/management.mjs';
import {directGuest,termsVersion} from '../../server/booking/direct.mjs';
import {createBookingServer} from '../../server/booking/http.mjs';
const date=new Date('2026-12-02T12:00Z');
const selection={apartment:'saphir',arrival:'2026-12-04',departure:'2026-12-12',adults16:2,children3to15:1,infants2:1,extras:{dogs:2,linen:2,towels:1,cot:1,chair:0},categories:['regular','regular']};
function guest(){
 const lead={firstName:'Test',lastName:'Simulation',street:'Testweg',postalCode:'00000',city:'Testort',country:'Deutschland',email:randomUUID()+'@example.invalid',phone:'00000000'};
 return {lead,travellers:['1980-12-01','1990-01-01','2016-01-01','2025-01-01'].map(birthDate=>({firstName:lead.firstName,lastName:lead.lastName,birthDate})),dogNames:['',''],payment:'transfer',wishes:'',guestCard:'digital',digitalConsent:true,termsVersion};
}
async function fixture(t){
 const db=new PGlite(),store=new PostgresStore(db),provider=new SimulationProvider();
 await db.exec(await migration());t.after(()=>db.close());
 const service=new BookingService({store,provider,clock:()=>date,env:{BOOKING_ADMIN_USER:'verwaltung',BOOKING_ADMIN_PASSWORD:randomUUID(),BOOKING_DIRECT_USER:'test',BOOKING_DIRECT_PASSWORD:randomUUID()}});
 return {service,store,provider,db};
}
test('7.2 migration preserves historical pilot locks and data, repeated migration',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec(await readFile(new URL('../../server/booking/migrations/001.sql',import.meta.url),'utf8'));
 const id=randomUUID(),q=randomUUID();
 await db.query("INSERT INTO aq_quotes VALUES($1,$2,now(),now())",[q,{selection}]);
 await db.query("INSERT INTO aq_bookings(id,quote_id,idempotency_key,request_hash,guest,state) VALUES($1,$2,$3,'hash','{}','review')",[id,q,randomUUID()]);
 await db.query("INSERT INTO aq_pilot_slots VALUES('historical',$1)",[id]);
 await db.exec(await migration());await db.exec(await migration());
 assert.equal((await db.query('SELECT count(*)::int AS n FROM aq_stay_nights')).rows[0].n,8);
 assert.equal((await db.query('SELECT id FROM aq_bookings')).rows[0].id,id);
});
test('7.2 server validates travel, birth dates, consent, prices and overlap; administration persists actual receipts',async t=>{
 const {service,store,provider,db}=await fixture(t);
 const quote=await service.offer(selection);
 assert.equal(quote.price.lines.at(-1).cents,5040);
 const updated=await service.offer({...selection,adults16:3,infants2:0,categories:['regular','regular','regular']});
 assert.equal(updated.price.lines.at(-1).cents,7560);
 const discount=await service.offer({...selection,categories:['regular','companion-exempt']});
 assert.equal(discount.price.lines.at(-1).cents,2520);assert(!JSON.stringify(discount).includes('companion-exempt'));
 for(const patch of [{totalCents:1},{discountCode:'synthetic'},{adults16:4},{categories:[]},{arrival:'2026-12-02'}])await assert.rejects(service.offer({...selection,...patch}));
 const body={quoteId:quote.id,key:randomUUID(),guest:guest(),accepted:true};
 await assert.rejects(service.submit({...body,guest:{...body.guest,digitalConsent:false}}),/consent/);
 await assert.rejects(service.submit({...body,quoteId:updated.id}),/party_changed/);
 const overlapping=await service.offer({...selection,arrival:'2026-12-11',departure:'2026-12-15'});
 const confirmed=await service.submit(body);assert.equal(confirmed.state,'confirmed');
 assert.equal((await service.submit(body)).id,confirmed.id);
 await assert.rejects(service.submit({...body,quoteId:overlapping.id,key:randomUUID()}),/pilot_already_used/);
 const adjacent=await service.offer({...selection,arrival:'2026-12-12',departure:'2026-12-14'});
 assert.equal(adjacent.price.lines.find(l=>l.key==='shortStay').cents,8500);
 const another=await service.submit({...body,quoteId:adjacent.id,key:randomUUID()});assert.equal(another.state,'confirmed');assert.equal(provider.calls,2);
 const id=confirmed.id;
 const detail=()=>manage(store,'detail',{id});
 const b=await detail();assert.equal(b.travellers.length,4);assert(b.card.consented_at);assert(b.guest.termsAcceptedAt);
 assert.notEqual(b.guestId,(await manage(store,'detail',{id:another.id})).guestId);
 const payment={id,key:randomUUID(),cents:5000,date:'2026-12-02',reason:'Synthetische Überweisung'};
 await manage(store,'payment',payment);await manage(store,'payment',payment);
 await assert.rejects(manage(store,'payment',{...payment,cents:10000}),/payment_conflict/);
 await assert.rejects(manage(store,'payment',{...payment,key:randomUUID(),cents:quote.price.totalCents}),/out_of_range/);
 await manage(store,'payment',{...payment,key:randomUUID(),cents:quote.price.totalCents-5000});
 const change={id,revision:0,invoice:'TEST',invoiceDone:true,cardsDone:true,informationSent:false,note:'synthetisch'};
 await manage(store,'work',change);await assert.rejects(manage(store,'work',change),/edit_conflict/);
 assert.equal((await detail()).receipts.length,2);assert.equal((await detail()).work.note,change.note);
 assert.equal((await manage(store,'search',{filter:'payment',search:id})).length,0);
 assert.equal((await manage(store,'search',{filter:'confirmed',from:selection.arrival,until:selection.departure,search:'Simulation'})).length,2);
 const live=new SmoobuProvider({BOOKING_ENABLE_LIVE_WRITE:'SAPHIR-09-14-NOV-2026'},()=>assert.fail('external write'));
 await assert.rejects(live.create(await store.get(id)),/direct_live_write_disabled/);
 assert.equal((await db.query('SELECT count(*)::int AS n FROM aq_guest_cards')).rows[0].n,2);
});
test('7.2 applicant and administrator require independent credentials and sessions; offer ownership',async t=>{
 const {service}=await fixture(t),cfg={user:'pilot',password:randomUUID(),origin:'http://127.0.0.1'};
 const server=await createBookingServer({service,config:cfg});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 cfg.origin+=':'+server.address().port;
 const call=(path,role='DIRECT',cookie='',data)=>fetch(cfg.origin+'/pilot/'+path,{method:data?'POST':'GET',headers:{
 Authorization:'Basic '+Buffer.from(service.env['BOOKING_'+role+'_USER']+':'+service.env['BOOKING_'+role+'_PASSWORD']).toString('base64'),
 Cookie:cookie,Origin:cfg.origin,'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:data?JSON.stringify(data):undefined});
 assert.equal((await call('manage/')).status,401);
 const header=await call('manage/','ADMIN');assert.equal(header.status,200);
 const adm=header.headers.get('set-cookie').split(';')[0];
 assert.equal((await call('manage/search','ADMIN','',{filter:'all'})).status,403);
 assert.equal((await call('manage/search','ADMIN',adm,{filter:'all'})).status,200);
 // Sessions can be tested without requiring a built page in database-only CI.
 const {createHash}=await import('node:crypto');const token=randomUUID();
 await service.store.db.query("INSERT INTO aq_guest_sessions VALUES($1,now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex')]);
 const response=await call('direct/quotes','DIRECT','aq_guest='+token,selection);
 assert.equal(response.status,200);const q=await response.json();
 assert.equal((await call('direct/status','DIRECT','',{quoteId:q.id,key:randomUUID()})).status,403);
 assert.equal((await call('direct/status','DIRECT','aq_guest='+token,{quoteId:randomUUID(),key:randomUUID()})).status,404);
 assert.equal((await call('manage/detail','DIRECT','aq_guest='+token,{id:q.id})).status,401);
});

test('Offer uses actual Smoobu coupon once, carries provider lines and declines inactive codes',async t=>{
 const {service,provider,store}=await fixture(t);
 const {reservationPayload}=await import('../../server/booking/domain.mjs');
 let active=true;
 const adapter=new SmoobuProvider({SMOOBU_CUSTOMER_ID:'1',SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic',SMOOBU_PRICE_UNIT:'major'},async(url,init)=>{
  assert.equal(new URL(url).pathname,'/booking/checkApartmentAvailability');
  assert.equal(JSON.parse(init.body).discountCode,'TEST');
  const elements=[{type:'basePrice',amount:875,currencyCode:'EUR'}];
  if(active)elements.push({type:'coupon',amount:-87.5,currencyCode:'EUR'});
  return Response.json({availableApartments:[133655],prices:{133655:{price:active?787.5:875,currency:'€',priceElements:elements}},errorMessages:[]});
 });
 provider.availability=async s=>provider.records.size?{status:'unavailable'}:adapter.availability(s);
 const q=await service.offer({...selection,discountCode:'TEST'});
 assert.equal(q.price.baseCents,78750);
 const {priceSnapshot}=await import('../../server/booking/domain.mjs');
 const free=priceSnapshot(q.selection,0,new Date(q.createdAt),{discountCents:87500});
 assert.equal(free.lines[0].cents+free.lines[1].cents,0);
 assert.equal(q.price.lines[0].cents,87500);assert.equal(q.price.lines[1].cents,-8750);
 const body={quoteId:q.id,key:randomUUID(),guest:guest(),accepted:true};
 active=false;assert.equal((await service.submit(body)).state,'rejected');assert.equal(provider.calls,0);
 await assert.rejects(service.offer({...selection,discountCode:'TEST'}),/discount_not_applicable/);
 active=true;const next=await service.offer({...selection,discountCode:'TEST'});
 const result=await service.submit({...body,quoteId:next.id,key:randomUUID()});
 assert.equal(result.state,'confirmed');const b=await store.get(result.id),p=reservationPayload(b);
 assert.equal(p.couponCode,'TEST');assert.equal(p.priceElements.reduce((s,e)=>s+Math.round(e.amount*100),0),next.price.totalCents);
 assert.equal(p.price,next.price.totalCents/100);assert.equal(p.email,b.guest.email);
 assert.equal((await provider.read(result.reservationId)).email,b.guest.email);
 const {csv}=await manage(store,'customer-export',{id:b.id});
 assert.match(csv,/"00000"/);assert(!csv.includes('1980'));await assert.rejects(manage(store,'customer-export',{id:b.id}),/customer_already/);
});

test('sevdesk fields and AVS ages, escaping, dates, guests and digital choice',async()=>{
 const {contactHeader,customerCsv}=await import('../../server/booking/exports.mjs');
 const {avsXml,ageCategory}=await import('../../server/booking/ui/avs.js');
 const {JSDOM}=await import('jsdom');
 const g=guest().lead;const csv=customerCsv({...g,lastName:'Ä;"Test"'});
 assert.equal(contactHeader.split(';').length,37);assert(csv.includes('"Ä;""Test"""'));assert(csv.endsWith('\r\n'));
 assert.throws(()=>customerCsv({...g,firstName:'  =1+1'}));
 const arrival='2026-12-14';
 for(const [birth,cat] of [['2020-12-15','11'],['2020-12-14','18'],['2010-12-14','20'],['2008-12-14','2']])assert.equal(ageCategory(birth,arrival),cat);
 const a={hotelid:'TEST',name:'A&B',vorname:'Test',kategorie:'2',anreise:arrival,abreise:'2026-12-21',gebdatum:'1980-01-01',land:'Deutschland',digit_gastkart:'false'};
 const xml=avsXml([a,{...a,kategorie:'11'}]),doc=new JSDOM(xml,{contentType:'text/xml'}).window.document;
 assert.equal(doc.querySelector('meldescheine > meldeschein > name').textContent,'A&B');assert.equal(doc.querySelector('begleitperson > kategorie').textContent,'11');
 assert.equal(doc.querySelector('staatsang').textContent,'');assert(!xml.includes('meldescheinnummer'));
});

test('restart after lost simulated create reply reconciles without second write',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const {runtime}=await import('../../server/booking/runtime.mjs');
 const dir=await mkdtemp(join(tmpdir(),'aq-direct-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const env={BOOKING_SIMULATION_DIRECTORY:dir};let r=await runtime(env);
 let id;
 try{
  const service=new BookingService({...r,env,clock:()=>date}),quote=await service.offer(selection);
  r.provider.fault='after_create';const b=await service.submit({accepted:true,key:randomUUID(),quoteId:quote.id,guest:guest()});
  assert.equal(b.state,'uncertain');id=b.id;
 }finally{await r.close();}
 r=await runtime(env);try{
  const service=new BookingService({...r,env,clock:()=>date});
  assert.equal((await service.reconcile(id)).state,'confirmed');assert.equal(r.provider.calls,1);
 }finally{await r.close();}
});

test('7.3 preserves a confirmed guest booking when upgrading the 7.2 database twice',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 for(const version of ['001','002','003']){
  await db.exec(await readFile(new URL('../../server/booking/migrations/'+version+'.sql',import.meta.url),'utf8'));
 }
 const store=new PostgresStore(db),provider=new SimulationProvider();
 const service=new BookingService({store,provider,clock:()=>date,env:{}});
 const quote=await service.offer(selection);
 const key=randomUUID();
 const booking=await service.submit({key,quoteId:quote.id,accepted:true,guest:guest()});
 assert.equal(booking.state,'confirmed');
 await db.exec(await migration());
 const upgraded=await store.byKey(key);
 assert.equal(upgraded.id,booking.id);
 assert.deepEqual(upgraded.quote.price,quote.price);
 assert.match(String(upgraded.booking_no),/^[1-9]\d*$/);
 await db.exec(await migration());
 assert.equal((await store.byKey(key)).booking_no,upgraded.booking_no);
 assert.equal(provider.calls,1);
});

test('Postleitzahl beim Abschluss nach dem angegebenen Land prüfen',()=>{
 const s={...selection,totalPeople:4},g=guest();
 for(const [country,postalCode,valid] of [['Deutschland','1234',false],[' DE ','01A23',false],['Germany','01234',true],['Österreich','0123',true],['Kanada','A1B 2C3',true],['NL','1234 AB',true],['England','SW1A 1AA',true]]){
  Object.assign(g.lead,{country,postalCode});
  if(valid)assert.equal(directGuest(g,s,date).postalCode,postalCode);
  else assert.throws(()=>directGuest(g,s,date));
 }
});
