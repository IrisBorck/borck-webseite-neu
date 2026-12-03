import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {runtime} from '../../server/booking/runtime.mjs';
import {createBookingServer} from '../../server/booking/http.mjs';
import {BookingService} from '../../server/booking/service.mjs';
const browser=process.env.PREVIEW_WEBKIT?await webkit.launch():await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>!['--single-process','--disable-web-security'].includes(x))});
const now=new Date('2026-12-02T12:00Z');
try{
 for(const width of [1440,390,320]){
  const env={BOOKING_DIRECT_USER:'test',BOOKING_DIRECT_PASSWORD:randomUUID(),BOOKING_ADMIN_USER:'verwaltung',BOOKING_ADMIN_PASSWORD:randomUUID()};
  const r=await runtime(env),service=new BookingService({...r,env,clock:()=>now});
  const config={user:'pilot',password:randomUUID(),origin:''},server=await createBookingServer({service,config});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));config.origin='http://127.0.0.1:'+server.address().port;
  const context=async role=>{
   const user=env['BOOKING_'+role+'_USER'],password=env['BOOKING_'+role+'_PASSWORD'];
   const c=await browser.newContext({viewport:{width,height:900},httpCredentials:{username:user,password},extraHTTPHeaders:{Authorization:'Basic '+Buffer.from(user+':'+password).toString('base64')}});
   await c.route(url=>url.origin!==config.origin,route=>route.abort());return c;
  };
  const guest=await context('DIRECT'),admin=await context('ADMIN');
  try{
   const page=await guest.newPage();await page.clock.setFixedTime(now);const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(9000);
   await page.goto(config.origin+'/pilot/direct/?arrival=2026-12-04&departure=2026-12-12&adults16=1&children3to15=0&infants2=0&guests=1');
   const root=page.locator('[data-server-simulation]');await root.waitFor();
   const form=root.locator('form');
   for(const [key,value] of Object.entries({firstName:'Test',lastName:'Simulation',street:'Testweg',postalCode:'00000',city:'Testort',email:randomUUID()+'@example.invalid',phone:'00000000'}))await form.locator('[data-field='+key+']').fill(value);
   for(const [part,value] of [['day','4'],['month','2'],['year','1980']])await form.locator('[data-part='+part+']').fill(value);
   await form.locator('[value=paper]').check();await form.locator('[value=transfer]').check();
   const code=form.getByLabel(/Aktionscode \(optional/);
   await code.fill('UNGUELTIG');await form.getByText('Der Aktionscode konnte nicht verbindlich geprüft werden.').waitFor();
   assert(await form.locator('[type=submit]').isDisabled());
   await code.fill('TEST-10');await form.locator('.finish').getByText('Aktionsrabatt',{exact:true}).waitFor();
   await form.getByLabel(/Ich bestätige das angezeigte Serverangebot/).check();
   if(width===390)r.provider.fault='after_create';
   await form.locator('[type=submit]').click();
   if(width===390){
    await page.getByText(/Der Reservierungsstatus ist ungeklärt/).waitFor();
    await page.getByRole('button',{name:'Vorhandenen Buchungsstatus prüfen'}).click();
   }
   await page.getByRole('heading',{name:'Moin, deine Nordsee-Auszeit ist gebucht!'}).waitFor();
   await page.reload();await page.getByRole('heading',{name:'Moin, deine Nordsee-Auszeit ist gebucht!'}).waitFor();assert.equal(r.provider.calls,1);
   const screen=await admin.newPage();screen.setDefaultTimeout(9000);
   await screen.goto(config.origin+'/pilot/manage/');await screen.locator('#results button').first().click();
   await screen.locator('#detail').waitFor();assert.match(await screen.locator('#people').innerText(),/1980-02-04/);
   await screen.locator('[name=note]').fill('Interne Testnotiz');await screen.getByRole('button',{name:'Bearbeitungsstand speichern'}).click();await screen.getByText('Gespeichert.',{exact:true}).waitFor();
   await screen.locator('[name=amount]').fill('50,00');await screen.locator('[name=date]').fill('2026-12-02');await screen.locator('[name=reason]').fill('Testüberweisung');
   await screen.getByRole('button',{name:'Zahlungseintrag speichern'}).click();await screen.locator('#finance').getByText(/Eingegangen 50,00/).waitFor();
   await screen.reload();await screen.locator('#results button').first().press('Enter');await screen.locator('#detail').waitFor();assert.equal(await screen.locator('[name=note]').inputValue(),'Interne Testnotiz');
   const download=async(button,expected)=>{
    const event=screen.waitForEvent('download');await button.click();
    assert.equal((await event).suggestedFilename(),expected);
   };
   await screen.locator('[name=hotelid]').fill('TEST');
   await screen.locator('[name=kategorie]').selectOption('8');
   await download(screen.getByText('Test-XML herunterladen'),'TEST-einzelmeldeschein.xml');
   await download(screen.locator('#csv'),'sevdesk-kontakt.csv');
   await screen.waitForFunction(()=>document.querySelector('#csv').disabled);
   assert(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
   console.log(width+' px: Serverangebot, Bestätigung, Wiederaufnahme und getrennte Verwaltung mit Zahlung und Notiz geprüft.');
  }finally{await guest.close();await admin.close();await new Promise(resolve=>server.close(resolve));await r.close();}
 }
}finally{await browser.close();}
