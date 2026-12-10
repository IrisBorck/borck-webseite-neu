// Browser exercise against built HTML; all routes are local or synthetic.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {monthDates} from '../src/lib/calendar-month.mjs';
import {calendarProperties} from '../src/data/calendar-bases.mjs';

const origin='https://calendar.example.invalid',base='/borck-webseite-neu/';
const output=process.argv[2] || '/tmp/aquamarin-calendar-review';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try{
  for(const [width,height] of [[1440,970],[768,1024],[390,844],[320,740]]){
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
            days:monthDates(month).map(date=>({date,availability:date==='2027-01-02'?'unavailable':'available',
              minimumNights:2,priceStatus:'known',priceCents:amount*100,boundary:null}))}});
        }
        if(url.pathname==='/availability'){
          offers++;
          const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
          return route.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},apartments:[...calendarProperties.keys()].map(id=>({id,status:'available',baseCents:30000,currency:'EUR'}))}});
        }
        return route.abort();
      });
      const page=await context.newPage();
      page.on('pageerror',err=>errors.push(err.message));
      await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
      await page.goto(origin+base);
      const roots=page.locator('[data-rate-calendar]');
      assert.equal(await roots.count(),7);
      assert.equal(loads.size,0,'No initial off-screen requests');
      for(const id of calendarProperties.keys()){
        const root=page.locator('[data-calendar-id='+id+']');
        await root.scrollIntoViewIfNeeded();
        await root.locator('table:visible').waitFor();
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
      const card=root.locator('..');
      await card.locator('img').first().evaluate(img=>img.decode());
      if(width>=768)await card.screenshot({path:output+'/kalender-'+width+'.jpg',type:'jpeg',quality:80});
      else await root.screenshot({path:output+'/kalender-'+width+'.jpg',type:'jpeg',quality:84});
      await page.locator('#home-adults16').fill('1');
      await root.locator('[data-offer]').filter({hasText:'401,00'}).waitFor();
      assert.equal(offers,2);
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
          assert.equal(await root.locator('[data-offer]').innerText(),'');
        }
        assert.equal(offers,8);
      }
      const activeId=width===1440 ? [...calendarProperties.keys()].at(-1) : 'saphir';
      const continueLink=page.locator('[data-calendar-id='+activeId+'] [data-offer] a');
      await page.locator('#home-children3to15').fill('1');
      await page.locator('#home-infants2').fill('1');
      await continueLink.waitFor();
      const destination=new URL(await continueLink.getAttribute('href'));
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
