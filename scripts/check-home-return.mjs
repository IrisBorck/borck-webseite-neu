// Built local files only. A reserved test origin serves fabricated, fixed calendar and travel data.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {searchApartments} from '../src/data/apartment-search.mjs';
import {apartmentBooking} from '../src/data/booking-policy.mjs';
import {distances} from '../src/data/distances.mjs';
import {house} from '../src/data/house.mjs';
import {previewBase} from '../src/data/site.mjs';
import {monthDates} from '../src/lib/calendar-month.mjs';

const root=resolve(process.argv[2]||'dist');
const home='https://home.example.invalid'+previewBase+'/';
const rates='https://rates.example.invalid';
const now='2026-12-21T11:00:00Z';
const trip={arrival:'2027-03-08',departure:'2027-03-15',adults16:'1',children3to15:'1',infants2:'1'};
const testText='PrivateTestMessage';
const ids=searchApartments.map(a=>a.id);

async function localRoute(route,loads,errors){
  const request=route.request(),url=new URL(request.url());
  if(request.method()==='GET'&&url.href.startsWith(home)){
    const path=resolve(root,decodeURIComponent(url.pathname.slice(previewBase.length+1))+(url.pathname.endsWith('/')?'index.html':''));
    if(!path.startsWith(root+sep))return route.abort();
    if(!path.endsWith('.html'))return route.fulfill({path});
    const body=(await readFile(path,'utf8'))
      .replace(/connect-src [^;]+;/,'connect-src '+rates+';')
      .replace(/<[^>]*\bdata-endpoint[^>]*>/g,tag=>tag.includes('id="contact-form"')?tag:
        tag.replace(/data-endpoint(?:="[^"]*")?/,'data-endpoint="'+rates+(tag.includes('data-rate-calendar')?'/calendar':'/availability')+'"'));
    return route.fulfill({body,contentType:'text/html'});
  }
  if(request.method()==='GET'&&url.origin===rates){
    const headers={'access-control-allow-origin':new URL(home).origin};
    if(url.pathname==='/calendar'){
      const {apartment,month}=Object.fromEntries(url.searchParams);
      loads.push(apartment);
      return route.fulfill({headers,json:{apartment,month,currency:'EUR',priceBasis:'dailyBase',
        updatedAt:now,expiresAt:'2026-12-21T11:05:00Z',
        days:monthDates(month).map(date=>({date,availability:'available',minimumNights:2,priceStatus:'known',priceCents:10000,boundary:null}))}});
    }
    if(url.pathname==='/availability'){
      const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
      return route.fulfill({headers,json:{travel:{arrival,departure,guests:Number(guests)},
        apartments:ids.map(id=>({id,status:'available',baseCents:70000,currency:'EUR'}))}});
    }
  }
  errors.push('Unexpected request '+request.method()+' '+url.origin);
  return route.abort();
}

async function checkCalendarBar(page,loads){
  const {width,height}=page.viewportSize();
  const touch=width===390;
  const bar=page.locator('.calendar-links');
  const jumps=bar.locator('a[data-calendar-jump]');
  assert.deepEqual(await jumps.evaluateAll(list=>list.map(a=>a.dataset.calendarJump)),ids);
  assert.equal(await bar.locator('svg').count(),ids.length);
  await page.evaluate(()=>document.fonts.ready);
  for(const w of touch?[320,360,768,width]:[width]){
    if(page.viewportSize().width!==w)await page.setViewportSize({width:w,height});
    const boxes=await jumps.evaluateAll(list=>list.map(a=>{
      const {top,left,right,width,height}=a.getBoundingClientRect();
      return {top,left,right,width,height,icon:a.querySelector('svg[aria-hidden=true]')?.getBoundingClientRect().width};
    }));
    for(const box of boxes){
      assert(box.icon>0&&box.width>=44&&box.height>=44,'Calendar link or icon too small at '+w);
      assert(box.left>=0&&box.right<=w,'Calendar link outside the viewport at '+w);
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+w);
    if(w===1440)assert(boxes.every(b=>Math.abs(b.top-boxes[0].top)<1),'Desktop calendar links must share a row');
  }
  for(const id of ids)await page.locator('[data-calendar-panel='+id+']').scrollIntoViewIfNeeded();
  await page.locator('#fragen').scrollIntoViewIfNeeded();
  assert.deepEqual(loads,[],'Scrolling must not fetch calendars');
  for(const [i,id] of ids.entries()){
    const label='Direkt zum Kalender von '+apartmentBooking[id].name;
    const jump=bar.getByRole('link',{name:label,exact:true});
    assert.equal(await jump.getAttribute('href'),'#'+id+'-calendar-title');
    const tooltip=jump.locator('[role=tooltip]');
    assert.equal((await tooltip.textContent()).trim(),label);
    await bar.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    if(touch){
      await jump.tap();
    }else{
      if(i===1){
        await page.mouse.move(1,1);
        await jumps.first().focus();
        await page.keyboard.press('Tab');
        assert(await jump.evaluate(a=>a.matches(':focus-visible')));
      }else await jump.hover();
      await page.waitForFunction(id=>{
        const tip=document.querySelector('[data-calendar-jump='+id+'] [role=tooltip]');
        const style=getComputedStyle(tip),box=tip.getBoundingClientRect();
        return style.visibility==='visible'&&Number(style.opacity)>0&&box.width>0&&
          box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight;
      },id);
      assert.deepEqual(loads,ids.slice(0,i),'Focus and hover must not fetch calendars');
      if(i===1){
        await page.keyboard.press('Escape');
        await tooltip.waitFor({state:'hidden'});
        await page.keyboard.press('Enter');
      }
      else await jump.click();
    }
    const panel=page.locator('[data-calendar-panel='+id+']');
    await panel.locator('table:visible [data-day]').first().waitFor();
    await bar.locator('[data-calendar-jump='+id+'][aria-current=true]').waitFor();
    assert.equal(await bar.locator('[aria-current=true]').count(),1);
    assert.equal(await page.locator('[data-calendar-panel][open]').count(),1);
    assert.deepEqual(loads,ids.slice(0,i+1),'Each direct link must load only its own month');
    await panel.locator('summary').first().click();
    await bar.locator('[aria-current=true]').waitFor({state:'detached'});
  }
}

async function checkHome(page,loads){
  const order=['.hero','#verfuegbarkeit','.calendar-links','#welcome-title','#recommend-title',
    '#apartments-title','.home-options','#bewertungen','#lage','#guide-title','#fragen','#iris',
    '#ocean-title','.personal.home','#abschluss','#footer'];
  assert.deepEqual(await page.evaluate(xs=>Array.from(document.querySelectorAll(xs.join(',')),
    el=>xs.find(x=>el.matches(x))),order),order);
  assert.equal(await page.locator('[aria-labelledby="ocean-title"] .recommend-grid a').count(),3);
  const menu=page.locator('.menu-toggle');
  if(await menu.isVisible())await menu.click();
  await page.locator('#navigation a[href$="#iris"]').click();
  await page.waitForURL(/#iris$/);
  await page.waitForFunction(()=>document.querySelector('#iris').getBoundingClientRect().top<innerHeight);
  assert.equal(await page.locator('.apartment-card').count(),7);
  for(const {id,guests} of searchApartments){
    const facts=page.locator('.apartment-card[data-apartment='+id+'] .feature-capsules li');
    assert.equal(await facts.filter({hasText:new RegExp('^bis '+guests+' Pers\\.$')}).count(),1);
  }
  const location=page.locator('#lage');
  assert.match(await location.innerText(),/Aus Richtung Hamburg fährst du auf der A23 bis zur Ausfahrt 2 – Heide-West\. Von dort folgst du der B203 Richtung Büsum\. Direkt am Haus steht dir ein kostenloser Parkplatz zur Verfügung\./);
  assert.match(await location.innerText(),/ungefähre Angaben/);
  assert.equal(await location.locator('.nearby dt').count(),distances.filter(d=>d.home).length);
  const links=await location.locator('a').evaluateAll(all=>all.map(a=>({href:a.href,target:a.target,rel:a.rel})));
  const maps=links.find(a=>a.href.startsWith('https://www.google.com/maps/dir/'));
  const coast=links.find(a=>a.href.includes('/images/kuestenkarte-'));
  const taxi=links.find(a=>a.href==='https://www.taxirechner.de/ort/buesum-25761.html');
  assert(maps&&coast&&taxi);
  assert(new URL(maps.href).searchParams.get('destination').includes(house.addressLine));
  for(const a of [maps,coast,taxi]){
    assert.equal(a.target,'_blank');
    assert.match(a.rel,/noopener|noreferrer/);
  }
  assert.equal(await page.locator('#video-player iframe').count(),0);
  assert.doesNotMatch(await page.locator('.guide-teaser').innerText(),/\d+\s*Min\.|drei Fußwege/);
  assert.doesNotMatch(await page.locator('#video-player img').getAttribute('src'),/hero-panorama|perlebucht-2048/);
  await checkCalendarBar(page,loads);
}

async function checkMatrix(page){
  await page.locator('#result-summary').filter({hasText:'7 von 7'}).waitFor();
  await page.locator('[data-feature=ground]').click();
  await page.locator('#sort-apartments').selectOption('name');
  for(const id of ['saphir','rubin'])await page.locator('[data-pick='+id+']').check();
  await page.locator('#show-matrix').click();
  await page.locator('#differences').check();
  await page.locator('thead [data-column=rubin] a').click();
  await page.waitForURL(url=>url.pathname===previewBase+'/apartments/rubin/');
  await page.locator('[data-origin-return]').click();
  await page.waitForURL(url=>url.pathname===previewBase+'/apartments/');
  await page.locator('[data-feature=ground][aria-pressed=true]').waitFor();
  assert.equal(await page.locator('#sort-apartments').inputValue(),'name');
  assert(await page.locator('#differences').isChecked());
  assert.deepEqual((await page.locator('thead [data-column]:visible').evaluateAll(cols=>cols.map(c=>c.dataset.column))).sort(),['rubin','saphir']);
  for(const [key,value] of Object.entries(trip))assert.equal(await page.locator('#directory-search [name='+key+']').inputValue(),value,key);
}

async function checkReturn(page,source,target,back=false){
  const link=page.locator(source);
  await page.waitForLoadState('load');
  await link.evaluate(async el=>{
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    el.scrollIntoView({block:'center',behavior:'instant'});
  });
  const start=await link.evaluate(el=>el.getBoundingClientRect().top);
  await link.click();
  await page.waitForURL(url=>url.pathname===previewBase+'/'+target+'/');
  if(target==='apartments')await checkMatrix(page);
  const control=page.locator('[data-origin-return]:visible').first();
  await control.waitFor();
  if(source.startsWith('#fragen'))assert.equal((await control.innerText()).trim(),'← Zurück zu den häufig gestellten Fragen');
  if(target==='kontakt')await page.locator('#contact-message').fill(testText);
  if(target==='kontakt'||target==='agb'){
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    assert.ok(await control.evaluate(a=>{
      const r=a.getBoundingClientRect();
      return window.scrollY>0 && r.top>=0 && r.bottom<=innerHeight &&
        a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),target+' · Rückweg auch am Seitenende erreichbar');
  }
  if(back)await page.goBack();
  else await control.click();
  await page.waitForURL(url=>url.pathname===previewBase+'/');
  await page.waitForFunction(selector=>{
    const rect=document.querySelector(selector)?.getBoundingClientRect();
    return rect&&rect.bottom>0&&rect.top<innerHeight;
  },source);
  if(source.startsWith('#fragen')){
    await page.waitForFunction(({source,start})=>
      Math.abs(document.querySelector(source).getBoundingClientRect().top-start)<5,{source,start});
  }
  assert(!page.url().includes(testText));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
}

const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try{
  for(const width of [390,1440]){
    const context=await browser.newContext({locale:'de-DE',reducedMotion:'reduce',hasTouch:width===390,viewport:{width,height:886},serviceWorkers:'block'});
    const errors=[],loads=[];
    await context.route('**/*',route=>localRoute(route,loads,errors));
    const page=await context.newPage();
    page.on('pageerror',err=>errors.push(err.message));
    page.on('framenavigated',frame=>{if(frame.url().includes(testText))errors.push('Private text in URL');});
    await page.clock.setFixedTime(new Date(now));
    page.setDefaultTimeout(20000);
    await page.goto(home+'agb/');
    const direct=page.locator('[data-origin-return]:visible').first();
    assert.match(await direct.innerText(),/Zur Startseite/);
    await direct.click();
    await page.waitForURL(home);
    await checkHome(page,loads);
    await page.goto(home);
    const faq=page.locator('.faq-list details').first();
    await faq.locator('summary').click();
    for(const target of ['kontakt','agb']){
      for(const back of [false,true]){
        await checkReturn(page,'#fragen .faq-links a[href*="/'+target+'/"]',target,back);
        assert(await faq.evaluate(d=>d.open),'FAQ must remain open');
      }
    }
    await page.locator('[data-filter=ground]').click();
    await checkReturn(page,'[data-apartment=rubin] .view-unit','apartments/rubin');
    assert.equal(await page.locator('[data-filter=ground]').getAttribute('aria-pressed'),'true');
    assert(await page.locator('[data-apartment=topas]').isHidden());
    await checkReturn(page,'.home-options a','langzeitaufenthalte');
    await checkReturn(page,'.guide-teaser a[href*="/reisefuehrer/"]','reisefuehrer');
    const field=key=>page.locator('#availability-form [name='+key+']');
    for(const [key,value] of Object.entries(trip))await field(key).fill(value);
    await checkReturn(page,'[data-home-compare]','apartments');
    for(const [key,value] of Object.entries(trip))assert.equal(await field(key).inputValue(),value,key);
    assert.equal(await page.locator('[data-filter=ground]').getAttribute('aria-pressed'),'true');
    await page.locator('.site-header .brand').click();
    await page.waitForFunction(()=>scrollY<5);
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(width+' px · Abschnitte, Anfahrt, Kalenderzugänge, FAQ, Rückwege, Filter und Reisegruppe geprüft.');
  }
}finally{await browser.close();}
