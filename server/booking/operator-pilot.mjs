// Operator-only entry point. Never imported by HTTP, runtime or background jobs.
// A separate database owner pins the approval key once. No production key,
// approval, automatic sign-off or automatic execution is supplied here.
import {createPublicKey,verify} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {providerBudget} from '../provider-budget.mjs';
import {BookingService,NO_DISPATCH_CAPACITY} from './service.mjs';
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

import {mailPurpose,quoteDigest,confirmationPolicy,teamPolicy,internalPolicy,hostPolicy} from './pilot-policy.mjs';
export {approvalDocument,checkInApproval} from './pilot-policy.mjs';
import {personalPurpose,verifyPersonalOrder} from './personal-pilot.mjs';
import {directGuest} from './direct.mjs';

const effects=['messages','invoices','payments','guestCards'];
export async function runApprovedPilot(config,input){
 return execute(config,input,false);
}
// Explicit operator-only path. No default, fallback, HTTP handler or environment switch.
export async function runPersonalPilot(config,input){
 requireThat(config.approval?.purpose===personalPurpose&&typeof config.loadReview==='function'&&
  config.verifyIsolation===undefined&&!process.env.BOOKING_ENABLE_LIVE_WRITE,'pilot_disabled',403);
 return execute(config,structuredClone(input),true);
}
async function execute({store,provider,env={},approval,signature,verifyIsolation,testMailbox,hostMailbox,push,teamMailbox,
 templateId,portals,loadReview},input,personal){
 requireThat(provider.mode==='live' && !env.BOOKING_ENABLE_LIVE_WRITE &&
  (personal?approval?.purpose===personalPurpose:typeof verifyIsolation==='function'&&
  ['AQUAMARIN-714-ONE',mailPurpose].includes(approval?.purpose)) && typeof signature==='string','pilot_disabled',403);
 const grant=structuredClone(approval);
 const {plan,account,evidence}=grant;
 const withMail=personal||grant.purpose===mailPurpose;
 let pinnedKey,originalQuote;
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
  if(personal)requireThat(Date.now()>=grant.operatorCheckedAt&&Date.now()<grant.reviewExpiresAt&&
   !env.BOOKING_ENABLE_LIVE_WRITE&&!provider.env.BOOKING_ENABLE_LIVE_WRITE&&!process.env.BOOKING_ENABLE_LIVE_WRITE,'personal_review_closed',403);
  requireThat(quoteDigest(quote)===grant.quoteDigest,'approval_mismatch',403);
 };
 async function checkIsolation(){
  if(personal){
   checkAccount();
   const guest=directGuest(input.guest,originalQuote.selection,new Date());
   await verifyPersonalOrder({context:{plan,quote:originalQuote,guest,account,templateId,
    channelId:provider.reservationChannelId,testMailbox,hostMailbox,push,teamMailbox,portals},
    requestKey:input.key,pinnedKey,approval:grant,signature,loadReview});
   return;
  }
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
   if(personal){
    const access=await store.db.query(`SELECT 1 WHERE current_user='aq714_operator' AND session_user=current_user
     AND NOT EXISTS(SELECT FROM public.aq_bookings)
     AND to_regclass('public.aq_simulated_provider') IS NULL
     AND NOT has_schema_privilege('public','CREATE')
     AND NOT has_any_column_privilege('public.aq_714_dispatch','UPDATE')
     AND NOT has_table_privilege('public.aq_714_key','INSERT,UPDATE,DELETE,TRUNCATE')
     AND NOT has_any_column_privilege('public.aq_714_key','INSERT,UPDATE')
     AND NOT has_table_privilege('public.aq_714_dispatch','UPDATE,DELETE,TRUNCATE')`);
    requireThat(access.rowCount===1,'wrong_operator',403);
    pinnedKey=key;
    originalQuote=structuredClone(quote);
   }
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
   // Only a refused permit before entering this callback can prove non-dispatch.
   // Starting the transaction, losing COMMIT or losing a response remain uncertain.
   const budget=providerBudget(provider.env);
   let entered=false;
   return budget.run('booking',async signal=>{
    entered=true;
    signal.throwIfAborted();
    checkWindow(b.quote);
    checkAccount();
    requireThat(Date.now()>=this.lastCheck && Date.now()-this.lastCheck<10000,'preflight_stale',409);
    // A committed insert is the only permission to dispatch. No retry on lost COMMIT.
    await store.transaction(async db=>{
     const slot=await db.query(`INSERT INTO public.aq_714_dispatch(singleton,marker,booking_id,approval,signature)
       SELECT true,$1,$2,$3,$4 WHERE current_database()=$5 AND clock_timestamp()>=to_timestamp($6/1000.0)
        AND clock_timestamp()<to_timestamp($7/1000.0) ON CONFLICT DO NOTHING`,
       [plan.marker,b.id,grant,signature,pilotDatabase,plan.start,personal?grant.reviewExpiresAt:plan.end]);
     requireThat(slot.rowCount===1,'pilot_used',409);
     const bound=await db.query("UPDATE public.aq_bookings SET pilot_marker=$2 WHERE id=$1 AND state='submitting' AND create_attempts=1 AND pilot_marker IS NULL",[b.id,plan.marker]);
     requireThat(bound.rowCount===1,'pilot_conflict',409);
    });
    if(personal){
     await checkIsolation();
     checkRecipient(payload.email);
     const expected=reservationPayload({...marked,quote:originalQuote,
      guest:directGuest(input.guest,originalQuote.selection,new Date())});
     requireThat(isDeepStrictEqual(payload,expected),'payload_changed',409);
    }
    checkWindow(b.quote);
    checkAccount();
    requireThat(Date.now()>=this.lastCheck && Date.now()-this.lastCheck<10000,'preflight_stale',409);
    const url=new URL('https://login.smoobu.com/api/reservations');
    const body=JSON.stringify(payload);
    signal.throwIfAborted();
    const response=await provider.fetch(url,{method:'POST',headers:provider.headers('POST',url,body),body,
     redirect:'error',signal});
    budget.observe(response);
    if(!response.ok)await response.body?.cancel();
    requireThat(response.ok,'unknown_create_result',502);
    return (await response.json()).id;
   }).catch(error=>{
    if(!entered && error?.code==='provider_busy')return NO_DISPATCH_CAPACITY;
    throw error;
   });
  }
 }
 return new SingleAttempt({store,provider,env}).submit(input);
}
