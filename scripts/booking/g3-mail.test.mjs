import test from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {randomUUID,randomBytes} from 'node:crypto';
import {testBank} from './g4-fixtures.mjs';
import {appendBank} from '../../server/booking/bank.mjs';
import {PDFDocument} from 'pdf-lib';
import {guestConfirmationHtml} from '../../server/booking/confirmation.mjs';
import {guestMailContent,germanCheckIn,registerGuestMail,deliverGuestMail,verifyGuestDelivery} from '../../server/booking/guest-mail.mjs';
import {GuestService,GuestSimulationProvider} from '../../server/booking/guest-service.mjs';
import {guestMigration} from '../../server/booking/guest-runtime.mjs';
import {PostgresStore} from '../../server/booking/store.mjs';
import {apartmentBooking} from '../../src/data/booking-policy.mjs';
import {sampleRow} from './g3-sample.mjs';
import {trip,submit} from './fixtures-714.mjs';

const apartments=Object.keys(apartmentBooking);
const sql=await guestMigration();
const when=new Date('2026-12-23T12:00Z');
const fakeLink='https://login.smoobu.com/de/online-check-in/check-in/'+'a'.repeat(40);
function placeholders(id,apt,href=fakeLink){
 return {placeholders:[{key:'bookingID',value:id},{key:'apartmentID',value:apt},
  {key:'onlineCheckInLink',value:fakeLink.replace(/a{40}$/,'b'.repeat(40))},
  {key:'onlineCheckInLinkDE',value:'<a href="'+href+'" target="_blank">'+href+'</a>'}]};
}
async function fixture(t){
 const db=new PGlite(),store=new PostgresStore(db);
 t.after(()=>db.close());
 await db.exec(sql);await db.exec(sql);
 const provider=new GuestSimulationProvider();
 const service=new GuestService({store,provider,apartments,clock:()=>when});
 const owner=randomUUID();
 await db.query("INSERT INTO aq_guest_sessions(token_hash,expires_at) VALUES($1,now()+interval '1 hour')",[owner]);
 async function create(apartment,{register=true,mode='link',fault=null}={}){
  provider.fault=fault;
  const quote=await service.offer(trip(apartment),owner);
  if(register)await registerGuestMail(db,quote.id,{sample:true,mode});
  const data=submit(quote);data.guest.lead.phone='+49 0000 00000';
  const booking=await service.submit(data);
  return {...booking,bookingId:booking.id,store,mode,sample:true};
 }
 return {db,store,provider,service,create};
}

test('7.14-G.3 · Alle sieben Wohnungen, bestätigte Daten, PDF und escaped Namen',async()=>{
 for(const id of apartments){
  const row=sampleRow(id),unit=apartmentBooking[id];
  row.first_name='Kim & <Muster>';
  const content=await guestMailContent(row);
  const html=await guestConfirmationHtml(row,{sample:true});
  for(const body of [content.html,html]){
   assert.match(body,/Kim &amp; &lt;Muster&gt;/);
   assert.ok(body.includes('Apartment '+unit.name)&&body.includes(unit.floor));
   assert.match(body,/Muster/);assert.match(body,/562,60/);assert.match(body,/512,60/);
   assert.doesNotMatch(body,/smoobu\.com|<script|<iframe|\/pilot\//i);
  }
  assert.match(html,/B-714-druck\.pdf/);
  assert.match(content.text,/Hundepauschale für zwei Hunde/);
  assert.equal(content.attachments.length,1);
  const pdf=await PDFDocument.load(content.attachments[0].content);
  assert.ok(pdf.getTitle().includes(unit.name));assert.equal(pdf.getPageCount(),1);
 }
 const invalid=sampleRow();invalid.quote.selection.providerId=123;
 await assert.rejects(guestMailContent(invalid),/invalid_apartment/);
});

test('7.14-G.3 · Nur der eindeutig zugeordnete deutsche Platzhalter darf in die Mail',async()=>{
 const raw=placeholders(17,18);
 assert.equal(germanCheckIn(raw,17,18),fakeLink);
 assert.equal(germanCheckIn(raw,18,18),null);
 assert.equal(germanCheckIn(raw,17,19),null);
 for(const bad of ['','javascript:void(0)',fakeLink+'?next=1',fakeLink+'#test',fakeLink.replace('/de/','/en/'),
   fakeLink.replace('smoobu.com','smoobu.com.invalid'),fakeLink+'\n',fakeLink+'<b>']){
  assert.equal(germanCheckIn(placeholders(17,18,bad),17,18),null);
 }
 const copy=structuredClone(raw);
 copy.placeholders.at(-1).value=fakeLink;
 assert.equal(germanCheckIn(copy,17,18),fakeLink);
 copy.placeholders.pop();
 assert.equal(germanCheckIn(copy,17,18),null);
 raw.placeholders.push(raw.placeholders.at(-1));
 assert.equal(germanCheckIn(raw,17,18),null);
 const row=sampleRow();
 await assert.rejects(guestMailContent(row,{sample:false}),/check_in_unavailable/);
 await assert.rejects(guestMailContent(row,{sample:false,link:fakeLink}),/invalid_holder/);
 const m=await guestMailContent(row,{sample:false,link:fakeLink,bank:testBank()});
 assert.match(m.text,/Verwendungszweck · B-714/);
 assert.doesNotMatch(m.text,/BIC/);
 assert.doesNotMatch(await guestConfirmationHtml(row,{sample:false}),/IBAN|Musterkonto/);
 assert.ok(m.text.includes(fakeLink)&&m.html.includes('href="'+fakeLink+'"'));
 assert.equal(m.attachments[0].content.includes(fakeLink),false);
 const other=await guestMailContent(row,{sample:false,mode:'separate',bank:testBank()});
 assert.match(other.text,/gesondert über Smoobu/);assert.doesNotMatch(other.text,/login\.smoobu/);
});

test('7.14-G.3 · Bestätigung und Auftrag sind atomar. Wiederholung, parallele Abholung, Antwortverlust',async t=>{
 const {db,provider,create,service}=await fixture(t);
 const count=async()=>Number((await db.query('SELECT count(*) AS n FROM aq_guest_mail')).rows[0].n);
 const noMail=await create('saphir',{register:false});
 assert.equal(noMail.state,'confirmed');assert.equal(await count(),0);
 const b=await create('rubin',{fault:'after_create'});
 assert.equal(b.state,'uncertain');assert.equal(await count(),0);
 provider.fault=null;
 assert.equal((await service.reconcile(b.id)).state,'confirmed');
 assert.equal((await service.reconcile(b.id)).state,'confirmed');assert.equal(await count(),1);
 await assert.rejects(registerGuestMail(db,b.quote.id,{sample:false,mode:'link'}),/bank_key_required/);
 const sent=[];
 const send=async mail=>{sent.push(mail);return {accepted:true};};
 assert.equal(await deliverGuestMail({...b,send,sample:false}),'blocked');
 assert.equal(await deliverGuestMail({...b,send,sample:false,approved:true}),'blocked');
 assert.equal(await deliverGuestMail({...b,send,mode:'separate'}),'blocked');
 assert.equal(sent.length,0);
 await Promise.all([1,2,3].map(()=>deliverGuestMail({...b,send})));
 assert.equal(await deliverGuestMail({...b,send}),'accepted');
 assert.equal(sent.length,1);assert.equal(sent[0].idempotencyKey,'aquamarin-confirmation-'+b.id);
 assert.equal(sent[0].to,(await b.store.get(b.id)).guest.email);
 const c=await create('opal');
 let calls=0;
 const fail=async()=>{calls++;throw Error('response lost');};
 assert.equal(await deliverGuestMail({...c,send:fail}),'uncertain');
 assert.equal(await deliverGuestMail({...c,send:fail}),'uncertain');
 assert.equal(calls,1);assert.equal(provider.calls,3);
 const restored=new PGlite({loadDataDir:await db.dumpDataDir()});
 try{
  const store=new PostgresStore(restored);
  assert.equal(await deliverGuestMail({...c,store,send:fail}),'uncertain');
  assert.equal(await deliverGuestMail({...b,store,send}),'accepted');
  assert.equal(sent.length,1);assert.equal(calls,1);
 }finally{await restored.close();}
 const confirmed=await c.store.get(c.id);
 assert.equal(confirmed.state,'confirmed');
 const from='sample@example.invalid',to=confirmed.guest.email;
 const review=lookup=>verifyGuestDelivery({store:c.store,bookingId:c.id,from,lookup});
 const proof=messageId=>({messageId,from,to,accepted:true});
 let wrongLookup=false;
 assert.equal(await verifyGuestDelivery({...c,from:'sample@other.invalid',lookup:async()=>{wrongLookup=true;}}),'blocked');
 assert.equal(wrongLookup,false);
 for(const fn of [async()=>[],async id=>[proof(id),proof(id)],async id=>[{...proof(id),to:'wrong@example.invalid'}],
    async id=>[proof(id+'.altered')],async()=>{throw Error('unavailable');}])assert.equal(await review(fn),'uncertain');
 assert.equal(await review(async id=>[proof(id)]),'accepted');
 assert.equal(await deliverGuestMail({...c,send:fail}),'accepted');
 assert.equal(calls,1);
 const d=await create('topas');
 await db.query("UPDATE aq_guest_mail SET state='dispatching',attempts=1 WHERE booking_id=$1",[d.id]);
 assert.equal(await deliverGuestMail({...d,send}),'dispatching');
 const e=await create('bernstein');
 await db.query("UPDATE aq_bookings SET state='review',reason='multiple_reservations' WHERE id=$1",[e.id]);
 assert.equal(await deliverGuestMail({...e,send}),'blocked');
 const f=await create('smaragd');
 await db.query('DELETE FROM aq_stay_nights WHERE booking_id=$1',[f.id]);
 assert.equal(await deliverGuestMail({...f,send}),'blocked');
 assert.equal(sent.length,1);
});

test('7.14-G.3 · Strikte Platzhalterbindung mit künstlichen Antworten, kein Ersatzversand',async t=>{
 const {db,create}=await fixture(t);
 // Explicit isolated DB fixture for exercising the delivery gate, no live provider or credentials.
 const bankEnv={AQUAMARIN_BANK_KEY:randomBytes(32).toString('base64')};
 await appendBank(db,bankEnv,testBank());
 async function fakeDelivery(id,mode='link'){
  const b=await create(id,{mode});
  await db.query("UPDATE aq_quotes SET document=jsonb_set(document,'{selection,guestMode}','\"live\"') WHERE id=$1",[b.quote.id]);
  await db.query('UPDATE aq_guest_mail_quotes SET sample=false WHERE quote_id=$1',[b.quote.id]);
  await db.query('INSERT INTO aq_guest_bank_bindings VALUES ($1,1)',[b.quote.id]);
  return {...b,sample:false,approved:true,bankEnv};
 }
 const mails=[];
 const send=async mail=>{mails.push(mail);return {accepted:true};};
 send.from='sender@example.invalid';
 const b=await fakeDelivery('rubin');
 let reads=0;
 const missing=async()=>{reads++;throw Error('partial');};
 assert.equal(await deliverGuestMail({...b,send,placeholders:missing}),'awaiting_link');
 assert.equal(await deliverGuestMail({...b,send,placeholders:missing}),'awaiting_link');
 assert.equal(reads,1);
 for(let i=0;i<3;i++){
  await db.query("UPDATE aq_guest_mail SET updated_at=now()-interval '16 seconds' WHERE booking_id=$1",[b.id]);
  assert.equal(await deliverGuestMail({...b,send,placeholders:missing}),'awaiting_link');
 }
 assert.equal(reads,3);assert.equal(mails.length,0);
 const c=await fakeDelivery('topas');
 const lateConflict=async n=>{
  await db.query("UPDATE aq_bookings SET state='review',reason='multiple_reservations' WHERE id=$1",[c.id]);
  return placeholders(n,c.quote.selection.providerId);
 };
 assert.equal(await deliverGuestMail({...c,send,placeholders:lateConflict}),'blocked');
 assert.equal(mails.length,0);
 const d=await fakeDelivery('opal','separate');
 await appendBank(db,bankEnv,testBank(2),1);
 await assert.rejects(db.query('UPDATE aq_guest_bank_bindings SET bank_version=2 WHERE quote_id=$1',[d.quote.id]),/immutable_guest/);
 assert.equal(await deliverGuestMail({...d,bankEnv:{},send}),'blocked');assert.equal(mails.length,0);
 assert.equal(await deliverGuestMail({...d,send,placeholders:missing}),'accepted');
 assert.match(mails[0].text,/Musterkonto 1/);assert.doesNotMatch(mails[0].text,/Musterkonto 2/);
 assert.match(mails[0].text,/gesondert über Smoobu/);assert.equal(reads,3);
 const e=await fakeDelivery('tuerkis');
 assert.equal(await deliverGuestMail({...e,send,placeholders:async n=>placeholders(n,e.quote.selection.providerId)}),'accepted');
 assert.ok(mails[1].html.includes(fakeLink));assert.equal(mails.length,2);
 assert.equal(JSON.stringify((await db.query('SELECT * FROM aq_guest_mail')).rows).includes(fakeLink),false);
});

test('7.14-G.4 · sofortige Gesamtzahlung, optionale BIC, eindeutiger Zweck und Trennung der Muster',async()=>{
 const {paymentPlan}=await import('../../src/lib/payment-plan.mjs');
 const row=sampleRow(),bank={...testBank(),holder:'Muster & Beispiel',bic:'TESTDE00'};
 const {price,selection}=row.quote;
 price.payments=paymentPlan(price.totalCents,selection.arrival,new Date('2027-03-01T10:00Z'));
 const content=await guestMailContent(row,{sample:false,mode:'separate',bank});
 assert.match(content.text,/Gesamtzahlung bis 01.03.2027 · 562,60/);
 assert.doesNotMatch(content.text,/Anzahlung|Restzahlung/);
 assert.match(content.html,/Muster &amp; Beispiel/);
 assert.ok(content.text.includes('BIC · '+bank.bic));
 assert.ok(content.text.includes('Verwendungszweck · B-'+row.booking_no));
 assert.ok(content.text.replaceAll(' ','').includes(bank.iban));
 const preview=await guestMailContent(row,{sample:true,bank});
 assert.ok(!preview.text.replaceAll(' ','').includes(bank.iban));
 assert.ok(!preview.html.includes(bank.bic));
 await assert.rejects(guestMailContent(row,{sample:false,mode:'separate',bank:{...bank,iban:'DE00'}}),{code:'invalid_iban'});
});
