// Against the static build. Only local assets and synthetic availability responses are served.
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import {readFile} from 'node:fs/promises';
import {birthDate,expandYear} from '../src/lib/birth-date.mjs';
import {house} from '../src/data/house.mjs';
import {paymentPlan} from '../src/lib/payment-plan.mjs';

const today='2026-12-02', arrival='2027-01-15', departure='2027-01-19';
const now=new Date(today+'T12:00Z');
const adults={adults16:2,children3to15:0,infants2:0};
for (const [year,expected] of [['45','1945'],['93','1993'],['08','2008']])
  assert.equal(expandYear('4','4',year,today,arrival,adults),expected);
assert.equal(birthDate('29','2','2024',today,arrival).band,'infants2');
assert.equal(birthDate('29','2','2023',today,arrival),null);
assert.equal(birthDate('3','12','2026',today,arrival),null);
assert.equal(birthDate('1','1','1900',today,arrival).iso,'1900-01-01');
assert.equal(birthDate('15','1','2011',today,arrival).band,'adults16');
assert.equal(paymentPlan(50000,'2026-12-30',now)[0].kind,'full');
assert.equal(paymentPlan(50000,'2027-01-05',now)[0].due,'2026-12-06');

const browser=process.env.PREVIEW_WEBKIT ? await webkit.launch() : await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try {
  for (const [width,adult,child,infant] of [[1440,2,1,1],[390,2,0,0],[320,1,0,0]]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const reference=width===1440;
    const arrival=reference?'2026-12-04':'2027-01-15', departure=reference?'2026-12-12':'2027-01-19';
    let failQuote=false;
    let holdQuote=null;
    const incidents=[];
    page.on('pageerror',error=>incidents.push(error.message));
    await page.clock.setFixedTime(now);
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      assert.equal(route.request().method(),'GET');
      if(url.pathname==='/availability'){
        assert.deepEqual([...url.searchParams.keys()].sort(),['arrival','departure','guests']);
        if(holdQuote)await holdQuote;
        if(failQuote)return route.fulfill({status:503,json:{}});
        return route.fulfill({json:{travel:{arrival,departure,guests:Number(url.searchParams.get('guests'))},apartments:[{id:'saphir',status:'available',baseCents:url.searchParams.get('guests')==='4'?52000:42000,currency:'EUR'}]}});
      }
      if(url.pathname==='/calendar')return route.fulfill({status:503,json:{error:'calendar_unavailable'}});
      if(url.origin!=='http://preview.local'){incidents.push(url.origin);return route.abort();}
      let path='dist'+decodeURIComponent(url.pathname.slice('/borck-webseite-neu'.length));
      if(path.endsWith('/'))path+='index.html';
      if(path.endsWith('/apartments/saphir/index.html')){
        const html=await readFile(path,'utf8');
        // Builds without an availability URL can exercise the same fixture.
        return route.fulfill({contentType:'text/html',body:html.replace(/<a class="button" data-preview-handoff[^>]*>Zur geschützten Simulation<\/a>/,'<p data-preview-link><a href="#formularvorschau">Formularvorschau</a></p>').replace(/data-saphir-booking data-endpoint(?:="")?(?=\s)/,'data-saphir-booking data-endpoint="https://api.nordsee-buesum-fewo.de/availability"').replace("connect-src 'none'",'connect-src https://api.nordsee-buesum-fewo.de')});
      }
      return route.fulfill({path});
    });
    const party=new URLSearchParams({arrival,departure,adults16:adult,children3to15:child,infants2:infant,guests:adult+child});
    const origin='http://preview.local/borck-webseite-neu/';
    await page.goto(origin);
    const phoneFaq=page.locator('.faq-list details').filter({hasText:'Kann ich auch telefonisch buchen?'});
    assert.equal(await phoneFaq.count(),1);
    assert.equal(await phoneFaq.locator('a').getAttribute('href'),'tel:'+house.telephone);
    async function checkPhones(count){
      const links=page.locator('.personal a');
      assert.equal(await links.count(),count);
      for(const size of ['100%','200%']){
        await page.evaluate(v=>document.documentElement.style.fontSize=v,size);
        for(const link of await links.all()){
          assert.equal(await link.getAttribute('href'),'tel:'+house.telephone);
          assert(await link.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1 && el.closest('.personal').scrollWidth<=el.closest('.personal').clientWidth+1));
        }
      }
      await page.evaluate(()=>document.documentElement.style.fontSize='');
    }
    await checkPhones(1);
    await page.goto(origin+'apartments/saphir/?'+party);
    const root=page.locator('[data-booking-preview]');
    await page.locator('[data-preview-link] a').waitFor();
    assert(await root.isHidden());
    await page.locator('[data-preview-link] a').click();
    await root.waitFor();
    await checkPhones(2);
    assert.equal(await root.locator('[data-companions]').isVisible(),adult+child+infant>1);
    const total=async()=>assert((await root.locator('[data-total]').first().textContent()).includes(await page.locator('[data-price-sum]').textContent()));
    await total();
    await page.locator('[data-preview-link] a').click();
    await page.waitForFunction(()=>document.querySelector('[data-booking-preview] header').getBoundingClientRect().top>=document.querySelector('[data-saphir-booking]').getBoundingClientRect().bottom-1);
    const demo=root.locator('[data-code-demo]');
    const toggle=demo.locator('summary');
    await toggle.focus();await toggle.press('Enter');
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');
    assert(await demo.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await page.evaluate(()=>document.documentElement.style.fontSize='');
    const before=await page.locator('[data-price-sum]').textContent();
    for(const [code,expected] of [['DEMO-AKTION','Aktionsrabatt'],['DEMO-GUTHABEN','Noch zu zahlen'],['DEMO-X','über Bord'],['DEMO-ABGELAUFEN','abgelaufen'],['DEMO-AUSFALL','vorübergehend']]){
      await demo.locator('input').fill(code);
      // Observe the 200 ms status before Enter, even on a busy test runner.
      const result=demo.locator('[data-code-result]');
      await result.evaluate(node=>{
        window.codeProgressVisible=false;
        const observer=new MutationObserver(()=>{
          if(node.textContent==='Testcode wird geprüft …' && node.getClientRects().length &&
            node.offsetWidth && node.offsetHeight && getComputedStyle(node).visibility==='visible'){
            window.codeProgressVisible=true;
            observer.disconnect();
          }
        });
        observer.observe(node,{childList:true});
      });
      await demo.locator('input').press('Enter');
      await page.waitForFunction(()=>window.codeProgressVisible);
      await demo.getByText(expected,{exact:false}).last().waitFor();
      assert.equal(await page.locator('[data-price-sum]').textContent(),before);await total();
      if(code==='DEMO-AKTION' || code==='DEMO-GUTHABEN'){
        await demo.locator('[data-remove-code]').click();
        assert.equal(await demo.locator('dd').count(),0);
      }
    }
    await toggle.press('Enter');assert(!await demo.locator('input').isVisible());
    const dogSelect=page.locator('[data-extra=dogs]');
    for (const n of [1,2,0]) {
      await dogSelect.selectOption(String(n));assert.equal(await root.locator('[data-dog-fields] input').count(),n);
      if(n)await root.locator('[data-dog-fields] input').last().fill('Testhund');
      await total();
    }
    await page.locator('[data-extra=towels]').selectOption('2');
    assert.match(await root.locator('[data-lines]').textContent(),/2 × Handtuchpakete/);
    await root.locator('button[type=submit]').click();
    assert.equal(await page.locator(':focus').getAttribute('data-field'),'firstName');
    const persons=root.locator('[data-person]');
    for(let i=0;i<adult+child+infant;i++){
      if(i)await root.locator('[data-list] summary').nth(i-1).click();
      const person=persons.nth(i);
      await person.locator('[data-field=firstName]').fill("İpek-Anne");
      await person.locator('[data-field=lastName]').fill("O’Test 范");
      const day=person.locator('[data-part=day]'),month=person.locator('[data-part=month]'),year=person.locator('[data-part=year]');
      const focusPart=()=>page.locator(':focus').getAttribute('data-part');
      await day.focus();await page.keyboard.type('05');assert.equal(await focusPart(),'month');
      await page.keyboard.type('04');assert.equal(await focusPart(),'year');
      await page.keyboard.type('1975');assert.equal(await focusPart(),'year');assert.equal(await year.inputValue(),'1975');
      await year.press('Home');await year.press('ArrowLeft');assert.equal(await focusPart(),'month');
      await month.press('ArrowLeft');assert.equal(await focusPart(),'month');
      await month.press('End');await month.press('ArrowRight');assert.equal(await focusPart(),'year');
      await year.press('Shift+Tab');assert.equal(await focusPart(),'month');
      await month.fill('');await page.keyboard.type('11');assert.equal(await focusPart(),'month');
      for(const field of [day,month,year])await field.fill('');
      const parts=[['day','5'],['month','4'],['year',i<adult?'93':i<adult+child?'18':'25']];
      if(i===0)parts.unshift(parts.pop()); // Jahr vor Tag/Monat, etwa bei der Adressvervollständigung.
      for(const [key,value] of parts){
        const part=person.locator('[data-part='+key+']');
        await part.fill(value);await part.press('Tab');
        assert(!await page.locator(':focus').evaluate(el=>el.matches('[data-field=street]')) || i===0);
      }
      assert.match(await person.locator('[data-birth-status]').textContent(),/✓ Gültiges Geburtsdatum: 05.04./);
      if(i){
        const summary=root.locator('[data-list] summary').nth(i-1);await summary.click();await summary.click();
        assert.equal(await person.locator('[data-field=firstName]').inputValue(),'İpek-Anne');
      }
    }
    for(const [key,value] of Object.entries({street:'Test Lane 7B',postalCode:'A1B 2C3',city:'Montréal',country:'Kanada',email:'probe@example.invalid',phone:'+1 555 0100'}))
      await root.locator('[data-field='+key+']').fill(value);
    assert.match(await root.locator('[data-progress]').textContent(),new RegExp((adult+child+infant)+' von '+(adult+child+infant)));
    await root.locator('[value=digital]').check();await root.locator('[value=transfer]').check();
    assert.match(await root.locator('[data-plan]').textContent(),reference?/Gesamtzahlung/:/Anzahlung: 50,00.*09.12.2026.*Restzahlung.*16.12.2026/);
    await root.locator('[type=submit]').click();assert.match(await root.locator('[data-outcome]').textContent(),/Simulation abgeschlossen/);
    await root.locator('[value=paper]').check();assert(!await root.locator('[value=digital]').isChecked());
    await root.locator('[value=card]').check();assert.match(await root.locator('[data-plan]').textContent(),/Stripe/);
    if(reference){
      const adjusted=persons.nth(3);
      const year=adjusted.locator('[data-part=year]');
      const previous=await root.locator('[data-total]').first().textContent();
      assert.match(await page.locator('[data-tax-price]').textContent(),/50,40/);
      await year.fill('1990');await year.press('Tab');
      assert.match(await root.locator('[data-inferred]').textContent(),/3 Erwachsene · 1 Kind/);
      await root.locator('[data-edit-birth]').click();
      assert(await page.locator(':focus').evaluate(el=>el.matches('[data-part=day]')));
      await year.fill('2025');await year.press('Tab');
      assert(!await root.locator('[data-mismatch]').isVisible());
      await year.fill('1990');await year.press('Tab');
      failQuote=true;
      await root.locator('[data-apply]').click();
      await root.locator('[type=submit]').click();
      assert.doesNotMatch(await root.locator('[data-outcome]').textContent(),/Simulation abgeschlossen/);
      await root.locator('[data-retry]').waitFor();
      let release;
      holdQuote=new Promise(resolve=>{release=resolve;});
      failQuote=false;await root.locator('[data-retry]').click();
      await year.fill('2025');await year.press('Tab');
      release();holdQuote=null;
      await root.locator('[data-mismatch]').waitFor();
      assert(!await root.locator('[data-confirm]').isVisible());
      await year.fill('1990');await year.press('Tab');
      await root.locator('[data-confirm]').waitFor();
      assert.match(await page.locator('[data-tax-price]').textContent(),/75,60/);
      assert.match(await page.locator('[data-base-price]').textContent(),/520,00/);
      await total();
      assert((await root.locator('[data-review-status]').textContent()).includes(previous.split(': ')[1]));
      assert.equal(await year.inputValue(),'1990');
      assert.equal(await page.locator('[data-extra=towels]').inputValue(),'2');
      await root.locator('[type=submit]').click();
      assert.doesNotMatch(await root.locator('[data-outcome]').textContent(),/Simulation abgeschlossen/);
      await root.locator('[value=transfer]').check();
      const sum=await page.locator('[data-price-sum]').textContent();
      assert((await root.locator('[data-plan]').textContent()).includes(sum));
      assert.equal(await page.locator('[data-stay-price]').textContent(),sum);
      await root.locator('[data-confirm]').click();
      await root.locator('[type=submit]').click();
      assert.match(await root.locator('[data-outcome]').textContent(),/Simulation abgeschlossen/);
    }
    const birthday=persons.first().locator('[data-part=year]');
    await birthday.fill('2024');await birthday.press('Tab');assert.match(await root.locator('[data-mismatch]').textContent(),/Reisegruppe/);
    await root.locator('[type=submit]').click();assert.match(await root.locator('[data-outcome]').textContent(),/noch nicht möglich/);
    if(child){
      await root.locator('[data-list] details').first().locator('[data-field=lastName]').fill('');
      await root.locator('[data-list] summary').first().click();await root.locator('[type=submit]').click();
      assert(await root.locator('[data-list] details').first().evaluate(el=>el.open && el.contains(document.activeElement)));
      await page.locator('[data-edit-travel]').click();
      await page.locator('#saphir-travel-form [name=adults16]').selectOption('2');
      await page.locator('[data-preview-link] a').waitFor();
      assert(await root.isHidden());
      await page.locator('[data-preview-link] a').click();
      await root.waitFor();assert.equal(await persons.count(),adult+child);
      assert.equal(await persons.first().locator('[data-field=firstName]').inputValue(),'İpek-Anne');await total();
    }
    for(const size of ['100%','200%']){
      await page.evaluate(v=>document.documentElement.style.fontSize=v,size);
      assert(await root.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth+1),'width '+width);
    }
    if(width===1440){
      const samples=await root.evaluate(el=>{
        const color=(selector,property)=>getComputedStyle(el.querySelector(selector))[property];
        return [
          ['Kopf',color('h2','color'),color('header','backgroundColor')],
          ['Button',color('[type=submit]','color'),color('[type=submit]','backgroundColor')],
          ['Hinweis',color('.pink','color'),color('.pink','backgroundColor')==='rgba(0, 0, 0, 0)'?color('.notice','backgroundColor'):color('.pink','backgroundColor')],
          ['Bestätigung',color('[data-birth-status]','color'),getComputedStyle(el).backgroundColor]
        ];
      });
      const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((sum,n,i)=>{
        const v=Number(n)/255;
        return sum+[0.2126,0.7152,0.0722][i]*(v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
      },0);
      for(const [name,fg,bg] of samples){
        const [low,high]=[luminance(fg),luminance(bg)].sort((a,b)=>a-b);
        const ratio=(high+0.05)/(low+0.05);assert(ratio>=4.5,name);console.log(name,ratio.toFixed(2));
      }
    }
    const ax=await root.ariaSnapshot();
    for(const label of ['Geburtsdatum','Vorname','Digital','Buchung simulieren'])assert(ax.includes(label));
    assert.deepEqual(incidents,[]);await page.close();
    console.log('Formularvorschau mit synthetischen Daten geprüft bei '+width+' px und bis zu 200 % Schrift.');
  }
}finally{await browser.close();}
