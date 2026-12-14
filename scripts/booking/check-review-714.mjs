import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,randomUUID,createHash} from 'node:crypto';
import {trip,submit} from './fixtures-714.mjs';
import {directGuest,directSelection} from '../../server/booking/direct.mjs';
import {newQuote,reservationPayload} from '../../server/booking/domain.mjs';
import {addDays,bookingWindow} from '../../src/lib/booking-window.mjs';
import {previewOnce,blankReview,reviewDocument,reviewBytes,verifyIsolation,reviewReadback,reviewCalendars} from './review-714.mjs';

const now=Date.now()-1500,day=new Date(now),arrival=addDays(bookingWindow(day).today,85);
const s=trip();
Object.assign(s,{arrival,departure:addDays(arrival,7)});
s.extras.linen=s.extras.towels=2;
const selection=directSelection(s,day);
const quote=newQuote(selection,70000,day,{priceElements:[{type:'basePrice',amount:700,currencyCode:'EUR'}]});
const guest=directGuest(submit(quote).guest,selection,day);
const plan={marker:randomUUID(),quoteId:quote.id,apartment:'saphir',providerId:selection.providerId,
 arrival,departure:s.departure,adults:2,start:now,end:now+300000};
const context={plan,quote,guest,account:'123',channelId:471,templateId:17,testMailbox:guest.email,
 teamMailbox:'team@example.invalid',hostMailbox:'host@example.invalid',portals:['smoobu','public','sample'],
 push:{devices:['e'.repeat(64)],events:['new-booking','cancellation']}};
const hash=b=>createHash('sha256').update(b).digest('hex');
const notes=Buffer.from('synthetic review only');
const answers=blankReview();
assert(Object.values(answers).every(v=>v===null));
const phase='before-create',record={phase,reviewedAt:now,expiresAt:plan.end,notesDigest:hash(notes),answers};
assert.throws(()=>reviewDocument(context,record,now),/personal_check/);
for(const k of Object.keys(answers))answers[k]=true;
const {privateKey,publicKey:pinnedKey}=generateKeyPairSync('ed25519');
function signed(context,record,t){
 const bytes=reviewBytes(reviewDocument(context,record,t));
 return {context,record,phase:record.phase,signature:sign(null,bytes,privateKey).toString('base64'),
  pinnedKey,notes,expectedEvidence:hash(bytes)};
}
const proof=signed(context,record,now);
assert.equal(verifyIsolation(proof,now).automatedSettingsCheck,false);
assert.equal(verifyIsolation(proof,now+1).writeEnabled,false);
assert.throws(()=>verifyIsolation(proof,plan.end));
assert.throws(()=>verifyIsolation(proof,now-1));
for(const change of [{signature:''},{expectedEvidence:'b'.repeat(64)},{notes:Buffer.from('changed')},
 {phase:'before-cancellation'},{pinnedKey:generateKeyPairSync('ed25519').publicKey}]){
 assert.throws(()=>verifyIsolation({...proof,...change},now));
}
for(const k of Object.keys(answers)){
 assert.throws(()=>verifyIsolation({...proof,record:{...record,answers:{...answers,[k]:false}}},now));
}
for(const change of [{account:'124'},{templateId:18},{channelId:23},{hostMailbox:guest.email},
 {teamMailbox:'different@example.invalid'},{plan:{...plan,marker:randomUUID()}},
 {push:{...context.push,devices:['a'.repeat(64)]}},{guest:{...guest,firstName:'Changed'}},
 {quote:{...quote,price:{...quote.price,totalCents:1}}}]){
 assert.throws(()=>verifyIsolation({...proof,context:{...context,...change}},now));
}
const later=now+800000;
const cancel=signed({...context,creationEvidence:proof.expectedEvidence,confirmedReservationId:45,confirmedAt:now+20000},
 {...record,phase:'before-cancellation',reservationId:45,reviewedAt:later,expiresAt:later+50000},later);
assert.equal(verifyIsolation(cancel,later).phase,'before-cancellation');
assert.throws(()=>verifyIsolation({...cancel,phase},later));
assert.throws(()=>verifyIsolation({...cancel,context:{...cancel.context,confirmedReservationId:46}},later));
console.log('OK: signature, operator claims, bindings, expiry, separate cancellation review');

const booking={id:randomUUID(),reservation_id:45,pilot_marker:plan.marker,create_attempts:1,guest,quote};
const payload=reservationPayload(booking);
const raw={id:45,type:'reservation',channel:{id:471},apartment:{id:selection.providerId},arrival,departure:s.departure,
 adults:2,children:0,'is-blocked-booking':false,notice:payload.notice,email:guest.email,price:payload.price,
 prepayment:payload.prepayment,priceElements:payload.priceElements,'price-paid':'No','prepayment-paid':'No'};
assert.equal(reviewReadback(raw,booking,471),'identity_prices_and_open_status_match');
for(const change of [{price:raw.price+0.01},{prepayment:0},{priceElements:undefined},{id:46},
 {notice:''},{'price-paid':'Yes'},{'prepayment-paid':undefined},{channel:{id:70}},{type:'cancellation'}]){
 assert.throws(()=>reviewReadback({...raw,...change},booking,471));
}
console.log('OK: readback, open payments, identity, channel and cent differences');
const observations=context.portals.flatMap(portal=>['before','reserved','cancelled'].map((phase,i)=>({
 portal,phase,marker:plan.marker,apartment:'saphir',at:now+100*i,synced:true,
 nights:Object.fromEntries(Array.from({length:9},(_,j)=>[addDays(arrival,j-1),j===0||i===1&&j<8?'occupied':'free']))
})));
assert.equal(reviewCalendars(context,observations),'recorded_observations_match');
assert.throws(()=>reviewCalendars(context,observations.slice(1)));
for(const mutate of [o=>o[0].synced=false,o=>o[1].nights[s.departure]='occupied',
 o=>o[2].nights[arrival]='occupied',o=>o[2].at=now,o=>o[3].marker=randomUUID()]){
 const copy=structuredClone(observations);mutate(copy);assert.throws(()=>reviewCalendars(context,copy));
}
console.log('OK: calendar sequences, departure and neighbouring nights, conflicts');
const offer={status:'available',currency:'EUR',baseCents:quote.price.baseCents,priceElements:quote.price.priceElements};
let calls=0;
const preview=await previewOnce(()=>{calls++;return proof;},()=>offer);
assert.equal(calls,2);
assert.equal(preview.writeEnabled,false);
assert.equal(preview.purpose,'AQUAMARIN-714-PREVIEW-ONLY');
await assert.rejects(previewOnce(()=>proof,()=>({...offer,status:'unknown'})),/offer_unavailable/);
await assert.rejects(previewOnce(()=>proof,()=>({...offer,baseCents:70001})),/new_offer_required/);
calls=0;
await assert.rejects(previewOnce(()=>++calls===1?proof:{...proof,notes:Buffer.from('changed')},()=>offer),/wrong_record/);
console.log('OK: two reads, changed evidence, offer and unavailable dates, no release');
