import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {searchApartments} from '../../src/data/apartment-search.mjs';
import {readSearchTravel,searchTravelURL} from '../../src/lib/search-party.mjs';
import {bookingDeadline,bookingWindow} from '../../src/lib/booking-window.mjs';
import {requireThat} from '../booking/domain.mjs';

const day=86400000;
const token=()=>randomBytes(32).toString('hex');
const digest=value=>createHash('sha256').update(value).digest('hex');
const before=(a,b)=>new Date(Math.min(+a,+b));
async function deliver(db,wish,kind,message,expires){
 await db.query('INSERT INTO aq_wish_test_mail VALUES ($1,$2,$3,$4,$5,$6)',
  [randomUUID(),wish.id,wish.owner_hash,kind,message,expires]);
}
export function wishes({store,clock,lookup,bookingUrl,externalMail=false}){
 const db=store.db;
 async function clean(now){
  await store.transaction(async tx=>{
   await tx.query('DELETE FROM aq_wish_test_mail WHERE expires_at<=$1 OR wish_id IN (SELECT id FROM aq_wishes WHERE expires_at<=$1)',[now]);
   await tx.query('DELETE FROM aq_wishes WHERE expires_at<=$1',[now]);
  });
 }
 async function request(input,owner){
  const now=clock(),apt=searchApartments.find(a=>a.id===input?.apartment);
  const journey=readSearchTravel(new URLSearchParams(input?.journey),bookingWindow(now).first);
  requireThat(apt && journey && journey.children3to15+journey.infants2<=100 && journey.guests<=apt.guests && input.consent===true,'invalid_wish');
  const email=String(input.email??'').trim().toLowerCase();
  const valid=externalMail ? /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) : /^[a-z0-9._+-]+@example\.invalid$/.test(email);
  requireThat(email.length<=254 && valid,'invalid_wish_address');
  requireThat((await lookup(apt.id,journey)).status==='unavailable','wish_not_occupied',409);
  const id=randomUUID(),confirm=token(),cancel=token(),expires=before(bookingDeadline(journey.arrival),+now+day);
  await store.transaction(async tx=>{
   if(externalMail){
    // Serialize the per-mailbox limit. The hash is used only as a transaction lock.
    await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))',[email]);
    const recent=await tx.query("SELECT 1 FROM aq_wishes WHERE email=$1 AND consent_at>$2 LIMIT 1",[email,new Date(+now-3600000)]);
    if(recent.rows.length)return;
   }
   const inserted=await tx.query('INSERT INTO aq_wishes(id,apartment,journey,email,owner_hash,consent_at,expires_at,confirm_hash,cancel_hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING id',
    [id,apt.id,journey,email,owner,now,expires,digest(confirm),digest(cancel)]);
   if(!inserted.rows.length)return;
   if(externalMail)await tx.query("INSERT INTO aq_wish_delivery(wish_id,kind,message) VALUES ($1,'confirm',$2)",[id,{confirm,cancel}]);
   else await deliver(tx,{id,owner_hash:owner},'confirm',{confirm,cancel},expires);
  });
 }
 async function act(action,secret){
  requireThat(['confirm','cancel'].includes(action)&&/^[a-f0-9]{64}$/.test(secret),'invalid_wish_link');
  await store.transaction(async tx=>{
   const now=clock(),field=action==='cancel'?'cancel_hash':'confirm_hash';
   const wish=(await tx.query('SELECT * FROM aq_wishes WHERE '+field+'=$1 AND expires_at>$2 FOR UPDATE',[digest(secret),now])).rows[0];
   requireThat(wish,'wish_link_expired',410);
   if(action==='cancel'){
    await tx.query('DELETE FROM aq_wish_test_mail WHERE wish_id=$1',[wish.id]);
    await tx.query('DELETE FROM aq_wishes WHERE id=$1',[wish.id]);
   }else{
    const end=new Date(bookingDeadline(wish.journey.arrival));
    await tx.query('UPDATE aq_wishes SET confirmed_at=$2,confirm_hash=NULL,expires_at=$3 WHERE id=$1',[wish.id,now,end]);
    await tx.query("UPDATE aq_wish_test_mail SET message=message-'confirm',expires_at=$2 WHERE wish_id=$1",[wish.id,end]);
   }
  });
 }
 async function check(){
  await clean(clock());
  const pending=(await db.query("SELECT id,apartment,journey FROM aq_wishes w WHERE confirmed_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM aq_wish_delivery m WHERE m.wish_id=w.id AND kind='available')")).rows;
  const offers=new Map();
  for(const wish of pending){
   let result;
   const {arrival,departure,guests}=wish.journey;
   const lookupKey=[wish.apartment,arrival,departure,guests].join('/');
   if(!offers.has(lookupKey)){
    try{offers.set(lookupKey,await lookup(wish.apartment,wish.journey));}catch{offers.set(lookupKey,null);}
   }
   result=offers.get(lookupKey);
   if(result?.status!=='available'||result.currency!=='EUR'||!Number.isSafeInteger(result.baseCents)||result.baseCents<0)continue;
   await store.transaction(async tx=>{
    const now=clock();
    const claim=externalMail?'SELECT * FROM aq_wishes WHERE id=$1 AND confirmed_at IS NOT NULL AND expires_at>$2 FOR UPDATE':'DELETE FROM aq_wishes WHERE id=$1 AND confirmed_at IS NOT NULL AND expires_at>$2 RETURNING *';
    const claimed=(await tx.query(claim,[wish.id,now])).rows[0];
    if(!claimed)return;
    const url=new URL(bookingUrl(wish.apartment));
    const link=searchTravelURL(url,wish.journey,url.origin);
    await tx.query('DELETE FROM aq_wish_test_mail WHERE wish_id=$1',[wish.id]);
    if(externalMail){
     await tx.query("INSERT INTO aq_wish_delivery(wish_id,kind,message) VALUES ($1,'available',$2) ON CONFLICT DO NOTHING",[wish.id,{link:link.href}]);
     return;
    }
    await deliver(tx,claimed,'available',{link:link.pathname+link.search},before(+now+day,claimed.expires_at));
   });
  }
 }
 return {request,act,check,
  inbox:async owner=>(await db.query('SELECT kind,message FROM aq_wish_test_mail WHERE owner_hash=$1 AND expires_at>$2 ORDER BY expires_at',[owner,clock()])).rows,
  overview:async()=>(await db.query('SELECT apartment,journey,confirmed_at IS NOT NULL AS confirmed,count(*)::int AS count FROM aq_wishes WHERE expires_at>$1 GROUP BY apartment,journey,confirmed_at IS NOT NULL ORDER BY journey->>\'arrival\'',[clock()])).rows};
}
