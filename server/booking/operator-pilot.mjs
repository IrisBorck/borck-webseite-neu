// Operator-only entry point. Never imported by HTTP, runtime or background jobs.
// A separate database owner pins the approval key once. No production key,
// approval, side-effect verifier or automatic execution is supplied here.
import {createHash,createPublicKey,verify} from 'node:crypto';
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
const effects=['messages','invoices','payments','guestCards'];
export async function runApprovedPilot({store,provider,env={},approval,signature,verifyIsolation},input){
 requireThat(provider.mode==='live' && !env.BOOKING_ENABLE_LIVE_WRITE && typeof verifyIsolation==='function' &&
  approval?.purpose==='AQUAMARIN-714-ONE' && typeof signature==='string','pilot_disabled',403);
 const grant=structuredClone(approval);
 const {plan,account,evidence}=grant;
 const checkAccount=()=>requireThat(/^[1-9]\d*$/.test(account)&&account===provider.env.SMOOBU_CUSTOMER_ID&&
  provider.reservationChannelId>0&&typeof evidence==='string'&&/^[0-9a-f]{64}$/.test(evidence),'invalid_evidence',403);
 checkAccount();
 const checkWindow=quote=>{
  validatePlan(plan,quote,new Date());
  requireThat(quoteDigest(quote)===grant.quoteDigest,'approval_mismatch',403);
 };
 async function checkIsolation(){
  const proof=await verifyIsolation({account,evidence,marker:plan.marker});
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
