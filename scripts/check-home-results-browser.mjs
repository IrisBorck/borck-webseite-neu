// Isolated Pages build: serve static assets from disk, never forward requests.
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import {searchApartments} from '../src/data/apartment-search.mjs';

const origin='https://preview.example.invalid', base='/borck-webseite-neu/';
const output=process.argv[2]||'/tmp/aquamarin-directory-review';
await mkdir(output,{recursive:true});
const browser=process.env.CALENDAR_WEBKIT?await webkit.launch():await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try {
  for(const [width,height,columns] of [[1440,940,3],[768,1024,2],[390,844,1],[320,720,1]]){
    const context=await browser.newContext({viewport:{width,height},locale:'de-DE',reducedMotion:'reduce'});
    try {
      const queries=[];
      let fail=false;
      await context.route('**/*',async r=>{
        const url=new URL(r.request().url());
        if(url.origin===origin && url.pathname.startsWith(base)){
          const path=url.pathname.slice(base.length)+(url.pathname.endsWith('/')?'index.html':'');
          if(path==='apartments/index.html'){
            const html=await readFile(resolve('dist',path),'utf8');
            return r.fulfill({contentType:'text/html',body:html
              .replace(/id="directory-search" data-endpoint(?:="")?(?=\s|>)/,'id="directory-search" data-endpoint="https://rates.example.invalid/availability"')
              .replace("connect-src 'none';","connect-src https://rates.example.invalid;")});
          }
          return r.fulfill({path:resolve('dist',path)});
        }
        if(url.pathname==='/calendar'){
          assert.equal(url.searchParams.get('apartment'),'saphir');
          return r.fulfill({json:{apartment:'saphir',month:'2026-12',currency:'EUR',priceBasis:'dailyBase',
            updatedAt:'2026-12-09T12:00:00Z',expiresAt:'2026-12-09T12:05:00Z',
            days:[{date:'2026-12-10',availability:'available',priceStatus:'known',priceCents:11000}]}});
        }
        if(url.pathname==='/availability'){
          queries.push([new URL(r.request().frame().url()).pathname,url.search]);
          if(fail)return r.fulfill({status:503,json:{}});
          const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
          return r.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},apartments:searchApartments.map((a,i)=>({
            id:a.id,status:a.guests<Number(guests)?'capacity':a.id==='saphir'?'unavailable':'available',currency:'EUR',baseCents:56000+i*3500
          }))}});
        }
        return r.abort();
      });
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      await page.clock.setFixedTime(new Date('2026-12-09T12:00:00Z'));
      await page.goto(origin+base);
      await page.evaluate(()=>document.fonts.ready);
      assert((await page.locator('#arrival').boundingBox()).y<height);
      const capture=async name=>{
        if(width!==768)await page.screenshot({path:output+'/'+name+'-'+width+'.jpg',type:'jpeg',quality:82});
      };
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await capture('startseite');
      await page.locator('#arrival').fill('2027-03-08');
      await page.locator('#departure').fill('2027-03-15');
      await page.locator('#home-children3to15').fill('1');
      await page.locator('button[form=availability-form]').click();
      await page.locator('#result-summary').filter({hasText:'4 von 7'}).waitFor();
      assert.equal(await page.locator('.directory-card').count(),7);
      const ids=await page.locator('.directory-card').evaluateAll(cards=>cards.map(c=>c.id));
      assert.deepEqual(new Set(ids.slice(0,4)),new Set(['opal','rubin','tuerkis','topas']));
      assert.equal(await page.locator('.directory-cards').evaluate(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length),columns);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.locator('#search-results').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
      await page.locator('.directory-photo img').first().evaluate(img=>img.decode());
      await capture('suchergebnisse');
      const beforeComparison=queries.length;
      assert.equal(queries.filter(([path])=>path===base+'apartments/').length,1,'One request on the directory page');
      console.log(width,'Angebotsabfragen vor dem Vergleich',queries.length,'davon eine im Verzeichnis');

      const matrix=page.locator('#comparison-panel');
      const feature=key=>page.locator('[data-feature='+key+']');
      const pick=id=>page.locator('[data-pick='+id+']');
      const row=key=>matrix.locator('[data-row='+key+']');
      const order=()=>page.locator('.directory-card').evaluateAll(nodes=>nodes.map(el=>el.id));
      const checkWidth=async()=>{
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
          [...document.querySelectorAll('.directory-card,.compare-tools,#comparison-panel')].every(e=>e.scrollWidth<=e.clientWidth+1)),width+' overflow');
      };
      const captureSection=async(locator,name)=>{
        await locator.evaluate(el=>Promise.all([...el.querySelectorAll('img')].filter(i=>i.getBoundingClientRect().width).map(img=>{img.loading='eager';return img.decode();})));
        await locator.screenshot({path:output+'/'+name+'-'+width+'.jpg',type:'jpeg',quality:90,timeout:90000});
      };
      await feature('dishwasher').click();
      await feature('ground').click();
      assert.deepEqual((await order()).slice(0,2).sort(),['rubin','saphir']);
      assert.equal(await page.locator('.directory-card:not(.mismatch)').count(),2);
      await feature('ground').click();
      await feature('balcony').click();
      assert.equal(await page.locator('.directory-card:not(.mismatch)').count(),3);
      assert.match(await page.locator('#smaragd .feature-reason').innerText(),/Passt nicht.*Geschirrspüler/);
      assert.match(await page.locator('#smaragd').innerText(),/offene Stahltreppe/);
      assert.equal(await page.locator('.directory-card:visible').count(),7);
      await page.selectOption('#sort-apartments','price');
      assert.deepEqual((await order()).slice(0,3),['opal','tuerkis','topas']);
      await pick('opal').check();await pick('topas').check();
      if(width>=768)await captureSection(page.locator('#search-results'),'uebersicht');
      await page.locator('#topas [data-open-picked]').click();
      assert(await matrix.isVisible());
      assert.equal(await matrix.locator('thead th[data-column]:visible').count(),2);
      assert(await matrix.locator('.table-wrap').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
      await checkWidth();
      for(const [id,value] of [['opal','674,80'],['topas','744,80']]){
        assert((await row('offer').locator('[data-column='+id+']').innerText()).includes(value));
        assert((await page.locator('#'+id+' [data-card-price]').innerText()).includes(value));
        assert.equal(new URL(await matrix.locator('th[data-column='+id+'] a').getAttribute('href')).searchParams.get('children3to15'),'1');
      }
      await captureSection(matrix,'vergleich');
      await page.locator('#differences').press('Space');
      assert(await row('fit').isHidden());
      if(width===1440){
        for(const [w,n] of [[649,1],[650,1],[651,2],[999,2],[1000,2],[1001,3],[width,columns]]){
          await page.setViewportSize({width:w,height});
          await checkWidth();
          assert.equal(await page.locator('.directory-cards').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),n);
          assert(await matrix.locator('.table-wrap').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
          assert(await row('sleeping').isHidden());
        }
      }
      assert(await row('sleeping').isHidden());
      assert(await row('dishwasher').isHidden());
      assert(await row('beds').isVisible());
      assert(await row('offer').isVisible());
      if(width===1440||width===390)await captureSection(matrix,'unterschiede');
      await matrix.locator('[data-toggle=saphir]').click();
      assert.match(await row('offer').locator('[data-column=saphir]').innerText(),/nicht verfügbar/);
      await matrix.locator('[data-toggle=smaragd]').click();
      assert.match(await row('offer').locator('[data-column=smaragd]').innerText(),/zu klein/);
      await checkWidth();
      await page.locator('#clear-comparison').click();
      assert(await matrix.isHidden());
      await feature('ground').click();
      assert.match(await page.locator('#feature-count').innerText(),/0 von 7/);
      await page.locator('#reset-features').click();
      assert.equal(await page.locator('.mismatch').count(),0);
      await page.selectOption('#sort-apartments','area');
      assert.equal((await order())[0],'topas');
      await page.selectOption('#sort-apartments','name');
      assert.equal((await order())[0],'opal');
      await page.selectOption('#sort-apartments','price');
      assert.equal((await order())[0],'rubin');
      await page.locator('#show-matrix').click();
      assert.equal(await matrix.locator('thead th[data-column]:visible').count(),7);
      await checkWidth();
      assert.match(await row('beds').locator('[data-column=rubin]').innerText(),/200 cm/);
      assert.equal(await row('dishwasher').locator('[data-column=rubin]').innerText(),'Ja');
      assert.equal(await row('dishwasher').locator('[data-column=smaragd]').innerText(),'Nein');
      if(width===1440)await captureSection(matrix,'alle');
      assert.equal(queries.length,beforeComparison,'No additional requests while comparing');
      await page.locator('#close-matrix').click();
      const opal=page.locator('#opal h3 [data-info-link]');
      assert.equal(await opal.getAttribute('href'),await page.locator('#opal .directory-photo').getAttribute('href'));
      await opal.click();
      await page.getByRole('navigation',{name:'Seitenpfad'}).getByRole('link',{name:'Apartments',exact:true}).click();
      assert.equal(new URL(page.url()).searchParams.get('children3to15'),'1');
      await page.locator('#result-summary').filter({hasText:'4 von 7'}).waitFor();
      assert.equal(await page.locator('#saphir [data-card-price]').isHidden(),true);
      if(width===1440){
        await page.locator('#show-matrix').click();
        fail=true;
        await page.locator('#travel-adults16').fill('1');
        assert.equal(await matrix.locator('.confirmed').count(),0);
        await page.locator('#travel-status').filter({hasText:'nicht möglich'}).waitFor();
        assert.equal(await matrix.locator('.confirmed').count(),0);
        fail=false;
        await page.locator('#travel-adults16').fill('2');
        await page.locator('#result-summary').filter({hasText:'4 von 7'}).waitFor();
        assert.equal(await matrix.locator('.confirmed').count(),4);
        await page.locator('#clear-search').click();
        assert(await row('offer').isHidden());
        assert(await page.locator('#sort-apartments option[value=price]').evaluate(o=>o.disabled));
        assert.equal(await page.locator('#sort-apartments').inputValue(),'match');
        assert.equal(await matrix.locator('[data-row=offer]:visible').count(),0);
        const afterReset=queries.length;
        await feature('ground').click();await feature('terrace').click();
        assert.equal(await page.locator('.directory-card:not(.mismatch)').count(),3);
        await page.selectOption('#sort-apartments','guests');
        assert.equal(queries.length,afterReset);
        assert.equal(await page.locator('[data-card-price]:visible').count(),0);
        assert.equal(await page.locator('[data-reference-night]').count(),0);
      }
      assert.deepEqual(errors,[]);
      console.log(width+' px: Einstieg, Kacheln, Filter, Unterschiede, Gesamtpreise, Sortierung, Preissperre und Reisegruppe bei Rückkehr geprüft.');
    } finally {await context.close();}
  }
} finally {await browser.close();}
