import {createHash} from 'node:crypto';
import {requireThat} from './domain.mjs';

// jsonb changes object key order. Preserve array order and the legacy request hash.
const canonical=value=>JSON.stringify(value,(_,v)=>v && typeof v==='object' && !Array.isArray(v)
 ? Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
export const quoteDigest=q=>createHash('sha256').update(canonical(q)).digest('hex');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function approvalDocument(plan,quote,guest,account,evidence){
 return {purpose:'AQUAMARIN-714-ONE',plan,account,evidence,quoteDigest:quoteDigest(quote),
  requestDigest:digest({quoteId:quote.id,guest,accepted:true})};
}
// Separate signed purpose. Never infer mailbox ownership from a guest form.
export const mailPurpose='AQUAMARIN-714-ONE-CHECKIN-AND-HOST-V3';
function recipientDigest(plan,role,address){
 requireThat(typeof address==='string' && address.length<=254 &&
  /^[A-Za-z0-9_+-]+(?:[.][A-Za-z0-9_+-]+)*@[A-Za-z0-9-]+(?:[.][A-Za-z0-9-]+)+$/.test(address),
  'invalid_confirmation_policy',403);
 return digest([plan.marker,role,address]);
}
export function hostPolicy(plan,address){
 return {event:'new-booking',delivery:'account-email',count:1,
  recipientDigest:recipientDigest(plan,'host',address)};
}
export function internalPolicy(plan,address,push){
 const cancellation={event:'cancellation',delivery:'account-email',maxCount:1,
  recipientDigest:recipientDigest(plan,'host',address)};
 if(push===undefined)return {cancellation,push:'disabled'};
 const {devices,events}=push??{};
 const valid=(list,check)=>Array.isArray(list)&&list.length>0&&new Set(list).size===list.length&&[...list].every(check);
 requireThat(valid(devices,d=>typeof d==='string'&&/^[a-f0-9]{64}$/.test(d))&&
  valid(events,e=>e==='new-booking'||e==='cancellation'),'invalid_push_policy',403);
 return {cancellation,push:{control:'iris-only-verified',events:[...events].sort(),
  devicesDigest:digest([plan.marker,[...devices].sort()]),maxPerDevicePerEvent:1}};
}
// One existing internal team subscription only. Never add a guest recipient.
export function teamPolicy(plan,teamMailbox){
 if(teamMailbox===undefined)return 'disabled';
 return {recipientDigest:recipientDigest(plan,'saphir-team',teamMailbox),
  apartment:'saphir',delivery:'existing-team-notification',event:'new-booking',maxCount:1};
}
export function confirmationPolicy(plan,address,templateId,channelId){
 requireThat(plan.adults===2 && Number.isSafeInteger(templateId)&&templateId>0&&Number.isSafeInteger(channelId)&&channelId>0,
  'invalid_confirmation_policy',403);
 return {templateId,channelId,source:'Website',event:'booking',delivery:'immediate',
  content:'confirmation-with-check-in-link',recipientDigest:recipientDigest(plan,'guest',address),count:1};
}
export function checkInApproval(plan,quote,guest,account,evidence,templateId,channelId,hostMailbox,push,teamMailbox){
 return {...approvalDocument(plan,quote,guest,account,evidence),purpose:mailPurpose,
  team:teamPolicy(plan,teamMailbox),
  internal:internalPolicy(plan,hostMailbox,push),
  hostNotification:hostPolicy(plan,hostMailbox),
  confirmation:confirmationPolicy(plan,guest.email,templateId,channelId)};
}
