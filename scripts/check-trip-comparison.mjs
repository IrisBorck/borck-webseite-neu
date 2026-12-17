// Built home UI, synthetic transport only. No persisted offers or real bookings.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
import {searchApartments} from '../src/data/apartment-search.mjs';
import {monthDates} from '../src/lib/calendar-month.mjs';
const dom=new JSDOM(await readFile('dist/index.html','utf8'),{
  url:'https://test.example.invalid/',runScripts:'outside-only',pretendToBeVisual:true
});
const w=dom.window,d=w.document;
const one=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)];
const panel=one('#trip-comparison');
const tick=()=>new Promise(r=>setTimeout(r,0));
const settle=()=>new Promise(r=>setTimeout(r,250));
const input=(el,n)=>{el.value=n;el.dispatchEvent(new w.Event('input',{bubbles:true}));};
const group=one('#home-adults16');
let now=Date.parse('2026-12-09T12:00Z');
w.Date=class extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
let requests=[],months=0;
for(const root of all('[data-calendar-id]'))root.dataset.endpoint='https://rates.example.invalid/calendar';
w.fetch=(url,options)=>{
  const p=url.searchParams;
  if(url.pathname==='/calendar'){
    months++;
    const month=p.get('month');
    return Promise.resolve({ok:true,json:async()=>({month,apartment:p.get('apartment'),currency:'EUR',priceBasis:'dailyBase',
      updatedAt:new Date(now).toISOString(),expiresAt:new Date(now+300000).toISOString(),servedAt:new Date(now).toISOString(),
      days:monthDates(month).map(date=>({date,availability:'available',minimumNights:2,priceStatus:'known',priceCents:10000}))})});
  }
  assert.equal(url.pathname,'/availability');
  return new Promise(resolve=>requests.push({resolve,signal:options.signal,travel:{arrival:p.get('arrival'),departure:p.get('departure'),guests:+p.get('guests')}}));
};
const rows=()=>searchApartments.map(({id},i)=>({id,status:'available',baseCents:20000+i*1000,currency:'EUR'}));
const reply=async(apartments=rows(),r=requests.at(-1),age=0)=>{
  r.resolve({ok:true,headers:{get:()=>age},json:async()=>({travel:r.travel,apartments})});await tick();
};
const noPrice=()=>{
  assert.equal(all('[data-offer] a,#trip-comparison .priced,[data-offer] dl').length,0);
  assert(!panel.querySelector('.choices').textContent.includes('€'));
};
try{
  const bundle=await build({entryPoints:['src/scripts/rate-calendar.ts'],write:false,bundle:true,format:'iife'});
  w.eval(bundle.outputFiles[0].text);await tick();
  assert(panel.hidden);
  input(one('#arrival'),'2026-12-20');input(one('#departure'),'2026-12-23');
  await settle();assert.equal(requests.length,1);assert.equal(months,0,'No calendar requests for collapsed panels without IntersectionObserver');
  assert(panel.parentElement.hasAttribute('data-central-comparison'));
  assert(panel.open && !panel.hidden);
  const mixed=rows();
  for(const [i,status] of ['available','unavailable','minimum_stay','restriction','unknown','price_unknown','available'].entries()){
    mixed[i].status=status;mixed[i].minimumNights=5;
  }
  await reply(mixed.reverse());
  assert.equal(all('[data-offer] a').length,2);
  for(const [i,pattern] of [/307,40/,/belegt/,/Mindestaufenthalt: 5/,/nicht direkt buchbar/,/Verfügbarkeit derzeit/,/Preis derzeit/,/367,40/].entries()){
    const id=searchApartments[i].id;
    for(const s of ['[data-jump='+id+']','[data-calendar-id='+id+'] [data-offer]'])assert.match(one(s).textContent,pattern);
  }
  input(group,3);noPrice();await settle();
  const old=requests.at(-1);
  input(group,1);input(group,3);input(group,2);await settle();
  assert.equal(requests.length,3);assert(old.signal.aborted);
  await reply();await reply(mixed,old);
  assert.equal(all('[data-offer] a').length,7);
  one('[data-calendar-panel=rubin]').open=true;await tick();await tick();
  assert.equal(months,1);
  input(one('[data-calendar-id=rubin] [data-person=adults16]'),3);await settle();await reply();
  assert.equal(all('[data-offer] a').length,5);
  assert.equal(panel.previousElementSibling.dataset.apartment,'rubin');
  assert.equal(all('[data-jump]:not([hidden])').length,6);
  assert(all('[data-person=adults16]').every(el=>el.value==='3'));
  assert.match(one('[data-jump=smaragd]').textContent,/höchstens 2/);
  panel.open=false;
  now+=300100;
  w.dispatchEvent(new w.Event('focus'));noPrice();await settle();
  assert.equal(requests.length,5);
  await reply(rows().map(item=>({...item,status:'unavailable'})));
  assert(!panel.open);noPrice();
  assert.match(one('[data-jump=opal]').textContent,/belegt/);
  input(group,2);await settle();
  requests.at(-1).resolve({ok:false,status:429});await tick();noPrice();
  assert(!one('[data-compare-retry]').hidden);
  w.dispatchEvent(new w.Event('focus'));await settle();assert.equal(requests.length,6);
  for(const mutate of [a=>a.pop(),a=>a[1].id=a[0].id,a=>a[1].currency='USD',a=>a[0].baseCents=-1,a=>a[0].id='other',a=>{}]){
    one('[data-compare-retry]').click();await settle();
    const a=rows();mutate(a);await reply(a,requests.at(-1),requests.length===12?30:0);
    noPrice();assert(!one('[data-compare-retry]').hidden);
  }
  one('[data-compare-retry]').click();await settle();await reply();
  assert.equal(all('[data-offer] a').length,7);
  input(one('#departure'),'');noPrice();assert(panel.hidden);
  console.log('Gemeinsame Angebote: Zuordnung, 7 Statusfälle, Kapazität, Entprellung, verspätete Antwort, Ablauf, 429, Wiederholung, ungültige Daten und Löschen OK.');
}finally{w.close();}
