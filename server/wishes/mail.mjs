import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {bookingDeadline} from '../../src/lib/booking-window.mjs';
const date=value=>value.split('-').reverse().join('.');
export function mailText(row,origin){
 const j=row.journey,stay=row.apartment+' · '+date(j.arrival)+' – '+date(j.departure);
 const action=(kind,token)=>origin+'/reisewunsch/aktion#'+kind+'='+token;
 const body=row.kind==='confirm' ? 'Bitte bestätige deine E-Mail-Adresse für diesen Reisewunsch:\n'+action('confirm',row.message.confirm)+
  '\n\nReisewunsch abmelden:\n'+action('cancel',row.message.cancel):
  'Dein gewünschter Zeitraum ist wieder buchbar. Verfügbarkeit und Preis können sich ändern. Eine Reservierung erfolgt erst mit Buchungsabschluss.\n'+row.message.link;
 return {to:row.email,subject:row.kind==='confirm'?'Reisewunsch bestätigen · Haus Aquamarin':'Dein Wunschtermin ist wieder frei · Haus Aquamarin',body:stay+'\n\n'+body};
}

// A crash after the durable claim must never cause a second delivery.
// Definite connection failures before SMTP submission may be retried on the next run.
export async function dispatch({store,clock,lookup,origin,send}){
 const db=store.db;
 const jobs=(await db.query("SELECT m.kind,w.id,w.apartment,w.journey FROM aq_wish_delivery m JOIN aq_wishes w ON w.id=m.wish_id WHERE m.state='ready' AND w.expires_at>$1 ORDER BY m.last_checked NULLS FIRST,w.consent_at LIMIT 50",[clock()])).rows;
 for(const job of jobs){
  await db.query("UPDATE aq_wish_delivery SET last_checked=$3 WHERE wish_id=$1 AND kind=$2 AND state='ready'",[job.id,job.kind,clock()]);
  if(job.kind==='available'){
   let offer;try{offer=await lookup(job.apartment,job.journey);}catch{continue;}
   if(offer?.status!=='available'||offer.currency!=='EUR'||!Number.isSafeInteger(offer.baseCents)||offer.baseCents<0)continue;
  }
  const row=(await db.query(`UPDATE aq_wish_delivery m SET state='sending' FROM aq_wishes w
   WHERE w.id=m.wish_id AND w.id=$1 AND m.kind=$2 AND m.state='ready' AND w.expires_at>$3
   RETURNING w.email,w.apartment,w.journey,m.kind,m.message`,[job.id,job.kind,clock()])).rows[0];
  if(!row)continue;
  if(+clock()>bookingDeadline(job.journey.arrival))continue;
  try{await send(mailText(row,origin));}
  catch(error){
   await db.query('UPDATE aq_wish_delivery SET state=$3 WHERE wish_id=$1 AND kind=$2',[job.id,job.kind,error.beforeSubmission?'ready':'uncertain']);
   continue;
  }
  if(job.kind==='available')await db.query('DELETE FROM aq_wishes WHERE id=$1',[job.id]);
  else await db.query('DELETE FROM aq_wish_delivery WHERE wish_id=$1 AND kind=$2',[job.id,job.kind]);
 }
}

export function smtpSender(env){
 const script=fileURLToPath(new URL('./smtp.py',import.meta.url));
 return message=>new Promise((resolve,reject)=>{
  const child=spawn('python3',[script],{stdio:['pipe','ignore','ignore'],env:{PATH:process.env.PATH,WISH_SMTP_USER:env.WISH_SMTP_USER,WISH_SMTP_PASSWORD:env.WISH_SMTP_PASSWORD},timeout:25000});
  child.on('error',()=>reject(Object.assign(Error('mail unavailable'),{beforeSubmission:true})));
  child.on('exit',code=>code===0?resolve():reject(Object.assign(Error('mail unavailable'),{beforeSubmission:code===2})));
  child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(message));
 });
}
