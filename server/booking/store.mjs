import {addDays} from '../../src/lib/booking-window.mjs';
import {isDeepStrictEqual} from 'node:util';
import {consentVersion} from './direct.mjs';
import {randomUUID} from 'node:crypto';
import {BookingError,SCOPE,assignedUnit} from './domain.mjs';
// Verify the exact set of held nights inside the same transaction as the decision.
export async function verifiedNightCount(db,id,selection){
 const rows=(await db.query('SELECT apartment,night::text FROM aq_stay_nights WHERE booking_id=$1 ORDER BY night FOR UPDATE',[id])).rows;
 const unit=assignedUnit(selection).id;
 return rows.length>0&&rows.every((r,i)=>r.apartment===unit&&r.night===addDays(selection.arrival,i))&&
  addDays(selection.arrival,rows.length)===selection.departure?rows.length:0;
}
async function loadBooking(db,id,lock=false){
 const r=(await db.query(`SELECT b.*, q.document AS quote FROM aq_bookings b
  JOIN aq_quotes q ON q.id=b.quote_id WHERE b.id=$1 ${lock?'FOR UPDATE OF b,q':''}`,[id])).rows[0];
 return r&&{...r,reservation_id:r.reservation_id===null?null:Number(r.reservation_id)};
}
// A concurrent lookup can finish first. Its result is not grounds to discard
// two proven references for this same dispatch. Keep any linked number and
// compare every other field, including the quote, contact and pilot marker.
function sameDispatch(expected,current){
 if(!current||expected.reservation_id!==null||expected.create_attempts!==1)return false;
 const {state,reason,reservation_id,updated_at}=current;
 if(!(state==='uncertain'||state==='confirmed'||(state==='review'&&reason==='reservation_mismatch')))return false;
 return isDeepStrictEqual({...expected,state,reason,reservation_id,updated_at},current);
}
export class PostgresStore {
 constructor(db){this.db=db;}
 async transaction(fn){
  // pg Pool provides dedicated clients; PGlite provides transaction for local SQL tests.
  if(this.db.transaction)return this.db.transaction(fn);
  const client=await this.db.connect();
  try{await client.query('BEGIN');const value=await fn(client);await client.query('COMMIT');return value;}
  catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
 }
 async saveQuote(q,owner=null){await this.db.query('INSERT INTO aq_quotes(id,document,expires_at,owner_hash) VALUES ($1,$2,$3,$4)',[q.id,q,q.expiresAt,owner]);return q;}
 async existing(quoteId,key){return (await this.db.query('SELECT id,request_hash FROM aq_bookings WHERE quote_id=$1 OR idempotency_key=$2',[quoteId,key])).rows;}
 async byKey(key){const r=await this.db.query('SELECT id FROM aq_bookings WHERE idempotency_key=$1',[key]);return r.rows[0]?this.get(r.rows[0].id):null;}
 async quote(id){return (await this.db.query('SELECT document FROM aq_quotes WHERE id=$1',[id])).rows[0]?.document;}
 async get(id){return loadBooking(this.db,id);}
 async claim({quoteId,key,hash,guest,now,expectedQuote}){
  return this.transaction(async db=>{
   // Serialize on the quote before checking keys; unique indexes handle cross-quote races.
   const q=(await db.query('SELECT document FROM aq_quotes WHERE id=$1 FOR UPDATE',[quoteId])).rows[0]?.document;
   if(!q)throw new BookingError('quote_not_found',404);
   if(expectedQuote&&!isDeepStrictEqual(q,expectedQuote))throw new BookingError('quote_changed',409);
   const old=(await db.query('SELECT id,request_hash FROM aq_bookings WHERE quote_id=$1 OR idempotency_key=$2',[quoteId,key])).rows;
   if(old.length){if(old.length!==1||old[0].request_hash!==hash)throw new BookingError('idempotency_conflict',409);return {id:old[0].id,fresh:false};}
   // Guest checkout additionally locks the current session offer in this transaction.
   if(this.checkCurrentQuote)await this.checkCurrentQuote(db,quoteId,q);
   if(Date.parse(q.expiresAt)<=now.getTime())throw new BookingError('quote_expired',409);
   const id=randomUUID();
   let guestId=null;
   const {travellers,digitalConsent,guestCard,...contact}=guest;
   if(q.selection.apartment)contact.termsAcceptedAt=now.toISOString();
   if(q.selection.apartment){
    guestId=randomUUID();
    await db.query('INSERT INTO aq_guests(id) VALUES($1)',[guestId]);
   }
   await db.query("INSERT INTO aq_bookings(id,quote_id,idempotency_key,request_hash,guest,guest_id,state) VALUES ($1,$2,$3,$4,$5,$6,'checking')",[id,quoteId,key,hash,contact,guestId]);
   if(guestId){
    for(const [i,t] of travellers.entries())await db.query('INSERT INTO aq_travellers VALUES($1,$2,$3,$4,$5)',[id,i,t.firstName,t.lastName,t.birthDate]);
    await db.query('INSERT INTO aq_guest_cards VALUES($1,$2,$3,$4)',[id,guestCard,digitalConsent?consentVersion:null,digitalConsent?now:null]);
   }
   try{
    await db.query("INSERT INTO aq_stay_nights SELECT $4,n::date,$1 FROM generate_series($2::date,$3::date-1,interval '1 day') n ORDER BY n",[id,q.selection.arrival,q.selection.departure,assignedUnit(q.selection).id]);
    if(!guestId)await db.query('INSERT INTO aq_pilot_slots(scope,booking_id) VALUES ($1,$2)',[SCOPE.id,id]);}
   catch(e){if(e.code==='23505')throw new BookingError('pilot_already_used',409);throw e;}
   await db.query("INSERT INTO aq_booking_events(booking_id,state) VALUES ($1,'checking')",[id]);return {id,fresh:true};
  });
 }
 async transition(id,from,state,reason=null,reservationId=null,{release=false,attempt=false,cancelDispatch=false,expected}={}){
  return this.transaction(async db=>{
   // Do not write a stale readback over a concurrent review, linked ID or cancellation.
   if(expected){
    const current=await loadBooking(db,id,true);
    if(!isDeepStrictEqual(current,expected)){
     // This exception can only add a review lock, never attach an ID, confirm,
     // release nights, change the attempt counter or overwrite a cancellation.
     if(state!=='review'||reason!=='multiple_reservations'||reservationId!==null||
        release||attempt||cancelDispatch||!sameDispatch(expected,current))return false;
     from=[current.state];
    }
    if(state==='confirmed'&&!await verifiedNightCount(db,id,current.quote.selection))throw new BookingError('night_lock_mismatch',409);
   }
   const r=await db.query(`UPDATE aq_bookings SET state=$3,reason=$4,
    reservation_id=COALESCE(reservation_id,$5::bigint),create_attempts=create_attempts+$6,updated_at=now()
    WHERE id=$1 AND state=ANY($2::text[]) AND ($5::bigint IS NULL OR reservation_id IS NULL OR reservation_id=$5)
    RETURNING id`,[id,from,state,reason,reservationId,cancelDispatch?-1:Number(attempt)]);
   if(!r.rows.length)return false;
   await db.query('INSERT INTO aq_booking_events(booking_id,state,reason) VALUES ($1,$2,$3)',[id,state,reason]);
   if(release){await db.query('DELETE FROM aq_pilot_slots WHERE booking_id=$1',[id]);await db.query('DELETE FROM aq_stay_nights WHERE booking_id=$1',[id]);}return true;
  });
 }
 // A short claim across guest, worker and operator processes. Never retain a
 // database connection or transaction while waiting for the provider.
 async guestCheck(booking,operation){
  const token=randomUUID();
  const claim=await this.db.query(`INSERT INTO aq_guest_checks(booking_id,token)
    VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING 1`,[booking.id,token]);
  if(!claim.rows.length)throw new BookingError('busy',409);
  try{
   const current=await this.get(booking.id);
   if(!isDeepStrictEqual(booking,current))throw new BookingError('booking_changed',409);
   return await operation();
  }finally{
   await this.db.query('DELETE FROM aq_guest_checks WHERE booking_id=$1 AND token=$2',[booking.id,token]);
  }
 }
 async preflight(){return (await this.db.query('SELECT * FROM aq_preflight WHERE scope=$1',[SCOPE.id])).rows[0];}
 async savePreflight(baseCents,now){await this.db.query('INSERT INTO aq_preflight(scope,base_cents,checked_at) VALUES ($1,$2,$3) ON CONFLICT(scope) DO UPDATE SET base_cents=$2,checked_at=$3',[SCOPE.id,baseCents,now]);}
}
