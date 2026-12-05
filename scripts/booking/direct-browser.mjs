import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import {createServer as createHttpsServer} from 'node:https';
import {request as forward} from 'node:http';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {runtime} from '../../server/booking/runtime.mjs';
import {createBookingServer} from '../../server/booking/http.mjs';
import {BookingService} from '../../server/booking/service.mjs';
const browser=process.env.PREVIEW_WEBKIT?await webkit.launch():await chromium.launch({executablePath:await executable.executablePath(),args:executable.args.filter(x=>!['--single-process','--disable-web-security'].includes(x))});
const now=new Date('2026-12-02T12:00Z');
const certDir=mkdtempSync(join(tmpdir(),'aq-browser-'));
try{
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',join(certDir,'key'),'-out',join(certDir,'crt')],{stdio:'ignore'});
 for(const width of [1440,390,320]){
  const env={BOOKING_DIRECT_USER:'test',BOOKING_DIRECT_PASSWORD:randomUUID(),BOOKING_ADMIN_USER:'verwaltung',BOOKING_ADMIN_PASSWORD:randomUUID()};
  const r=await runtime(env),service=new BookingService({...r,env,clock:()=>now});
  const config={user:'pilot',password:randomUUID(),origin:''},server=await createBookingServer({service,config});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let rejectQuoteOrigin=false;
  const proxy=createHttpsServer({key:readFileSync(join(certDir,'key')),cert:readFileSync(join(certDir,'crt'))},(req,res)=>{
   const upstream=forward({hostname:'127.0.0.1',port:server.address().port,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:'+server.address().port,...(rejectQuoteOrigin && req.url==='/pilot/direct/quotes'?{origin:'https://example.invalid'}:{})}},reply=>{
    res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);
   });
   upstream.on('error',()=>res.destroy());req.pipe(upstream);
  });
  await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
  config.origin='https://127.0.0.1:'+proxy.address().port;
  const context=async role=>{
   const user=env['BOOKING_'+role+'_USER'],password=env['BOOKING_'+role+'_PASSWORD'];
   const c=await browser.newContext({viewport:{width,height:900},httpCredentials:{username:user,password},locale:'de-DE',ignoreHTTPSErrors:true});
   await c.route(url=>url.origin!==config.origin,route=>route.abort());return c;
  };
  const guest=await context('DIRECT'),admin=await context('ADMIN');
  try{
   const page=await guest.newPage();await page.clock.setFixedTime(now);const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(9000);
   if(width===390)await page.addInitScript(()=>Object.defineProperty(AbortSignal,'timeout',{value:undefined}));
   await page.goto(config.origin+'/pilot/direct/');
   const root=page.locator('[data-server-simulation]'), form=root.locator('form');
   const journey=page.locator('#saphir-travel-form');
   assert.equal(await journey.locator('[name=infants2]').inputValue(),'0');
   assert.equal(await journey.locator('[name=children3to15]').inputValue(),'0');
   for(const [key,value] of [['arrival','2026-12-07'],['departure','2026-12-14']])
    await journey.locator('[name='+key+']').fill(value);
   await journey.locator('[name=adults16]').selectOption('2');
   await journey.locator('[name=children3to15]').selectOption('1');
   await page.locator('[form=saphir-travel-form][type=submit]').click();
   await totals('594,80');
   assert.match(await page.locator('[data-stay-status]').innerText(),/Gesamtpreis inkl. 44,80.*Kurabgabe$/);
   await page.locator('[data-extra=linen]').selectOption('3');
   await page.locator('[data-extra=towels]').selectOption('3');
   async function totals(total){
    await page.waitForFunction(value=>['[data-price-sum]','[data-stay-price]','[data-total]','.finish [data-total]'].every(s=>document.querySelector(s)?.textContent?.includes(value)),total);
    assert.match(await page.locator('[data-base-price]').innerText(),/550,00/);
   }
   await form.getByText('Aktuelles Serverangebot für Saphir',{exact:false}).waitFor();
   await totals('657,80');
   assert.match(await page.locator('[data-tax-price]').innerText(),/44,80/);
   assert.equal(await page.locator('[data-booking-frame],[data-booking-window],a[href*="booking.smoobu.com"],[data-preview-link]').count(),0);
   await page.locator('[data-book-saphir]').click();
   await page.waitForFunction(()=>document.activeElement?.id==='preview-title');
   await page.waitForFunction(()=>document.querySelector('#preview-title').getBoundingClientRect().top>=document.querySelector('[data-saphir-booking]').getBoundingClientRect().bottom-1);
   for(const kind of ['terms','privacy']){
    const trigger=form.locator('[aria-controls="booking-summary-'+kind+'"]');
    await trigger.focus();await trigger.press('Enter');
    const dialog=form.locator('dialog[open]');
    assert.equal(await dialog.count(),1);
    const response=await guest.request.get(new URL(await dialog.locator('a').getAttribute('href'),config.origin).href);
    assert.equal(response.status(),200);
    assert.match(await response.text(),kind==='terms'?/Schlussbestimmungen/:/Widerspruchsrecht/);
    await page.keyboard.press('Escape');
    assert(await trigger.evaluate(el=>el===document.activeElement));
   }
   const session=(await guest.cookies()).find(c=>c.name==='aq_guest');
   assert(session.secure && session.httpOnly && session.sameSite==='Strict');
   const main=form.locator('[data-main-person]');
   for(const [key,value] of Object.entries({firstName:'Test',lastName:'Simulation',street:'Testweg',houseNumber:'7 B',postalCode:'00000',city:'Testort',email:randomUUID()+'@example.invalid'}))await main.locator('[data-field='+key+']').fill(value);
   for(const [i,year] of ['1980','1985','2018'].entries()){
    const person=form.locator('[data-person]').nth(i);
    if(i){
     await form.locator('details.traveller > summary').nth(i-1).press('Enter');
     await person.locator('[data-field=firstName]').fill('Mitreise'+i);
     await person.locator('[data-field=lastName]').fill('Simulation');
    }
    for(const [part,value] of [['day','4'],['month','2'],['year',year]])await person.locator('[data-part='+part+']').fill(value);
   }
   assert(!await form.locator('[value=digital]').isChecked());
   await form.getByLabel(/Ich bestätige das angezeigte Serverangebot/).check();
   await form.locator('[type=submit]').click();
   assert.equal(await page.locator(':focus').getAttribute('name'),'guestCard');
   assert.match(await form.locator('[data-outcome]').innerText(),/Fast auf Kurs!.*Gästekarte/);
   await form.locator('[value=digital]').check();
   await form.locator('[value=transfer]').check();
   const code=form.getByLabel(/Aktionscode \(optional/);
   if(width===390){
    rejectQuoteOrigin=true;
    await code.fill('TEST-10');
    await form.getByText(/Prüfung: Ursprung/).waitFor();
    assert.match(await form.locator('#direct-code-status').innerText(),/nicht abgeschlossen/);
    assert.match(await page.locator('[data-stay-status]').innerText(),/Vorläufiger Gesamtpreis/);
    assert(await form.locator('[type=submit]').isDisabled());
    rejectQuoteOrigin=false;
    await form.getByRole('button',{name:'Angebot erneut prüfen'}).click();
    await form.locator('.finish').getByText('Aktionsrabatt',{exact:true}).waitFor();
   }
   await code.fill('UNGUELTIG');await form.getByText('Für diese Auswahl ist kein Rabatt verfügbar.').waitFor();
   assert(await form.locator('[type=submit]').isDisabled());
   await code.fill('TEST-10');await form.locator('.finish').getByText('Aktionsrabatt',{exact:true}).waitFor();
   await totals('602,80');
   assert.match(await form.locator('#direct-code-status').innerText(),/Ahoi, Sparfuchs!.*55,00/);
   assert.match(await page.locator('[data-stay-status]').innerText(),/Gesamtpreis inkl. 44,80.*Kurabgabe und 63,00.*Extras/);
   assert.match(await page.locator('[data-price-breakdown]').innerText(),/-55,00/);
   assert.match(await page.locator('[data-result-amount]').innerText(),/495,00/);
   if(width===1440){await code.fill('');await totals('657,80');}
   await form.getByLabel(/Ich bestätige das angezeigte Serverangebot/).check();
   if(width===390)r.provider.fault='after_create';
   await form.locator('[type=submit]').click();
   if(width===390){
    await page.getByText(/Der Reservierungsstatus ist ungeklärt/).waitFor();
    await page.getByRole('button',{name:'Vorhandenen Buchungsstatus prüfen'}).click();
   }
   await page.getByRole('heading',{name:'Anker gesetzt – deine Auszeit ist gebucht!'}).waitFor();
   assert.match(await page.getByRole('heading',{name:/deine Auszeit ist gebucht/}).locator('..').innerText(),width===1440?/657,80/:/602,80/);
   await page.reload();await page.getByRole('heading',{name:'Anker gesetzt – deine Auszeit ist gebucht!'}).waitFor();assert.equal(r.provider.calls,1);
   assert.equal(await page.locator('form,[data-saphir-booking]').count(),0);
   const pdf=page.url()+'.pdf';
   const file=await guest.request.get(pdf);
   assert.equal(file.status(),200);assert.equal((await file.body()).subarray(0,5).toString(),'%PDF-');
   const other=await context('DIRECT');
   try{await other.request.get(config.origin+'/pilot/direct/');assert.equal((await other.request.get(pdf)).status(),404);}finally{await other.close();}
   await page.getByText('Zurück zur Startseite').click();await page.getByText('Apartment Saphir ansehen und buchen').click();
   await page.locator('#saphir-travel-form').waitFor({state:'attached'});await page.waitForFunction(()=>sessionStorage.getItem('aq-direct-pending')===null);
   const screen=await admin.newPage();screen.setDefaultTimeout(9000);
   await screen.goto(config.origin+'/pilot/manage/');await screen.locator('#results button').first().click();
   await screen.locator('#detail').waitFor();assert.match(await screen.locator('#people').innerText(),/1980-02-04/);
   await screen.locator('[name=note]').fill('Interne Testnotiz');await screen.getByRole('button',{name:'Bearbeitungsstand speichern'}).click();await screen.getByText('Gespeichert.',{exact:true}).waitFor();
   assert(await screen.locator('#payment').isHidden());
   await screen.reload();await screen.locator('#results button').first().press('Enter');await screen.locator('#detail').waitFor();assert.equal(await screen.locator('[name=note]').inputValue(),'Interne Testnotiz');
   const download=async(button,expected)=>{
    const event=screen.waitForEvent('download');await button.click();
    assert.equal((await event).suggestedFilename(),expected);
   };
   await screen.locator('[name=hotelid]').fill('TEST');await screen.getByText('Kennung speichern').click();await screen.getByText('Betriebskennung für Testexporte gespeichert.').waitFor();
   await screen.locator('[name=kategorie]').first().selectOption('8');
   for(const email of await screen.locator('#cards input[type=email]').all())assert.match(await email.inputValue(),/@example.invalid$/);
   await screen.locator('#cards input[type=email]').last().fill('abweichend@example.invalid');
   assert.equal(await screen.locator('[name=hausnummer]').inputValue(),'7 B');
   await download(screen.getByText('Test-XML herunterladen'),'TEST-einzelmeldeschein.xml');
   await download(screen.locator('#csv'),'sevdesk-kontakt.csv');
   await screen.waitForFunction(()=>document.querySelector('#csv').disabled);
   assert(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
   console.log(width+' px: Serverangebot, Bestätigung, Wiederaufnahme und getrennte Verwaltung mit PDF-Zugriffsschutz, Notiz, CSV und Test-XML geprüft.');
  }finally{await guest.close();await admin.close();await new Promise(resolve=>proxy.close(resolve));await new Promise(resolve=>server.close(resolve));await r.close();}
 }
}finally{rmSync(certDir,{recursive:true,force:true});await browser.close();}
