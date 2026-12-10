// Synthetic rates only. No external API or booking.
import assert from 'node:assert/strict';
import {createCalendarReader} from '../server/calendar.mjs';
import {monthDates,shiftMonth} from '../src/lib/calendar-month.mjs';
import {createHash,createHmac} from 'node:crypto';

assert.equal(shiftMonth('2027-12',1),'2028-01');
assert.equal(monthDates('2028-02').length,29);
assert.equal(monthDates('2027-02').length,28);
const env={SMOOBU_API_KEY:'fixture',SMOOBU_API_SECRET:'fixture'};
let clock=Date.UTC(2028,0,1,12), calls=0, fail=false;
const read=createCalendarReader(env,async(url,{headers})=>{
  if(url.pathname==='/api/apartments/133655') return Response.json({currency:'EUR'});
  calls++;
  assert.equal(url.pathname,'/api/rates');
  assert.equal(url.searchParams.get('start_date'),'2028-01-31');
  assert.equal(url.searchParams.get('end_date'),'2028-02-29');
  const canonical=['GET',url.pathname,url.search.slice(1),headers['X-Timestamp'],headers['X-Nonce'],
    createHash('sha256').update('').digest('hex'),'fixture'].join('\n');
  assert.equal(headers['X-Signature'],createHmac('sha256','fixture').update(canonical).digest('base64'));
  if(fail)return new Response(null,{status:502});
  const rows={};
  for(const [date,available,price] of [['2028-01-31',1,123],['2028-02-01',0,145.5],['2028-02-02',0,155],['2028-02-03',1,null],['2028-02-05',1,199.99]]){
    rows[date]={available,price,min_length_of_stay:5};
  }
  return Response.json({data:{133655:rows}});
},()=>clock);
const params=new URLSearchParams({apartment:'saphir',month:'2028-02'});
const [[status,result],again]=await Promise.all([read(params),read(params)]);
assert.equal(status,200);assert.deepEqual(again,[200,result]);assert.equal(calls,1);
assert.deepEqual(result.days.slice(0,5).map(d=>d.boundary),['start',null,'end',null,null]);
assert.equal(result.days[0].priceCents,14550);assert.equal(result.days[4].priceCents,19999);
assert.equal(result.days[2].availability,'available');assert.equal(result.days[2].minimumNights,5);
assert.equal(result.days[2].priceCents,null);assert.equal(result.days[3].availability,'unknown');
assert.equal(result.priceBasis,'dailyBase');assert.equal(result.currency,'EUR');
clock+=299999;await read(params);assert.equal(calls,1);
clock++;fail=true;assert.deepEqual(await read(params),[503,{error:'calendar_stale'}]);
fail=false;assert.equal((await read(params))[0],200);
for(const query of ['month=2028-02&apartment=unbekannt','month=2038-02&apartment=saphir','month=2028-00&apartment=saphir','month=2028-02&month=2028-03','apartment=saphir&month=2028-02&extra=1']){
  assert.equal((await read(new URLSearchParams(query)))[0],400);
}
console.log('Kalender: synthetische Tagesdaten, Monatsgrenzen, HMAC, Cache, parallele Anfragen, Ausfälle und Eingabegrenzen geprüft.');
const missingApartment=createCalendarReader(env,async()=>Response.json({data:{}}),()=>clock);
assert.deepEqual(await missingApartment(params),[503,{error:'calendar_unavailable'}]);
