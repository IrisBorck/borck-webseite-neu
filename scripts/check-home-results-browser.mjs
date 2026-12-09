// Isolated Pages build: serve static assets from disk, never forward requests.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {searchApartments} from '../src/data/apartment-search.mjs';

const origin='https://preview.example.invalid', base='/borck-webseite-neu/';
const output='docs/abnahme-713b';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try {
  for(const [width,height,columns] of [[1440,940,3],[768,1024,2],[390,844,1],[320,720,1]]){
    const context=await browser.newContext({viewport:{width,height},locale:'de-DE',reducedMotion:'reduce'});
    try {
      await context.route('**/*',async r=>{
        const url=new URL(r.request().url());
        if(url.origin===origin && url.pathname.startsWith(base)){
          const path=url.pathname.slice(base.length)+(url.pathname.endsWith('/')?'index.html':'');
          return r.fulfill({path:resolve('dist',path)});
        }
        if(url.pathname==='/calendar'){
          assert.equal(url.searchParams.get('apartment'),'saphir');
          return r.fulfill({json:{apartment:'saphir',month:'2026-12',currency:'EUR',baseGuests:2,
            updatedAt:'2026-12-09T12:00:00Z',expiresAt:'2026-12-09T12:05:00Z',
            days:[{date:'2026-12-10',availability:'available',priceStatus:'known',priceCents:11000}]}});
        }
        if(url.pathname==='/availability'){
          const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
          return r.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},apartments:searchApartments.map((a,i)=>({
            id:a.id,status:a.guests<Number(guests)?'capacity':a.id==='saphir'?'unavailable':'available',currency:'EUR',baseCents:56000+i*3500
          }))}});
        }
        return r.abort();
      });
      const page=await context.newPage();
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
      await page.locator('#opal [data-info-link]').click();
      await page.getByRole('navigation',{name:'Brotkrumen'}).getByRole('link',{name:'Apartments',exact:true}).click();
      assert.equal(new URL(page.url()).searchParams.get('children3to15'),'1');
      await page.locator('#result-summary').filter({hasText:'4 von 7'}).waitFor();
      assert.equal(await page.locator('#saphir [data-card-price]').isHidden(),true);
      if(width===1440){
        await page.locator('#clear-search').click();
        assert.equal(await page.locator('[data-reference-night]').count(),1);
        await page.locator('[data-reference-night]').click();
        await page.getByText(/pro Nacht am 10.12.2026 für 2 Personen/).waitFor();
      }
      console.log(width+' px: Einstieg, Kacheln, Sortierung, Preissperre und Reisegruppe bei Rückkehr geprüft.');
    } finally {await context.close();}
  }
} finally {await browser.close();}
