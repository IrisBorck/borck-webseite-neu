// Exercise the shared public price flow against static pages and artificial rates.
// All requests are intercepted. No external, booking or contact requests are sent.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {monthDates} from '../src/lib/calendar-month.mjs';
import {calendarProperties} from '../src/data/calendar-bases.mjs';
import {previewBase,publicOrigin} from '../src/data/site.mjs';

const origin='https://detail.example.invalid';
const base=previewBase+'/';
const ids=[...calendarProperties.keys()];
const local=id=>origin+base+'apartments/'+id+'/';
const trip='?arrival=2027-03-08&departure=2027-03-15&guests=2&adults16=1&children3to15=1&infants2=1';
const instant=new Date('2026-12-09T12:00:00Z');
const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try{
  const context=await browser.newContext({locale:'de-DE',reducedMotion:'reduce',viewport:{width:390,height:844}});
  const errors=[];
  let offers=0,mode='available';
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(route.request().method()!=='GET'){
      errors.push('Unexpected request method');return route.abort();
    }
    if(url.origin===origin && url.pathname.startsWith(base)){
      const path=resolve('dist',decodeURIComponent(url.pathname.slice(base.length))+(url.pathname.endsWith('/')?'index.html':''));
      if(url.pathname.endsWith('/')){
        const html=(await readFile(path,'utf8'))
          .replace(/((?:data-detail-offer="[^"]+"|data-saphir-booking)\s+)data-endpoint(?:="")?(?=\s)/g,'$1data-endpoint="https://rates.example.invalid/availability"')
          .replace(/(data-rate-calendar[^>]*?\s)data-endpoint(?:="")?(?=\s)/g,'$1data-endpoint="https://rates.example.invalid/calendar"')
          .replace("connect-src 'none';","connect-src https://rates.example.invalid;");
        return route.fulfill({body:html,contentType:'text/html'});
      }
      return route.fulfill({path});
    }
    if(url.pathname==='/calendar'){
      const id=url.searchParams.get('apartment'),month=url.searchParams.get('month');
      return route.fulfill({json:{apartment:id,month,priceBasis:'dailyBase',currency:'EUR',
        updatedAt:instant.toISOString(),expiresAt:new Date(+instant+300000).toISOString(),
        days:monthDates(month).map(date=>({date,availability:'available',minimumNights:5,priceStatus:'known',priceCents:10000,boundary:null}))}});
    }
    if(url.pathname==='/availability'){
      offers++;
      const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
      if([...url.searchParams.keys()].some(k=>!['arrival','departure','guests'].includes(k)))errors.push('Unexpected search data');
      const apartments=ids.map((id,i)=>mode==='minimum' && departure==='2027-03-11'
        ?{id,status:'minimum_stay',minimumNights:5}
        :mode==='occupied' && ['rubin','saphir'].includes(id)?{id,status:'unavailable'}
        :{id,status:'available',baseCents:70000+i*100,currency:'EUR'});
      if(mode==='partial')apartments.pop();
      return route.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},apartments}});
    }
    return route.abort();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(4500);
  page.on('pageerror',err=>errors.push(err.message));
  await page.clock.setFixedTime(instant);
  const el=sel=>page.locator(sel);
  const cents=async sel=>Number((await el(sel).textContent()).replace(/\D/g,''));
  const checkWidth=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
  const go=async(id='rubin',params=trip)=>{await page.goto(local(id)+params);assert.deepEqual(errors,[]);};
  for(const [index,id] of ids.entries()){
    if(id==='saphir')continue;
    const before=offers;
    await go(id);
    await el('[data-booking-flow]').waitFor();
    assert.equal(await el('[data-saphir-booking],[data-preview-handoff],[data-booking-preview]').count(),0);
    for(const k of ['arrival','departure','adults16','children3to15','infants2'])
      assert.equal(await el('#detail-travel [name='+k+']').inputValue(),new URLSearchParams(trip).get(k));
    for(const link of ['[data-back-apartments]','[data-apartment-alternative]']){
      const href=await el(link).getAttribute('href');
      assert.equal(new URL(href).searchParams.get('infants2'),'1');
    }
    const total=70000+index*100+2240;
    assert.equal(await cents('[data-price-sum]'),total);
    await el('[data-extra=linen]').selectOption('2');
    assert.equal(await cents('[data-stay-price]'),total+2400);
    assert.equal(await cents('[data-price-sum]'),total+2400);
    assert.equal(await cents('[data-offer] .sum dd'),total+2400);
    await el('#tax-special').check();
    await el('#tax-people select').selectOption('gdb80');
    assert.equal(await cents('[data-price-sum]'),total+2400-640);
    assert.equal(await cents('[data-offer] .sum dd'),total+2400-640);
    assert(!page.url().includes('gdb80'));
    assert(!(await el('#buchung [data-inquire]').getAttribute('href')).includes('gdb80'));
    assert.equal(offers,before+1);
    const booking=el('[data-existing-booking]');
    assert(await booking.isVisible());
    assert.equal(await booking.getAttribute('href'),publicOrigin+'/'+id);
    assert.match(await booking.innerText(),/bisherigen Website/);
    assert.match(await el('[data-next-note]').innerText(),/reserviert nichts/);
    assert.equal(await booking.getAttribute('rel'),'noreferrer');
    await checkWidth();
  }
  await el('#buchung [data-inquire]').click();
  await page.waitForFunction(()=>document.querySelector('#contact-message')?.value);
  assert.match(await el('#contact-message').inputValue(),/08\.03\.2027[\s\S]*Kleinkinder bis 2 Jahre: 1[\s\S]*Bettwäsche: 2/);
  assert.equal(new URL(page.url()).hash,'');
  const five=trip.replace('guests=2','guests=5').replace('adults16=1','adults16=4');
  const before=offers;
  for(const id of ['saphir','bernstein']){
    await go(id,five);
    assert(await el('[data-booking-flow]').isHidden());
    assert.match(await el('[data-primary-status]').textContent(),/Mehr Platz/);
    assert.equal(new URL(await el('[data-back-apartments]').getAttribute('href')).searchParams.get('guests'),'5');
    assert.equal(offers,before);
  }
  await go('topas',five);
  await el('[data-booking-flow]').waitFor();
  assert.equal(await cents('[data-tax-price]'),4*2240);
  mode='occupied';
  await go('saphir');
  await el('[data-other-offers]').waitFor();
  assert(await el('[data-booking-flow]').isHidden());
  await go();
  await el('[data-other-offers]').waitFor();
  assert(await el('[data-booking-flow]').isHidden());
  assert.equal(new URL(await el('[data-other-offers] a').first().getAttribute('href')).searchParams.get('guests'),'2');
  mode='minimum';
  await go('rubin',trip.replace('03-15','03-11'));
  await el('[data-minimum-option]').click();
  await el('[data-booking-flow]').waitFor();
  assert.equal(await el('#detail-travel [name=departure]').inputValue(),'2027-03-13');
  mode='available';
  await el('[data-rate-calendar]').scrollIntoViewIfNeeded();
  await el('[data-day="2027-03-08"]').click();
  await el('[data-day="2027-03-11"]').click();
  await el('[data-calendar-minimum]').click();
  await el('[data-booking-flow]').waitFor();
  assert.equal(await el('#detail-travel [name=departure]').inputValue(),'2027-03-13');
  for(const width of [320,768,1440]){
    await page.setViewportSize({width,height:900});
    await checkWidth();
  }
  await page.clock.setFixedTime(new Date(+instant+300001));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert(await el('[data-booking-flow]').isHidden());
  assert.match(await el('[data-primary-status]').textContent(),/abgelaufen/);
  await page.clock.setFixedTime(instant);
  await go('saphir');
  await el('[data-booking-flow]').waitFor();
  await page.clock.setFixedTime(new Date(+instant+300001));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  assert(await el('[data-booking-flow]').isHidden());
  assert.match(await el('[data-primary-status]').textContent(),/abgelaufen/);
  await page.clock.setFixedTime(instant);
  await go('rubin');
  await el('[data-booking-flow]').waitFor();
  await el('[data-guide-link=hundestrand]').click();
  await el('.walks #hundestrand.selected').waitFor();
  const guide=new URL(page.url());
  assert.equal(guide.search,'?von=rubin');
  assert.match(await el('[data-guide-return]').textContent(),/Rubin/);
  await el('[data-guide-return]').click();
  await el('[data-booking-flow]').waitFor();
  const returned=new URL(page.url());
  assert.equal(returned.pathname,base+'apartments/rubin/');
  for(const [k,v] of new URLSearchParams(trip))assert.equal(returned.searchParams.get(k),v);
  await el('[data-back-apartments]').click();
  await el('[data-pick=rubin]').check();
  await el('[data-pick=opal]').check();
  await el('#opal h3 a').click();
  await el('[data-booking-flow]').waitFor();
  await el('[data-back-apartments]').click();
  await el('#show-matrix').click();
  assert(await el('[data-pick=rubin]').isChecked());
  assert(await el('[data-pick=opal]').isChecked());
  assert.equal(await el('[data-pick]:checked').count(),2);
  await el('#clear-comparison').click();
  await page.reload();
  await el('[data-pick=rubin]').waitFor();
  assert.equal(await el('[data-pick]:checked').count(),0);
  mode='partial';
  await go();
  await page.waitForFunction(()=>document.querySelector('[data-primary-status]').textContent.includes('nicht möglich'));
  assert(await el('[data-booking-flow]').isHidden());
  assert.deepEqual(errors,[]);
  console.log('Sechs weitere Wohnungen · Datenübernahme, Reisepreis, Extras, Kurabgabe, Anfrage, Alternativen, Mindestnächte, Ablauf und Teilantworten lokal geprüft.');
}finally{
  await browser.close();
}
