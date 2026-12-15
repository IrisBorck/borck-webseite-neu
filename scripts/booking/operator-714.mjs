// Private operator tools only. No command line entry point or provider credentials.
import {createPublicKey,randomUUID,verify} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {requireSharedBudget} from '../../server/provider-budget.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {directGuest} from '../../server/booking/direct.mjs';
import {requireThat} from '../../server/booking/domain.mjs';
import {runPersonalPilot} from '../../server/booking/operator-pilot.mjs';
import {personalPurpose} from '../../server/booking/personal-pilot.mjs';
import {reviewReadback,verifyIsolation,reviewDocument} from './review-714.mjs';

// The policy comes from private operator configuration, never the incoming signatures.
export async function prepareBundle({store,provider,travel,guest,policy,notes}){
 requireThat(!process.env.BOOKING_ENABLE_LIVE_WRITE&&policy.account===provider.env.SMOOBU_CUSTOMER_ID&&
  policy.channelId===provider.reservationChannelId&&travel.apartment==='saphir'&&travel.adults16===2&&
  guest.lead.email===policy.testMailbox,'invalid_operator_scope');
 const quote=await new BookingService({store,provider}).offer(travel);
 const input={quoteId:quote.id,key:randomUUID(),accepted:true,guest};
 directGuest(guest,quote.selection,new Date());
 const plan={marker:randomUUID(),quoteId:quote.id,apartment:'saphir',providerId:quote.selection.providerId,
  arrival:quote.selection.arrival,departure:quote.selection.departure,adults:2,
  start:Date.now(),end:Date.parse(quote.expiresAt)};
 return {plan,quote,input,policy,notes};
}

// Root-controlled directory, readable by the operator. Removing the active file revokes the review.
export function privateReviewReader(dir){
 const safe=async(path,directory=false)=>{
  const stat=await lstat(path);
  requireThat(stat.uid===0&&!(stat.mode&0o027)&&(directory?stat.isDirectory():stat.isFile()),'unsafe_review_source');
 };
 return async()=>{
  await safe(dir,true);
  const read=async name=>{
   const path=join(dir,name);
   await safe(path);
   return readFile(path);
  };
  const [file,notes]=await Promise.all([read('review.json'),read('notes.txt')]);
  const {record,reviewSignature,evidence}=JSON.parse(file);
  const active=(await read('active')).toString('utf8').trim()===evidence;
  return {record,reviewSignature,notes,active,evidence};
 };
}

// The operator passes an independent policy and the reviewed order, never a proof callback.
export async function executeSignedOrder({store,provider,policy,input,order,reviewDir}){
 requireThat(provider.env.SMOOBU_CUSTOMER_ID===policy.account&&provider.reservationChannelId===policy.channelId&&
  !provider.env.BOOKING_ENABLE_LIVE_WRITE,'scope_changed');
 requireSharedBudget(provider.env);
 const {templateId,testMailbox,teamMailbox,hostMailbox,push,portals}=policy;
 return runPersonalPilot({store,provider,templateId,testMailbox,teamMailbox,hostMailbox,push,portals,
  approval:order.approval,signature:order.signature,loadReview:privateReviewReader(reviewDir)},input);
}

// Before MANUAL cancellation only. There is deliberately no cancellation API call.
export async function checkManualReturn({store,provider,policy,input,order,loadReview},id){
 requireThat(!process.env.BOOKING_ENABLE_LIVE_WRITE&&provider.env.SMOOBU_CUSTOMER_ID===policy.account&&
  provider.reservationChannelId===policy.channelId,'scope_changed');
 const b=await store.get(id);
 requireThat(b?.state==='confirmed'&&b.reservation_id>0&&b.idempotency_key===input.key&&
  b.quote_id===input.quoteId&&b.create_attempts===1,'wrong_booking');
 const result=await store.db.query(`SELECT d.approval,d.signature,k.verification_key
  FROM public.aq_714_dispatch d JOIN public.aq_714_key k ON k.singleton=d.singleton
  WHERE d.booking_id=$1 AND d.marker=$2 AND current_database()='aquamarin_saphir_714'
  AND current_user='aq714_operator' AND session_user=current_user`,[id,b.pilot_marker]);
 requireThat(result.rowCount===1,'missing_dispatch');
 const row=result.rows[0],pinnedKey=createPublicKey(row.verification_key);
 const {approval,signature}=order;
 requireThat(approval.purpose===personalPurpose&&same(approval,row.approval)&&signature===row.signature&&
  pinnedKey.asymmetricKeyType==='ed25519'&&verify(null,Buffer.from(JSON.stringify(approval)),pinnedKey,Buffer.from(signature,'base64'))&&
  approval.plan.marker===b.pilot_marker&&approval.requestDigest===b.request_hash,'wrong_original_order');
 const context={...policy,plan:approval.plan,quote:b.quote,guest:directGuest(input.guest,b.quote.selection,new Date()),
  confirmedReservationId:b.reservation_id,confirmedAt:+new Date(b.updated_at),creationEvidence:approval.evidence};
 const detail=await provider.read(b.reservation_id);
 reviewReadback(detail,b,policy.channelId);
 const {active,notes,record,reviewSignature,evidence:expectedEvidence}=await loadReview();
 requireThat(active===true,'review_revoked');
 const document=reviewDocument(context,record);
 const {evidence,requestKeyDigest,reviewExpiresAt,operatorCheckedAt,automatedSettingsCheck,purpose,portals,...binding}=approval;
 const {purpose:oldPurpose,...original}=document.scope.binding;
 requireThat(same(binding,original)&&same(portals,document.scope.portals),'changed_return_scope');
 const proof=verifyIsolation({context,record,signature:reviewSignature,pinnedKey,notes,
  phase:'before-cancellation',expectedEvidence});
 return {proof,manualDecisionRequired:true,writeEnabled:false};
}
