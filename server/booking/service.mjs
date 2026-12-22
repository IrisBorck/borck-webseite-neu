import {openPayment} from './price-readback.mjs';
import {SimulationProvider,markedStay} from './provider.mjs';
import {protectedApartment} from '../../src/data/booking-policy.mjs';
import {directSelection,directGuest} from './direct.mjs';
import {arrivalStatus} from '../../src/lib/booking-window.mjs';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {assignedUnit,BookingError,SCOPE,GUEST_RULE_VERSION,priceRule,requireThat,validateSelection,validateGuest,newQuote,priceSnapshot,matchesReservation,activeReservation,positiveId} from './domain.mjs';
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
// Only an internal pre-admission result. Never infer non-delivery from an HTTP status or error.
export const NO_DISPATCH_CAPACITY=Symbol('no_dispatch_capacity');
export class BookingService {
 #dispatchClaims=new WeakSet();
 takeDispatchClaim(booking){
  requireThat(this.#dispatchClaims.delete(booking),'dispatch_not_claimed',403);
 }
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
 selectionForOffer(input){
  return input?.apartment ? directSelection(input,this.clock(),this.simulateRubin) : validateSelection(input);
 }
 checkQuote(quote){
  const apt=assignedUnit(quote.selection);
  requireThat(!quote.selection.guestMode&&(apt===protectedApartment || (this.simulateRubin && apt.id==='rubin')),'invalid_apartment');
 }
 async offer(input,owner=null){
  const selection=this.selectionForOffer(input);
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
  this.checkQuote(quote);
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
  const checkStarted=this.clock().getTime();
  try{
   if(!b.quote.selection.apartment)requireThat(this.clock()<new Date(SCOPE.arrival+'T00:00:00+01:00'),'test_period_passed',409);
   this.requireRegular(b.quote.selection.arrival);
   requireThat(b.quote.price.ruleVersion===priceRule(b.quote.selection),'price_changed',409);
   const a=await this.checkedAvailability(b.quote.selection);requireThat(a?.status==='available','not_available',409);
   const recomputed=priceSnapshot(b.quote.selection,a.baseCents,this.clock(),a);
   if(a.currency!=='EUR'||!isDeepStrictEqual({...recomputed,calculatedAt:null},{...b.quote.price,calculatedAt:null})){
    await this.store.transition(b.id,['checking'],'price_changed','new_offer_required',null,{release:true});
    return this.public(await this.store.get(b.id));
   }
   requireThat(Date.parse(b.quote.expiresAt)>this.clock().getTime(),'quote_expired',409);
   await this.writable(b.quote);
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
  this.#dispatchClaims.add(b);
  try{id=await this.dispatch(b,checkStarted);}
  catch{
   await this.store.transition(b.id,['submitting'],'uncertain','create_result_unknown');
   // All errors are conservative, including provider 4xx: the slot remains held.
   return this.public(await this.store.get(b.id));
  }finally{this.#dispatchClaims.delete(b);}
  if(id===NO_DISPATCH_CAPACITY){
   await this.store.transition(b.id,['submitting'],'rejected','budget_not_dispatched',null,{release:true,cancelDispatch:true});
   return this.public(await this.store.get(b.id));
  }
  // A successful HTTP response can still lack the number. Preserve the dispatch
  // and its local holds, exactly as with a lost response. Invalid IDs stay locked.
  if(id==null){
   await this.store.transition(b.id,['submitting'],'uncertain','create_result_unknown');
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
 // Only the operator command can propose a number. It is never an assignment.
 async recheckReview(id,hint){
  requireThat(!this.env.BOOKING_ENABLE_LIVE_WRITE,'disable_writes_before_review',403);
  requireThat(uuid(id),'invalid_id');
  const b=await this.store.get(id);requireThat(b,'booking_not_found',404);
  const mismatch=b.state==='review'&&b.reason==='reservation_mismatch';
  const unknown=b.state==='uncertain'&&b.reservation_id===null&&
   ['create_result_unknown','no_match_yet','verification_unavailable','calendar_not_verified'].includes(b.reason);
  requireThat((mismatch||unknown)&&b.create_attempts===1,'review_not_eligible',409);
  if(hint!==undefined){
   requireThat(positiveId(hint),'invalid_reservation');
   requireThat(b.reservation_id===null,'reservation_already_linked',409);
  }
  return this.#verify(b,true,hint===undefined?undefined:Number(hint));
 }
 async reconcile(id){
  requireThat(uuid(id),'invalid_id');
  const b=await this.store.get(id);requireThat(b,'booking_not_found',404);
  if(b.state==='checking'){
   if(this.clock()-new Date(b.updated_at)>30000)await this.store.transition(id,['checking'],'rejected','interrupted_before_dispatch',null,{release:true});
   return this.public(await this.store.get(id));
  }
  if(!['uncertain','submitting'].includes(b.state)||b.create_attempts!==1)return this.public(b);
  // Let the pending dispatch record its response first. A stale attempt may only be read.
  if(b.state==='submitting'&&this.clock()-new Date(b.updated_at)<=30000)return this.public(b);
  return this.#verify(b,false);
 }
 async #verify(b,operator,hint){
  if(!b.quote.selection.guestMode)return this.#verifyOnce(b,operator,hint);
  return this.store.guestCheck(b,()=>this.#verifyOnce(b,operator,hint));
 }
 async #verifyOnce(b,operator,hint){
  const missing=b.reservation_id===null;
  requireThat(missing||positiveId(b.reservation_id),'invalid_reservation');
  const save=async(state,reason,number=null)=>{
   if(operator)requireThat(!this.env.BOOKING_ENABLE_LIVE_WRITE,'disable_writes_before_review',403);
   // No provider call under a database lock. Apply only to the same unchanged attempt.
   const changed=await this.store.transition(b.id,[b.state],state,reason,number,{expected:b});
   if(operator)requireThat(changed,'booking_changed',409);
   return this.public(await this.store.get(b.id));
  };
  // Keep the original review lock. Report the latest inconclusive check to the
  // operator separately, without making the booking eligible for public recovery.
  const pending=reason=>b.state==='review'?{...this.public(b),checkReason:reason}:save('uncertain',reason);
  let result;
  try{
   result=await this.#inspect(b,hint);
  }catch{
   // A transport failure, an invalid page or an exhausted budget proves nothing.
   return pending('verification_unavailable');
  }
  if(result.problem==='no_match_yet'||result.problem==='calendar_not_verified')return pending(result.problem);
  if(result.problem)return save('review',result.problem);
  try{
   return await save('confirmed',null,result.number);
  }catch(error){
   // The number may already belong to a different attempt. No retries or release.
   if(error.code==='23505')return save('review','reservation_id_conflict');
   if(error.code==='night_lock_mismatch')return save('review','night_lock_mismatch');
   throw error;
  }
 }
 async #inspect(b,hint){
  // The persisted marker also governs an operator recheck in another process.
  const guest=Object.hasOwn(b.quote.selection,'guestMode')||b.quote.price.ruleVersion===GUEST_RULE_VERSION;
  if(guest && (b.quote.selection.guestMode!==this.provider.mode||b.quote.price.ruleVersion!==GUEST_RULE_VERSION||b.pilot_marker))
   return {problem:'reservation_mismatch'};
  let number=b.reservation_id;
  if(number===null){
   const rows=await this.provider.find(b,hint);
   requireThat(Array.isArray(rows),'invalid_lookup_response',502);
   if(rows.length>1){
    // A hidden hinted candidate can conflict with a marked row. That blocks
    // this check, but cannot by itself establish two distinct own references.
    const proven=new Set(rows.filter(row=>markedStay(row,b)).map(row=>Number(row.id)));
    requireThat(proven.size>1,'lookup_incomplete',502);
    return {problem:'multiple_reservations'};
   }
   if(!rows.length)return {problem:'no_match_yet'};
   requireThat(positiveId(rows[0]?.id),'invalid_lookup_response',502);
   if(!activeReservation(rows[0]))return {problem:'reservation_mismatch'};
   number=Number(rows[0].id);
   if(hint!==undefined&&hint!==number)return {problem:'reservation_mismatch'};
  }
  const raw=await this.provider.read(number);
  // Bind the reply to the requested number as well as the original identity.
  const requireElements=guest||(b.reservation_id===null&&this.provider.mode!=='simulation');
  if((requireElements&&!openPayment(raw))||
     !matchesReservation(raw,{...b,reservation_id:number},this.provider.reservationChannelId,{requireElements})){
   return {problem:'reservation_mismatch'};
  }
  const calendar=await this.checkedAvailability(b.quote.selection);
  if(calendar.status!=='unavailable')return {problem:'calendar_not_verified'};
  return {number};
 }
}
