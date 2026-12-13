// Exercise the built home component with a controlled client clock and delayed responses.
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import assert from 'node:assert/strict';
import {calendarProperties} from '../src/data/calendar-bases.mjs';
import {monthDates} from '../src/lib/calendar-month.mjs';

const dom=new JSDOM(await readFile('dist/index.html','utf8'),{
  url:'https://test.example.invalid/',runScripts:'outside-only',pretendToBeVisual:true
});
const w=dom.window,doc=w.document;
try{
  const root=doc.querySelector('[data-calendar-id=saphir]');
  const form=doc.querySelector('#availability-form');
  doc.body.replaceChildren(form,root);
  root.dataset.endpoint='https://rates.example.invalid/calendar';
  const get=selector=>root.querySelector(selector);
  const person=key=>get('[data-person='+key+']');
  const input=(el,n)=>{el.value=n;el.dispatchEvent(new w.Event('input',{bubbles:true}));};
  const day=d=>get('[data-day="'+d+'"]');
  const offer=()=>get('[data-offer]').textContent;
  const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
  let now=Date.parse('2026-12-09T12:00Z'),visible=true;
  w.Date=class extends Date {constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
  Object.defineProperty(doc,'visibilityState',{get:()=>visible?'visible':'hidden'});
  let seq=0;
  const tasks=new Map();
  w.setTimeout=(fn,ms)=>{tasks.set(++seq,{fn,due:now+ms});return seq;};
  w.clearTimeout=id=>tasks.delete(id);
  async function advance(ms){
    now+=ms;
    for(const [id,t] of tasks)if(t.due<=now){tasks.delete(id);t.fn();}
    await tick();
  }
  let mode='ok',rate=10000,late,release,booked=false;
  const loads=[],queries=[];
  w.fetch=async url=>{
    const params=url.searchParams;
    if(url.pathname==='/availability'){
      const {arrival,departure,guests}=Object.fromEntries(params);
      queries.push(guests);
      const baseCents=rate*3+(Number(guests)-2)*3000;
      if(mode==='slowOffer')await new Promise(r=>late=r);
      return {ok:true,json:async()=>({travel:{arrival,departure,guests:+guests},
        apartments:[...calendarProperties.keys()].map(id=>({id,currency:'EUR',status:'available',baseCents}))})};
    }
    const month=params.get('month');
    loads.push(month);
    if(mode==='pause'){mode='ok';await new Promise(r=>release=r);}
    if(mode==='failed')return {ok:false};
    const iso=n=>new Date(n).toISOString();
    const served=now+12000; // Device clock is twelve seconds behind.
    const updated=served-(mode==='expired'?301000:mode==='cached'?240000:mode==='edge'?299600:0);
    return {ok:true,json:async()=>({apartment:'saphir',month,priceBasis:'dailyBase',currency:'EUR',
      updatedAt:iso(updated),expiresAt:iso(updated+300000),servedAt:iso(served),
      days:monthDates(month).map(date=>({date,availability:date==='2027-01-02'||(booked && date==='2026-12-31')?'unavailable':'available',
        minimumNights:2,priceStatus:'known',priceCents:rate,boundary:date==='2027-01-02'?'start':null}))})};
  };
  const script=await build({entryPoints:['src/scripts/rate-calendar.ts'],bundle:true,format:'iife',write:false});
  w.eval(script.outputFiles[0].text);
  await tick();
  day('2026-12-30').click();get('[data-next]').click();await tick();
  day('2027-01-02').click();await advance(250);
  assert.match(offer(),/300,00/);
  const baseDay=day('2027-01-01').textContent;
  mode='slowOffer';input(person('adults16'),3);await advance(250);
  assert.equal(form.elements.adults16.value,'3');
  mode='ok';input(person('children3to15'),1);input(person('infants2'),1);
  assert(!get('[data-offer] a'));await advance(250);
  late();await tick();
  assert.match(offer(),/360,00/);
  assert.match(offer(),/1 Kind, 1 Kleinkind/);
  assert.equal(day('2027-01-01').textContent,baseDay);
  assert.deepEqual(queries,['2','3','4']);
  input(person('children3to15'),2);await advance(250);
  assert.match(offer(),/höchstens 4/);assert(!get('[data-offer] a'));
  input(form.elements.adults16,2);await advance(250);
  assert.equal(person('adults16').value,'2');
  assert.equal(form.elements.infants2.value,'1');
  rate=11000;mode='pause';await advance(300000);
  w.dispatchEvent(new w.Event('focus'));doc.dispatchEvent(new w.Event('visibilitychange'));
  assert.equal(loads.length,3);
  assert(!get('table').hidden && day('2027-01-01').disabled);
  assert(get('.endpoint') && get('.in-range'));
  assert(!get('table').textContent.includes('€')&&!get('[data-offer] a'));
  release();await tick();await advance(250);
  assert.equal(loads.length,4);assert.match(offer(),/390,00/);
  assert.match(day('2027-01-01').textContent,/110/);
  assert.equal(form.elements.arrival.value,'2026-12-30');
  assert.equal(form.elements.departure.value,'2027-01-02');
  visible=false;await advance(600000);
  assert.equal(loads.length,4);
  visible=true;mode='failed';doc.dispatchEvent(new w.Event('visibilitychange'));await tick();
  assert(!get('[data-calendar-retry]').hidden && !get('table').hidden);
  w.dispatchEvent(new w.Event('focus'));await advance(600000);
  assert.equal(loads.length,5,'No automatic retry loop');
  mode='expired';get('[data-calendar-retry]').click();await tick();
  assert(!get('[data-calendar-retry]').hidden && !get('table').textContent.includes('€'));
  mode='cached';booked=true;get('[data-calendar-retry]').click();await tick();await advance(250);
  assert.match(offer(),/belegt/);assert(!get('[data-offer] a'));
  assert(get('[data-calendar-retry]').hidden);
  mode='ok';booked=false;await advance(60000);await advance(250);
  assert.match(offer(),/390,00/);assert(get('[data-offer] a'));
  assert.equal(loads.length,10,'Cached month received only its remaining minute');
  mode='edge';await advance(300100);
  assert.equal(loads.length,11);
  assert(!get('table').hidden && !get('[data-offer] a'));
  mode='ok';await advance(500);await advance(250);
  assert.equal(loads.length,13,'One bounded retry after the cached response, then the adjacent month');
  assert(get('[data-offer] a'));
  console.log('Kalender: Uhrversatz, Ablauf, Rückkehr, Fehler, Wiederholung, Belegungswechsel, Gruppe und verspätete Preise geprüft.');
}finally{w.close();}
