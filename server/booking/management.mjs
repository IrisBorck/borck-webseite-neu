import {bookingLineLabel} from '../../src/lib/booking-line-label.mjs';
import {customerCsv} from './exports.mjs';
import {assignedUnit,requireThat,exactKeys} from './domain.mjs';
import {textField} from './direct.mjs';
import {validDate} from '../../src/lib/travel-search.mjs';
const join=` FROM aq_bookings b JOIN aq_quotes q ON q.id=b.quote_id LEFT JOIN aq_work_items w ON w.booking_id=b.id
 LEFT JOIN LATERAL (SELECT COALESCE(sum(amount_cents),0)::int AS paid FROM aq_receipts WHERE booking_id=b.id) r ON true`;
const open="(q.document->'price'->>'totalCents')::bigint-r.paid";
const tasks={
 new:"b.state='confirmed' AND b.pilot_marker IS NULL AND w.updated_at IS NULL",
 invoice:"b.state='confirmed' AND b.pilot_marker IS NULL AND NOT COALESCE(w.invoice_done,false)",
 cards:"b.state='confirmed' AND b.pilot_marker IS NULL AND NOT COALESCE(w.cards_done,false)",
 information:"b.state='confirmed' AND b.pilot_marker IS NULL AND NOT COALESCE(w.information_sent,false)"
};
const filters={...tasks,all:'true',cancelled:"b.state='cancelled'",confirmed:"b.state='confirmed'",review:"b.state IN ('uncertain','review','cancel_review')",payment:"b.state='confirmed' AND b.pilot_marker IS NULL AND "+open+'>0'};
export async function manage(store,action,input){
 if(action==='tasks'){
  exactKeys(input,[]);
  const counts=Object.entries(tasks).map(([key,where])=>
   'count(*) FILTER (WHERE '+where+')::int AS "'+key+'"');
  return (await store.db.query('SELECT '+counts.join(',')+' FROM aq_bookings b LEFT JOIN aq_work_items w ON w.booking_id=b.id')).rows[0];
 }
 if(action==='search'){
  exactKeys(input,['search','filter','from','until','offset']);
  const search=textField(input.search??'',100,true),filter=input.filter??'all',offset=input.offset??0;
  requireThat(Object.hasOwn(filters,filter)&&Number.isSafeInteger(offset)&&offset>=0,'invalid_filter');
  const from=input.from||null,until=input.until||null;
  requireThat((!from||validDate(from))&&(!until||validDate(until))&&(!from||!until||from<=until),'invalid_date');
  const sql=`SELECT b.id,q.document->'selection'->>'apartment' AS apartment,b.booking_no,b.state,b.created_at,q.document->'selection'->>'arrival' AS arrival,q.document->'selection'->>'departure' AS departure,
   concat_ws(' ',b.guest->>'firstName',b.guest->>'lastName') AS name,${open} AS outstanding${join}
   WHERE ${filters[filter]} AND (strpos(lower(concat_ws(' ',b.id::text,'B-'||b.booking_no,b.guest->>'firstName',b.guest->>'lastName')),lower($1))>0 OR $1='')
   AND ($2::text IS NULL OR q.document->'selection'->>'departure'>$2) AND ($3::text IS NULL OR q.document->'selection'->>'arrival'<=$3)
   ORDER BY b.created_at DESC,b.id LIMIT 50 OFFSET $4`;
  return (await store.db.query(sql,[search,from,until,offset])).rows;
 }
 if(action==='avs-settings'){
  exactKeys(input,['identifier']);
  const identifier=textField(input.identifier,80);
  await store.db.query('INSERT INTO aq_avs_settings VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET test_identifier=EXCLUDED.test_identifier',[identifier]);
  return {saved:true};
 }
 requireThat(typeof input?.id==='string'&&/^[0-9a-f-]{36}$/i.test(input.id),'invalid_id');
 const id=input.id;
 if(action==='detail'){
  const b=await store.get(id);requireThat(b,'booking_not_found',404);
  const rows=async(sql)=>(await store.db.query(sql,[id])).rows;
  const travellers=await rows('SELECT ordinal,first_name,last_name,birth_date::text FROM aq_travellers WHERE booking_id=$1 ORDER BY ordinal');
  const [card]=await rows('SELECT choice,consent_version,consented_at FROM aq_guest_cards WHERE booking_id=$1');
  const [work]=await rows('SELECT * FROM aq_work_items WHERE booking_id=$1');
  const receipts=await rows('SELECT amount_cents,paid_on::text,recorded_at,reason FROM aq_receipts WHERE booking_id=$1 ORDER BY recorded_at,id');
  const guestNumber=b.guest_id?(await store.db.query('SELECT guest_no FROM aq_guests WHERE id=$1',[b.guest_id])).rows[0]?.guest_no:null;
  const settings=(await store.db.query('SELECT test_identifier FROM aq_avs_settings')).rows[0];
  const price=b.quote.price;
  const lines=price.lines.map(line=>({...line,displayLabel:bookingLineLabel(line)}));
  const quote={...b.quote,price:{...price,lines}};
  return {id,pilot:!!b.pilot_marker,apartmentName:assignedUnit(quote.selection).name,bookingNumber:b.booking_no,guestNumber,testIdentifier:settings?.test_identifier||'',state:b.state,reason:b.reason,reservationId:b.reservation_id,guestId:b.guest_id,guest:b.guest,quote,travellers,card,work,receipts};
 }
 return store.transaction(async db=>{
  const b=(await db.query('SELECT state,document,b.guest,b.pilot_marker FROM aq_bookings b JOIN aq_quotes q ON b.quote_id=q.id WHERE b.id=$1 FOR UPDATE OF b',[id])).rows[0];
  requireThat(b,'booking_not_found',404);
  requireThat(!b.pilot_marker,'pilot_followup_disabled',409);
  if(action==='customer-export'){
   exactKeys(input,['id']);
   requireThat(b.state==='confirmed','not_confirmed',409);
   await db.query('INSERT INTO aq_work_items(booking_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
   const identity=[b.guest.firstName,b.guest.lastName,b.guest.email].map(v=>v.trim().toLowerCase());
   await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[JSON.stringify(identity)]);
   const existing=await db.query(`SELECT 1 FROM aq_work_items w JOIN aq_bookings b ON b.id=w.booking_id
    WHERE (w.customer_export_at IS NOT NULL OR w.external_customer<>'') AND lower(b.guest->>'firstName')=$1
    AND lower(b.guest->>'lastName')=$2 AND lower(b.guest->>'email')=$3 LIMIT 1`,identity);
   requireThat(!existing.rows.length,'customer_already_exported',409);
   const saved=await db.query("UPDATE aq_work_items SET customer_export_at=now(),revision=revision+1,updated_at=now() WHERE booking_id=$1 AND external_customer='' AND customer_export_at IS NULL RETURNING booking_id",[id]);
   requireThat(saved.rows.length,'customer_already_exported',409);
   return {csv:customerCsv(b.guest)};
  }
  if(action==='payment'){
   exactKeys(input,['id','key','cents','date','reason']);
   const {key,cents,date}=input,reason=textField(input.reason,200);
   requireThat(b.state==='confirmed'&&Number.isSafeInteger(cents)&&cents!==0&&validDate(date)&&/^[0-9a-f-]{36}$/i.test(key),'invalid_payment');
   const prior=(await db.query('SELECT booking_id,amount_cents,paid_on::text,reason FROM aq_receipts WHERE id=$1',[key])).rows[0];
   if(prior){requireThat(prior.booking_id===id&&prior.amount_cents===cents&&prior.paid_on===date&&prior.reason===reason,'payment_conflict',409);return {saved:true};}
   const paid=Number((await db.query('SELECT sum(amount_cents) AS n FROM aq_receipts WHERE booking_id=$1',[id])).rows[0].n);
   requireThat(paid+cents>=0&&paid+cents<=b.document.price.totalCents,'payment_out_of_range');
   await db.query('INSERT INTO aq_receipts(id,booking_id,amount_cents,paid_on,reason) VALUES($1,$2,$3,$4,$5)',[key,id,cents,date,reason]);
  }else{
   requireThat(!['cancelled','cancel_review'].includes(b.state),'booking_closed',409);
   requireThat(action==='work','not_found',404);
   exactKeys(input,['id','revision','invoice','invoiceDone','cardsDone','informationSent','note','customer']);
   const {revision,invoiceDone,cardsDone,informationSent}=input;
   requireThat([invoiceDone,cardsDone,informationSent].every(x=>typeof x==='boolean')&&Number.isSafeInteger(revision),'invalid_input');
   await db.query('INSERT INTO aq_work_items(booking_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
   const saved=await db.query('UPDATE aq_work_items SET invoice=$2,invoice_done=$3,cards_done=$4,information_sent=$5,note=$6,external_customer=$8,updated_at=now(),revision=revision+1 WHERE booking_id=$1 AND revision=$7 RETURNING revision',[id,textField(input.invoice,80,true),invoiceDone,cardsDone,informationSent,textField(input.note,2000,true),revision,textField(input.customer??'',80,true)]);
   requireThat(saved.rows.length,'edit_conflict',409);
  }
  return {saved:true};
 });
}
