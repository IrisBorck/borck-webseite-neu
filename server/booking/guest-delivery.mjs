// Outgoing transport never runs in the request that commits the booking.
// Only the explicit cutover configuration can enable the production adapter.
import {validMailbox} from './direct.mjs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {deliverGuestMail} from './guest-mail.mjs';
import {positiveId,requireThat} from './domain.mjs';

export function smtpSender(env){
 const from=env.AQUAMARIN_MAIL_FROM,password=env.AQUAMARIN_MAIL_PASSWORD;
 requireThat(env.AQUAMARIN_MAIL_RELEASE==='confirmed'&&env.BOOKING_MODE==='live'&&
  typeof password==='string'&&password.length>0&&typeof from==='string'&&validMailbox(from)&&
  /^[a-z0-9._+-]+@[a-z0-9.-]+$/i.test(from),'mail_not_approved',503);
 async function submit({sample,idempotencyKey,to,subject,text,html,attachments}){
  requireThat(sample===false&&validMailbox(to)&&attachments?.length===1&&idempotencyKey,'mail_not_approved',503);
  const data=JSON.stringify({from,to,subject,text,html,password,
   reference:createHash('sha256').update(idempotencyKey).digest('hex'),
   pdf:Buffer.from(attachments[0].content).toString('base64')});
  return new Promise((resolve,reject)=>{
   const fail=()=>reject(Error('delivery_unknown'));
   // The isolated mail process receives only one message on stdin, no DB or API secrets.
   const child=spawn('/usr/bin/python3',['-I','-B',fileURLToPath(new URL('send-confirmation.py',import.meta.url))],
    {env:{},timeout:30000,stdio:['pipe','ignore','ignore']});
   child.once('error',fail);child.stdin.on('error',fail);
   child.once('close',code=>code===0?resolve({accepted:true}):fail());
   child.stdin.end(data);
  });
 }
 return Object.freeze(Object.assign(submit,{from,transport:'smtp'}));
}

export async function processMail({store,provider,policies,send,approved=false,bankEnv}){
 const sample=provider.mode==='simulation';
 requireThat(sample?send?.transport!=='smtp':approved===true&&provider.mode==='live','mail_not_approved',503);
 const ids=Object.keys(policies);
 if(!ids.length)return [];
 const jobs=await store.db.query(`SELECT b.id,q.mode,a.document->'selection'->>'apartment' AS apartment
   FROM aq_guest_mail m JOIN aq_bookings b ON b.id=m.booking_id
   JOIN aq_guest_mail_quotes q ON q.quote_id=b.quote_id JOIN aq_quotes a ON a.id=q.quote_id
   WHERE b.state='confirmed' AND b.reason IS NULL AND b.pilot_marker IS NULL AND q.sample=$1
    AND ($2::jsonb->>(a.document->'selection'->>'apartment'))=q.mode
    AND m.attempts=0 AND ((m.state='queued' AND (q.sample OR q.mode='separate' OR m.created_at>=now()-interval '3 minutes')) OR (m.state='awaiting_link' AND m.link_reads<3
     AND m.updated_at<=now()-interval '15 seconds' AND m.created_at>=now()-interval '3 minutes'))
   ORDER BY m.created_at LIMIT 8`,[sample,JSON.stringify(policies)]);
 const states=[];
 for(const job of jobs.rows){
  if(!Object.hasOwn(policies,job.apartment)||policies[job.apartment]!==job.mode)continue;
  const placeholders=async id=>{
   requireThat(!sample&&approved&&positiveId(id),'invalid_reference',403);
   return provider.call('GET','/api/reservations/'+id+'/placeholders');
  };
  // Live policies come exclusively from cutover() after the per-unit proof.
  const checkInProven=approved===true&&policies[job.apartment]==='separate';
  try{states.push(await deliverGuestMail({store,bookingId:job.id,sample,mode:job.mode,approved,checkInProven,placeholders,send,bankEnv}));}
  catch{states.push('review');}
 }
 return states;
}
