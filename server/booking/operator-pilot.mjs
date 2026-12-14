// Operator-only entry point. Never imported by HTTP, runtime or background jobs.
// A separate database owner pins the approval key once. No production key,
// approval, side-effect verifier or automatic execution is supplied here.
import {createHash,createPublicKey,verify} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {BookingService} from './service.mjs';
import {validatePlan} from './pilot-plan.mjs';
import {requireThat,reservationPayload} from './domain.mjs';
import {comparePrices} from './price-readback.mjs';

export const pilotDatabase='aquamarin_saphir_714';
export const operatorSchema=`
BEGIN;
DO $$ BEGIN
 IF current_database()<>'aquamarin_saphir_714' OR EXISTS(SELECT FROM public.aq_bookings)
 OR to_regclass('public.aq_simulated_provider') IS NOT NULL THEN
  RAISE EXCEPTION 'isolated pilot required';
 END IF;
END $$;
CREATE TABLE public.aq_714_key(singleton boolean PRIMARY KEY CHECK(singleton),verification_key text NOT NULL);
CREATE TABLE public.aq_714_dispatch(singleton boolean PRIMARY KEY CHECK(singleton),
 marker uuid UNIQUE NOT NULL,booking_id uuid UNIQUE NOT NULL REFERENCES public.aq_bookings,
 consumed_at timestamptz NOT NULL DEFAULT clock_timestamp(),approval jsonb NOT NULL,signature text NOT NULL);
COMMIT;`;

// jsonb changes object key order. Preserve array order and the legacy request hash.
const canonical=value=>JSON.stringify(value,(_,v)=>v && typeof v==='object' && !Array.isArray(v)
 ? Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
const quoteDigest=q=>createHash('sha256').update(canonical(q)).digest('hex');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function approvalDocument(plan,quote,guest,account,evidence){
 return {purpose:'AQUAMARIN-714-ONE',plan,account,evidence,quoteDigest:quoteDigest(quote),
  requestDigest:digest({quoteId:quote.id,guest,accepted:true})};
}
// Separate signed purpose. Never infer mailbox ownership from a guest form.
const mailPurpose='AQUAMARIN-714-ONE-CHECKIN-AND-HOST-V3';
function recipientDigest(plan,role,address){
 requireThat(typeof address==='string' && address.length<=254 &&
  /^[A-Za-z0-9_+-]+(?:[.][A-Za-z0-9_+-]+)*@[A-Za-z0-9-]+(?:[.][A-Za-z0-9-]+)+$/.test(address),
  'invalid_confirmation_policy',403);
 return digest([plan.marker,role,address]);
}
function hostPolicy(plan,address){
 return {event:'new-booking',delivery:'account-email',count:1,
  recipientDigest:recipientDigest(plan,'host',address)};
}
function internalPolicy(plan,address,push){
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
function teamPolicy(plan,teamMailbox){
 if(teamMailbox===undefined)return 'disabled';
 return {recipientDigest:recipientDigest(plan,'saphir-team',teamMailbox),
  apartment:'saphir',delivery:'existing-team-notification',event:'new-booking',maxCount:1};
}
function confirmationPolicy(plan,address,templateId,channelId){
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
const effects=['messages','invoices','payments','guestCards'];
export async function runApprovedPilot({store,provider,env={},approval,signature,verifyIsolation,testMailbox,hostMailbox,push,teamMailbox},input){
 requireThat(provider.mode==='live' && !env.BOOKING_ENABLE_LIVE_WRITE && typeof verifyIsolation==='function' &&
  ['AQUAMARIN-714-ONE',mailPurpose].includes(approval?.purpose) && typeof signature==='string','pilot_disabled',403);
 const grant=structuredClone(approval);
 const {plan,account,evidence}=grant;
 const withMail=grant.purpose===mailPurpose;
 const checkRecipient=email=>{
  if(!withMail){
   requireThat(!Object.hasOwn(grant,'confirmation')&&!Object.hasOwn(grant,'hostNotification')&&
    !Object.hasOwn(grant,'team')&&teamMailbox===undefined&&
    !Object.hasOwn(grant,'internal')&&push===undefined&&testMailbox===undefined&&hostMailbox===undefined,'invalid_confirmation_policy',403);
   return;
  }
  const policy=confirmationPolicy(plan,testMailbox,grant.confirmation?.templateId,provider.reservationChannelId);
  requireThat(email===testMailbox && isDeepStrictEqual(grant.confirmation,policy) &&
   isDeepStrictEqual(grant.team,teamPolicy(plan,teamMailbox)) &&
   isDeepStrictEqual(grant.hostNotification,hostPolicy(plan,hostMailbox)) &&
   isDeepStrictEqual(grant.internal,internalPolicy(plan,hostMailbox,push)),'confirmation_mismatch',403);
 };
 checkRecipient(input?.guest?.lead?.email);
 const checkAccount=()=>requireThat(/^[1-9]\d*$/.test(account)&&account===provider.env.SMOOBU_CUSTOMER_ID&&
  provider.reservationChannelId>0&&typeof evidence==='string'&&/^[0-9a-f]{64}$/.test(evidence),'invalid_evidence',403);
 checkAccount();
 const checkWindow=quote=>{
  validatePlan(plan,quote,new Date());
  requireThat(quoteDigest(quote)===grant.quoteDigest,'approval_mismatch',403);
 };
 async function checkIsolation(){
  const scope={account,evidence,marker:plan.marker};
  if(withMail){
   // The independent verifier must inspect current rules, not echo the signed request.
   const since=Date.now();
   const proof=await verifyIsolation({...scope});
   const checkedAt=proof?.checkedAt;
   requireThat(Number.isSafeInteger(checkedAt)&&checkedAt>=since&&checkedAt<=Date.now()&&
    isDeepStrictEqual(proof,{...scope,checkedAt,messages:grant.confirmation,mailboxControl:'verified',
     team:grant.team,otherRecipients:'disabled',otherMessages:'disabled',delayed:'disabled',cancellation:'disabled',
     hostNotifications:grant.hostNotification,hostMailboxControl:'verified',
     hostUpdates:'disabled',hostCancellations:grant.internal.cancellation,push:grant.internal.push,forwarding:'disabled',
     invoices:'disabled',payments:'disabled',guestCards:'disabled'}),
     'automation_not_excluded',403);
   return;
  }
  const proof=await verifyIsolation({...scope});
  requireThat(proof?.account===account&&proof.evidence===evidence&&proof.marker===plan.marker&&
   effects.every(k=>proof[k]==='disabled'),'automation_not_excluded',403);
 }
 class SingleAttempt extends BookingService {
  async authorize(quote,hash){
   checkWindow(quote);
   requireThat(hash===grant.requestDigest,'approval_mismatch',403);
   const result=await store.db.query(`SELECT verification_key FROM public.aq_714_key WHERE
    current_database()=$1 AND current_schema()='public' AND to_regclass('aq_bookings')='public.aq_bookings'::regclass
    AND NOT EXISTS(SELECT FROM public.aq_714_dispatch)`,[pilotDatabase]);
   requireThat(result.rowCount===1,'pilot_unavailable',403);
   const key=createPublicKey(result.rows[0].verification_key);
   requireThat(key.asymmetricKeyType==='ed25519'&&verify(null,Buffer.from(JSON.stringify(grant)),key,Buffer.from(signature,'base64')),'approval_invalid',403);
   await checkIsolation();
   checkWindow(quote);
  }
  async writable(){checkAccount();await checkIsolation();}
  async checkedAvailability(selection){
   const offer=await super.checkedAvailability(selection);
   this.lastCheck=Date.now();
   return offer;
  }
  async dispatch(b){
   const marked={...b,pilot_marker:plan.marker};
   const payload=reservationPayload(marked);
   checkRecipient(payload.email);
   requireThat(comparePrices(payload,payload)==='complete','price_elements_required',409);
   checkWindow(b.quote);
   // A committed insert is the only permission to dispatch. No retry on lost COMMIT.
   await store.transaction(async db=>{
    const slot=await db.query(`INSERT INTO public.aq_714_dispatch(singleton,marker,booking_id,approval,signature)
      SELECT true,$1,$2,$3,$4 WHERE current_database()=$5 AND clock_timestamp()>=to_timestamp($6/1000.0)
       AND clock_timestamp()<to_timestamp($7/1000.0) ON CONFLICT DO NOTHING`,
      [plan.marker,b.id,grant,signature,pilotDatabase,plan.start,plan.end]);
    requireThat(slot.rowCount===1,'pilot_used',409);
    const bound=await db.query("UPDATE public.aq_bookings SET pilot_marker=$2 WHERE id=$1 AND state='submitting' AND create_attempts=1 AND pilot_marker IS NULL",[b.id,plan.marker]);
    requireThat(bound.rowCount===1,'pilot_conflict',409);
   });
   checkWindow(b.quote);
   checkAccount();
   requireThat(Date.now()>=this.lastCheck && Date.now()-this.lastCheck<10000,'preflight_stale',409);
   const url=new URL('https://login.smoobu.com/api/reservations');
   const body=JSON.stringify(payload);
   const response=await provider.fetch(url,{method:'POST',headers:provider.headers('POST',url,body),body,
    redirect:'error',signal:AbortSignal.timeout(10000)});
   requireThat(response.ok,'unknown_create_result',502);
   return (await response.json()).id;
  }
 }
 return new SingleAttempt({store,provider,env}).submit(input);
}
