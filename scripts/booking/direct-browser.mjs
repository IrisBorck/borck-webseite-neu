import {pagesHandoff} from './pages-handoff.mjs';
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
  let rejectQuoteOrigin=false, handoffChallenges=0;
  const proxy=createHttpsServer({key:readFileSync(join(certDir,'key')),cert:readFileSync(join(certDir,'crt'))},(req,res)=>{
   const upstream=forward({hostname:'127.0.0.1',port:server.address().port,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:'+server.address().port,...(rejectQuoteOrigin && req.url==='/pilot/direct/quotes'?{origin:'https://example.invalid'}:{})}},reply=>{
    if(reply.statusCode===401 && req.url.startsWith('/pilot/direct/?'))handoffChallenges++;
    res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);
   });
   upstream.on('error',()=>res.destroy());req.pipe(upstream);
  });
  await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
  config.origin='https://127.0.0.1:'+proxy.address().port;
  const context=async role=>{
   const user=env['BOOKING_'+role+'_USER'],password=env['BOOKING_'+role+'_PASSWORD'];
   const c=await browser.newContext({reducedMotion:process.env.PREVIEW_WEBKIT?'reduce':'no-preference',viewport:{width,height:900},hasTouch:width<600,httpCredentials:{username:user,password,origin:config.origin},locale:'de-DE',ignoreHTTPSErrors:true});
   await c.route(url=>url.origin!==config.origin,route=>route.abort());return c;
  };
  let guest=await context('DIRECT');const admin=await context('ADMIN');
  try{
   let page=await guest.newPage();await page.clock.setFixedTime(now);const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(9000);
   if(width===390)await page.addInitScript(()=>Object.defineProperty(AbortSignal,'timeout',{value:undefined}));
   await page.goto(config.origin+'/pilot/direct/');
   assert.equal(await page.locator('[data-back-apartments]').getAttribute('href'),'https://irisborck.github.io/borck-webseite-neu/apartments/');
   assert.equal(await page.locator('a[href^="/borck-webseite-neu/"]').count(),0);
   let root=page.locator('[data-server-simulation]'), form=root.locator('form');
   let journey=page.locator('#saphir-travel-form');
   assert.equal(await journey.locator('[name=infants2]').inputValue(),'0');
   assert.equal(await journey.locator('[name=children3to15]').inputValue(),'0');
   {
    // Isolated fixture for the dates of the second Safari availability check.
    r.provider.records.set(42,{apartment:{id:133655},arrival:'2026-12-14',departure:'2026-12-21'});
    await journey.locator('[name=arrival]').fill('2026-12-14');
    await journey.locator('[name=departure]').fill('2026-12-21');
    await journey.locator('[name=adults16]').selectOption('3');
    const check=page.locator('[form=saphir-travel-form][type=submit]');
    await check.click();
    assert.equal(await page.locator('[data-back-apartments]').getAttribute('href'),'https://irisborck.github.io/borck-webseite-neu/apartments/');
    const wish=page.locator('[data-wish]');
    await wish.getByRole('heading',{name:'Hier hat schon jemand Anker geworfen.'}).waitFor();
    assert(await journey.isHidden());
    const trip=page.locator('.occupied-journey');
    assert.match(await trip.innerText(),/7 Nächte/);
    assert.match(await trip.innerText(),/3 Erwachsene/);
    const [left,right]=await page.evaluate(()=>['.occupied-journey','[data-wish]'].map(selector=>document.querySelector(selector).getBoundingClientRect().toJSON()));
    assert(width===1440 ? left.x+left.width<=right.x : left.y+left.height<=right.y+1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await wish.getByRole('button').click();
    assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('name')),'email');
    assert(await wish.locator('#wish-consent-error').isVisible());
    await wish.locator('[name=email]').fill('reise@example.invalid');
    await wish.locator('[name=consent]').check();await wish.getByRole('button').click();
    await wish.locator('output').filter({hasText:'Testpostfach'}).waitFor();
    await page.locator('[data-test-inbox] summary').click();
    await page.getByRole('button',{name:'E-Mail-Adresse bestätigen'}).click();
    await page.getByText('Testadresse bestätigt.',{exact:false}).last().waitFor();
    const overview=await admin.newPage();
    await overview.goto(config.origin+'/pilot/manage/');
    await overview.locator('#wish-overview summary').press('Enter');
    await overview.locator('#wish-overview li').filter({hasText:'Saphir'}).filter({hasText:'bestätigt'}).waitFor();
    await overview.locator('#statistics > summary').press('Enter');
    assert(await overview.locator('#wish-overview').evaluate(d=>d.open));
    await overview.close();
    await page.getByRole('button',{name:'Reisewunsch abmelden'}).click();
    await page.getByText('Reisewunsch gelöscht.',{exact:false}).last().waitFor();
    await trip.getByRole('button',{name:'Reisedaten ändern'}).press('Enter');
    assert(await wish.isHidden());
    assert(await journey.locator('[name=arrival]').evaluate(e=>e===document.activeElement));
    assert.equal(await journey.locator('[name=arrival]').inputValue(),'2026-12-14');
    r.provider.records.delete(42);
   }
   if(width===1440){
    await guest.close();
    guest=await context('DIRECT');
    page=await guest.newPage();
    await page.clock.setFixedTime(now);
    page.on('pageerror',e=>errors.push(e.message));
    root=page.locator('[data-server-simulation]');form=root.locator('form');
    journey=page.locator('#saphir-travel-form');
    await pagesHandoff(page, config.origin);
    assert(handoffChallenges>0,'Anmeldung beim Übergang in eine neue Gastsitzung');
   }else{
   for(const [key,value] of [['arrival','2026-12-07'],['departure','2026-12-14']])
    await journey.locator('[name='+key+']').fill(value);
   await journey.locator('[name=adults16]').selectOption('2');
   await journey.locator('[name=children3to15]').selectOption('1');
   await page.locator('[form=saphir-travel-form][type=submit]').click();
   await totals('594,80');
   assert.match(await page.locator('[data-stay-status]').innerText(),/Gesamtpreis inkl. 44,80.*Kurabgabe$/);
   await page.locator('[data-extra=linen]').selectOption('3');
   await page.locator('[data-extra=towels]').selectOption('3');
   }
   async function totals(total){
    await page.waitForFunction(value=>['[data-price-sum]','[data-stay-price]','[data-result-amount]','[data-total]','.finish [data-total]'].every(s=>document.querySelector(s)?.textContent?.includes(value)),total);
    assert.match(await page.locator('[data-base-price]').innerText(),/550,00/);
   }
   if(width!==1440)assert(await root.isHidden());
   if(width===320){
    await page.locator('[data-book-saphir]').click();
    await form.getByText('Aktuelles Serverangebot für Saphir',{exact:false}).waitFor();
    await page.locator('[data-edit-travel]').click();
    const children=journey.locator('[name=children3to15]');
    await children.selectOption('0');
    await children.selectOption('1');
    await page.getByRole('button',{name:'Zur Buchung',exact:true}).waitFor();
    await page.locator('[data-extra=linen]').selectOption('3');
    await page.locator('[data-extra=towels]').selectOption('3');
   }
   const delayed=width===390;
   if(delayed)await page.evaluate(()=>document.dispatchEvent(new CustomEvent('saphir-tax-result',{detail:null})));
   if(width!==1440)await page.locator('[data-book-saphir]').click();
   if(delayed){
    assert(await root.isHidden());
    await page.locator('[data-book-saphir]').click();
    await page.locator('#tax-special').check();
    await page.locator('#tax-special').uncheck();
   }
   assert(await page.locator('.edit-word').evaluate(el=>{
    const word=document.createRange();word.selectNodeContents(el);return word.getClientRects().length===1;
   }));
   await form.getByText('Aktuelles Serverangebot für Saphir',{exact:false}).waitFor();
   await totals('657,80');
   assert.match(await page.locator('[data-tax-price]').innerText(),/44,80/);
   assert.equal(await page.locator('[data-booking-frame],[data-booking-window],a[href*="booking.smoobu.com"],[data-preview-link]').count(),0);
   assert(await page.locator('[data-book-saphir]').isHidden());
   if(!delayed)await page.waitForFunction(()=>document.activeElement?.id==='preview-title');
   if(!delayed)await page.waitForFunction(()=>document.querySelector('#preview-title').getBoundingClientRect().top>=document.querySelector('[data-saphir-booking]').getBoundingClientRect().bottom-1);
   const session=(await guest.cookies()).find(c=>c.name==='aq_guest');
   assert(session.secure && session.httpOnly && session.sameSite==='Strict');
   const main=form.locator('[data-main-person]');
   for(const [key,value] of Object.entries({firstName:'Test',lastName:'Simulation',street:'Testweg',houseNumber:'7 B',postalCode:'00000',city:'Testort',email:randomUUID()+'@example.invalid'}))await main.locator('[data-field='+key+']').fill(value);
   const postal=main.locator('[data-field=postalCode]');
   await postal.fill('0123');
   await form.locator('[type=submit]').click();
   assert.match(await postal.evaluate(el=>el.validationMessage),/fünf Ziffern/);
   assert(await postal.locator('..').getByText(/fünf Ziffern/).isVisible());
   await main.locator('[data-field=country]').fill('Österreich');
   assert(await postal.evaluate(el=>el.validity.valid));
   await main.locator('[data-field=country]').fill('Deutschland');
   await postal.fill('01234');
   for(const [i,year] of ['1980','1985','2018'].entries()){
    const person=form.locator('[data-person]').nth(i);
    if(i){
     await form.locator('details.traveller > summary').nth(i-1).press('Enter');
     await person.locator('[data-field=firstName]').fill('Mitreise'+i);
     await person.locator('[data-field=lastName]').fill('Simulation');
    }
    for(const [part,value] of [['day','4'],['month','2'],['year',year]])await person.locator('[data-part='+part+']').fill(value);
   }
   const companion=form.locator('[data-person]').nth(1);
   const dobError=companion.locator('[data-birth-status]');
   const day=companion.locator('[data-part=day]'),month=companion.locator('[data-part=month]'),year=companion.locator('[data-part=year]');
   for(const [field,bad,good] of [[day,'31','04'],[month,' ?','02'],[year,'2099','1985'],[day,'','04'],[month,'','02'],[year,'','1985']]){
    await field.fill(bad);await main.locator('[data-field=street]').focus();
    assert.match(await dobError.innerText(),/vollständiges und gültiges Geburtsdatum/);
    await field.fill(good);assert(!(await dobError.evaluate(el=>el.classList.contains('field-error'))));
   }
   await year.fill('');await form.locator('details.traveller > summary').first().click();
   await form.locator('[type=submit]').click();assert(await year.evaluate(el=>el===document.activeElement));
   await year.fill('1985');assert.equal(await main.locator('[data-field=street]').inputValue(),'Testweg');
   assert(!await form.locator('[value=digital]').isChecked());
   await form.getByLabel(/Ich bestätige das angezeigte Serverangebot/).check();
   await form.locator('[type=submit]').click();
   assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('name')),'guestCard');
   assert.match(await form.locator('[data-outcome]').innerText(),/Fast auf Kurs!.*Gästekarte/);
   await form.locator('[value=digital]').check();
   const transfer=form.locator('[value=transfer]');
   await transfer.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
   await transfer.check();
   assert(await page.locator('[data-book-saphir]').isHidden());
   const capture=()=>form.evaluate(f=>Array.from(f.elements).filter(e=>e.matches('input,select,textarea')).map(e=>[e.value,e.checked]));
   const beforeLegal=await capture();
   for(const kind of ['terms','privacy']){
    const trigger=form.locator('[aria-controls="booking-summary-'+kind+'"]');
    if(width===1440)await trigger.click();else if(width===390)await trigger.tap();else await trigger.press('Enter');
    const dialog=form.locator('dialog[open]');
    const popup=page.waitForEvent('popup');
    await dialog.locator('a').click();
    const legal=await popup;await legal.waitForLoadState();
    assert.match(await legal.locator('main').innerText(),kind==='terms'?/Schlussbestimmungen/:/Widerspruchsrecht/);
    await legal.close();
    if(kind==='terms')await page.keyboard.press('Escape');else await dialog.getByRole('button',{name:'Schließen'}).click();
    assert(await trigger.evaluate(e=>e===document.activeElement));
    assert(await form.isVisible());assert.deepEqual(await capture(),beforeLegal);
    for(const key of ['linen','towels'])assert.equal(await page.locator('[data-extra='+key+']').inputValue(),'3');
    assert(await page.locator('[data-short-price]').isHidden());
   }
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
   assert.match(await page.locator('[data-result-description]').innerText(),/Aktionsrabatt berücksichtigt/);
   assert.equal(await page.locator('[data-offer] .sum dt').innerText(),'Preis vor Aktionsrabatt');
   assert.match(await form.locator('#direct-code-status').innerText(),/Ahoi, Sparfuchs!.*55,00/);
   assert.match(await page.locator('[data-stay-status]').innerText(),/Gesamtpreis inkl. 44,80.*Kurabgabe und 63,00.*Extras/);
   assert.match(await page.locator('[data-price-breakdown]').innerText(),/-55,00/);
   assert.equal(await page.locator('[data-result-amount]').innerText(),await page.locator('[data-price-sum]').innerText(),
     'Nach Rabatt alle Kosten anzeigen, einschließlich Extras und Kurabgabe');
   if(width===1440){await code.fill('');await totals('657,80');}
   await form.locator('[type=submit]').click();
   const acceptance=form.getByRole('checkbox',{name:/Ich bestätige das angezeigte Serverangebot/});
   assert(await acceptance.evaluate(el=>el===document.activeElement && el.getAttribute('aria-invalid')==='true'));
   assert(await form.locator('.offer-accept .field-error').isVisible());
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
   await page.waitForFunction(()=>document.querySelector('.site-header .brand img')?.naturalWidth>0);
   if(width<1281){
    const menu=page.getByRole('button',{name:'Menü öffnen'});
    await menu.click();await page.getByRole('navigation',{name:'Hauptnavigation'}).getByText('Apartments').waitFor();
    await page.keyboard.press('Escape');await menu.waitFor();
   }
   const pdf=page.url()+'.pdf';
   const file=await guest.request.get(pdf);
   assert.equal(file.status(),200);assert.equal((await file.body()).subarray(0,5).toString(),'%PDF-');
   const printUrl=page.url()+'-druck.pdf';
   const printable=await guest.request.get(printUrl);
   assert.equal(printable.status(),200);assert.equal((await printable.body()).subarray(0,5).toString(),'%PDF-');
   assert.match(await page.locator('article').innerText(),/Test Simulation/);
   const other=await context('DIRECT');
   try{await other.request.get(config.origin+'/pilot/direct/');for(const url of [pdf,printUrl])assert.equal((await other.request.get(url)).status(),404);}finally{await other.close();}
   await page.getByText('Zurück zur Startseite').click();await page.getByText('Apartment Saphir ansehen und buchen').click();
   await page.locator('#saphir-travel-form').waitFor({state:'attached'});await page.waitForFunction(()=>sessionStorage.getItem('aq-direct-pending')===null);
   const screen=await admin.newPage();screen.setDefaultTimeout(9000);
   await screen.goto(config.origin+'/pilot/manage/');
   await screen.locator('#statistics summary').first().click();
   const dashboard=screen.locator('#stats-result');
   await dashboard.locator('dt',{hasText:'Geöffnete Buchungsformulare'}).waitFor();
   assert.equal(await dashboard.locator('.stats-metrics div').filter({hasText:'Geöffnete Buchungsformulare'}).locator('dd').innerText(),width===320?'2':'1');
   await dashboard.getByRole('heading',{name:'Apartmentaufrufe'}).waitFor();
   for(const preset of ['Heute','7 Tage','Dieses Jahr','30 Tage']){
    const button=screen.getByRole('button',{name:preset,exact:true});
    await button.press('Enter');
    await screen.waitForFunction(label=>[...document.querySelectorAll('[data-period]')].some(b=>b.textContent===label&&b.getAttribute('aria-pressed')==='true'),preset);
   }
   assert(await screen.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const valueTile=dashboard.locator('.stats-metrics div').filter({hasText:'Gesamter Buchungswert'});
   assert(await valueTile.evaluate(tile=>{
    const term=tile.querySelector('dt').firstChild,word=document.createRange();
    word.setStart(term,term.textContent.indexOf('Buchungswert'));word.setEnd(term,term.length);
    const value=tile.querySelector('dd');
    value.textContent='12.345.678,90 €';
    return word.getClientRects().length===1 && value.scrollWidth<=value.clientWidth+1 &&
     document.documentElement.scrollWidth<=innerWidth+1;
   }));
   const fromField=screen.locator('#stats-period [name=from]'),untilField=screen.locator('#stats-period [name=until]');
   const fromBox=await fromField.boundingBox(),untilBox=await untilField.boundingBox();
   assert(width===1440 ? fromBox.y===untilBox.y : untilBox.y>fromBox.y);
   await fromField.fill('2020-01-01');await untilField.fill('2020-01-02');
   await screen.getByRole('button',{name:'Zeitraum anzeigen'}).press('Enter');
   await dashboard.getByText('Keine Apartmentaufrufe im Zeitraum.').waitFor();
   await screen.locator('#statistics summary').first().click();
   await screen.locator('#tasks button[data-filter="information"]').click();
   assert.equal(await screen.locator('#filters select').inputValue(),'information');
   assert.equal(await screen.locator('#tasks button[data-filter="information"] strong').innerText(),'1');await screen.locator('#results button').first().click();
   await screen.locator('#detail').waitFor();assert.match(await screen.locator('#people').innerText(),/04\.02\.1980/);
   const positions=await screen.locator('#finance').innerText();
   assert.match(positions,/Unterkunftspreis/);
   assert.match(positions,/Kurabgabe ·/);
   assert.doesNotMatch(positions,/Übernachtungspreis|× Kurabgabe/);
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
