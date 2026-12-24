// Built pages, artificial offers and intercepted resources only.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {previewBase} from '../src/data/site.mjs';
import {searchApartments} from '../src/data/apartment-search.mjs';

const root=resolve(process.argv[2]||'dist');
const rates='https://rates.example.invalid';
const home='https://choice.example.invalid'+previewBase+'/';
const party={adults16:'1',children3to15:'1',infants2:'1'};
const trip={...party,arrival:'2027-03-08',departure:'2027-03-15'};
const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try{
  for(const width of [390,1440]){
    const context=await browser.newContext({locale:'de-DE',reducedMotion:'reduce',viewport:{width,height:886}});
    const page=await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-17T12:00:00Z'));
    page.setDefaultTimeout(4500);
    const errors=[];
    let searches=0;
    page.on('pageerror',err=>errors.push(err.message));
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(route.request().method()!=='GET'){
        errors.push('Unexpected request method');return route.abort();
      }
      if(url.href.startsWith(home)){
        const local=decodeURIComponent(url.pathname.slice(previewBase.length+1));
        const path=resolve(root,local+(url.pathname.endsWith('/')?'index.html':''));
        if(!path.startsWith(root+sep))return route.abort();
        if(path.endsWith('.html')){
          const body=(await readFile(path,'utf8'))
            .replace(/connect-src [^;]+;/,'connect-src '+rates+';')
            .replace(/<[^>]*\bdata-endpoint[^>]*>/g,tag=>tag.replace(/data-endpoint(?:="[^"]*")?/,
              'data-endpoint="'+rates+(tag.includes('data-rate-calendar')?'/calendar':'/availability')+'"'));
          return route.fulfill({body,contentType:'text/html'});
        }
        return route.fulfill({path});
      }
      if(url.origin===rates && url.pathname==='/availability'){
        searches++;
        if([...url.searchParams.keys()].some(k=>!['arrival','departure','guests'].includes(k)))errors.push('Unexpected provider field');
        const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
        return route.fulfill({headers:{'access-control-allow-origin':new URL(home).origin},json:{travel:{arrival,departure,guests:Number(guests)},apartments:searchApartments.map(({id})=>({id,status:'available',baseCents:70000,currency:'EUR'}))}});
      }
      return route.abort();
    });
    const check=async(form,values)=>{
      for(const [key,value] of Object.entries(values))
        assert.equal(await page.locator(form+' [name='+key+']').inputValue(),value,form+' '+key);
      assert.deepEqual(errors,[]);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    };
    const click=async selector=>{
      await page.locator(selector).click();
      await page.waitForLoadState('load');
    };
    await page.goto(home);
    const arrival=page.locator('#arrival');
    assert.equal(await arrival.inputValue(),'2026-12-18');
    await arrival.fill('');
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.locator('button[form=availability-form]').press('Enter');
    assert.equal(await arrival.inputValue(),'');
    assert(await arrival.evaluate(input=>input===document.activeElement));
    assert.equal(searches,0);
    await arrival.fill('2026-12-18');
    await page.locator('button[form=availability-form]').press('Enter');
    assert(await page.locator('#departure').evaluate(input=>input===document.activeElement));
    for(const [key,value] of Object.entries(party))await page.locator('#availability-form [name='+key+']').fill(value);
    await click('[data-home-compare]');
    await check('#directory-search',party);
    for(const id of ['rubin','topas'])await page.locator('[data-pick='+id+']').check();
    await click('#show-matrix');
    await page.locator('#differences').check();
    await click('thead [data-column=rubin] a');
    await check('#detail-travel',party);
    await click('[data-back-apartments]');
    await check('#directory-search',party);
    assert(await page.locator('#comparison-panel').isVisible());
    assert(await page.locator('#differences').isChecked());
    assert(await page.locator('[data-row=sleeping]').isHidden());
    assert(await page.locator('[data-row=beds]').isVisible());
    assert.equal(await page.locator('thead [data-column]:visible').count(),2);
    await click('#saphir [data-travel-link]');
    await check('#saphir-travel-form',party);
    await click('.site-header .brand');
    await check('#availability-form',party);
    assert.equal(searches,0,'A group alone cannot trigger a price request');
    for(const key of ['arrival','departure'])await page.locator('#availability-form [name='+key+']').fill(trip[key]);
    await click('[data-home-compare]');
    await check('#directory-search',trip);
    for(const {id} of searchApartments){
      await page.locator('#result-summary').filter({hasText:'7 von 7'}).waitFor();
      await click('#'+id+' [data-travel-link]');
      assert.equal(new URL(page.url()).pathname,previewBase+'/apartments/'+id+'/');
      await check(id==='saphir'?'#saphir-travel-form':'#detail-travel',trip);
      await page.locator('[data-booking-flow]').waitFor();
      await click('.crumbs a:nth-of-type(2)');
      await check('#directory-search',trip);
      assert(await page.locator('#differences').isChecked());
    }
    const saved=await page.evaluate(()=>Object.fromEntries(Object.entries(sessionStorage).filter(([k])=>k.startsWith('aquamarin.comparison.'))));
    assert.deepEqual(Object.values(saved).sort(),['open,diff','rubin,topas']);
    await click('#clear-comparison');
    await click('#clear-search');
    await page.reload();
    assert.equal(await page.locator('[data-pick]:checked').count(),0);
    assert(await page.locator('#comparison-panel').isHidden());
    assert.equal(new URL(page.url()).search,'');
    const before=searches;
    const five={adults16:'5',children3to15:'0',infants2:'0'};
    await page.goto(home+'apartments/saphir/?'+new URLSearchParams(five));
    await click('[data-back-apartments]');
    await check('#directory-search',five);
    await page.goto(home+'apartments/?'+new URLSearchParams(five)+'&adults16=1');
    assert.equal(await page.locator('#travel-adults16').inputValue(),'2','Reject a duplicate age band');
    assert.equal(searches,before);
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(width+' px · Reisegruppe vor dem Datum, 7 Detailseiten mit Rückweg, Vergleich und Zurücksetzen geprüft.');
  }
}finally{await browser.close();}
