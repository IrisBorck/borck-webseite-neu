// Operator only. Never send a cancellation to the provider.
import {assignedUnit,requireThat,matchesIdentity} from './domain.mjs';
import {addDays} from '../../src/lib/booking-window.mjs';
import {isDeepStrictEqual} from 'node:util';

export async function verifyCancellation({store,provider,env={}},id,reservationId){
 requireThat(!env.BOOKING_ENABLE_LIVE_WRITE,'disable_writes_before_review',403);
 requireThat(Number.isSafeInteger(reservationId)&&reservationId>0&&typeof id==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id),'invalid_id');
 const b=await store.get(id);
 requireThat(b?.reservation_id===reservationId&&b.create_attempts===1&&b.quote.selection.apartment,'wrong_reservation',409);
 const s=b.quote.selection,apt=assignedUnit(s);
 const eligible=['confirmed','cancel_review','cancelled'];
 if(b.pilot_marker&&b.reason==='reservation_mismatch')eligible.push('review');
 requireThat(eligible.includes(b.state),'not_confirmed',409);
 if(b.state==='cancelled')return 'cancelled';
 let reason='cancellation_unverified';
 try{
  const raw=await provider.read(reservationId);
  if(raw?.type==='cancellation' && matchesIdentity(raw,b,provider.reservationChannelId) &&
    [raw.cancelled,raw.canceled].every(v=>v===undefined||v===true) &&
    [undefined,'cancelled','canceled','cancellation'].includes(raw.status))reason=null;
 }catch{reason='cancellation_read_failed';}
 const result=await store.transaction(async db=>{
  const locked=(await db.query(`SELECT b.state,b.reservation_id,b.pilot_marker,q.document FROM aq_bookings b
   JOIN aq_quotes q ON b.quote_id=q.id WHERE b.id=$1 FOR UPDATE OF b,q`,[id])).rows[0];
  requireThat(Number(locked?.reservation_id)===reservationId&&locked.pilot_marker===b.pilot_marker&&isDeepStrictEqual(locked.document,b.quote),'booking_changed',409);
  if(locked.state==='cancelled')return 'cancelled';
  requireThat(eligible.includes(locked.state),'booking_changed',409);
  const nights=(await db.query('SELECT apartment,night::text FROM aq_stay_nights WHERE booking_id=$1 ORDER BY night FOR UPDATE',[id])).rows;
  if(!nights.length||nights.some((r,i)=>r.apartment!==apt.id||r.night!==addDays(s.arrival,i))||
    addDays(s.arrival,nights.length)!==s.departure)reason='night_lock_mismatch';
  const state=reason?'cancel_review':'cancelled';
  if(!reason){
   const released=await db.query('DELETE FROM aq_stay_nights WHERE booking_id=$1 AND apartment=$2 AND night>=$3 AND night<$4',[id,apt.id,s.arrival,s.departure]);
   requireThat(released.rowCount===nights.length,'night_lock_mismatch',409);
  }
  await db.query('UPDATE aq_bookings SET state=$2,reason=$3,updated_at=now() WHERE id=$1',[id,state,reason]);
  await db.query('INSERT INTO aq_booking_events(booking_id,state,reason) VALUES ($1,$2,$3)',[id,state,reason||'provider_cancellation_verified']);
  return state;
 });
 if(result==='cancelled'&&provider.mode==='simulation')provider.records?.delete(reservationId);
 return result;
}
