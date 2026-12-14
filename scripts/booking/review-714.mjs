// Offline proposal only. No provider, database, network, CLI or dispatch adapter.
// Deliberately incompatible with the automated runApprovedPilot proof.
import {createHash,verify} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {checkInApproval} from '../../server/booking/operator-pilot.mjs';
import {validatePlan} from '../../server/booking/pilot-plan.mjs';
import {matchesIdentity,reservationPayload,priceSnapshot} from '../../server/booking/domain.mjs';
import {comparePrices} from '../../server/booking/price-readback.mjs';
import {addDays} from '../../src/lib/booking-window.mjs';

function check(ok,reason){if(!ok)throw Error(reason);}
const digest=data=>createHash('sha256').update(data).digest('hex');
const hex=s=>typeof s==='string' && /^[a-f0-9]{64}$/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const purpose='AQUAMARIN-714-PERSONAL-REVIEW-V1';
const fields=['templateAndChannel','guestMailboxAndLink','hostMailboxAndEvents',
 'teamScope','devicesAndEvents','noCopiesOrForwarding','noGuestCancellation',
 'noUpdatesOrOtherMessages','noDelayedJobs','noOtherIntegrationsTriggered',
 'noInvoices','noPayments','noCheckInActionOrReporting','noChangesKnown'];

// Values must come from the operator. Never pre-tick fields or infer answers from V3.
export function blankReview(){
 return Object.fromEntries(fields.map(k=>[k,null]));
}
function scopeOf(c){
 const {plan,quote,guest,account,templateId,channelId,hostMailbox,teamMailbox,push,testMailbox,portals}=c;
 check(typeof account==='string'&&/^[1-9]\d*$/.test(account)&&positive(templateId)&&positive(channelId),'account_or_channel');
 check(guest.email===testMailbox&&[testMailbox,hostMailbox,teamMailbox].every(x=>typeof x==='string')&&
  new Set([testMailbox,hostMailbox,teamMailbox].map(x=>x.toLowerCase())).size===3,'recipient_scope');
 check(push?.devices?.length===1 && same([...push.events].sort(),['cancellation','new-booking']),'device_scope');
 check(Array.isArray(portals)&&portals.includes('smoobu')&&portals.includes('public')&&portals.length>=3&&
  portals.every(p=>typeof p==='string'&&p.trim()===p&&p.length)&&new Set(portals).size===portals.length,'portal_scope');
 // Omit evidence to avoid circular hashing. The final evidence is the signed review digest.
 const {evidence,...binding}=checkInApproval(plan,quote,guest,account,undefined,templateId,channelId,hostMailbox,push,teamMailbox);
 const payload=reservationPayload({quote,guest,pilot_marker:plan.marker});
 const s=quote.selection,p=quote.price;
 check(s.adults16===2&&same(s.categories,['regular','regular'])&&!s.discountCode&&
  same(s.extras,{linen:2,towels:2,dogs:0,cot:0,chair:0})&&addDays(s.arrival,7)===s.departure,'trip_scope');
 check(p.currency==='EUR'&&same(p,priceSnapshot(s,p.baseCents,new Date(quote.createdAt),p))&&
  comparePrices(payload,payload)==='complete','quote_structure');
 return {binding,portals:[...portals].sort(),submissionChannel:payload.channelId};
}

export function reviewDocument(context,record,now=Date.now()){
 const {plan,quote}=context;
 const {phase,reviewedAt,expiresAt,notesDigest,answers,reservationId}=record;
 check(phase==='before-create'||phase==='before-cancellation','phase');
 check(positive(now)&&positive(reviewedAt)&&positive(expiresAt)&&reviewedAt<=now&&now<expiresAt&&
  expiresAt-reviewedAt<=600000&&hex(notesDigest),'review_expired_or_missing');
 check(same(answers,Object.fromEntries(fields.map(k=>[k,true]))),'personal_check_incomplete');
 if(phase==='before-create'){
  validatePlan(plan,quote,new Date(now));
  check(reservationId===undefined&&reviewedAt>=plan.start&&reviewedAt>=Date.parse(quote.createdAt)&&
   expiresAt<=plan.end&&expiresAt<=Date.parse(quote.expiresAt),'outside_create_window');
 }else{
  // Original offer may have expired. Recheck original binding at original start only.
  validatePlan(plan,quote,new Date(plan.start));
  check(positive(reservationId)&&reservationId===context.confirmedReservationId&&
   hex(context.creationEvidence)&&positive(context.confirmedAt)&&context.confirmedAt>=plan.start&&reviewedAt>=context.confirmedAt,'wrong_cancellation');
 }
 return {purpose,phase,reviewedAt,expiresAt,creationEvidence:phase==='before-cancellation'?context.creationEvidence:null,reservationId:reservationId??null,
  notesDigest,answers:Object.fromEntries(fields.map(k=>[k,answers[k]])),scope:scopeOf(context)};
}

// The Mac signs only these purpose-separated bytes after a human review.
// No signing key is accepted here. Public key must come from the private pilot DB.
export function reviewBytes(document){
 check(document?.purpose===purpose,'wrong_purpose');
 return Buffer.from(JSON.stringify(document));
}
export function verifyIsolation({context,record,signature,pinnedKey,notes,phase,expectedEvidence},now=Date.now()){
 check(record.phase===phase&&Buffer.isBuffer(notes)&&notes.length>0&&digest(notes)===record.notesDigest,'wrong_record');
 const doc=reviewDocument(context,record,now);
 const bytes=reviewBytes(doc);
 check(pinnedKey?.type==='public'&&pinnedKey.asymmetricKeyType==='ed25519'&&
  typeof signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(signature)&&
  verify(null,bytes,pinnedKey,Buffer.from(signature,'base64')),'bad_review_signature');
 const evidence=digest(bytes);
 check(expectedEvidence===evidence,'evidence_changed');
 return {kind:'personal-attestation',automatedSettingsCheck:false,writeEnabled:false,
  evidence,signatureCheckedAt:now,operatorCheckedAt:doc.reviewedAt,validUntil:doc.expiresAt,phase};
}

// Input from the actual reservation detail, never a comparison against the outbound body.
export function reviewReadback(raw,booking,channelId){
 check(positive(booking.reservation_id)&&booking.pilot_marker&&booking.create_attempts===1&&
  raw?.type==='reservation'&&matchesIdentity(raw,booking,channelId),'reservation_identity');
 check(!raw.cancelled&&!raw.canceled&&[undefined,'confirmed','booked'].includes(raw.status),'unexpected_status');
 check(raw['price-paid']==='No'&&raw['prepayment-paid']==='No'&&
  [raw.priceStatus,raw.prepaymentStatus].every(x=>x===undefined||x===0),'payment_not_verified');
 check(comparePrices(raw,reservationPayload(booking))==='complete','price_not_verified');
 return 'identity_prices_and_open_status_match';
}

// Each observation covers the previous night, seven stay nights and the departure night.
// A new third-party booking is an exception to investigate, never a request to clear dates.
export function reviewCalendars(context,observations){
 const {plan,portals}=context;
 scopeOf(context);
 check(Array.isArray(observations)&&observations.length===portals.length*3,'missing_observations');
 const dates=Array.from({length:9},(_,i)=>addDays(plan.arrival,i-1));
 for(const portal of portals){
  let last=0,baseline;
  for(const phase of ['before','reserved','cancelled']){
   const matches=observations.filter(o=>o.portal===portal&&o.phase===phase);
   check(matches.length===1,'missing_or_duplicate_phase');
   const [o]=matches;
   check(o.marker===plan.marker&&o.apartment===plan.apartment&&o.synced===true&&
    positive(o.at)&&o.at>last&&o.at<=Date.now()&&same(Object.keys(o.nights).sort(),dates)&&
    dates.every(day=>['free','occupied'].includes(o.nights[day])),'calendar_incomplete');
   last=o.at;
   if(phase==='before')baseline=o.nights;
   check(dates.every((day,i)=>o.nights[day]===(i===0||i===8?baseline[day]:
    phase==='reserved'?'occupied':'free')),'calendar_difference');
  }
 }
 return 'recorded_observations_match';
}

// Two separate invocations with newly read evidence, never automatic approval.
// The caller supplies a dedicated read-only availability reader, not the live publisher.
export async function previewOnce(loadReview,readOffer){
 const first=await loadReview();
 const proof=verifyIsolation({...first,phase:'before-create'});
 const original=structuredClone(first.context),key=first.pinnedKey;
 const {plan,quote}=original;
 const offer=await readOffer(structuredClone(quote.selection));
 const received=Date.now();
 check(offer?.status==='available'&&offer.currency==='EUR','offer_unavailable');
 const price=priceSnapshot(quote.selection,offer.baseCents,new Date(received),offer);
 check(same({...price,calculatedAt:null},{...quote.price,calculatedAt:null}),'new_offer_required');
 const second=await loadReview();
 const checked=verifyIsolation({...second,phase:'before-create'});
 const end=Date.now();
 check(checked.evidence===proof.evidence&&key.equals(second.pinnedKey)&&
  end<checked.validUntil&&end>=received&&end-received<10000&&end>=proof.signatureCheckedAt,'review_changed_or_stale');
 return {purpose:'AQUAMARIN-714-PREVIEW-ONLY',writeEnabled:false,
  evidence:proof.evidence,plan:structuredClone(plan),price,review:checked,
  technical:['signature','scope','time','offer-comparison'],
  personal:Object.keys(blankReview()),portals:[...original.portals]};
}
