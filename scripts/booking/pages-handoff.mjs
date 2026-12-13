// Both origins are local fixtures. The existing direct-browser scenario continues
// on this page through confirmation, PDF downloads and the management view.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {guestEntry} from '../../src/lib/saphir-handoff.mjs';

export async function pagesHandoff(page, protectedOrigin) {
  const origin='https://pages.example.invalid';
  const base='/borck-webseite-neu/';
  await page.route(origin+'/**',async route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/availability'){
      const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
      return route.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},
        apartments:[{id:'saphir',status:'available',baseCents:60000,currency:'EUR'}]}});
    }
    assert(url.pathname.startsWith(base));
    const file='dist/'+decodeURIComponent(url.pathname.slice(base.length))+(url.pathname.endsWith('/')?'index.html':'');
    if(!file.endsWith('/apartments/saphir/index.html'))return route.fulfill({path:file});
    const html=await readFile(file,'utf8');
    assert(html.includes('data-preview-handoff href="'+guestEntry+'"'));
    const fixture=html.replace('href="'+guestEntry+'"','href="'+protectedOrigin+'/pilot/direct/"')
      .replace(/data-saphir-booking data-endpoint(?:="[^"]*")?/,'data-saphir-booking data-endpoint="/availability"')
      .replace(/connect-src [^;"]+/,"connect-src 'self'");
    return route.fulfill({contentType:'text/html',body:fixture});
  });
  await page.goto(origin+base);
  // Travel navigation normalizes internal hrefs to absolute URLs.
  const link=page.getByRole('link',{name:'Apartment Saphir ansehen',exact:true});
  assert.equal(await link.evaluate(a=>a.href),origin+base+'apartments/saphir/');
  await link.click();
  await page.waitForLoadState('load');
  assert.equal(page.url(),origin+base+'apartments/saphir/');
  const journey=page.locator('#saphir-travel-form');
  await journey.locator('[name=arrival]').fill('2026-12-07');
  await journey.locator('[name=departure]').fill('2026-12-14');
  await journey.locator('[name=adults16]').selectOption('2');
  await journey.locator('[name=children3to15]').selectOption('1');
  async function checkDates(){
    for(const [key,date] of [['arrival','2026-12-07'],['departure','2026-12-14']]){
      assert.equal(await journey.locator('[name='+key+']').inputValue(),date);
      assert.equal(new URL(page.url()).searchParams.get(key),date);
    }
  }
  await checkDates();
  await page.locator('[form=saphir-travel-form][type=submit]').click();
  await page.locator('[data-extra=linen]').selectOption('3');
  await page.locator('[data-extra=towels]').selectOption('3');
  assert.match(await page.locator('[data-base-price]').innerText(),/600,00/);
  assert.equal(await page.locator('a[href*="booking.smoobu.com"],[data-booking-frame]').count(),0);
  await page.locator('[data-book-saphir]').click();
  await page.locator('[data-server-simulation] form').waitFor();
  assert.equal(new URL(page.url()).origin,protectedOrigin);
  await checkDates();
  assert.equal(await page.locator('[data-extra=linen]').inputValue(),'3');
  assert.equal(await page.locator('[data-extra=towels]').inputValue(),'3');
  assert.equal(await journey.locator('[name=children3to15]').inputValue(),'1');
}
