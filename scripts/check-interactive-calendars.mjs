// Browser exercise against built HTML; all routes are local or synthetic.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import {monthDates} from '../src/lib/calendar-month.mjs';
import {calendarProperties} from '../src/data/calendar-bases.mjs';

const origin='https://calendar.example.invalid',base='/borck-webseite-neu/';
const output=process.argv[2] || '/tmp/aquamarin-calendar-review';
await mkdir(output,{recursive:true});
const browser=process.env.CALENDAR_WEBKIT==='1'?await webkit.launch():await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
const layout=process.argv.includes('--layout');
const widths=[768,559,560,561,680,681,700,701,780,781,849,850,851,949,950,951,952,1440,390,320];
const sizes=layout?[[768,1024]]
  :[[1440,970],[768,1024],[390,844],[320,740]];
try{
  for(const [width,height] of sizes){
    const context=await browser.newContext({viewport:{width,height},locale:'de-DE',reducedMotion:'reduce'});
    try{
      const loads=new Map(),errors=[];
      let offers=0;
      await context.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if(url.origin===origin && url.pathname.startsWith(base)){
          const path=resolve('dist',decodeURIComponent(url.pathname.slice(base.length))+(url.pathname.endsWith('/')?'index.html':''));
          if(url.pathname===base || url.pathname===base+'apartments/saphir/'){
            // A build without a configured read service also exercises the live UI against an isolated origin.
            let html=await readFile(path,'utf8');
            if(/data-endpoint(?:="")?\s/.test(html)){
              html=html.replace(/(data-saphir-booking\s+)data-endpoint(?:="")?(?=\s)/g,'$1data-endpoint="https://rates.example.invalid/availability"')
                .replace(/data-endpoint(?:="")?(?=\s)/g,'data-endpoint="https://rates.example.invalid/calendar"')
                .replace("connect-src 'none';","connect-src https://rates.example.invalid;");
            }
            return route.fulfill({body:html,contentType:'text/html'});
          }
          return route.fulfill({path});
        }
        if(url.pathname==='/calendar'){
          const id=url.searchParams.get('apartment'),month=url.searchParams.get('month');
          assert(calendarProperties.has(id));
          const amount=100 + [...calendarProperties.keys()].indexOf(id);
          assert.equal(url.searchParams.get('view'),null);
          const key=id+month;
          loads.set(key,1+(loads.get(key)||0));
          return route.fulfill({json:{apartment:id,month,priceBasis:'dailyBase',currency:'EUR',
            updatedAt:'2026-12-09T12:00:00Z',expiresAt:'2026-12-09T12:05:00Z',
            days:monthDates(month).map(date=>({date,availability:['2027-01-02','2026-12-15'].includes(date)?'unavailable':'available',
              minimumNights:2,priceStatus:'known',priceCents:amount*100,boundary:date.endsWith("-15")||date==="2027-01-02"?"start":date.endsWith("-16")||date==="2027-01-03"?"end":null}))}});
        }
        if(url.pathname==='/availability'){
          offers++;
          const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
          return route.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},apartments:[...calendarProperties.keys()].map((id,i)=>({id,status:'available',baseCents:30000+i*1500,currency:'EUR'}))}});
        }
        return route.abort();
      });
      const page=await context.newPage();
      page.on('pageerror',err=>errors.push(err.message));
      await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
      await page.goto(origin+base);
      const roots=page.locator('[data-rate-calendar]');
      assert.equal(await roots.count(),7);
      if(layout){
        await checkLayout(page);
        assert.deepEqual(errors,[]);
        continue;
      }
      assert.equal(loads.size,0,'No initial off-screen requests');
      if(width<=390){
        await page.locator('#iris').evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.locator('.mobile-booking').waitFor({state:'visible'});
      }
      await page.locator('[data-filter=balkon]').click();
      assert(await page.locator('[data-apartment=saphir]').isHidden());
      await page.locator('[data-apartment=smaragd]').scrollIntoViewIfNeeded();
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      assert.equal(loads.size,0,'Closed calendars stay dormant while scrolling');
      await page.locator('[data-calendar-jump=saphir]').click();
      await page.locator('[data-calendar-id=saphir] table:visible').waitFor();
      assert.equal(loads.size,1,'Only the chosen month was loaded');
      assert.equal(await page.locator('[data-calendar-panel][open]').count(),1);
      assert.equal(await page.locator('[data-filter=alle]').getAttribute('aria-pressed'),'true');
      for(const id of calendarProperties.keys()){
        const root=await openCalendar(page,id);
        const text=await root.locator('[data-day="2026-12-30"]').innerText();
        assert(text.includes('€') && text.includes(String(100 + [...calendarProperties.keys()].indexOf(id))));
      }
      const root=page.locator('[data-calendar-id=saphir]');
      await root.scrollIntoViewIfNeeded();
      await root.locator('[data-day="2026-12-30"]').click();
      await root.locator('[data-next]').click();
      await root.locator('[data-day="2027-01-03"]').click();
      await root.locator('[data-selection]').filter({hasText:'belegt'}).waitFor();
      assert.equal(await page.locator('#departure').inputValue(),'');
      await root.locator('[data-day="2027-01-02"]').click();
      await root.locator('[data-offer]').filter({hasText:'85,00'}).waitFor();
      assert.match(await root.locator('[data-offer]').innerText(),/32,00[\s\S]*417,00/);
      const panel=page.locator('#trip-comparison');
      const colors=await panel.locator('circle').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).fill));
      assert.equal(new Set(colors).size,7);
      assert(!colors.includes('none'));
      await compare(page,'saphir');
      assert.equal(offers,1);
      const next=root.locator('[data-offer] a');
      const target=new URL(await next.getAttribute('href'));
      assert.equal(target.pathname,base+'apartments/saphir/');
      for(const key of ['arrival','departure','adults16','children3to15','infants2']){
        assert.equal(target.searchParams.get(key),await page.locator('#availability-form [name='+key+']').inputValue());
      }
      const typography=await root.locator('.legend,[data-selection],.calendar-note').evaluateAll(nodes=>
        nodes.map(node=>getComputedStyle(node).fontSize+'/'+getComputedStyle(node).lineHeight));
      assert.equal(new Set(typography).size,1);
      if(width<=390)assert(await page.locator('.mobile-booking').isHidden());
      assert.equal(await page.locator('#arrival').inputValue(),'2026-12-30');
      assert.equal(await page.locator('#departure').inputValue(),'2027-01-02');
      await root.locator('[data-prev]').click();
      await root.locator('[data-day="2026-12-30"]').waitFor();
      assert.equal(await root.locator('td.endpoint').count(),1);
      assert.equal(await root.locator('td.in-range').count(),1);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await root.locator('table').evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
      const card=page.locator('[data-apartment=saphir]');
      await card.locator('img').first().evaluate(img=>img.decode());
      if(width>=768)await card.screenshot({path:output+'/kalender-'+width+'.jpg',type:'jpeg',quality:80});
      else await root.screenshot({path:output+'/kalender-'+width+'.jpg',type:'jpeg',quality:84});
      await panel.screenshot({path:output+'/kurzvergleich-'+width+'.jpg',type:'jpeg',quality:90});
      await panel.locator('summary').click();
      assert(await panel.locator('.choices').isHidden());
      await panel.locator('summary').click();
      await page.locator('[data-calendar-panel=rubin] > summary').click();
      assert(await page.locator('[data-calendar-id=rubin]').isHidden());
      await panel.locator('[data-jump=rubin]').click();
      assert(await page.locator('[data-calendar-id=rubin]').isVisible());
      await page.waitForURL(/#rubin-calendar-title$/);
      assert.equal(await page.locator('#arrival').inputValue(),'2026-12-30');
      assert.equal(await page.locator('#departure').inputValue(),'2027-01-02');
      assert.equal(offers,1);
      await page.locator('#home-adults16').fill('1');
      await root.locator('[data-offer]').filter({hasText:'401,00'}).waitFor();
      assert.equal(offers,2);
      assert.equal(await page.locator('[data-central-comparison] [data-jump]:visible').count(),7);
      await compare(page,'');
      assert.equal(loads.size,8);
      assert([...loads.values()].every(n=>n===1),'Repeated scroll and month navigation use fresh cached results');
      if(width===1440){
        for(const id of calendarProperties.keys()){
          if(id==='saphir')continue;
          const other=page.locator('[data-calendar-id='+id+']');
          await other.locator('[data-day="2026-12-20"]').click();
          await other.locator('[data-day="2026-12-22"]').click();
          await other.locator('[data-offer]').filter({hasText:'2 Nächte'}).waitFor();
          const detail=new URL(await other.locator('[data-offer] a').getAttribute('href'));
          assert.equal(detail.pathname,base+'apartments/'+id+'/');
          assert.equal(detail.searchParams.get('arrival'),'2026-12-20');
          assert.equal(detail.searchParams.get('departure'),'2026-12-22');
          assert.equal(detail.searchParams.get('adults16'),'1');
          assert.match(await root.locator('[data-offer]').innerText(),/2 Nächte/);
          await compare(page,id);
        }
        assert.equal(offers,8);
      }
      const activeId=width===1440 ? [...calendarProperties.keys()].at(-1) : 'saphir';
      const continueLink=page.locator('[data-calendar-id='+activeId+'] [data-offer] a');
      await page.locator('#home-children3to15').fill('1');
      await page.locator('#home-infants2').fill('1');
      await continueLink.waitFor();
      const destination=new URL(await continueLink.getAttribute('href'));
      await continueLink.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await continueLink.click();
      await page.waitForURL(destination.href);
      const detailForm=page.locator(activeId==='saphir'?'#saphir-travel-form':'#detail-travel');
      for(const key of ['arrival','departure','adults16','children3to15','infants2']){
        assert.equal(await detailForm.locator('[name='+key+']').inputValue(),destination.searchParams.get(key));
      }
      assert.equal(destination.searchParams.get('children3to15'),'1');
      assert.equal(destination.searchParams.get('infants2'),'1');
      if(activeId==='saphir'){
        const extras=page.locator('[data-rate-calendar] [data-offer] a');
        await extras.click();
        assert.equal(new URL(page.url()).hash,'#optional-title');
      }
      assert.deepEqual(errors,[]);
      console.log(width+' px: sieben Kalender, acht Monatsabrufe, Auswahl über Monatsgrenze, belegte Nacht und Abreise, Gruppenwechsel und Gesamtpreis geprüft.');
    }finally{await context.close();}
  }
}finally{await browser.close();}

async function openCalendar(page,id){
  const panel=page.locator('[data-calendar-panel='+id+']');
  if(!await panel.evaluate(el=>el.open))await panel.locator(':scope > summary').click();
  const calendar=page.locator('[data-calendar-id='+id+']');
  await calendar.scrollIntoViewIfNeeded();
  await calendar.locator('table:visible').waitFor();
  return calendar;
}

async function checkLayout(page){
  await page.evaluate(()=>document.fonts.ready);
  for(const id of calendarProperties.keys()){
    await openCalendar(page,id);
    const card=page.locator('[data-apartment='+id+']');
    await card.locator('img').first().evaluate(img=>img.decode());
    if(id==='saphir')await card.screenshot({path:output+'/tablet-ohne-preis.jpg',quality:90,timeout:90000});
  }
  // All cards now change together. Measure all seven with no offer, then all seven
  // with the shared prices, avoiding 7 identical series of viewport resizes.
  const measure=async width=>{
    await page.setViewportSize({width,height:1024});
    return page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.apartment-card[data-apartment]')].map(el=>{
      const rect=el.getBoundingClientRect();
      function box(sel){
        const r=el.querySelector(sel).getBoundingClientRect();
        return [r.left-rect.left,r.top-rect.top,r.right-rect.left,r.bottom-rect.top].map(Math.round);
      }
      const fits=[el,...el.querySelectorAll('.rate-calendar,label,fieldset,.legend,[data-offer]')]
        .every(e=>e.scrollWidth<=e.clientWidth+1);
      return [el.dataset.apartment,{photo:box('.card-photo'),copy:box('.card-copy'),button:box('.view-unit'),
        cal:box('.own-calendar'),gap:Math.round(parseFloat(getComputedStyle(el).rowGap)),fits}];
    })));
  };
  const before=new Map();
  for(const width of widths)before.set(width,await measure(width));
  await page.setViewportSize({width:768,height:1024});
  for(const id of calendarProperties.keys()){
    const calendar=page.locator('[data-calendar-id='+id+']');
    await calendar.locator('[data-day="2026-12-20"]').click();
    const end=calendar.locator('[data-day="2026-12-23"]');
    await end.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    const top=(await end.boundingBox()).y;
    await end.click();
    await calendar.locator('[data-offer] a').waitFor();
    assert(Math.abs((await end.boundingBox()).y-top)<3,id+' changed position while opening comparison');
    assert.equal(await calendar.locator('.legend li').count(),7);
    assert.equal(await calendar.locator('[data-party] input:visible').count(),3);
    if(id==='saphir'){
      for(const width of widths){
        const after=await measure(width);
        assert(await page.locator('#trip-comparison').evaluate(panel=>panel.scrollWidth<=panel.clientWidth+1 && [...panel.querySelectorAll('a')].every(a=>a.scrollWidth<=a.clientWidth+1)));
        for(const id of calendarProperties.keys()){
          for(const m of [before.get(width)[id],after[id]]){
            assert(m.fits,width+' '+id+' overflow');
            assert(m.photo[3]<=m.copy[1]);
            if(width>680){
              assert(m.photo[2]<=m.cal[0] && m.copy[2]<=m.cal[0]);
              assert(Math.abs(m.photo[1]-m.cal[1])<=1);
              assert(Math.abs(m.copy[1]-m.photo[3]-m.gap)<=1);
            }else assert(m.copy[3]<=m.cal[1]);
          }
          for(const key of ['photo','copy','button'])assert.deepEqual(before.get(width)[id][key],after[id][key],width+' '+id+' '+key);
        }
      }
      await page.setViewportSize({width:768,height:1024});
    }
    await compare(page,id);
    const adults=calendar.locator('[data-person=adults16]');
    await adults.fill('3');
    assert.equal(await page.locator('#home-adults16').inputValue(),'3');
    if(calendarProperties.get(id).capacity<3){
      await calendar.locator('[data-offer]').filter({hasText:'höchstens 2'}).waitFor();
      assert.equal(await calendar.locator('[data-offer] a').count(),0);
    }else await calendar.locator('[data-offer]').filter({hasText:'3 Erwachsene'}).waitFor();
    await adults.fill('2');
    await calendar.locator('[data-offer] a').waitFor();
    await page.setViewportSize({width:768,height:1024});
    console.log(id,widths.length,'Breiten und Gruppenwechsel OK');
  }
}

async function compare(page,source){
  const summary=await page.evaluate(()=>{
    const panel=document.querySelector('#trip-comparison');
    const choices=[...panel.querySelectorAll('[data-jump]:not([hidden])')];
    return {count:document.querySelectorAll('#trip-comparison').length,open:panel.open,
      origin:panel.previousElementSibling?.dataset.apartment||'',
      ids:choices.map(a=>a.dataset.jump),
      prices:choices.map(a=>a.querySelector('[data-result]').textContent),
      details:choices.map(a=>document.querySelector('[data-calendar-id='+a.dataset.jump+'] .sum dd')?.textContent),
      parties:document.querySelectorAll('[data-party]:not([hidden])').length};
  });
  assert.equal(summary.count,1);assert(summary.open);assert.equal(summary.origin,source);
  assert.equal(summary.parties,7);
  assert.deepEqual(new Set(summary.ids),new Set([...calendarProperties.keys()].filter(id=>id!==source)));
  assert.deepEqual(summary.prices,summary.details);
  assert.equal(new Set(summary.prices).size,summary.ids.length);
  assert(await page.locator('#trip-comparison').evaluate(panel=>panel.scrollWidth<=panel.clientWidth+1));
}
