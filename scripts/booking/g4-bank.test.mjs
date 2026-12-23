import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import fontkit from '@pdf-lib/fontkit';
import {chromium,webkit} from 'playwright';
import executable from '@sparticuz/chromium';
import {bankKey,validateBank,loadBank,appendBank} from '../../server/booking/bank.mjs';
import {bankActions,makeOwnerVerifier} from '../../server/booking/bank-admin.mjs';
import {bankConfig,bankDatabaseStatus} from '../../server/booking/bank-start.mjs';
import {bankPath} from '../../server/booking/bank-http.mjs';
import {createBookingServer} from '../../server/booking/http.mjs';
import {migration} from '../../server/booking/runtime.mjs';
import {testBank} from './g4-fixtures.mjs';

const key=()=>randomBytes(32).toString('base64');
const sql=await readFile(new URL('../../server/booking/migrations/007.sql',import.meta.url),'utf8');
const owner=randomUUID(),admin=randomUUID();
const env={BOOKING_ADMIN_USER:'verwaltung',BOOKING_ADMIN_PASSWORD:admin,AQUAMARIN_BANK_KEY:key(),
 AQUAMARIN_BANK_OWNER_VERIFIER:await makeOwnerVerifier(owner)};
async function fixture(t){
 const db=new PGlite();
 t.after(()=>db.close());
 await db.exec(await migration());
 await db.exec(await readFile(new URL('../../server/booking/migrations/006.sql',import.meta.url),'utf8'));
 await db.exec(sql);await db.exec(sql);
 return db;
}

test('7.14-G.4 · IBAN, BIC, Kontoinhaber und Zeichen der PDF-Schrift',async()=>{
 const b=testBank();
 const bank=validateBank({holder:"  Müller  &  O’Test ",iban:b.iban.toLowerCase().match(/.{1,4}/g).join(' '),bic:'testde00xxx'});
 assert.deepEqual(bank,{holder:'Müller & O’Test',iban:b.iban,bic:'TESTDE00XXX'});
 assert.equal(validateBank({...b,bic:undefined}).bic,'');
 assert.equal(validateBank({...b,bic:'TESTDE00'}).bic,'TESTDE00');
 const checksummed=(country,local)=>{
  const raw=(local+country+'00').replace(/[A-Z]/g,x=>String(x.charCodeAt(0)-55));
  return country+String(98n-BigInt(raw)%97n).padStart(2,'0')+local;
 };
 for(const [country,local] of [['AT','0'.repeat(16)],['GB','TEST'+'0'.repeat(14)],['NL','TEST'+'0'.repeat(10)]]){
  const iban=checksummed(country,local);
  assert.equal(validateBank({...b,iban}).iban,iban);
 }
 for(const iban of [b.iban.slice(0,-1)+'0',checksummed('DE','0'.repeat(17)),checksummed('DE','A'+'0'.repeat(17)),
  checksummed('ZZ','0'.repeat(18)),b.iban+'\n',b.iban+'<','DE••',null,{}])assert.throws(()=>validateBank({...b,iban}),/invalid_iban/);
 for(const bic of ['xx','12345678','TESTDE0!','TESTDE0012','TESTDE00\r\n',null])assert.throws(()=>validateBank({...b,bic}),/invalid_bic/);
 for(const holder of [' ','--','Ab\nTest','<img>','ab\u202e','許小姐','M'.repeat(101),null])assert.throws(()=>validateBank({...b,holder}),/invalid_holder/);
 const font=fontkit.create(await readFile(new URL(import.meta.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'))));
 for(const [from,to] of [[32,591],[0x1e00,0x1efb],[0x2019,0x2019]])for(let point=from;point<=to;point++){
  let valid;try{valid=validateBank({...b,holder:'Aa'+String.fromCodePoint(point)+'Bb'});}catch{continue;}
  for(const c of valid.holder)assert.ok(font.hasGlyphForCodePoint(c.codePointAt(0)));
 }
});

test('7.14-G.4 · Verschlüsselte unveränderliche Fassungen, konkurrierende Eingaben, Wiederherstellung',async t=>{
 const db=await fixture(t);
 await assert.rejects(loadBank(db,env),/bank_missing/);
 for(const bad of [undefined,'',key()+'\n',Buffer.alloc(32).toString('base64'),admin]){
  assert.throws(()=>bankKey({...env,AQUAMARIN_BANK_KEY:bad}),/bank_key_required/);
 }
 assert.equal((await bankDatabaseStatus(db)).allowed,false);
 await db.exec(`CREATE ROLE aq_bank_writer;
  GRANT SELECT(version) ON aq_booking_schema TO aq_bank_writer;
  GRANT SELECT, INSERT ON aq_bank_revisions TO aq_bank_writer;
  SET ROLE aq_bank_writer;`);
 assert.equal((await bankDatabaseStatus(db)).allowed,true);
 const first=await appendBank(db,env,testBank());
 const competing=await Promise.allSettled([2,3].map(v=>appendBank(db,env,testBank(v),1)));
 assert.equal(competing.filter(x=>x.status==='fulfilled').length,1);
 assert.equal(competing.find(x=>x.status==='rejected').reason.code,'bank_changed');
 assert.deepEqual(await loadBank(db,env,1),first);
 assert.equal((await loadBank(db,env)).version,2);
 await assert.rejects(loadBank(db,env,3),/bank_version_missing/);
 await assert.rejects(loadBank(db,env,null),/invalid_bank_version/);
 await assert.rejects(loadBank(db,{AQUAMARIN_BANK_KEY:key()}),/bank_unavailable/);
 const row=(await db.query('SELECT * FROM aq_bank_revisions WHERE version=1')).rows[0];
 for(const value of [first.holder,first.iban,env.AQUAMARIN_BANK_KEY])assert.ok(!Buffer.from(row.encrypted).includes(value));
 for(const column of ['nonce','encrypted','tag','version']){
  const changed=structuredClone(row);
  if(column==='version')changed.version++;
  else changed[column][0]^=1;
  const corrupt={query:async()=>({rows:[changed]})};
  await assert.rejects(loadBank(corrupt,env),/bank_unavailable/);
 }
 await db.exec('RESET ROLE; GRANT SELECT(guest) ON aq_bookings TO aq_bank_writer; SET ROLE aq_bank_writer');
 assert.equal((await bankDatabaseStatus(db)).allowed,false);
 await db.exec('RESET ROLE');
 for(const statement of ['DELETE FROM aq_bank_revisions','TRUNCATE aq_bank_revisions','UPDATE aq_bank_revisions SET version=77']){
  await assert.rejects(db.exec(statement),/bank_revision_immutable/);
 }
 const restored=new PGlite({loadDataDir:await db.dumpDataDir()});
 try{
  assert.deepEqual(await loadBank(restored,env,1),first);
  assert.deepEqual(await loadBank(restored,env),await loadBank(db,env));
 }finally{await restored.close();}
});

test('7.14-G.4 · Eigener Zugang, Kontrollansicht, Bindung an Sitzung und Stand, Ablauf, Sperre',async t=>{
 const db=await fixture(t);
 let now=Date.now();
 const act=bankActions(db,env,()=>now);
 const unlock=session=>act(session,'unlock',{password:owner});
 const prepare=async session=>{
  const {token}=await unlock(session);
  const review=await act(session,'review',{token,bank:testBank()});
  return {token,...review,confirmed:true};
 };
 await assert.rejects(act('a','unlock',{password:admin}),/owner_required/);
 await assert.rejects(act('a','review',{token:randomUUID(),bank:testBank()}),/owner_required/);
 const next=await prepare('a');
 await assert.rejects(act('b','save',next),/owner_required/);
 await assert.rejects(act('a','save',{...next,bank:testBank(2)}),/bank_review_required/);
 await assert.rejects(act('a','save',next),/owner_required/);
 const changed=await prepare('a');
 await act('a','correct',changed);
 await assert.rejects(act('a','save',changed),/bank_review_required/);
 const old=await prepare('a');
 now+=300001;
 await assert.rejects(act('a','save',old),/owner_required/);
 const unconfirmed=await prepare('a');
 await assert.rejects(act('a','save',{...unconfirmed,confirmed:false}),/bank_review_required/);
 await assert.rejects(loadBank(db,env),/bank_missing/);
 const permitted=await prepare('a'),competitor=await prepare('b');
 assert.deepEqual(await act('a','save',permitted),{masked:'•••• 0001'});
 await assert.rejects(act('a','save',permitted),/owner_required/);
 await assert.rejects(act('b','save',competitor),/bank_changed/);
 for(let i=0;i<5;i++)await assert.rejects(act('b','unlock',{password:'wrong'}),/owner_required/);
 await assert.rejects(unlock('b'),/owner_busy/);
 now+=900001;
 const current=await unlock('a');
 assert.equal(current.masked,'•••• 0001');
 assert.ok(!JSON.stringify(current).includes(testBank().iban));
 await act('a','lock',current);
 await assert.rejects(act('a','review',{token:current.token,bank:testBank()}),/owner_required/);
});

async function localServer(t,secure=false){
 const db=await fixture(t);
 const config={origin:secure?'https://private.example.invalid':'http://127.0.0.1'};
 const server=await createBookingServer({service:{env,bank:bankActions(db,env)},config});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const local='http://127.0.0.1:'+server.address().port;
 if(!secure)config.origin=local;
 return {db,local,config};
}

test('7.14-G.4 · Getrennter Listener, Verwaltungsschutz, Header und CSRF',async t=>{
 const conf={...env,BOOKING_ORIGIN:'https://private.example.invalid',AQUAMARIN_BANK_PORT:'8789',AQUAMARIN_BANK_DATABASE_URL:'unused'};
 assert.equal(bankConfig(conf).origin,conf.BOOKING_ORIGIN);
 for(const bad of [{DATABASE_URL:'other'},{BOOKING_ORIGIN:'http://example.invalid'},{SMOOBU_API_KEY:'other'},{BOOKING_ADMIN_PASSWORD:''}]){
  assert.throws(()=>bankConfig({...conf,...bad}),/bank_configuration_required/);
 }
 const {local,config}=await localServer(t,true);
 const main=local+bankPath;
 const authorization='Basic '+Buffer.from(env.BOOKING_ADMIN_USER+':'+admin).toString('base64');
 assert.equal((await fetch(main)).status,401);
 for(const route of ['/pilot/manage/','/pilot/','/pilot/direct/','/buchung/']){
  assert.equal((await fetch(local+route,{headers:{authorization}})).status,401);
 }
 const page=await fetch(main,{headers:{authorization}});
 assert.equal(page.status,200);
 assert.equal(page.headers.get('cache-control'),'no-store');
 assert.match(page.headers.get('x-robots-tag'),/noindex, nofollow, noarchive/);
 assert.match(page.headers.get('content-security-policy'),/form-action 'none'/);
 const cookie=page.headers.get('set-cookie');
 assert.match(cookie,/HttpOnly; SameSite=Strict; Max-Age=900; Secure/);
 const headers={authorization,origin:config.origin,cookie:cookie.split(';')[0],'Content-Type':'application/json','X-Aquamarin-Request':'booking'};
 for(const patch of [{cookie:''},{origin:'https://other.invalid'},{'Content-Type':'text/plain'},{'X-Aquamarin-Request':''}]){
  const denied=await fetch(main+'/unlock',{method:'POST',headers:{...headers,...patch},body:'{}'});
  assert.equal(denied.status,403);
 }
 assert.equal((await fetch(main+'?x=1',{headers})).status,400);
 assert.equal((await fetch(main+'/unlock',{headers})).status,405);
 const deny=await fetch(main+'/save',{method:'POST',headers,body:JSON.stringify({bank:testBank()})});
 assert.equal(deny.status,403);
 assert.deepEqual(await deny.json(),{error:'owner_required'});
});

test('7.14-G.4 · Lokaler Browser, Anmeldung, Fehler, Korrektur, Speicherung und Maskierung',async t=>{
 const {db,local}=await localServer(t);
 const browser=process.env.AQ_TEST_WEBKIT==='1'
  ?await webkit.launch({headless:true,executablePath:webkit.executablePath()})
  :await chromium.launch({executablePath:await executable.executablePath(),
  args:executable.args.filter(x=>!['--single-process','--disable-web-security'].includes(x))});
 t.after(()=>browser.close());
 const context=await browser.newContext({httpCredentials:{username:env.BOOKING_ADMIN_USER,password:admin,origin:local},locale:'de-DE'});
 await context.route(url=>url.origin!==local,route=>route.abort());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',()=>errors.push('pageerror'));
 page.on('console',message=>{if([owner,admin,testBank().iban].some(s=>message.text().includes(s)))errors.push('sensitive_log');});
 page.setDefaultTimeout(12000);
 const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 const submit=selector=>page.locator(selector+' button').first().click();
 let number=0;
 for(const width of [1280,390,320]){
  const bank=testBank(++number);
  await page.setViewportSize({width,height:820});
  await page.goto(local+bankPath);
  await page.waitForFunction(()=>!document.querySelector('#login button').disabled);
  await fits();
  assert.ok(await page.locator('#edit').isHidden());
  await page.locator('#password').fill(owner);
  await submit('#login');
  await page.locator('#edit').waitFor();
  if(number>1){
   assert.match(await page.locator('#current').innerText(),/•••• 000/);
   assert.ok(!(await page.locator('body').innerText()).includes(testBank(number-1).holder));
  }
  await fits();
  await page.locator('#holder').fill(bank.holder);
  await page.locator('#iban').fill('DE00');
  await submit('#edit');
  await page.locator('#error').filter({hasText:'Prüfziffern'}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'iban');
  await page.locator('#iban').fill(bank.iban);
  await submit('#edit');
  await page.locator('#review').waitFor();
  await fits();
  assert.equal((await page.locator('#check-iban').innerText()).replaceAll(' ',''),bank.iban);
  await submit('#review');
  assert.ok(await page.locator('#review').isVisible());
  await page.locator('#correct').click();
  await page.locator('#edit').waitFor();
  assert.equal(await page.locator('#iban').inputValue(),bank.iban);
  if(number===1){bank.bic='TESTDE00';await page.locator('#bic').fill(bank.bic);}
  await submit('#edit');
  await page.locator('#confirmed').check();
  await submit('#review');
  await page.locator('#status').filter({hasText:'gespeichert'}).waitFor();
  assert.ok(await page.locator('#login').isVisible());
  const state=await page.evaluate(()=>[document.body.innerText,...[...document.querySelectorAll('input')].map(e=>e.value),
   JSON.stringify(localStorage),JSON.stringify(sessionStorage),location.href,document.cookie].join(' '));
  for(const hidden of [owner,admin,bank.holder,bank.iban,'TESTDE00','aq_bank='])assert.ok(!state.includes(hidden));
  assert.deepEqual(await loadBank(db,env),{...bank,version:number});
  await fits();
 }
 assert.deepEqual(errors,[]);
});
