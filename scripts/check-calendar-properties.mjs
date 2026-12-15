// Isolated seven-apartment exercise. Neither credentials nor a running service are needed.
import assert from 'node:assert/strict';
import {calendarProperties} from '../src/data/calendar-bases.mjs';
import {createCalendarReader} from '../server/calendar.mjs';

const expected = [
  ['saphir',133655,4], ['rubin',133683,4], ['opal',133658,4],
  ['tuerkis',133656,4], ['topas',133657,5], ['bernstein',133660,2], ['smaragd',133659,2]
];
assert.equal(calendarProperties.size, expected.length);
const unverified = new Map();
const rows = {};
const counts = new Map();
let clock = Date.UTC(2027,0,1,12);
const params = (apartment,month='2027-03') => new URLSearchParams({apartment,month});
const env = {SMOOBU_API_KEY:'synthetic', SMOOBU_API_SECRET:'synthetic'};
const gated = createCalendarReader(env,()=>assert.fail('Unconfirmed upstream request'),()=>clock,unverified);

for (const [index,[id,providerId,capacity]] of expected.entries()) {
  const prop = calendarProperties.get(id);
  assert.equal(prop.providerId,providerId);
  assert.equal(prop.capacity,capacity);
  assert.deepEqual(prop.rateBase,{currency:'EUR'});
  unverified.set(id,{...prop,rateBase:null});
  assert.equal((await gated(params(id)))[0],400);
  if(id!=='saphir'){
    assert.equal(prop.fallbackPath,null);
  }
  rows[providerId]={
    '2027-02-28':{available:index%2},
    '2027-03-01':{price:100+index,available:1-index%2,min_length_of_stay:index+1},
    '2027-03-02':{price:80,available:1,currencyCode:'USD'},
    '2027-04-01':{price:200+index,available:index%2}
  };
}

let detailCurrency = 'EUR';
const fetchFixture = async url => {
  if (url.pathname.startsWith('/api/apartments/')) return Response.json({currency:detailCurrency});
  for(const id of url.searchParams.getAll('apartments[]')){
    assert(Object.hasOwn(rows,id));
    const key = id+'/'+url.searchParams.get('end_date');
    counts.set(key,(counts.get(key)??0)+1);
  }
  // Deliberately include other apartments, even when the requested apartment is missing.
  return Response.json({data:Object.fromEntries(Object.entries(rows).filter(([,v])=>v!==null))});
};
const read = createCalendarReader(env,fetchFixture,()=>clock);
await Promise.all(expected.map(async ([id,providerId],index)=>{
  const [march,repeat,april] = await Promise.all([read(params(id)),read(params(id)),read(params(id,'2027-04'))]);
  assert.deepEqual(march,repeat);
  assert.equal(march[0],200);
  const m=march[1], a=april[1];
  assert.equal(m.apartment,id);
  assert.equal(m.priceBasis,'dailyBase');
  assert.ok(!Object.hasOwn(m,'baseGuests'));
  assert.equal(m.currency,'EUR');
  assert.equal(m.days[0].priceCents,(100+index)*100);
  assert.equal(m.days[0].availability,index%2?'unavailable':'available');
  assert.equal(m.days[0].boundary,index%2?'start':'end');
  assert.equal(m.days[0].minimumNights,index+1);
  assert.equal(m.days[1].priceCents,null);
  assert.equal(m.days[2].availability,'unknown');
  assert.equal(a.days[0].priceCents,(200+index)*100);
  assert.deepEqual(await read(params(id)),march);
  assert.equal(counts.get(providerId+'/2027-03-31'),1);
  assert.equal(counts.get(providerId+'/2027-04-30'),1);
}));
assert.equal(read.snapshot().groupedMonths,2);
const availabilityReader=createCalendarReader({...env},fetchFixture,()=>clock,unverified);
for(const [id] of expected){
  const query=params(id);
  query.set('view','availability');
  const [status,data]=await availabilityReader(query);
  assert.equal(status,200);
  assert.equal(data.currency,null);
  assert.equal(data.priceBasis,null);
  assert(data.days.every(day=>day.priceCents===null && day.priceStatus==='unknown'));
}
// A price edit becomes visible when the cached month expires.
for (const [,providerId] of expected) rows[providerId]['2027-03-01'].price += 12.50;
clock += 299999;
for (const [index,[id]] of expected.entries()) {
  assert.equal((await read(params(id)))[1].days[0].priceCents,(100+index)*100);
}
clock++;
for (const [index,[id]] of expected.entries()) {
  assert.equal((await read(params(id)))[1].days[0].priceCents,(100+index)*100+1250);
}
detailCurrency='USD';
clock+=300000;
for (const [id] of expected) {
  const [,data]=await read(params(id));
  assert.equal(data.currency,null);
  assert.equal(data.priceBasis,null);
  assert.ok(data.days.every(day=>day.priceCents===null));
  assert.notEqual(data.days[0].availability,'unknown');
}
detailCurrency='EUR';
rows[133683]=null;
clock+=300000;
assert.deepEqual(await read(params('rubin')),[503,{error:'calendar_stale'}]);
assert.equal((await read(params('opal')))[1].days[0].priceCents,11450);
assert.deepEqual(await read(params('rubin')),[503,{error:'calendar_stale'}]);
console.log('Sieben Kalender isoliert geprüft: Zuordnung, Freigabe, Preise, Belegung, Grenzen, Mindestdauer, Währung, Lücken, Parallelzugriff und Cache je Apartment/Monat.');

const {rangeIssue}=await import('../src/lib/calendar-selection.mjs');
const now=new Date('2027-01-15T10:00:00Z');
const lookup=date=>({availability:date==='2027-04-02'?'unavailable':'available',minimumNights:2});
assert.equal(rangeIssue('2027-03-30','2027-04-02',lookup,now),'');
assert.match(rangeIssue('2027-03-30','2027-04-03',lookup,now),/belegt/);
assert.match(rangeIssue('2027-03-30','2027-03-31',lookup,now),/Mindestaufenthalt/);
assert.match(rangeIssue('2027-03-30','2027-04-02',d=>d==='2027-04-01'?null:lookup(d),now),/nicht für alle/);
assert.match(rangeIssue('2027-01-15','2027-01-18',lookup,now),/persönlich/);
