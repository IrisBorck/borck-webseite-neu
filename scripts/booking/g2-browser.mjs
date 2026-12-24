// Requires a local production-layout build with all seven guest flags,
// PUBLIC_AVAILABILITY_URL=https://rates.example.invalid/availability and no analytics.
// Intercept every browser request. Only the loopback guest API runs over HTTP.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {resolve,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import {guestSimulation} from '../../server/booking/guest-runtime.mjs';
import {PDFDocument} from 'pdf-lib';
import {apartmentBooking,euro} from '../../src/data/booking-policy.mjs';
import {monthDates} from '../../src/lib/calendar-month.mjs';

const root=resolve(process.argv[2]||'dist-guest');
const apartments=Object.keys(apartmentBooking);
const expected={
 saphir:{accommodation:84000,linen:2400,towels:1800,visitorTax:4480},
 rubin:{accommodation:46000,dogs:6900,visitorTax:1680},
 opal:{accommodation:46000,shortStay:8500,visitorTax:1400},
 tuerkis:{accommodation:46000,visitorTax:1200},
 topas:{accommodation:47250,visitorTax:1680},
 bernstein:{accommodation:46000,coupon:-4600,visitorTax:1680},
 smaragd:{accommodation:46000,visitorTax:1680}
};
assert.deepEqual(apartments,Object.keys(expected));
const sum=items=>items.reduce((a,b)=>a+b,0);
const heldNights=async(db,id)=>(await db.query('SELECT count(*)::int AS n FROM aq_stay_nights WHERE apartment=$1',[id])).rows[0].n;
const clock=()=>new Date('2026-12-23T12:00:00Z');
const browser=process.env.AQ_TEST_WEBKIT==='1'
  ?await webkit.launch({headless:true,executablePath:webkit.executablePath()})
  :await chromium.launch({executablePath:await executable.executablePath(),
 args:[...executable.args.filter(x=>!['--single-process','--disable-web-security'].includes(x)),'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});

async function exercise(width,height){
 const sent=[];
 // Use a real same-origin loopback request to preserve browser cookies,
 // request headers and browser-generated Origin. No forwarding to other hosts.
 const listener=createServer();
 listener.listen(0,'127.0.0.1');
 listener.unref();
 await once(listener,'listening');
 const origin='http://127.0.0.1:'+listener.address().port;
 const runtime=await guestSimulation({origin,apartments,clock,
  send:async msg=>{sent.push(msg);return {accepted:true};}});
 const {server,provider,db}=runtime;
 for(const id of apartments)runtime.policies[id]='separate';
 // Both service configurations use the SAME seven-unit static build.
 const restricted=await guestSimulation({origin,apartments:['saphir','rubin'],clock});
 let testingTwo=true,unavailable='';
 listener.on('request',(req,res)=>{
  if(req.method==='POST'){
   assert.equal(req.headers.origin,origin);
   assert.ok(!req.headers.referer||req.headers.referer===origin+'/','Never forward journey or contact parameters.');
  }
  (testingTwo?restricted.server:server).emit('request',req,res);
 });
 const context=await browser.newContext({locale:'de-DE',timezoneId:'Europe/Berlin',
  reducedMotion:'reduce',viewport:{width,height},hasTouch:width<600});
 const errors=[];
 let posts=0,statusChecks=0,rateCalls=0,calendarCalls=0,guestCopyOnly=false;
 try{
  await context.route('**/*',async route=>{
   try{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===origin&&url.pathname.startsWith('/buchung/')){
     assert.equal(url.search,'');
     // Final copy check only. Intercept the simulated loopback session and
     // explicitly forbid posting an order while inspecting the release UI.
     if(guestCopyOnly){
      assert.notEqual(url.pathname,'/buchung/bookings');
      if(url.pathname==='/buchung/session')return await route.fulfill({response:await route.fetch(),json:{simulation:false}});
     }
     if(url.pathname==='/buchung/bookings')posts++;
     if(url.pathname==='/buchung/status')statusChecks++;
     if(url.pathname==='/buchung/quotes'){
      const data=req.postDataJSON();
      assert(data.categories.every(x=>['regular','reduced','exempt'].includes(x)));
      assert(!('guest' in data));
     }
     return await route.continue();
    }
    assert.equal(req.method(),'GET');
    if(url.origin===origin){
     const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
     assert(path.startsWith(root+sep));
     return await route.fulfill({path});
    }
    assert.equal(url.origin,'https://rates.example.invalid');
    const headers={'access-control-allow-origin':origin};
    if(url.pathname==='/calendar'){
     calendarCalls++;
     const apartment=url.searchParams.get('apartment'),month=url.searchParams.get('month');
     assert(apartments.includes(apartment));
     return await route.fulfill({headers,json:{apartment,month,priceBasis:'dailyBase',currency:'EUR',
      updatedAt:clock().toISOString(),expiresAt:new Date(+clock()+300000).toISOString(),
      days:monthDates(month).map(date=>({date,availability:'available',minimumNights:1,
       priceStatus:'known',priceCents:9200,boundary:null}))}});
    }
    assert.equal(url.pathname,'/availability');rateCalls++;
    assert.deepEqual([...url.searchParams.keys()].sort(),['arrival','departure','guests']);
    const {arrival,departure,guests}=Object.fromEntries(url.searchParams);
    return await route.fulfill({headers,json:{travel:{arrival,departure,guests:Number(guests)},
     apartments:apartments.map(id=>id===unavailable?{id,status:'unavailable'}:{id,status:'available',baseCents:provider.baseCents,currency:'EUR'})}});
   }catch(error){errors.push(error);await route.abort();}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(7500);
  await page.clock.setFixedTime(clock());
  page.on('pageerror',error=>errors.push(error));
  page.on('response',resp=>{
   if(testingTwo&&resp.url()===origin+'/buchung/quotes'&&resp.status()===403)return;
   if(resp.url().startsWith(origin+'/buchung/')&&resp.status()!==200)errors.push(Error(new URL(resp.url()).pathname+' '+resp.status()));
  });
  const el=sel=>page.locator(sel);
  const fitting=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
  const cents=async sel=>Number((await el(sel).textContent()).replace(/\D/g,''));
  const consent=el('.offer-accept input'),submit=el('.finish [type=submit]');
  // Validate travel fields at every public handoff to an apartment.
  const choice='arrival=2027-03-08&departure=2027-03-13&guests=2&adults16=2&children3to15=0&infants2=1';
  async function checkLinks(selector,ids=apartments){
   const urls=await el(selector).evaluateAll(links=>links.map(a=>a.href));
   const targets=new Set();
   for(const href of urls){
    const url=new URL(href);
    assert.equal(url.origin,origin);
    assert.deepEqual([...url.searchParams].sort(),[...new URLSearchParams(choice)].sort(),selector);
    targets.add(url.pathname);
   }
   assert.deepEqual(targets,new Set(ids.map(id=>'/apartments/'+id+'/')),selector);
  }
  await page.goto(origin+'/?'+choice);
  await el('[data-calendar-id] [data-offer] a').nth(6).waitFor({state:'attached'});
  await checkLinks('a.view-unit');
  await checkLinks('[data-calendar-id] [data-offer] a');
  await page.goto(origin+'/apartments/?'+choice);
  await el('[data-card-price]').last().waitFor();
  await checkLinks('a[data-info-link]');
  await checkLinks('a[data-travel-link]');
  await el('[data-pick=opal]').check();await el('[data-pick=topas]').check();
  await el('#topas [data-open-picked]').click();
  await checkLinks('#comparison-panel thead a');
  await el('#comparison-panel thead [data-column=topas] a').first().click();
  await el('[data-guest-start]').waitFor();
  const guide=await el('a[href*="/reisefuehrer/"]').first().getAttribute('href');
  assert.equal(new URL(guide,origin).origin,origin);
  await page.goto(new URL(guide,origin).href);
  await el('[data-origin-return]').first().waitFor({state:'attached'});
  await checkLinks('[data-origin-return]',['topas']);
  await checkLinks('a[href*="/apartments/bernstein/"]',['bernstein']);
  unavailable='topas';
  await el('[data-origin-return]').first().click();
  await el('[data-other-offers] a').first().waitFor();
  await checkLinks('[data-other-offers] a',['saphir','rubin','opal']);
  assert(await el('[data-guest-start]').isHidden());
  unavailable='';
  console.log(width+' px · Reisegruppe und Daten auf Karten, Kalendern, im Vergleich, im Reiseführer und bei Alternativen erhalten.');
  for(const id of apartments){
   await page.goto(origin+'/apartments/'+id+'/?arrival=2027-03-08&departure=2027-03-13&guests=2&adults16=2&children3to15=0&infants2=0');
   const response=page.waitForResponse(origin+'/buchung/quotes');
   await el('[data-guest-start]').click();
   const offer=await response;
   if(['saphir','rubin'].includes(id)){
    assert.equal(offer.status(),200);
    await consent.waitFor();
   }else{
    assert.equal(offer.status(),403);
    assert.deepEqual(await offer.json(),{error:'invalid_apartment'});
    await page.getByText('Diese Wohnung kannst du zurzeit bei Iris persönlich anfragen.',{exact:true}).waitFor();
    assert(await submit.isDisabled()&&await consent.isHidden());
   }
   assert.equal(await el('[data-existing-booking],[data-booking-frame],[href*="booking.smoobu.com"]').count(),0);
  }
  assert.equal(restricted.provider.calls,0);assert.equal(posts,0);
  assert.equal((await restricted.db.query('SELECT id FROM aq_quotes')).rows.length,2);
  assert.deepEqual(errors,[]);
  testingTwo=false;
  await context.clearCookies();
  for(const [index,id] of apartments.entries()){
   const unit=apartmentBooking[id],adults=id==='saphir'?2:1,children=id==='saphir'?0:id==='topas'?4:1;
   const infants=id==='saphir'?0:1;
   const params=new URLSearchParams({arrival:'2027-03-08',departure:id==='saphir'?'2027-03-15':'2027-03-13',
    guests:adults+children,adults16:adults,children3to15:children,infants2:infants});
   provider.baseCents=id==='saphir'?84000:46000;
   await page.goto(origin+'/apartments/'+id+'/?'+params);
   await el('[data-guest-start]').waitFor();
   await fitting();
   assert.equal(await el('[data-existing-booking],[data-preview-handoff],[data-saphir-booking]').count(),0);
   assert.equal(await el('[data-guest-apartment]').getAttribute('data-guest-apartment'),id);
   if(id==='saphir'){
    await el('[data-extra=linen]').selectOption('2');
    await el('[data-extra=towels]').selectOption('2');
    assert.equal(await cents('[data-price-sum]'),92680);
   }else if(id==='rubin'){
    await el('[data-extra=dogs]').selectOption('2');
    assert.equal(await cents('[data-price-sum]')-await cents('[data-tax-price]'),52900);
   }else if(id==='bernstein'){
    await el('[data-extra=chair]').selectOption('1');
    assert(await el('[data-guest-start]').isHidden());
    assert(await el('[data-request-note]').isVisible());
    await el('[data-extra=chair]').selectOption('0');
   }
   if(width<600)await el('[data-guest-start]').tap();else await el('[data-guest-start]').click();
   await consent.waitFor();
   await fitting();
   assert.match(await submit.textContent(),/Buchung simulieren/);
   assert.equal(await el('[data-person]').count(),adults+children+infants);
   assert.equal(await cents('.finish [data-total]'),await cents('[data-price-sum]'));
   for(const [kind,path] of [['terms','/agb/'],['privacy','/datenschutz/']]){
    const link=el('#booking-summary-'+kind+' a');
    assert.equal(await link.getAttribute('href'),path);
    assert.equal(await link.getAttribute('target'),'_blank');
   }
   if(id==='rubin'){
    // A real Back navigation must not require re-selection. Revalidate
    // prices and never restore the acceptance of an earlier quote.
    await consent.check();
    await page.goto(origin+'/apartments/');
    await page.goBack();
    await consent.waitFor();
    assert.equal(await el('[data-extra=dogs]').inputValue(),'2');
    assert(!(await consent.isChecked()));
    assert.equal(await cents('.finish [data-total]'),52900+1680);
   }
   if(id==='opal'){
    await consent.check();
    await el('[data-journey-editor] summary').click();
    await el('[name=departure]').fill('2027-03-12');
    await el('[name=departure]').blur();
    await consent.waitFor();
    assert(!(await consent.isChecked()));
    assert.equal(await cents('[data-short-price]'),8500);
    assert.equal(await cents('.finish [data-total]'),46000+8500+5*280);
   }
   if(id==='tuerkis'){
    await el('#tax-special').check();
    await el('[data-person-fields] select').selectOption('gdb80');
    await consent.waitFor();
    assert.equal(await cents('[data-tax-price]'),1200);
   }
   if(id==='bernstein'){
    await el('[aria-describedby=direct-code-status]').fill('TEST-10');
    await consent.waitFor();
    assert.equal(await cents('.finish [data-total]'),41400+1680);
   }
   const mail=id+'-'+width+'@example.invalid';
   await page.evaluate(({mail,adults,children})=>{
    const form=document.querySelector('[data-guest-apartment] form');
    function fill(selector,value,root=form){
     const input=root.querySelector(selector);
     input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    const lead={street:'Musterweg',city:'Musterstadt',postalCode:'00000',country:'Deutschland',email:mail,phone:'00000000'};
    for(const [k,v] of Object.entries(lead))fill('[data-field='+k+']',v);
    form.querySelectorAll('[data-person]').forEach((p,i)=>{
     fill('[data-field=firstName]','Gast'+i,p);
     fill('[data-field=lastName]','Beispielname',p);
     const year=i<adults?'1999':i<adults+children?'2017':'2025';
     for(const [k,v] of Object.entries({day:'11',month:'11',year}))fill('[data-part='+k+']',v,p);
    });
   },{mail,adults,children});
   // Finish editing before moving from the date controls to the guest-card choice.
   await el('[value=paper]').evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
   await el('[value=paper]').check();
   await consent.check();
   if(id==='saphir'){
    for(const kind of ['terms','privacy']){
     const dialog=el('#booking-summary-'+kind);
     await el('[data-open=booking-summary-'+kind+']').click();
     await dialog.waitFor();
     await dialog.locator('.dialog-close').click();
     assert.equal(await el('[data-field=email]').inputValue(),mail);
    }
    const phone=el('[data-field=phone]');
    await phone.fill('000');
    await submit.click();
    assert.equal(await phone.getAttribute('aria-invalid'),'true');
    assert.equal(posts,0);
    await phone.fill('00000000');
    await consent.check();
   }
   if(id==='topas'){
    provider.baseCents+=1250;
    await submit.click();
    await page.getByText('Angebot erneut prüfen',{exact:true}).click();
    await consent.waitFor();
    assert(!(await consent.isChecked()));
    assert.equal(provider.calls,index);
    assert.equal(await cents('.finish [data-total]'),47250+1680);
    assert.match(await el('.finish .notice').textContent(),/Bisheriger Gesamtpreis 476,80/);
    await consent.check();
   }
   const amounts=Object.values(expected[id]),total=sum(amounts);
   const toCents=s=>Number(s.replace(/[^\d-]/g,''));
   const due=[...amounts,total,5000,total-5000];
   assert.deepEqual((await el('.finish .notice dl dd').allTextContents()).map(toCents),due,id);
   assert.equal(await cents('[data-price-sum]'),total);
   assert.equal(await cents('.finish [data-total]'),total);
   const extras=Object.entries(expected[id]).filter(([k])=>['dogs','linen','towels'].includes(k));
   assert.equal(await cents('[data-extras-price]'),sum(extras.map(([,v])=>v)));
   assert.equal(await cents('[data-tax-price]'),expected[id].visitorTax);
   const privateState=()=>page.evaluate(()=>JSON.stringify([location.href,history.state,sessionStorage,localStorage]));
   assert.doesNotMatch(await privateState(),/Beispielname|Musterweg|example\.invalid|gdb80|00000000/);
   const before=posts;
   if(id==='smaragd')provider.fault='after_create';
   if(id==='rubin')await submit.evaluate(button=>{button.click();button.click();});
   else await submit.click();
   if(id==='smaragd'){
    const check=page.getByText('Vorhandenen Buchungsstatus prüfen',{exact:true});
    await check.waitFor();
    assert(await submit.isHidden());
    assert.equal(await heldNights(db,id),5);
    assert.equal(provider.calls,index+1);
    assert.deepEqual(await runtime.flush(),[]);
    assert.equal(await el('[href*="booking.smoobu.com"]').count(),0);
    await fitting();
    assert.doesNotMatch(await privateState(),/Beispielname|Musterweg|example\.invalid/);
    provider.fault=null;
    await check.click();
   }
   await page.waitForURL(/\/buchung\/confirmed\/B-\d+$/);
   await el('h1').waitFor();
   assert.equal(provider.calls,index+1);
   assert.equal(posts,before+1);
   assert.match(await el('main').textContent(),new RegExp('Apartment '+unit.name));
   assert.match(await el('title').textContent(),/Muster/);
   assert.equal(await el('a[download]').count(),2);
   const result=(await db.query(`SELECT b.reservation_id,b.create_attempts,q.document
     FROM aq_bookings b JOIN aq_quotes q ON b.quote_id=q.id
     WHERE b.state='confirmed' AND q.document->'selection'->>'apartment'=$1`,[id])).rows;
   assert.equal(result.length,1);
   const {reservation_id,create_attempts,document:{price,selection}}=result[0];
   assert.equal(create_attempts,1);
   assert.equal(selection.apartment,id);
   assert.equal(selection.arrival,'2027-03-08');
   assert.equal(selection.departure,id==='saphir'?'2027-03-15':id==='opal'?'2027-03-12':'2027-03-13');
   assert.equal(await heldNights(db,id),id==='saphir'?7:id==='opal'?4:5);
   assert.deepEqual(Object.fromEntries(price.lines.filter(l=>l.cents).map(l=>[l.key,l.cents])),expected[id]);
   assert.equal(price.totalCents,total);
   assert.deepEqual(price.payments.map(p=>p.cents),[5000,total-5000]);
   const raw=provider.records.get(Number(reservation_id));
   assert.equal(raw.apartment.id,unit.providerId);
   assert.equal(raw.arrival,selection.arrival);assert.equal(raw.departure,selection.departure);
   assert.equal(raw.adults,adults);assert.equal(raw.children,children+infants);
   assert.equal(raw.price,total/100);assert.equal(raw.prepayment,50);
   assert.equal(raw['price-paid'],'No');assert.equal(raw['prepayment-paid'],'No');
   assert.deepEqual(raw.priceElements.map(l=>Math.round(l.amount*100)).sort(),amounts.slice().sort());
   assert.ok(raw.priceElements.every(l=>l.currencyCode==='EUR'));
   const rendered=await el('main table tr').evaluateAll(rows=>rows.filter(r=>r.cells.length===2).map(r=>[r.cells[0].textContent,r.cells[1].textContent]));
   const monetary=rendered.filter(([,v])=>v.includes('€'));
   assert.deepEqual(monetary.map(([,v])=>toCents(v)),due);
   await fitting();
   assert.deepEqual(await runtime.flush(),['accepted']);
   assert.equal(sent.length,index+1);
   assert.equal(sent[index].to,mail);
   assert.equal(sent[index].attachments.length,1);
   assert.equal((await PDFDocument.load(sent[index].attachments[0].content)).getPageCount(),1);
   for(const [label,value] of monetary){
    assert.ok(sent[index].text.includes(label+' · '+value));
    assert.ok(sent[index].html.includes(label)&&sent[index].html.includes(value));
   }
   assert.ok(sent[index].text.includes('Gesamtpreis · '+euro(total)));
   assert.match(sent[index].text,/Dein Online-Check-in/);
   assert.doesNotMatch(sent[index].html,/login\.smoobu|href=/);
   assert.deepEqual(errors,[]);
  }
  assert.deepEqual(await runtime.flush(),[]);
  assert.equal(statusChecks,1);
  assert(rateCalls>=7&&calendarCalls>=7);
  const postsBeforeCopyCheck=posts;
  guestCopyOnly=true;
  await page.goto(origin+'/apartments/topas/?arrival=2027-03-22&departure=2027-03-29&guests=2&adults16=2&children3to15=0&infants2=0');
  await el('[data-guest-start]').click();
  await consent.waitFor();
  assert.match(await submit.textContent(),/Zahlungspflichtig buchen/);
  assert.doesNotMatch(await el('[data-guest-apartment]').textContent(),/Simulation|Vorschau|Serverangebot|erfunden|Testdaten|noch offen/);
  for(const kind of ['terms','privacy']){
   await el('[data-open=booking-summary-'+kind+']').click();
   const dialog=el('#booking-summary-'+kind);
   await dialog.waitFor();
   assert.match(await dialog.textContent(),kind==='terms'?/90 % des vereinbarten Unterkunftspreises/:/Telefonnummer/);
   assert(await dialog.evaluate(node=>node.scrollWidth<=node.clientWidth));
   await dialog.locator('.dialog-close').click();
  }
  assert.equal(posts,postsBeforeCopyCheck);
  assert.deepEqual(errors,[]);
  console.log(width+' × '+height+' · 7 Gastabschlüsse, 7 eindeutige Testreservierungen, 7 simulierte Bestätigungen mit PDF.');
 }catch(error){throw errors[0]??error;}
 finally{await context.close();listener.close();await restricted.db.close();await runtime.db.close();}
}
try{await exercise(390,844);await exercise(1440,960);}
finally{await browser.close();}
