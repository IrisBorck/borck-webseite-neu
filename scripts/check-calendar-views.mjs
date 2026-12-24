// Exercise the built component and its real browser script offline. The seven
// roots below only exist in jsdom; no fixture rates or pages enter the build.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {calendarProperties} from '../src/data/calendar-bases.mjs';
import {monthDates,shiftMonth} from '../src/lib/calendar-month.mjs';

const html = await readFile('dist/apartments/saphir/index.html','utf8');
const dom = new JSDOM(html,{url:'https://calendar.example.invalid/',runScripts:'outside-only'});
const w = dom.window;
try {
  const template = w.document.querySelector('[data-rate-calendar]');
  const roots = [];
  for (const [id] of calendarProperties) {
    const root = template.cloneNode(true);
    root.dataset.apartment = id;
    root.dataset.endpoint = '/fixture';
    if (id !== 'saphir') {
      const contact = w.document.createElement('p');
      contact.dataset.fallback = '';
      contact.innerHTML = '<a href="/kontakt/">Verfügbarkeit persönlich erfragen</a>';
      root.querySelector('[data-fallback]').replaceWith(contact);
    }
    roots.push(root);
  }
  w.document.body.replaceChildren(...roots);
  let broken = false;
  w.fetch = async url => {
    const id = url.searchParams.get('apartment'), month = url.searchParams.get('month');
    const index = roots.findIndex(root=>root.dataset.apartment===id);
    assert(index>=0);
    const now=Date.now();
    return {ok:true,json:async()=>({apartment:broken && id==='rubin'?'opal':id,month,
      priceBasis:'dailyBase',currency:'EUR',updatedAt:new Date(now).toISOString(),expiresAt:new Date(now+300000).toISOString(),
      days:monthDates(month).map(date=>({date,availability:index%2?'unavailable':'available',
        boundary:null,minimumNights:2,priceStatus:'known',priceCents:(100+index)*100}))})};
  };
  const script = await build({entryPoints:['src/scripts/rate-calendar.ts'],bundle:true,format:'iife',write:false});
  w.eval(script.outputFiles[0].text);
  // Check the reserved row count before the synthetic fetch resolves.
  const loadingRows=roots.map(root=>{
    assert(root.querySelector('table').hidden);
    assert.equal(root.querySelectorAll('[data-day]').length,0);
    const count=Number(root.querySelector('[data-calendar-message]').dataset.loadingWeeks);
    assert([4,5,6].includes(count));
    return count;
  });
  const tick = ()=>new Promise(resolve=>setTimeout(resolve,0));
  await tick();
  for (const [index,root] of roots.entries()) {
    assert.equal(root.querySelector('table').hidden,false);
    assert.equal(root.querySelectorAll('tbody tr').length,loadingRows[index]);
    assert(!root.querySelector('[data-loading-weeks]'));
    assert.equal(root.querySelector('[data-fallback]').hidden,true);
    const cell = root.querySelector('td.day:not(.past)');
    assert(cell);
    assert.equal(cell.classList.contains('unavailable'),Boolean(index%2));
    if (!(index%2)) assert.match(cell.querySelector('small').textContent,new RegExp(String(100+index)));
  }
  const rubin = roots.find(root=>root.dataset.apartment==='rubin');
  const opal = roots.find(root=>root.dataset.apartment==='opal');
  const opalDate = ()=>opal.querySelector('time').dateTime;
  const before = opalDate();
  broken = true;
  rubin.querySelector('[data-next]').click();
  await tick();
  assert(rubin.querySelector('table').hidden);
  assert(!rubin.querySelector('[data-loading-weeks]'));
  assert(!rubin.querySelector('[data-fallback]').hidden);
  assert.match(rubin.querySelector('[data-calendar-message]').textContent,/persönlich/);
  broken = false;
  rubin.querySelector('[data-next]').click();
  await tick();
  assert(!rubin.querySelector('table').hidden);
  assert.equal(rubin.querySelector('time').dateTime.slice(0,7),shiftMonth(before.slice(0,7),2));
  assert.equal(opalDate(),before);
  console.log('Sieben isolierte Kalenderansichten: Tagesdaten, Monatsnavigation, fremde Antwort, Rückfall und Wiederherstellung geprüft.');
} finally {
  w.close();
}
