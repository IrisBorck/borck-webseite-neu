import {searchApartments} from '../../src/data/apartment-search.mjs';
import {bookingWindow,addDays} from '../../src/lib/booking-window.mjs';
import {validDate} from '../../src/lib/travel-search.mjs';
import {requireThat} from '../booking/domain.mjs';

import {pageKey,sourceGroup,sources} from '../../src/lib/statistics-pages.mjs';
const apartments=new Set(searchApartments.map(a=>a.id));
export function statistics(db,environment,clock=()=>new Date()){
 requireThat(['test','production'].includes(environment),'invalid_environment');
 async function record(event,page,source='',month=''){
  // Statistics failures never change the booking or availability response.
  try{
   await db.query('INSERT INTO aq_site_counts VALUES ($1,$2,$3,$4,$5,$6,1) ON CONFLICT(day,environment,event,page,source,stay_month) DO UPDATE SET hits=aq_site_counts.hits+1',
    [bookingWindow(clock()).today,environment,event,page,source,month]);
  }catch{ /* No request details in logs. */ }
 }
 return {
  page:async(path,referrer,origin)=>{const page=pageKey(path);if(page)await record('page',page,sourceGroup(referrer,origin));},
  classifiedPage:async(path,source)=>{const page=pageKey(path);if(page&&sources.includes(source))await record('page',page,source);},
  availability:async(id,arrival,status)=>{
   if(!apartments.has(id))return;
   await record('availability',id);
   if(status==='unavailable'&&validDate(arrival))await record('occupied',id,'',arrival.slice(0,7));
  },
  search:async(arrival,results)=>{
   await record('availability','apartments');
   if(validDate(arrival))for(const item of results){
    if(item.status==='unavailable'&&apartments.has(item.id))await record('occupied',item.id,'',arrival.slice(0,7));
   }
  },
  form:async id=>{if(apartments.has(id))await record('form',id);},
  async report(input){
   const today=bookingWindow(clock()).today;
   const starts={today,week:addDays(today,-6),month:addDays(today,-29),year:today.slice(0,4)+'-01-01'};
   if(input.preset!==undefined)requireThat(Object.hasOwn(starts,input.preset)&&input.from===undefined&&input.until===undefined,'invalid_period');
   const from=input.from??starts[input.preset??'month'],until=input.until??today;
   requireThat(validDate(from)&&validDate(until)&&from<=until&&until<=today&&from>=addDays(until,-365),'invalid_period');
   const totals=(await db.query('SELECT event,page,source,stay_month,sum(hits)::text AS hits FROM aq_site_counts WHERE environment=$1 AND day BETWEEN $2 AND $3 GROUP BY event,page,source,stay_month ORDER BY event,page,source,stay_month',[environment,from,until])).rows;
   // This query runs only inside the corresponding isolated booking database.
   // Return totals only. Reopening a confirmation never creates another count.
   const bookings=(await db.query(`SELECT count(*)::text AS count,COALESCE(sum((q.document->'price'->>'totalCents')::bigint),0)::text AS cents
    FROM aq_bookings b JOIN aq_quotes q ON q.id=b.quote_id WHERE b.pilot_marker IS NULL AND b.state='confirmed'
    AND q.document->'selection'->>'apartment' IS NOT NULL AND
    (b.updated_at AT TIME ZONE 'Europe/Berlin')::date BETWEEN $1 AND $2`,[from,until])).rows[0];
   // Audit date is the local verification day. Never infer the provider's cancellation time.
   const reversals=(await db.query(`SELECT count(*) FILTER(WHERE state='cancelled')::int AS cancelled,
     count(*) FILTER(WHERE state='cancel_review')::int AS pending
     FROM aq_bookings WHERE pilot_marker IS NULL AND state IN ('cancelled','cancel_review')
     AND (updated_at AT TIME ZONE 'Europe/Berlin')::date BETWEEN $1 AND $2`,[from,until])).rows[0];
   return {from,until,environment,totals,bookings,reversals};
  }
 };
}
