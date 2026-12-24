import {loadBank} from './bank.mjs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {guestConfirmationPdf} from './confirmation.mjs';
import {renderGuestMail,showSeparate} from './guest-mail-template.mjs';
import {validMailbox} from './direct.mjs';
import {verifiedNightCount} from './store.mjs';
import {assignedUnit,positiveId,requireThat} from './domain.mjs';

// No material from a customer request can select the delivery route.
// Register the server's policy before a booking can be submitted.
export async function registerGuestMail(db,quoteId,{sample,mode,bankEnv}){
 requireThat(typeof sample==='boolean'&&['link','separate'].includes(mode),'invalid_mail_config',503);
 const version=sample?null:(await loadBank(db,bankEnv)).version;
 const r=await db.query(`WITH registered AS (INSERT INTO aq_guest_mail_quotes(quote_id,sample,mode)
    SELECT id,$2,$3 FROM aq_quotes
    WHERE id=$1 AND owner_hash IS NOT NULL AND document->'selection'->>'guestMode'=$4
    AND NOT EXISTS (SELECT 1 FROM aq_bookings WHERE quote_id=$1)
    ON CONFLICT DO NOTHING RETURNING quote_id), bound AS (
      INSERT INTO aq_guest_bank_bindings(quote_id,bank_version)
       SELECT quote_id,$5::integer FROM registered WHERE NOT $2 RETURNING quote_id
    ) SELECT 1 FROM registered WHERE $2 OR EXISTS (SELECT FROM bound)`,
    [quoteId,sample,mode,sample?'simulation':'live',version]);
 requireThat(r.rows.length===1,'invalid_mail_quote',409);
}

// Never execute or forward provider markup. The German placeholder can have a
// different token from the generic one. A mismatch in language is not a fallback.
const germanUrl=/^https:\/\/login\.smoobu\.com\/de\/online-check-in\/check-in\/[a-fA-F0-9]{40}$/;
const validLink=s=>typeof s==='string'&&s.length<175&&!/\s/.test(s)&&germanUrl.test(s);
export function germanCheckIn(raw,reservationId,apartmentId){
 const rows=raw?.placeholders;
 if(!Array.isArray(rows)||rows.length>500||!positiveId(reservationId)||!positiveId(apartmentId))return null;
 function unique(key){
  const found=rows.filter(row=>row?.key===key);
  return found.length===1?found[0].value:null;
 }
 const booking=unique('bookingID'),apt=unique('apartmentID');
 if(!positiveId(booking)||Number(booking)!==Number(reservationId)||
    !positiveId(apt)||Number(apt)!==Number(apartmentId))return null;
 const value=unique('onlineCheckInLinkDE');
 if(validLink(value))return value;
 if(typeof value!=='string'||value.length>512)return null;
 const match=/^<a href="([^"<>]+)"(?: target="_blank")?>([^<>]+)<\/a>$/.exec(value);
 return match&&match[1]===match[2]&&validLink(match[1])?match[1]:null;
}
export async function guestMailContent(row,{sample=true,mode='link',link,bank,checkInProven=false}={}){
 requireThat(typeof sample==='boolean'&&['link','separate'].includes(mode),'invalid_mail_config');
 if(!sample&&mode==='link')requireThat(validLink(link),'check_in_unavailable');
 const options={sample,mode,bank,checkInProven};
 if(mode==='separate')requireThat(showSeparate(options),'check_in_unavailable');
 const body=renderGuestMail(row,{...options,link:!sample&&mode==='link'?link:null});
 const content=await guestConfirmationPdf(row,options);
 return {...body,attachments:[{filename:'Aquamarin-B-'+row.booking_no+'.pdf',contentType:'application/pdf',content}]};
}

// Trusted posted receipts only. Include corrections, never notes, guest input,
// provider status flags or future-dated transfers. The outer booking is b.
export const postedCentsSql=`(SELECT COALESCE(sum(r.amount_cents),0)::int
 FROM aq_receipts r WHERE r.booking_id=b.id
 AND r.paid_on<=(CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Berlin')::date)`;
const eligible=`SELECT b.id,b.booking_no,b.guest,b.reservation_id,q.document AS quote,
   m.state,m.attempts,m.updated_at,m.link_reads,gb.bank_version
   FROM aq_bookings b JOIN aq_quotes q ON q.id=b.quote_id
   JOIN aq_guest_mail_quotes mq ON mq.quote_id=q.id JOIN aq_guest_mail m ON m.booking_id=b.id
   LEFT JOIN aq_guest_bank_bindings gb ON gb.quote_id=q.id
   WHERE b.id=$1 AND b.state='confirmed' AND b.reason IS NULL AND b.pilot_marker IS NULL
   AND b.reservation_id>0 AND b.create_attempts=1 AND mq.sample=$2 AND mq.mode=$3
   AND q.owner_hash IS NOT NULL AND q.document->'selection'->>'guestMode'=$4`;

const digest=text=>createHash('sha256').update(text).digest('hex');
const keyFor=id=>'aquamarin-confirmation-'+id;
function messageReference(bookingId,from,to){
 const id='<'+digest(keyFor(bookingId))+'@'+from.split('@')[1]+'>';
 return {id,fingerprint:digest(JSON.stringify([id,from,to]))};
}

// Internal evidence review only. The lookup is supplied by the operator's
// private tooling. Never reset a job to queued or make an outgoing submission.
export async function verifyGuestDelivery({store,bookingId,from,lookup}){
 if(!validMailbox(from)||typeof lookup!=='function')return 'blocked';
 const row=(await store.db.query(`SELECT m.message_digest,b.guest->>'email' AS recipient
   FROM aq_guest_mail m JOIN aq_bookings b ON b.id=m.booking_id
   WHERE m.booking_id=$1 AND m.attempts=1 AND m.state IN ('dispatching','uncertain')`,[bookingId])).rows[0];
 if(!row||!validMailbox(row.recipient))return 'blocked';
 const {id,fingerprint}=messageReference(bookingId,from,row.recipient);
 if(row.message_digest!==fingerprint)return 'blocked';
 let receipts;
 try{receipts=await lookup(id);}catch{return 'uncertain';}
 if(!Array.isArray(receipts)||receipts.length!==1||receipts[0]?.messageId!==id||
    receipts[0].from!==from||receipts[0].to!==row.recipient||receipts[0].accepted!==true)return 'uncertain';
 const r=await store.db.query(`UPDATE aq_guest_mail m SET state='accepted',updated_at=now()
    FROM aq_bookings b WHERE b.id=m.booking_id AND b.guest->>'email'=$3
    AND m.booking_id=$1 AND m.message_digest=$2 AND m.attempts=1
    AND m.state IN ('dispatching','uncertain') RETURNING 1`,[bookingId,fingerprint,row.recipient]);
 return r.rows.length===1?'accepted':'blocked';
}

// One attempt per confirmed booking. A stopped process or a lost transport
// acknowledgement is operator review only. No automatic resend, even on timeout.
export async function deliverGuestMail({store,bookingId,sample,mode,approved=false,checkInProven=false,placeholders,send,bankEnv}){
 if(typeof sample!=='boolean'||(sample?send?.transport==='smtp':approved!==true)||
    !['link','separate'].includes(mode)||typeof send!=='function')return 'blocked';
 if(mode==='separate'&&!showSeparate({sample,mode,checkInProven}))return 'blocked';
 const args=[bookingId,sample,mode,sample?'simulation':'live'];
 const row=(await store.db.query(eligible,args)).rows[0];
 if(!row)return 'blocked';
 if(row.attempts!==0)return row.state;
 const {email:to,payment,firstName:first_name,lastName:last_name}=row.guest;
 const from=sample?'sample@example.invalid':send.from;
 if(!validMailbox(to)||!validMailbox(from))return 'blocked';
 const {fingerprint}=messageReference(bookingId,from,to);
 const reservation=Number(row.reservation_id);
 if(!positiveId(reservation))return 'blocked';
 let link,bank;
 if(!sample){
  if(!positiveId(row.bank_version))return 'blocked';
  try{bank=await loadBank(store.db,bankEnv,row.bank_version);}catch{return 'blocked';}
 }
 if(!sample&&mode==='link'){
  if(typeof placeholders!=='function')return 'blocked';
  // A bounded, read-only observation. Only its counters persist. A delayed or
  // malformed link leaves a visible review item and cannot switch mail channels.
  const ticket=await store.db.query(`UPDATE aq_guest_mail
    SET state='awaiting_link',updated_at=now(),link_reads=link_reads+1
    WHERE booking_id=$1 AND attempts=0 AND link_reads<3
    AND created_at>=now()-interval '3 minutes'
    AND (link_reads=0 OR updated_at<=now()-interval '15 seconds') RETURNING 1`,[bookingId]);
  if(!ticket.rows.length)return 'awaiting_link';
  try{link=germanCheckIn(await placeholders(reservation),reservation,assignedUnit(row.quote.selection).providerId);}
  catch{return 'awaiting_link';}
  if(!link)return 'awaiting_link';
 }
 const posted=async db=>(await db.query(`SELECT ${postedCentsSql} AS paid
    FROM aq_bookings b WHERE b.id=$1`,[bookingId])).rows[0].paid;
 const paid_cents=await posted(store.db);
 const body=await guestMailContent({quote:row.quote,booking_no:row.booking_no,payment,first_name,last_name,paid_cents},
  {sample,mode,link,bank,checkInProven});
 const claimed=await store.transaction(async db=>{
  // A cancellation, F.1 conflict or different reservation during link/PDF
  // preparation must prevent the handoff. No external I/O under the lock.
  const latest=(await db.query(eligible+' FOR UPDATE OF b,q,m',args)).rows[0];
  if(!latest||latest.attempts!==0||latest.reservation_id!==row.reservation_id||
     latest.bank_version!==row.bank_version||latest.booking_no!==row.booking_no||!isDeepStrictEqual(latest.guest,row.guest)||
     !isDeepStrictEqual(latest.quote,row.quote)||!await verifiedNightCount(db,bookingId,row.quote.selection))return false;
  // Receipt writers lock this booking too. Get a fresh snapshot after locking
  // it. If the amount changed, discard the stale document before any handoff.
  if(await posted(db)!==paid_cents)return false;
  const r=await db.query(`UPDATE aq_guest_mail SET state='dispatching',attempts=1,updated_at=now(),message_digest=$2
    WHERE booking_id=$1 AND attempts=0 RETURNING 1`,[bookingId,fingerprint]);
  return r.rows.length===1;
 });
 if(!claimed)return 'blocked';
 let state='uncertain';
 try{
  const result=await send({...body,to,sample,idempotencyKey:keyFor(bookingId)});
  if(result?.accepted===true)state='accepted';
 }catch{ /* no transport details or links in diagnostics */ }
 await store.db.query(`UPDATE aq_guest_mail SET state=$2,updated_at=now()
    WHERE booking_id=$1 AND state='dispatching'`,[bookingId,state]);
 return state;
}
