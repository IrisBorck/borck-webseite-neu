// Run against the local, private preview build. No source material or real requests.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {previewBase} from '../src/data/site.mjs';
import {monthDates} from '../src/lib/calendar-month.mjs';
import {searchApartments} from '../src/data/apartment-search.mjs';

assert(process.argv[2],'Pfad zum privaten Vorschaubuild fehlt');
const root=resolve(process.argv[2]);
const site='https://guide.example.invalid',home=site+previewBase+'/';
const rates='https://rates.example.invalid';
const now=new Date('2026-12-22T11:00:00Z');
const trip={adults16:'1',children3to15:'1',infants2:'1',arrival:'2027-03-08',departure:'2027-03-15'};
const ids=searchApartments.map(({id})=>id);

async function local(route,errors){
  const request=route.request(),url=new URL(request.url());
  if(request.method()==='GET' && url.href.startsWith(home)){
    const path=resolve(root,decodeURIComponent(url.pathname.slice(previewBase.length+1))+(url.pathname.endsWith('/')?'index.html':''));
    if(!path.startsWith(root+sep))return route.abort();
    if(!path.endsWith('.html'))return route.fulfill({path});
    const body=(await readFile(path,'utf8'))
      .replace(/connect-src [^;]+;/,'connect-src '+rates+';')
      .replace(/<[^>]*\bdata-endpoint[^>]*>/g,tag=>tag.replace(/data-endpoint(?:="[^"]*")?/,
        'data-endpoint="'+rates+(tag.includes('data-rate-calendar')?'/calendar':'/availability')+'"'));
    return route.fulfill({body,contentType:'text/html'});
  }
  if(request.method()==='GET' && url.origin===rates){
    const headers={'access-control-allow-origin':site};
    if(new URL(request.frame().url()).pathname===previewBase+'/reisefuehrer/')errors.push('Angebotsabfrage im Reiseführer');
    if(url.pathname==='/calendar'){
      const {apartment,month}=Object.fromEntries(url.searchParams);
      return route.fulfill({headers,json:{apartment,month,currency:'EUR',priceBasis:'dailyBase',
        updatedAt:now.toISOString(),expiresAt:new Date(+now+300000).toISOString(),
        days:monthDates(month).map(date=>({date,availability:'available',minimumNights:2,priceStatus:'known',priceCents:10000,boundary:null}))}});
    }
    if(url.pathname==='/availability'){
      const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
      if(arrival!==trip.arrival || departure!==trip.departure || guests!=='2')errors.push('Reisedaten unerwartet verändert');
      return route.fulfill({headers,json:{travel:{arrival,departure,guests:Number(guests)},
        apartments:ids.map(id=>({id,status:'available',baseCents:70000,currency:'EUR'}))}});
    }
  }
  errors.push('Unerwartete Anfrage');
  return route.abort();
}

async function check(browser,width){
  const context=await browser.newContext({locale:'de-DE',timezoneId:'Europe/Berlin',reducedMotion:'reduce',
    viewport:{width,height:886},isMobile:width<700,hasTouch:width<700,offline:true});
  try{
    const errors=[];
    await context.route('**/*',r=>local(r,errors));
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',err=>errors.push(err.message));
    await page.clock.setFixedTime(now);
    const el=sel=>page.locator(sel);
    const click=async sel=>{
      const path=await el(sel).evaluate(a=>a.pathname);
      if(width<700)await el(sel).tap();else await el(sel).click();
      if(path)await page.waitForURL(u=>u.pathname===path);
      await page.waitForLoadState('load');
    };
    const fields=async form=>{
      for(const [key,value] of Object.entries(trip))assert.equal(await el(form+' [name='+key+']').inputValue(),value,form+' '+key);
      assert.deepEqual(errors,[]);
    };
    const tripDays=()=>el('[data-event-id]:not([hidden])').evaluateAll(rows=>rows.map(r=>r.dataset.start));
    const back='[data-guide-return]';
    const guide=home+'reisefuehrer/';
    const walks='[data-guide-link]';
    const checkWalks=async()=>assert.deepEqual(await el(walks).evaluateAll(rows=>rows.map(r=>r.dataset.guideLink)),['deich','lagune','hundestrand']);
    const openEvents=async()=>{
      await click('.quick a[href="#termine"]');
      await el('#aq-event-search').waitFor();
    };
    await page.goto(guide);
    assert.equal(await el(back).evaluate(a=>a.href),home+'apartments/');
    await openEvents();
    assert(await el('#aq-use-trip').isHidden());
    await click(back);
    await el('#directory-search').waitFor();
    await page.goto(home);
    await checkWalks();
    for(const [key,value] of Object.entries(trip))await el('#availability-form [name='+key+']').fill(value);
    await click('[data-calendar-jump=topas]');
    await el('[data-calendar-id=topas] table').waitFor();
    await click('[data-guide-link=lagune]');
    await el('.walks #lagune.selected').waitFor();
    await page.goBack();
    await el('[data-calendar-panel=topas][open]').waitFor();
    await fields('#availability-form');
    await click('[data-home-compare]');
    await fields('#directory-search');
    for(const id of ['rubin','topas'])await el('[data-pick='+id+']').check();
    await click('[data-feature=sea]');
    await click('#show-matrix');
    await el('#differences').check();

    for(const id of ids){
      await el('#result-summary').filter({hasText:'7 von 7'}).waitFor();
      await click(id==='topas'?'thead [data-column=topas] a':'#'+id+' [data-travel-link]');
      const form=id==='saphir'?'#saphir-travel-form':'#detail-travel';
      await fields(form);
      await checkWalks();
      await el('[data-booking-flow]').waitFor();
      await el('[data-calendar-month="2027-03"] table').waitFor();
      const price=await el('[data-stay-price]').innerText();
      if(id==='topas'){
        await click('[data-rate-calendar] [data-next]');
        await el('[data-calendar-month="2027-04"] table').waitFor();
      }
      await click('[data-guide-link=hundestrand]');
      await el('.walks #hundestrand.selected').waitFor();
      const url=new URL(page.url());
      assert.equal(url.pathname,previewBase+'/reisefuehrer/');
      assert.equal(url.search,'?von='+id);
      assert.deepEqual(Object.fromEntries(new URLSearchParams(url.hash.split('?')[1])),{...trip,guests:'2'});
      assert.equal(await el(back).evaluate(a=>new URL(a.href).pathname),previewBase+'/apartments/'+id+'/');
      if(id==='topas'){
        await openEvents();
        assert.equal(await el('#aq-date-from').inputValue(),'');
        await click('#aq-use-trip');
        assert.equal(await el('#aq-date-from').inputValue(),trip.arrival);
        assert.equal(await el('#aq-date-to').inputValue(),trip.departure);
        assert.deepEqual(await tripDays(),['2027-03-12','2027-03-12','2027-03-14','2027-03-15']);
        for(const key of ['from','to'])await el('#aq-date-'+key).fill('2027-03-14');
        await click('#aq-event-search [type=submit]');
        assert.deepEqual(await tripDays(),['2027-03-14']);
      }
      await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      assert(await el(back).evaluate(a=>{
        const r=a.getBoundingClientRect();
        return scrollY>0 && r.top>=0 && r.bottom<=innerHeight && a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      }),id+' Rückweg am Seitenende');
      if(id==='rubin')await page.goBack();else await click(back);
      await page.waitForURL(u=>u.pathname===previewBase+'/apartments/'+id+'/');
      await fields(form);
      await el('[data-booking-flow]').waitFor();
      await el('[data-calendar-month="'+(id==='topas'?'2027-04':'2027-03')+'"] table').waitFor();
      assert.equal(await el('[data-stay-price]').innerText(),price);
      await click('[data-back-apartments]');
      await fields('#directory-search');
      await el('[data-feature=sea][aria-pressed=true]').waitFor();
      assert(await el('#comparison-panel').isVisible());
      assert(await el('#differences').isChecked());
      assert.deepEqual(await el('thead [data-column]:visible').evaluateAll(cols=>cols.map(c=>c.dataset.column).sort()),['rubin','topas']);
    }
    assert.deepEqual(errors,[]);
    console.log(width+' px · Direkteinstieg, Startseite, alle sieben Wege zum Hundestrand, Reiseübernahme, Terminänderung, Rückkehr mit Monat und Vergleich geprüft.');
  }finally{await context.close();}
}
const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try{
  for(const width of [390,1440])await check(browser,width);
}finally{await browser.close();}
