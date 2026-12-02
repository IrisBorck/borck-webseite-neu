// Against the static build. Only local assets and synthetic availability responses are served.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import executable from '@sparticuz/chromium';
import {readFile} from 'node:fs/promises';
import {birthDate,expandYear} from '../src/lib/birth-date.mjs';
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

const browser=await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>x!=='--single-process')});
try {
  for (const [width,adult,child,infant] of [[1440,2,1,1],[390,2,0,0],[320,1,0,0]]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const incidents=[];
    page.on('pageerror',error=>incidents.push(error.message));
    await page.clock.setFixedTime(now);
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      assert.equal(route.request().method(),'GET');
      if(url.pathname==='/availability'){
        assert.deepEqual([...url.searchParams.keys()].sort(),['arrival','departure','guests']);
        return route.fulfill({json:{travel:{arrival,departure,guests:Number(url.searchParams.get('guests'))},apartments:[{id:'saphir',status:'available',baseCents:42000,currency:'EUR'}]}});
      }
      if(url.pathname==='/calendar')return route.fulfill({status:503,json:{error:'calendar_unavailable'}});
      if(url.origin!=='http://preview.local'){incidents.push(url.origin);return route.abort();}
      let path='dist'+decodeURIComponent(url.pathname.slice('/borck-webseite-neu'.length));
      if(path.endsWith('/'))path+='index.html';
      if(path.endsWith('/apartments/saphir/index.html')){
        const html=await readFile(path,'utf8');
        // Builds without an availability URL can exercise the same fixture.
        return route.fulfill({contentType:'text/html',body:html.replace('data-saphir-booking data-endpoint=""','data-saphir-booking data-endpoint="https://api.nordsee-buesum-fewo.de/availability"').replace("connect-src 'none'",'connect-src https://api.nordsee-buesum-fewo.de')});
      }
      return route.fulfill({path});
    });
    const party=new URLSearchParams({arrival,departure,adults16:adult,children3to15:child,infants2:infant,guests:adult+child});
    await page.goto('http://preview.local/borck-webseite-neu/apartments/saphir/?'+party);
    const root=page.locator('[data-booking-preview]');
    await root.waitFor();
    assert.equal(await root.locator('[data-companions]').isVisible(),adult+child+infant>1);
    const total=async()=>assert((await root.locator('[data-total]').first().textContent()).includes(await page.locator('[data-price-sum]').textContent()));
    await total();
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
      for(const [key,value] of [['day','5'],['month','4'],['year',i<adult?'93':i<adult+child?'18':'25']]){
        const part=person.locator('[data-part='+key+']');
        await part.fill(value);await part.press('Tab');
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
    await root.locator('[type=submit]').click();assert.equal(await page.locator(':focus').getAttribute('type'),'checkbox');
    await root.locator('[type=checkbox]').check();assert.match(await root.locator('[data-plan]').textContent(),/Anzahlung: 50,00.*09.12.2026.*Restzahlung.*16.12.2026/);
    await root.locator('[type=submit]').click();assert.match(await root.locator('[data-outcome]').textContent(),/Simulation abgeschlossen/);
    await root.locator('[value=paper]').check();assert(!await root.locator('[type=checkbox]').isChecked());
    await root.locator('[value=card]').check();assert.match(await root.locator('[data-plan]').textContent(),/Stripe/);
    const birthday=persons.first().locator('[data-part=year]');
    await birthday.fill('2024');await birthday.press('Tab');assert.match(await root.locator('[data-mismatch]').textContent(),/Reisegruppe/);
    await root.locator('[type=submit]').click();assert.match(await root.locator('[data-outcome]').textContent(),/noch nicht möglich/);
    if(child){
      await root.locator('[data-list] details').first().locator('[data-field=lastName]').fill('');
      await root.locator('[data-list] summary').first().click();await root.locator('[type=submit]').click();
      assert(await root.locator('[data-list] details').first().evaluate(el=>el.open && el.contains(document.activeElement)));
      await page.locator('[data-edit-travel]').click();
      await page.locator('#saphir-travel-form [name=infants2]').fill('0');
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
