import {SimulationProvider} from './provider.mjs';
import {protectedApartment} from '../../src/data/booking-policy.mjs';
import {directSelection,directGuest} from './direct.mjs';
import {arrivalStatus} from '../../src/lib/booking-window.mjs';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {assignedUnit,BookingError,SCOPE,DIRECT_RULE_VERSION,RULE_VERSION,requireThat,validateSelection,validateGuest,newQuote,priceSnapshot,matchesReservation} from './domain.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
// Only an internal pre-admission result. Never infer non-delivery from an HTTP status or error.
export const NO_DISPATCH_CAPACITY=Symbol('no_dispatch_capacity');
export class BookingService {
 constructor({store,provider,env={},clock=()=>new Date()}){this.store=store;this.provider=provider;this.env=env;this.clock=clock;}
 requireRegular(day){
  requireThat(arrivalStatus(day,this.clock())==='regular','personal_request_required',409);
 }
 get simulateRubin(){
  return this.provider.constructor===SimulationProvider && this.provider.mode==='simulation' && this.provider.simulateRubin;
 }
 async checkedAvailability(selection,lane='booking'){
  const apt=assignedUnit(selection);
  const a=await this.provider.availability(selection,lane);
  requireThat(a && (a.id===undefined || a.id===apt.id) &&
   (a.providerId===undefined || a.providerId===apt.providerId),'wrong_offer_apartment',502);
  return a;
 }
 async offer(input,owner=null){
  const selection=input?.apartment ? directSelection(input,this.clock(),this.simulateRubin) : validateSelection(input);
  if(!selection.apartment)requireThat(this.clock()<new Date(SCOPE.arrival+'T00:00:00+01:00'),'test_period_passed',409);
  this.requireRegular(selection.arrival);
  const a=await this.checkedAvailability(selection,'search');requireThat(a?.status==='available'&&a.currency==='EUR','not_available',409);
  this.requireRegular(selection.arrival);
  return this.store.saveQuote(newQuote(selection,a.baseCents,this.clock(),a),owner);
 }
 async writable(){
  if(this.provider.mode==='simulation')return;
  requireThat(this.env.BOOKING_ENABLE_LIVE_WRITE==='SAPHIR-09-14-NOV-2026','live_write_disabled',403);
  const p=await this.store.preflight();
  const age=p?this.clock()-new Date(p.checked_at):Infinity;
  requireThat(age>=0&&age<10*60000,'live_preflight_required',403);
  throw new BookingError('historical_pilot_closed',403);
 }
 async authorize(quote){
  requireThat(!quote.selection.apartment||this.provider.mode==='simulation','direct_live_write_disabled',403);
  await this.writable();
 }
 async dispatch(b){return this.provider.create(b);}
 async submit(input){
  requireThat(input&&Object.keys(input).every(k=>['quoteId','key','guest','accepted'].includes(k))&&input.accepted===true&&uuid(input.quoteId)&&uuid(input.key),'invalid_submission');
  const quote=await this.store.quote(input.quoteId);
  requireThat(quote,'quote_not_found',404);
  const apt=assignedUnit(quote.selection);
  requireThat(apt===protectedApartment || (this.simulateRubin && apt.id==='rubin'),'invalid_apartment');
  const guest=quote.selection.apartment ? directGuest(input.guest,quote.selection,this.clock()) : validateGuest(input.guest);
  const hash=createHash('sha256').update(JSON.stringify({quoteId:input.quoteId,guest,accepted:true})).digest('hex');
  // Retrieval of an existing attempt remains possible after the write gate closes.
  const prior=await this.store.existing(input.quoteId,input.key);
  if(prior.length){requireThat(prior.length===1&&prior[0].request_hash===hash,'idempotency_conflict',409);return this.public(await this.store.get(prior[0].id));}
  // A separate operator process can impose a stricter, signed single-use gate.
  await this.authorize(quote,hash);
  let claim;
  try{claim=await this.store.claim({quoteId:input.quoteId,key:input.key,hash,guest,now:this.clock(),expectedQuote:quote});}
  catch(e){if(e.code==='23505')throw new BookingError('idempotency_conflict',409);throw e;}
  if(!claim.fresh)return this.public(await this.store.get(claim.id));
  const b=await this.store.get(claim.id);
  try{
   if(!b.quote.selection.apartment)requireThat(this.clock()<new Date(SCOPE.arrival+'T00:00:00+01:00'),'test_period_passed',409);
   this.requireRegular(b.quote.selection.arrival);
   requireThat(b.quote.price.ruleVersion===(b.quote.selection.apartment?DIRECT_RULE_VERSION:RULE_VERSION),'price_changed',409);
   const a=await this.checkedAvailability(b.quote.selection);requireThat(a?.status==='available','not_available',409);
   const recomputed=priceSnapshot(b.quote.selection,a.baseCents,this.clock(),a);
   if(a.currency!=='EUR'||!isDeepStrictEqual({...recomputed,calculatedAt:null},{...b.quote.price,calculatedAt:null})){
    await this.store.transition(b.id,['checking'],'price_changed','new_offer_required',null,{release:true});
    return this.public(await this.store.get(b.id));
   }
   requireThat(Date.parse(b.quote.expiresAt)>this.clock().getTime(),'quote_expired',409);
   await this.writable();
  }catch(e){
   await this.store.transition(b.id,['checking'],'rejected',e.code||'precheck_failed',null,{release:true});
   return this.public(await this.store.get(b.id));
  }
  // Commit this before the network call. A restart NEVER re-sends this operation.
  if(!await this.store.transition(b.id,['checking'],'submitting',null,null,{attempt:true}))return this.public(await this.store.get(b.id));
  const expired=Date.parse(b.quote.expiresAt)<=this.clock().getTime();
  if(expired||arrivalStatus(b.quote.selection.arrival,this.clock())!=='regular'){
   await this.store.transition(b.id,['submitting'],'rejected',expired?'quote_expired':'personal_request_required',null,{release:true,cancelDispatch:true});
   return this.public(await this.store.get(b.id));
  }
  let id;
  try{id=await this.dispatch(b);}
  catch{
   await this.store.transition(b.id,['submitting'],'uncertain','create_result_unknown');
   // All errors are conservative, including provider 4xx: the slot remains held.
   return this.public(await this.store.get(b.id));
  }
  if(id===NO_DISPATCH_CAPACITY){
   await this.store.transition(b.id,['submitting'],'rejected','budget_not_dispatched',null,{release:true,cancelDispatch:true});
   return this.public(await this.store.get(b.id));
  }
  try{
   requireThat(Number.isSafeInteger(id)&&id>0,'invalid_create_response',502);
   await this.store.transition(b.id,['submitting','uncertain'],'uncertain','verification_pending',id);
  }catch(e){
   if(!['23505','invalid_create_response'].includes(e.code))throw e;
   await this.store.transition(b.id,['submitting','uncertain'],'review','reservation_id_conflict');
   return this.public(await this.store.get(b.id));
  }
  return this.reconcile(b.id);
 }
 public(b){requireThat(b,'booking_not_found',404);return {id:b.id,reference:'B-'+b.booking_no,state:b.state,reason:b.reason,reservationId:b.reservation_id,quote:b.quote,mode:this.provider.mode,attempts:b.create_attempts};}
 async status(id){requireThat(uuid(id),'invalid_id');return this.public(await this.store.get(id));}
 async recheckReview(id){
  requireThat(!this.env.BOOKING_ENABLE_LIVE_WRITE,'disable_writes_before_review',403);
  requireThat(uuid(id),'invalid_id');
  const b=await this.store.get(id);requireThat(b,'booking_not_found',404);
  requireThat(b.state==='review'&&b.reason==='reservation_mismatch'&&Number.isSafeInteger(b.reservation_id)&&b.reservation_id>0&&b.create_attempts===1,'review_not_eligible',409);
  return this.reconcile(id,{review:true});
 }
 async reconcile(id,{review=false}={}){
  requireThat(uuid(id),'invalid_id');let b=await this.store.get(id);requireThat(b,'booking_not_found',404);
  if(review){
   requireThat(!this.env.BOOKING_ENABLE_LIVE_WRITE&&b.state==='review'&&b.reason==='reservation_mismatch'&&b.reservation_id>0&&b.create_attempts===1,'review_not_eligible',409);
  }else if(['confirmed','rejected','price_changed','review','cancelled','cancel_review'].includes(b.state))return this.public(b);
  const from=review?['review']:['uncertain','submitting'];
  if(b.state==='checking'){
   if(this.clock()-new Date(b.updated_at)>30000)await this.store.transition(id,['checking'],'rejected','interrupted_before_dispatch',null,{release:true});
   return this.public(await this.store.get(id));
  }
  try{
   const matches=b.reservation_id?[await this.provider.read(b.reservation_id)]:await this.provider.find(b);
   if(matches.length>1){await this.store.transition(id,from,'review','multiple_reservations');}
   else if(matches.length===1){
    // A known ID has already been read; list results require a detail read.
    const raw=b.reservation_id?matches[0]:await this.provider.read(Number(matches[0].id));
    if(Number(matches[0]?.id)!==Number(raw?.id)||!matchesReservation(raw,b,this.provider.reservationChannelId))await this.store.transition(id,from,'review','reservation_mismatch',b.reservation_id);
    else{
     const a=await this.checkedAvailability(b.quote.selection);
     if(a.status==='unavailable')await this.store.transition(id,from,'confirmed',null,Number(raw.id));
     else await this.store.transition(id,from,review?'review':'uncertain',review?'reservation_mismatch':'calendar_not_verified',Number(raw.id));
    }
   }else if(b.state==='uncertain'||this.clock()-new Date(b.updated_at)>30000){
    await this.store.transition(id,['uncertain','submitting'],'uncertain','no_match_yet');
   }
  }catch{await this.store.transition(id,['uncertain'],'uncertain','verification_unavailable');}
  return this.public(await this.store.get(id));
 }
}
