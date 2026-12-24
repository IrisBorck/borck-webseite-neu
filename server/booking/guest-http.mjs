import {loadBank} from './bank.mjs';
import {createServer} from 'node:http';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {publicOrigin} from '../../src/data/site.mjs';
import {PostgresStore} from './store.mjs';
import {BookingError,exactKeys,requireThat} from './domain.mjs';
import {guestConfirmationHtml,guestConfirmationPdf} from './confirmation.mjs';
import {registerGuestMail,postedCentsSql} from './guest-mail.mjs';

const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
const exposed=new Set(['previous_booking_pending','quote_expired','invalid_guest','invalid_email','invalid_birth_date','invalid_dogs',
 'party_changed','confirmation_required','consent_required','pilot_already_used','personal_request_required',
 'invalid_party','invalid_apartment','invalid_extras','tax_review_required','tax_unavailable','not_available','price_changed',
 'discount_unverified','discount_not_applicable','session_required','booking_not_found','quote_not_found','busy']);

// Ownership is checked at the HTTP boundary and freshness again under the transaction
// lock. Previously dispatched attempts remain readable even after invalidation.
export class GuestStore extends PostgresStore {
 async checkCurrentQuote(db,id,q){
  const row=await db.query(`SELECT s.token_hash FROM aq_guest_sessions s
   JOIN aq_quotes a ON a.owner_hash=s.token_hash JOIN aq_guest_mail_quotes m ON m.quote_id=a.id
   WHERE a.id=$1 AND s.active_guest_quote=a.id AND s.expires_at>now() AND m.sample=$2 FOR UPDATE OF s`,
   [id,q.selection.guestMode==='simulation']);
  requireThat(row.rows.length===1,'quote_expired',409);
  // A second tab or changed dates must not evade an unresolved submission.
  // Read after locking the session to include any earlier committed claim.
  const open=await db.query(`SELECT 1 FROM aq_quotes a JOIN aq_bookings b ON b.quote_id=a.id
   WHERE a.owner_hash=$1 AND b.state IN ('checking','submitting','uncertain','review','cancel_review')
   LIMIT 1`,[row.rows[0].token_hash]);
  requireThat(!open.rows.length,'previous_booking_pending',409);
 }
}
async function json(req,origin){
 requireThat(req.method==='POST'&&req.headers.origin===origin&&req.headers['x-aquamarin-request']==='booking'&&
  req.headers['content-type']==='application/json','forbidden',403);
 const chunks=[];let size=0;
 for await(const part of req){
  size+=part.length;requireThat(size<=65536,'too_large',413);chunks.push(part);
 }
 let body;
 try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new BookingError('invalid_json');}
 requireThat(body&&typeof body==='object'&&!Array.isArray(body),'invalid_input');
 return body;
}
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
 'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive',
 'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data: 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const prefix='/buchung/';
export function createGuestServer({service,origin,policies,bankEnv}){
 const {store}=service,db=store.db;
 const sample=service.provider.mode==='simulation';
 requireThat(store instanceof GuestStore,'guest_store_required',500);
 requireThat(origin===publicOrigin||sample&&/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin),'invalid_origin',500);
 const cookie=origin.startsWith('https:')?'__Host-aq-stay':'aq-sample';
 // Additional limits per client and proxy header filtering belong at the trusted edge.
 let active=0,minute=0,total=0;
 const perSession=new Map();
 return createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  function send(status,data,type='application/json; charset=utf-8',extra={}){
   if(res.destroyed)return;
   res.writeHead(status,{...headers,'Content-Type':type,...extra});
   res.end(type.startsWith('application/json')?JSON.stringify(data):data);
  }
  if(Date.now()-minute>=60000){minute=Date.now();total=0;perSession.clear();}
  if(active>=8||++total>240)return send(429,{error:'busy'});
  active++;
  try{
   requireThat(req.headers.host===new URL(origin).host,'forbidden',403);
   const path=req.url;
   requireThat(path?.startsWith(prefix)&&path.length<100&&!/[?#%]/.test(path),'not_found',404);
   const route=path.slice(prefix.length);
   const cookies=(req.headers.cookie||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(cookie+'='));
   const token=cookies.length===1&&cookies[0].slice(cookie.length+1);
   const owner=typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)?hash(token):null;
   const post=req.method==='POST';
   requireThat(post||req.method==='GET','forbidden',405);
   const body=post?await json(req,origin):null;
   const valid=owner&&(await db.query('SELECT 1 FROM aq_guest_sessions WHERE token_hash=$1 AND expires_at>now()',[owner])).rows.length;
   if(post&&route==='session'){
    exactKeys(body,[]);
    if(!valid){
     const key=randomBytes(32).toString('hex');
     await db.query("INSERT INTO aq_guest_sessions(token_hash,expires_at) VALUES($1,now()+interval '8 hours')",[hash(key)]);
     res.setHeader('Set-Cookie',cookie+'='+key+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800'+(origin.startsWith('https:')?'; Secure':''));
    }
    return send(200,{simulation:sample});
   }
   requireThat(valid,'session_required',403);
   const count=(perSession.get(owner)??0)+1;perSession.set(owner,count);
   requireThat(count<=80,'busy',429);
   if(!post){
    const ref=/^confirmed\/B-([1-9]\d{0,17})(\.pdf|-druck\.pdf)?$/.exec(route);
    requireThat(ref,'not_found',404);
    const row=(await db.query(`SELECT b.booking_no,b.guest->>'firstName' AS first_name,b.guest->>'lastName' AS last_name,
     b.guest->>'payment' AS payment,q.document AS quote,gb.bank_version,m.mode
     ${ref[2]?', '+postedCentsSql+' AS paid_cents':''}
     FROM aq_bookings b
     JOIN aq_quotes q ON q.id=b.quote_id JOIN aq_guest_mail_quotes m ON m.quote_id=q.id
     LEFT JOIN aq_guest_bank_bindings gb ON gb.quote_id=q.id
     WHERE b.booking_no=$1 AND q.owner_hash=$2 AND m.sample=$3 AND b.state='confirmed'
     AND b.reason IS NULL AND b.pilot_marker IS NULL AND b.reservation_id>0 AND b.create_attempts=1`,[ref[1],owner,sample])).rows[0];
    requireThat(row,'booking_not_found',404);
    if(ref[2]){
     requireThat(sample||Number.isSafeInteger(row.bank_version),'bank_required',503);
     const bank=sample?undefined:await loadBank(db,bankEnv,row.bank_version);
     const unit=row.quote.selection.apartment;
     const checkInProven=Object.hasOwn(policies,unit)&&policies[unit]==='separate';
     return send(200,await guestConfirmationPdf(row,{sample,bank,mode:row.mode,checkInProven,print:ref[2]==='-druck.pdf'}),'application/pdf',
     {'Content-Disposition':'attachment; filename="Aquamarin-B-'+ref[1]+ref[2]+'"'});
    }
    return send(200,await guestConfirmationHtml(row,{sample}),'text/html; charset=utf-8');
   }
   if(route==='quotes'){
    const policy=Object.hasOwn(policies,body.apartment)&&policies[body.apartment];
    requireThat(policy,'invalid_apartment',403);
    // Invalidate before any upstream read, even if it fails or completes out of order.
    const generation=randomUUID();
    await db.query('UPDATE aq_guest_sessions SET active_guest_quote=$2 WHERE token_hash=$1',[owner,generation]);
    const q=await service.offer(body,owner);
    await registerGuestMail(db,q.id,{sample,mode:policy,bankEnv});
    const result=await db.query(`UPDATE aq_guest_sessions SET active_guest_quote=$3
     WHERE token_hash=$1 AND active_guest_quote=$2 AND expires_at>now() RETURNING 1`,[owner,generation,q.id]);
    requireThat(result.rows.length===1,'quote_expired',409);
    const {arrival,departure,apartment,totalPeople}=q.selection;
    const {lines,totalCents,payments}=q.price;
    return send(200,{id:q.id,selection:{arrival,departure,apartment,totalPeople},price:{lines,totalCents,payments},expiresAt:q.expiresAt});
   }
   requireThat(uuid(body.quoteId),'quote_not_found',404);
   if(route==='invalidate'){
    await db.query('UPDATE aq_guest_sessions SET active_guest_quote=NULL WHERE token_hash=$1 AND active_guest_quote=$2',[owner,body.quoteId]);
    return send(200,{ok:true});
   }
   requireThat(route==='bookings'||route==='status','not_found',404);
   requireThat(uuid(body.key),'booking_not_found',404);
   const owned=(await db.query(`SELECT a.document->'selection'->>'apartment' AS apartment,m.mode,gb.bank_version FROM aq_quotes a
    JOIN aq_guest_mail_quotes m ON m.quote_id=a.id LEFT JOIN aq_guest_bank_bindings gb ON gb.quote_id=a.id WHERE a.id=$1 AND a.owner_hash=$2 AND m.sample=$3`,[body.quoteId,owner,sample])).rows[0];
   requireThat(owned,'quote_not_found',404);
   let b;
   if(route==='bookings'){
    requireThat(policies[owned.apartment]===owned.mode,'booking_disabled',403);
    if(!sample)requireThat(owned.bank_version===(await loadBank(db,bankEnv)).version,'quote_expired',409);
    b=await service.submit(body);
   }else{
    const attempt=await store.byKey(body.key);
    requireThat(attempt&&attempt.quote.id===body.quoteId,'booking_not_found',404);
    b=await service.reconcile(attempt.id);
   }
   return send(200,{state:b.state,reference:b.reference,reason:exposed.has(b.reason)?b.reason:null});
  }catch(e){
   const safe=e instanceof BookingError;
   send(safe?e.status:503,{error:safe&&exposed.has(e.code)?e.code:'temporarily_unavailable'});
  }finally{active--;}
 });
}
