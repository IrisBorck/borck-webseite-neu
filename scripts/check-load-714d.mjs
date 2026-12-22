// Fixed local clock and synthetic provider. Never use environment credentials.
// HTTP clients connect only to an ephemeral loopback listener.
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {once} from 'node:events';
import {get} from 'node:http';
import {setTimeout as delay} from 'node:timers/promises';
import {publicOrigin} from '../src/data/site.mjs';
import {createAvailabilityServer} from '../server/http.mjs';
import {providerBudget} from '../server/provider-budget.mjs';
import {searchApartments} from '../src/data/apartment-search.mjs';
import {monthDates,shiftMonth} from '../src/lib/calendar-month.mjs';
import {addDays} from '../src/lib/booking-window.mjs';

const RealDate=Date;
const initial=Date.parse('2026-12-15T13:00:00Z');
let clock=initial;
globalThis.Date=class extends RealDate{
  constructor(...a){super(...(a.length?a:[clock]));}
  static now(){return clock;}
};
globalThis.fetch=()=>assert.fail('Only the injected fixture may be used');
const preview='https://irisborck.github.io';
const web='https://example.test';
const token='only-for-synthetic-internal-tests';
const ids=searchApartments.map(a=>String(a.providerId));
const months=Array.from({length:18},(_,i)=>shiftMonth('2026-12',i));
const calendars=months.flatMap(m=>searchApartments.map(({id})=>'/calendar?apartment='+id+'&month='+m));
const offers=Array.from({length:48},(_,i)=>'/availability?arrival='+addDays('2027-03-01',i)+'&departure='+addDays('2027-03-08',i)+'&guests=2');
const guests=(n,paths)=>Array.from({length:n},()=>paths).flat();
const ca=calendars.slice(0,8);
const newCounts=()=>({rates:0,currency:0,stay:0,peak:0,inflight:0});
function endpointType(url) {
  if(url.pathname==='/api/rates')return 'rates';
  if(url.pathname.startsWith('/api/apartments/'))return 'currency';
  assert.equal(url.pathname,'/booking/checkApartmentAvailability');
  return 'stay';
}
function fixture({url,params,kind},state){
  if(kind==='currency')return Response.json({currency:state.currency??'EUR'});
  if(kind==='stay'){
    if(state.brokenStay)return Response.json({prices:{}});
    const {apartments,guests:people}=JSON.parse(params.body);
    assert.deepEqual(apartments.map(String),ids);
    return Response.json({availableApartments:apartments,prices:Object.fromEntries(apartments.map(a=>
      [a,{price:500+people,currency:'EUR'}])),errorMessages:{}});
  }
  const month=url.searchParams.get('end_date').slice(0,7);
  const days=monthDates(month);
  const previous=addDays(days[0],-1);
  assert.equal(url.searchParams.get('start_date'),previous);
  assert.equal(url.searchParams.get('end_date'),days.at(-1));
  const apartments=url.searchParams.getAll('apartments[]');
  assert.deepEqual([...new Set(apartments)].sort(),apartments);
  assert(apartments.length>0 && apartments.every(id=>ids.includes(id)));
  const expected=apartments.map(id=>'apartments%5B%5D='+id)
    .concat('end_date='+days.at(-1),'start_date='+previous).join('&');
  assert.equal(url.search.slice(1),expected);
  // Reverse order and distinguish amounts so an index-based mapper cannot pass.
  const data={};
  for(const id of apartments.reverse()){
    if(id===state.missing)continue;
    const rows={[previous]:{available:0}};
    for(const d of days)if(d!==state.missingDay){
      rows[d]={available:1,price:100+ids.indexOf(id)+(state.bump??0),min_length_of_stay:3};
    }
    data[id]=rows;
  }
  return Response.json({data});
}
async function withServer(run,options={},withStats=true){
  clock=initial;
  const env={SMOOBU_API_KEY:'fixture',SMOOBU_API_SECRET:'fixture-signing',SMOOBU_CUSTOMER_ID:'1',
    SMOOBU_PRICE_UNIT:'major',AQUAMARIN_BACKGROUND_TOKEN:token,...options};
  const state={counts:newCounts(),analytics:0};
  const nonces=new Set();
  const provider=async(input,params)=>{
    const url=new URL(input),kind=endpointType(url);
    const {headers,body,signal,redirect,method}=params;
    const nonce=headers['X-Nonce'];
    assert.equal(url.origin,'https://login.smoobu.com');
    assert.equal(method,kind==='stay'?'POST':'GET');
    assert.equal(redirect,'error');
    assert.equal(params.cache,'no-store');
    assert.equal(headers['X-API-Key'],'fixture');
    assert.ok(nonce&&!nonces.has(nonce));nonces.add(nonce);
    const canonical=[method,url.pathname,url.search.slice(1),headers['X-Timestamp'],nonce,
      createHash('sha256').update(body??'').digest('hex'),'fixture'].join('\n');
    assert.equal(headers['X-Signature'],createHmac('sha256','fixture-signing').update(canonical).digest('base64'));
    const counts=state.counts;
    counts[kind]++;
    counts.peak=Math.max(counts.peak,++counts.inflight);
    try{
      if(state.gate)await state.gate;
      if(state.lag)await delay(state.lag,undefined,{signal});
      if(state.status)return new Response('{}',{status:state.status,headers:{'X-RateLimit-Retry-After':String(clock/1000+18)}});
      const response=fixture({url,params,kind},state);
      if(state.age)response.headers.set('Age',String(state.age));
      return response;
    }finally{counts.inflight--;}
  };
  const metrics={origin:web,stats:{search(){state.analytics++;}}};
  const server=createAvailabilityServer(env,undefined,withStats?metrics:null,provider);
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const read=(path,headers={})=>new Promise((resolve,reject)=>{
    get({host:'127.0.0.1',port:server.address().port,path,headers,agent:false},res=>{
      let body='';
      res.on('data',x=>body+=x);
      res.on('error',reject);
      res.on('end',()=>{try{resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(body)});}catch(e){reject(e);}});
    }).on('error',reject);
  });
  const burst=async(paths,headerFor=()=>({}))=>{
    // Let all local requests enter before sending any response, as in the original benchmark.
    const {promise,resolve}=Promise.withResolvers();
    state.gate=promise;
    let seen=0;
    const count=()=>{if(++seen===paths.length)resolve();};
    server.on('request',count);
    const timer=setTimeout(()=>resolve(),3000);
    try{
      const data=await Promise.all(paths.map((p,i)=>read(p,headerFor(i))));
      assert.equal(seen,paths.length);
      return data;
    }finally{clearTimeout(timer);server.off('request',count);state.gate=null;resolve();}
  };
  try{await run({state,server,read,burst,budget:providerBudget(env)});}
  finally{await new Promise(r=>server.close(r));}
}

function checkResults(paths,results){
  for(const [index,{status,body,headers}] of results.entries()){
    assert.equal(status,200,JSON.stringify(body));
    assert.equal(headers['cache-control'],'no-store');
    const url=new URL(paths[index],web);
    if(url.pathname==='/calendar'){
      const id=url.searchParams.get('apartment');
      assert.equal(body.apartment,id);
      assert.equal(body.month,url.searchParams.get('month'));
      assert.equal(body.days.length,monthDates(body.month).length);
      assert.equal(body.days[0].priceCents,10000+100*searchApartments.findIndex(a=>a.id===id));
      assert.equal(body.days[0].boundary,'end');
      assert.equal(body.days[0].minimumNights,3);
      assert(body.updatedAt<=body.servedAt&&body.servedAt<body.expiresAt);
    }else{
      const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
      assert.deepEqual(body.travel,{arrival,departure,guests:Number(guests)});
      assert.equal(body.apartments.length,7);
      assert.equal(body.apartments[0].baseCents,(500+Number(guests))*100);
    }
  }
}

const cases=[
  ['warm4',guests(4,ca),0,0,0,true],
  ['warm20',guests(20,ca),0,0,0,true],
  ['cold4',guests(4,ca),2,7,0],
  ['cold30',calendars.slice(0,30),5,7,0],
  ['same20',guests(20,[offers[0]]),0,0,1],
  ['different10',offers.slice(0,10),0,0,10],
  ['different10_1s',offers.slice(0,10),0,0,10,false,1000]
];
for(const [name,paths,rates,currency,stay,warm,lag] of cases){
  await withServer(async({state,server,burst})=>{
    if(warm){
      checkResults(ca,await burst(ca));
      state.counts=newCounts();
      clock+=61000;
    }
    state.lag=lag;
    const start=performance.now();
    const results=await burst(paths);
    const ms=Math.ceil(performance.now()-start);
    checkResults(paths,results);
    const stats=server.performanceSnapshot();
    assert.equal(state.counts.inflight,0);
    assert(state.counts.peak<=4);
    assert.equal(state.counts.currency,currency);
    assert.equal(state.counts.stay,stay);
    // On a very slow runner requests may span more than one 15ms batch.
    // The exact single-window count is additionally asserted in check-calendar-properties.
    if(rates)assert(state.counts.rates>=rates && state.counts.rates<=new Set(paths).size);
    else assert.equal(state.counts.rates,0);
    if(warm)assert.equal(stats.calendarHits,paths.length);
    if(name==='same20')assert.equal(stats.searchJoins,19);
    if(lag)assert(ms<12000);
    assert(!JSON.stringify(stats).match(/fixture|2027-|127\.0\.0|saphir|synthetic-internal/));
    console.log(JSON.stringify({name,queries:paths.length,ok:results.length,rejected:0,...state.counts,ms}));
  });
}

// Public origin must reach both real HTTP paths even when no metrics collector exists.
await withServer(async({state,read})=>{
  for(const path of [ca[0],offers[0]]){
    const value=await read(path,{origin:publicOrigin});
    checkResults([path],[value]);
    assert.equal(value.headers['access-control-allow-origin'],publicOrigin);
    assert.equal((await read(path,{origin:web})).status,403);
  }
  assert.equal(state.analytics,0);
},{},false);

await withServer(async({state,burst,read,server})=>{
  const paths=[offers[0],offers[0],offers[0].replace('guests=2','guests=3'),
    '/availability?guests=2&departure=2027-03-08&arrival=2027-03-01',offers[0]];
  const results=await burst(paths,i=>i===0?{origin:preview}:i===1||i===3?{origin:web}:{});
  checkResults(paths,results);
  assert.equal(state.counts.stay,2);
  assert.equal(state.analytics,2);
  assert.equal(results[0].headers['access-control-allow-origin'],preview);
  assert.equal(results[1].headers['access-control-allow-origin'],web);
  assert.equal(results[4].headers['access-control-allow-origin'],undefined);
  assert.equal((await read(offers[0])).status,200);
  assert.equal(state.counts.stay,3,'completed searches are not reused');
  const bad=await read(offers[0]+'&guests=3');
  assert.equal(bad.status,400);
  assert.equal(state.counts.stay,3);
  assert.equal(server.performanceSnapshot().searchJoins,3);
  state.brokenStay=true;
  const malformed=await burst(guests(5,[offers[0]]));
  assert(malformed.every(x=>x.status===502));
  assert.equal(state.counts.stay,4);
  state.brokenStay=false;
  state.age=240;
  assert.equal((await read(offers[0])).status,502);
  assert.equal((await read(ca[0])).status,503);
  state.age=0;
  checkResults([offers[0]],[await read(offers[0])]);
});

await withServer(async({state,read,burst,server})=>{
  const seven=ca.slice(0,7);
  const initialData=await burst(seven);
  checkResults(seven,initialData);
  clock+=61000;
  const adjacent=await read(ca[7]);
  assert.equal(state.counts.currency,7);
  assert.equal(server.performanceSnapshot().currencyHits,1);
  assert.equal(adjacent.body.expiresAt,initialData[0].body.expiresAt,'currency age caps stored rates');
  clock+=239000;
  state.counts=newCounts();state.bump=25;
  const repeated=await burst(guests(4,seven));
  assert.equal(state.counts.currency,7);
  assert(repeated.every(x=>x.status===200&&x.body.days[0].priceCents>=12500));
  assert.equal(server.performanceSnapshot().calendarJoins,21);
  clock+=300000;
  state.missing=ids[1];state.missingDay='2026-12-04';
  const partial=await burst(seven);
  assert.equal(partial[1].status,503);
  assert.equal(partial[1].body.error,'calendar_stale');
  for(const i of [0,2,3,4,5,6]){
    assert.equal(partial[i].status,200);
    assert.equal(partial[i].body.apartment,searchApartments[i].id);
    assert.equal(partial[i].body.days[3].availability,'unknown');
    assert.equal(partial[i].body.days[3].priceCents,null);
  }
  clock+=300000;
  state.status=503;
  const unavailable=await burst(guests(4,[ca[0]]));
  assert(unavailable.every(x=>x.status===503&&x.body.error==='calendar_stale'&&!x.body.days));
  state.status=null;state.bump=0;state.missingDay=null;
  checkResults([ca[0]],[await read(ca[0])]);
});
await withServer(async({state,read,burst})=>{
  checkResults(ca,await burst(ca));
  state.status=429;
  const busy=await read(offers[0]);
  assert.equal(busy.status,429);
  assert.equal(busy.headers['retry-after'],'18');
  assert.equal((await read(offers[1])).status,429);
  assert.equal(state.counts.stay,1,'provider cooldown must block a second call');
  checkResults(ca,await burst(ca));
});
await withServer(async({state,burst})=>{
  // Fresh process state, single-rate fallback mode, no leaked cooldown/cache.
  checkResults(ca,await burst(ca));
  assert.equal(state.counts.rates,8);
  assert.equal(state.counts.currency,7);
},{AQUAMARIN_RATES_BATCH:'off'});

await withServer(async({state,read,server,budget})=>{
  const gate=Promise.withResolvers();
  state.gate=gate.promise;
  try{
    assert.equal((await read(offers[0],{'X-Aquamarin-Background':'1'})).status,403);
    assert.equal((await read(offers[0],{'X-Aquamarin-Background':token,Origin:preview})).status,403);
    assert.equal((await read(ca[0],{'X-Aquamarin-Background':token})).status,403);
    const pending=Promise.all(offers.slice(0,10).map((query,i)=>read(query,
      i===0?{'X-Aquamarin-Background':token}:{})));
    for(let i=0;i<200 && state.counts.stay<4;i++)await delay(5);
    assert.equal(state.counts.stay,4);
    const booked=await budget.run('booking',async()=>42);
    assert.equal(booked,42);
    assert.equal(state.counts.stay,4,'a reserved slot remains available during the search burst');
    gate.resolve();
    assert((await pending).every(x=>x.status===200));
    assert.equal(server.performanceSnapshot().background,1);
    assert.equal(budget.snapshot().lanes.background,1);
    assert.equal(budget.snapshot().lanes.search,9);
  }finally{gate.resolve();}
});
console.log('D.1 · lokale HTTP-Prüfung mit künstlichen Anbieterdaten bestanden.');
