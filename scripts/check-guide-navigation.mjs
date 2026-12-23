// Entirely local navigation in the preview or production build. No external requests.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {previewBase} from '../src/data/site.mjs';
import {monthDates} from '../src/lib/calendar-month.mjs';
import {searchApartments} from '../src/data/apartment-search.mjs';

assert(process.argv[2],'Pfad zum lokalen Build fehlt');
const base=process.argv[3]==='production'?'':previewBase;
const root=resolve(process.argv[2]);
const site='https://guide.example.invalid',home=site+base+'/';
const rates='https://rates.example.invalid';
const now=new Date('2026-12-23T11:00:00Z');
const trip={adults16:'1',children3to15:'1',infants2:'1',arrival:'2027-03-08',departure:'2027-03-15'};
const ids=searchApartments.map(({id})=>id);

async function local(route,errors){
  const request=route.request(),url=new URL(request.url());
  if(request.method()==='GET' && url.href.startsWith(home)){
    const path=resolve(root,decodeURIComponent(url.pathname.slice(base.length+1))+(url.pathname.endsWith('/')?'index.html':''));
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
    if(new URL(request.frame().url()).pathname===base+'/reisefuehrer/')errors.push('Angebotsabfrage im Reiseführer');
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
      assert.match(price,/\d+[,.]\d{2}/,'Reisepreis vor Aufruf des Reiseführers');
      if(id==='topas'){
        await click('[data-rate-calendar] [data-next]');
        await el('[data-calendar-month="2027-04"] table').waitFor();
      }
      await click('[data-guide-link=hundestrand]');
      await el('.walks #hundestrand.selected').waitFor();
      const url=new URL(page.url());
      assert.equal(url.pathname,base+'/reisefuehrer/');
      assert.equal(url.search,'?von='+id);
      assert.deepEqual(Object.fromEntries(new URLSearchParams(url.hash.split('?')[1])),{...trip,guests:'2'});
      assert.equal(await el(back).evaluate(a=>new URL(a.href).pathname),base+'/apartments/'+id+'/');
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
      await page.waitForURL(u=>u.pathname===base+'/apartments/'+id+'/');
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
async function checkStatic(browser){
  const files=await readdir(root,{recursive:true});
  assert(!files.some(name=>/(^|[\\/])(places\.json|events\.json|edition\.json|map\.png|buesum-kutter-freigegeben\.png)$|\.zip$/i.test(name)));
  const html=await readFile(resolve(root,'reisefuehrer/index.html'),'utf8');
  assert.doesNotMatch(html,/__LOCAL_GUIDE_SOURCE__|sourceUrl|checkedAt|data:image\/png;base64|Redaktionsnotiz/);
  const context=await browser.newContext({javaScriptEnabled:false,offline:true,viewport:{width:390,height:886}});
  const errors=[];
  try {
    await context.route('**/*',route=>local(route,errors));
    const page=await context.newPage();
    page.setDefaultTimeout(4500);
    await page.goto(home+'reisefuehrer/');
    assert.equal(await page.locator('.guide-entry:visible').count(),40);
    await page.locator('#tipp-parken-p1 summary').click();
    assert.match(await page.locator('#tipp-parken-p1 .guide-copy').innerText(),/Neuenkoog 1/);
    assert.deepEqual(errors,[]);
    console.log('Statische Gästeausgabe mit 40 aufklappbaren Tipps ohne JavaScript und ohne private Datendateien geprüft.');
  }finally{await context.close();}
}

async function checkGuide(browser,width) {
  const mobile=width<=760;
  const context=await browser.newContext({locale:'de-DE',timezoneId:'America/New_York',reducedMotion:'reduce',
    viewport:{width,height:886},isMobile:mobile,hasTouch:mobile,offline:true});
  const errors=[];
  let blockMap=false;
  try {
    await context.route('**/*',route=>{
      if(blockMap && route.request().url().endsWith('/images/guide-buesum.svg'))return route.abort();
      return local(route,errors);
    });
    const page=await context.newPage();
    page.setDefaultTimeout(4500);
    page.on('pageerror',err=>errors.push(err.message));
    await page.clock.setFixedTime(now);
    const el=s=>page.locator(s);
    const click=async s=>mobile?el(s).tap():el(s).click();
    const visible=async (s,n)=>assert.equal(await el(s+':visible').count(),n,s+' @ '+width);
    const visibleEntries=async n=>visible('.guide-entry',n);
    const resetEvents=async()=>click('.aq-reset');
    const search=async(from,to,category='')=>{
      await el('#aq-date-from').fill(from);
      await el('#aq-date-to').fill(to);
      await el('#aq-category').selectOption(category);
      await click('#aq-event-search [type=submit]');
    };
    await page.goto(home);
    if(mobile)await click('.menu-toggle');
    await click('#navigation a[href$="/reisefuehrer/"]');
    await page.waitForURL(home+'reisefuehrer/');
    await el('#theme').waitFor();
    assert.equal(await el('.walks li').count(),3);
    assert.equal(await el('.guide-entry').count(),40);
    assert.equal(await el('.guide-entry[data-food]').count(),13);
    assert.equal(await el('.guide-entry[data-km]').count(),17);
    assert.equal(await el('#theme option:not([value=alle])').count(),14);
    assert.equal(await el('#gastronomy option:not([value=alle])').count(),7);
    assert.equal(await el('.guide-pin[data-place]').count(),11);
    assert.equal(await el('[data-event-id]').count(),68);
    assert.equal(await el('#aq-status').textContent(),'66 Termine gefunden');
    assert(await el('#inhalt a[href^="https:"]').evaluateAll(links=>links.length>90&&links.filter(a=>a.origin!==location.origin).every(a=>
      a.target==='_blank'&&a.relList.contains('noopener')&&a.relList.contains('noreferrer')&&
      a.referrerPolicy==='no-referrer'&&!/arrival|departure|guests|adults16/.test(a.href))));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert(await el('.map-image').evaluate(img=>img.complete&&img.naturalWidth===800));
    assert.equal(await el('.map-credit').getAttribute('href'),'https://www.openstreetmap.org/copyright');
    await visibleEntries(mobile?6:40);
    if(mobile) {
      await visible('#guide-map',0);
      assert.equal(await el('#more-places').innerText(),'Alle 40 anzeigen');
      await el('#more-places').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      const position=await page.evaluate(()=>scrollY);
      await click('#more-places');
      await visibleEntries(40);
      assert.equal(await el('#more-places').innerText(),'Weniger anzeigen');
      await click('#more-places');
      await visibleEntries(6);
      assert(Math.abs(await page.evaluate(()=>scrollY)-position)<3,'Listenposition nach dem Einklappen');
      assert(await el('#more-places').evaluate(e=>e===document.activeElement));
    }
    if(mobile)await click('.guide-switch [data-view=map]');
    assert(await el('.map-frame').evaluate(frame=>{
      const rect=frame.getBoundingClientRect();
      return [...frame.querySelectorAll('.guide-pin')].every(pin=>{
        const r=pin.getBoundingClientRect();
        return r.left>=rect.left&&r.right<=rect.right&&r.top>=rect.top&&r.bottom<=rect.bottom;
      });
    }),'Alle Markierungen im Ortsausschnitt');
    if(mobile){
      await click('.guide-pin[data-place=phaeno]');
      await click('#visit-data .dialog-close');
      await click('.guide-switch [data-view=list]');
      await visible('#tipp-phaeno.chosen',1);
    }
    await click('.quick [data-filter-jump=essen]');
    assert.equal(await el('.guide-count').innerText(),'13 Treffer');
    if(mobile)assert.equal(await el('#more-places').innerText(),'Alle 13 anzeigen');
    await el('#gastronomy').selectOption('snack');
    await visibleEntries(2);
    await visible('#more-places',0);
    await visible('#tipp-g-raeucherkate',1);
    await visible('#tipp-g-hafeninsel',1);
    const snack='#tipp-g-raeucherkate summary';
    await el(snack).evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    const listTop=await page.evaluate(()=>scrollY);
    await click(snack);
    await visible('#visit-data',1);
    assert.match(await el('#visit-title').innerText(),/Räucherkate/);
    await page.keyboard.press('Escape');
    await el('#visit-data').waitFor({state:'hidden'});
    assert(Math.abs(await page.evaluate(()=>scrollY)-listTop)<3);
    if(mobile)await click('.guide-switch [data-view=map]');
    await visible('.guide-pin[data-place]',2);
    await visible('.guide-pin.chosen[data-place=g-raeucherkate]',1);
    await click('.guide-pin[data-place=g-hafeninsel]');
    assert.match(await el('#visit-title').innerText(),/Hafeninsel/);
    await click('#visit-data .dialog-close');
    await click('#plus');
    await click('#reset');
    if(mobile)await click('.guide-switch [data-view=list]');
    assert.equal(await el('#gastronomy').inputValue(),'snack');
    await visibleEntries(2);
    await visible('#tipp-g-hafeninsel.chosen',1);
    await el('#gastronomy').selectOption('international');
    await visible('#tipp-g-dario',1);
    if(mobile){
      await click('#tipp-g-dario summary');
      await click('#visit-data .dialog-close');
      await click('.guide-switch [data-view=map]');
      await visible('#map-extra button.chosen[data-place=g-dario]',1);
      await click('.guide-switch [data-view=list]');
      await visible('#tipp-g-dario.chosen',1);
    }
    await el('#theme').selectOption('hund');
    await visible('[data-guide-suggestion] a[href$="/apartments/bernstein/"]',1);
    await el('#theme').selectOption('alle');
    await el('#area').selectOption('50');
    assert.equal(await el('.guide-count').innerText(),'17 Treffer');
    for(const id of ['express','bad','bibliothek-am-meer','parken-p1']) {
      await click('#praktisch [data-place="'+id+'"]');
      await visible('#visit-data',1);
      assert.equal(await el('#visit-title').innerText(),await el('#tipp-'+id+' strong').textContent());
      if(id==='parken-p1') {
        const copy=await el('#visit-body').innerText();
        for(const word of ['Neuenkoog 1','Adventure-Golf','Beschilderung','gebührenfreies','längeres Parken'])assert(copy.includes(word));
      }
      await click('#visit-data .dialog-close');
    }
    await visible('[data-event-id]',6);
    await search('2026-12-28','2026-12-31','Schiff');
    assert.equal(await el('#aq-status').innerText(),'11 Termine gefunden');
    await search('2027-08-01','2027-08-14');
    await visible('[data-event-id]',6);
    for(const day of ['07','08']){
      await search('2027-08-'+day,'2027-08-'+day);
      await visible('[data-event-id]',1);
      await visible('[data-event-id=markt-alte-handwerke-2027-08-'+day+']',1);
    }
    for(const [a,b] of [['05','05'],['06','06'],['05','06']]){
      await search('2027-06-'+a,'2027-06-'+b);
      await visible('[data-event-id]',1);
      assert.match(await el('[data-event-id]:visible .meta').first().innerText(),/05.06.2027, 19 Uhr bis 06.06.2027, 1 Uhr/);
    }
    await search('2027-03-15','2027-03-08');
    await visible('[data-event-id]',0);
    assert.match(await el('#aq-status').innerText(),/gültigen Zeitraum/);
    await search('2027-08-15','2027-08-15');
    assert.equal(await el('#aq-status').innerText(),'Für deine Auswahl sind hier noch keine bestätigten Termine eingetragen.');
    await page.clock.setFixedTime(new Date('2027-06-05T22:59:00Z')); // Berlin 00:59
    await resetEvents();
    await visible('[data-event-id=meerzeit-poolparty-2027-06-05]',1);
    await page.clock.setFixedTime(new Date('2027-06-05T23:00:00Z')); // Berlin 01:00
    await resetEvents();
    await visible('[data-event-id=meerzeit-poolparty-2027-06-05]',0);
    await search('2027-06-06','2027-06-06');
    await visible('[data-event-id] .earlier',1);
    await page.clock.setFixedTime(new Date('2027-09-26T22:01:00Z'));
    await resetEvents();
    await visible('[data-event-id]',0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    blockMap=true;
    await page.reload();
    await el('#theme').waitFor();
    await visible('#guide-map',0);
    assert.equal(await el('#area').inputValue(),'50');
    await visibleEntries(mobile?6:17);
    await el('#area').selectOption('alle');
    await visibleEntries(mobile?6:40);
    await el('.guide-entry:visible summary').first().click();
    await visible('#visit-data',1);
    assert.deepEqual(errors,[]);
    console.log(width+' px · Menü, 40 Tipps, 14 Themen, 7 Rubriken, 11 Pins, Kartenausfall, Detailwechsel und 68 Termine in Berliner Zeit geprüft.');
  }finally{await context.close();}
}

const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try{
  await checkStatic(browser);
  for(const width of [320,390,1440])await checkGuide(browser,width);
  for(const width of [390,1440])await check(browser,width);
}finally{await browser.close();}
