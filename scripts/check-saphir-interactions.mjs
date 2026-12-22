import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

// Execute the actual page scripts against the built HTML, with no external
// resources or booking requests. This is DOM verification, not a visual test.
const legacy = process.argv[2] === 'production';
const html = fs.readFileSync((legacy?'dist-production':'dist')+'/apartments/saphir/index.html','utf8')
  .replace(/(data-rate-calendar[^>]*?data-endpoint)="[^"]*"/, '$1=""'); // This fixture counts booking requests only.
if(legacy) assert.match(html,/nur die Zahl der Gäste ab 3 Jahren als Erwachsene/);
if(legacy) assert.doesNotMatch(html,/data-preview-handoff|data-preview-link|data-booking-preview|data-test-inbox|formularvorschau|\/pilot\/direct\//);
const booking = legacy?'[data-booking]':'[data-preview-handoff]';
const {outputFiles} = await build({stdin:{contents:"import './src/scripts/saphir-booking.ts'; import './src/scripts/visitor-tax.ts'; import './src/scripts/apartment-booking.ts'; import './src/scripts/saphir-gallery.ts'; import './src/scripts/rate-calendar.ts';",resolveDir:process.cwd()},bundle:true,write:false,format:'iife',platform:'browser'});
const dom = new JSDOM(html,{url:'https://irisborck.github.io/borck-webseite-neu/apartments/saphir/?arrival=2026-10-05&departure=2026-10-09&guests=2',runScripts:'outside-only',pretendToBeVisual:true});
const {window:w} = dom;
const $ = selector => w.document.querySelector(selector);
const tick = () => new Promise(resolve=>setTimeout(resolve,0));
const event = (target,type) => target.dispatchEvent(new w.Event(type,{bubbles:true,cancelable:true}));
const fill = (selector,value) => {const el=$(selector); el.value=value; event(el,'input'); event(el,'change');};
const text = selector => $(selector).textContent.replace(/\s/g,' ');
const pending=[];
const assertTotal = () => {
  for(const field of ['[data-stay-price]','[data-result-amount]'])
    assert.equal(text(field),text('[data-price-sum]'),field+' and main total must agree');
};
const hiddenFlow = () => assert.equal($('[data-booking-flow]').hidden,true);

w.Date = class extends Date {constructor(...args){super(...(args.length?args:['2026-09-28T12:00:00Z']));} static now(){return Date.parse('2026-09-28T12:00:00Z');}};
w.AbortController=AbortController;
w.matchMedia=()=>({matches:false,addEventListener(){}});
w.ResizeObserver=class {observe(){} disconnect(){}};
w.HTMLElement.prototype.scrollIntoView=function(){};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
w.HTMLDialogElement.prototype.close=function(){if(this.open){this.open=false;event(this,'close');}};
w.fetch = (url,options) => new Promise((resolve,reject)=>pending.push({url:new URL(url),options,resolve,reject}));
$('[data-saphir-booking]').dataset.endpoint='https://api.nordsee-buesum-fewo.de/availability';
await tick(); // jsdom's initial load is finished before attaching page handlers.
w.confirm=()=>true;
w.eval(outputFiles[0].text);
event(w,'pageshow');
hiddenFlow();
assert.equal(pending.length,0,'Unconfirmed age split must not start a query');
assert.equal($('[name=arrival]').value,'2026-10-05');
assert.equal($('[name=departure]').value,'2026-10-09');
assert.equal($('[name=adults16]').value,'');assert.equal($('[name=children3to15]').value,'');
assert.match(text('[data-group-note]'),/2 Personen/);
assert.equal($('[data-tax-result]').hidden,true);
const arrivalField=$('[name=arrival]'),departureField=$('[name=departure]');
arrivalField.focus();
departureField.showPicker=()=>{throw new w.DOMException('User activation required','NotAllowedError');};
event(arrivalField,'change');
assert.equal(w.document.activeElement,departureField,'A completed date advances even if opening the native picker is unavailable');
arrivalField.focus();
arrivalField.dispatchEvent(new w.KeyboardEvent('keydown',{key:'2',bubbles:true}));
event(arrivalField,'change');
assert.equal(w.document.activeElement,arrivalField,'Manual year corrections retain focus');
arrivalField.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
assert.equal(w.document.activeElement,departureField);
const reply = (request,item) => request.resolve({ok:true,json:async()=>({travel:{arrival:request.url.searchParams.get('arrival'),departure:request.url.searchParams.get('departure'),guests:Number(request.url.searchParams.get('guests'))},apartments:[{id:'saphir',...item}]})});
const search=()=>event($('#saphir-travel-form'),'submit');
fill('[name=adults16]','1');fill('[name=children3to15]','1');fill('[name=infants2]','0');
assert.equal($('[data-tax-result]').hidden,false,'Normal tax is automatic');
assert.match(text('[data-tax-amount]'),/20,00/);
hiddenFlow();
search();hiddenFlow();assert.equal(pending.length,1);
assert.deepEqual([...pending[0].url.searchParams.keys()].sort(),['arrival','departure','guests']);
assert.equal(pending[0].url.searchParams.get('guests'),'2');
reply(pending[0],{status:'available',baseCents:42000,currency:'EUR'});await tick();
assert.equal(text('[data-result-title]'),'Saphir · 4 Nächte');
assert.equal(text('[data-result-amount]'),'525,00 €');
assert.match(text('[data-result-description]'),/Dein Wunschtermin ist verfügbar.*20,00 € Kurabgabe/);
assert.match(text('[data-tax-result]'),/1 Kind bis 15 Jahre · befreit: 0,00 €/);
for (const select of w.document.querySelectorAll('[data-extra]')) {
  const id = select.getAttribute('aria-describedby');
  assert.equal(w.document.querySelectorAll(`[id="${id}"]`).length,1);
  assert.equal(w.document.getElementById(id),select.closest('label').querySelector('small'));
}
assert.match(text('[data-stay-price]'),/525,00/);assert.match(text('[data-price-sum]'),/525,00/);
assert.equal($('[data-booking-flow]').hidden,false);
assert.equal($('[data-tax-details]').open,false);
assert.equal($('[data-tax-details]').hidden,false);
assert.equal($('[data-tax-result]').closest('details'),$('[data-tax-details]'));
$('[data-tax-details] summary').click();assert.equal($('[data-tax-details]').open,true);
$('[data-tax-details] summary').click();assert.equal($('[data-tax-details]').open,false);
assert.equal($('[data-tax-calculator] button[type=submit]'),null);
const flow=$('[data-booking-flow]');
for(const selector of ['.optional','[data-tax-calculator]','.price-summary',booking])assert.ok(flow.contains($(selector)));
for(const [a,b] of [['#equipment-title','#saphir-price-entry'],['#saphir-price-entry','.optional'],['.optional','[data-tax-calculator]'],['[data-tax-calculator]','.price-summary'],['.price-summary',booking],[booking,'#tips-title']])assert.ok($(a).compareDocumentPosition($(b)) & w.Node.DOCUMENT_POSITION_FOLLOWING);
assert.match(text(legacy?'[data-booking] .closed-label':booking),legacy ? /Zur Buchung/ : /Zur geschützten Simulation/);
assert.ok(w.document.querySelector('header a[href="#saphir-price-entry"]'));
assertTotal();
for(const [key,value] of Object.entries({linen:'2',towels:'3',cot:'1',chair:'1',dogs:'2'}))fill(`[data-extra=${key}]`,value);
assert.match(text('[data-extras-price]'),/130,00/);assert.match(text('[data-price-sum]'),/655,00/);assertTotal();
if(legacy){
$('#tax-special').checked=true;event($('#tax-special'),'change');
assert.equal($('#tax-people').hidden,false);assert.equal($('[data-person-fields]').children.length,1);
fill('[data-person-fields] select','gdb80');assert.match(text('[data-tax-price]'),/14,00/);assert.match(text('[data-price-sum]'),/649,00/);assertTotal();
$('#tax-special').checked=false;event($('#tax-special'),'change');assert.match(text('[data-tax-price]'),/20,00/);
assert.equal($('[data-booking-frame]').hasAttribute('src'),false);
$('[data-book-saphir]').click();await tick();
assert.equal($('[data-booking]').open,true);
assert.equal($('[data-booking-frame]').src,$('[data-booking-window]').href);
assert.match($('[data-booking-frame]').src,/adults=2/,'Keep established provider total-person mapping');
let warnings=0;w.confirm=()=>{warnings++;return false;};
fill('[name=departure]','2026-10-10');assert.equal(warnings,1);
assert.equal($('[name=departure]').value,'2026-10-09');assert.match(text('[data-stay-price]'),/655,00/);
w.confirm=()=>{warnings++;return true;};
fill('[name=departure]','2026-10-10');
assert.equal($('[data-price-breakdown]').hidden,true);hiddenFlow();if(legacy)assert.equal($('[data-booking]').open,false);
assert.match($('[data-booking-window]').href,/departureDate=10%2F10%2F2026/);
assert.equal($('[data-booking-frame]').src,$('[data-booking-window]').href);
 }else{
  assert.equal($('#tax-special').disabled,true);
  const target=new URL($(booking).href);
  assert.equal(target.origin+target.pathname,'https://api.nordsee-buesum-fewo.de/pilot/direct/');
  assert.equal(target.hash,'#schritt=formular&linen=2&towels=3&cot=1&chair=1&dogs=2');
  fill('[name=departure]','2026-10-10');
  hiddenFlow();
}
search();reply(pending.at(-1),{status:'available',baseCents:52000,currency:'EUR'});await tick();
assert.match(text('[data-short-price]'),/^0,00/);assert.match(text('[data-tax-price]'),/24,00/);assert.match(text('[data-price-sum]'),/674,00/);
fill('[name=departure]','2026-10-11');search();const stale=pending.at(-1);
fill('[name=departure]','2026-10-08');search();const current=pending.at(-1);
assert.equal(stale.options.signal.aborted,true);
reply(current,{status:'minimum_stay',minimumNights:4});await tick();
reply(stale,{status:'available',baseCents:99900,currency:'EUR'});await tick();
assert.match(text('[data-stay-price]'),/Mindestaufenthalt: 4 Nächte · gewählt: 3 Nächte/);
assert.equal($('[data-price-breakdown]').hidden,true);hiddenFlow();if(legacy)assert.equal($('[data-booking]').open,false);
$('[data-book-saphir]').click();assert.equal(w.document.activeElement,$('[name=arrival]'));
fill('[name=departure]','2026-10-09');search();pending.at(-1).reject(new Error('Network unavailable'));await tick();
assert.match(text('[data-book-saphir]'),/Erneut prüfen/);
$('[data-book-saphir]').click();reply(pending.at(-1),{status:'unavailable'});await tick();
assert.match(text('[data-stay-price]'),/Wunschtermin belegt/);hiddenFlow();
for(const status of ['restriction','unknown']){search();reply(pending.at(-1),{status});await tick();hiddenFlow();}
fill('[name=adults16]','4');assert.equal($('[data-extra=linen]').value,'2','Keep selections during incomplete/invalid edits');assert.equal($('[data-tax-result]').hidden,true,'Five guests rejected');
const count=pending.length;search();assert.equal(pending.length,count);
fill('[name=children3to15]','0');assert.match(text('[data-tax-amount]'),/80,00/);
fill('[data-extra=linen]','4');fill('[name=adults16]','1');
assert.equal($('[data-extra=linen]').value,'1','Bedding limited after smaller party');
assert.match(text('[data-extras-note]'),/angepasst/);
fill('[name=arrival]','2027-01-05');fill('[name=departure]','2027-01-09');search();
reply(pending.at(-1),{status:'available',baseCents:42000,currency:'EUR'});await tick();
assert.doesNotMatch(text('[data-sum-label]'),/ohne Kurabgabe/,'2027 includes centrally calculated tax');
assert.match(text('[data-tax-price]'),/17,60/);assertTotal();assert.doesNotMatch(text('[data-stay-status]'),/ohne Kurabgabe/);
if(legacy){$('[data-booking] summary').click();await tick();assert.equal($('[data-booking]').open,true);
$('[data-booking] summary').click();await tick();assert.equal($('[data-booking]').open,false);}
// Reload/BFCache journey contains only explicitly provided age bands.
w.history.replaceState(null,'','?arrival=2026-10-05&departure=2026-10-09&guests=3&adults16=2&children3to15=1&infants2=0');
w.dispatchEvent(new w.PageTransitionEvent('pageshow',{persisted:true}));
assert.equal($('[name=adults16]').value,'2');assert.equal($('[name=children3to15]').value,'1');
assert.match(text('[data-tax-amount]'),/40,00/);
// Shared shell: menu, gallery and dialog-specific focus restoration.
$('.menu-toggle').click(); assert.equal($('.menu-toggle').getAttribute('aria-expanded'),'true');
w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
assert.equal($('.menu-toggle').getAttribute('aria-expanded'),'false');
if(legacy) {
  assert.equal($('[data-legal-summary]'),null,'The test form and its legal dialogs must be absent in production');
} else {
  const infoOpener=$('[data-open]'); infoOpener.click();
  const infoDialog=w.document.getElementById(infoOpener.dataset.open); infoDialog.close();
  assert.equal(w.document.activeElement,infoOpener);
}
assert.equal($('#saphir-travel-dialog'),null,'Only one journey form');
$('[data-edit-travel]').click();assert.equal(w.document.activeElement,$('[name=arrival]'));
$('[data-gallery-all]').click(); assert.equal($('#photo-viewer').open,true);
const seen = new Set();
for(let i=0;i<14;i++) {seen.add($('#viewer-image').src); $('#photo-viewer .gallery-next').click();}
assert.equal(seen.size,14);
$('#photo-viewer').dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
assert.match(text('#viewer-status'),/14 \/ 14/);
$('#photo-viewer .dialog-close').click();
assert.equal($('#photo-viewer').open,false);
assert.equal(w.document.activeElement,$('[data-gallery-all]'));
assert.equal(w.document.body.style.overflow,'');
const calendar=$('#saphir-calendar');
const resize=(height,source=calendar.contentWindow)=>w.dispatchEvent(new w.MessageEvent('message',{source,data:{type:'aquamarin-calendar-size',height,ready:true}}));
resize(480.1); assert.equal(calendar.height,'481');
resize(310); assert.equal(calendar.height,'310','Calendar can shrink as well as grow');
resize(900,w); assert.equal(calendar.height,'310','Ignore foreign sender');
resize(10001); assert.equal(calendar.height,'310','Ignore invalid height');
w.close();
console.log('Saphir-DOM geprüft: gemeinsame Altersgruppen, automatische Kurabgabe/Sonderfälle, Extras/Gesamtkosten, konkrete Änderungswarnung, Preis und Kurabgabe, offene/geschlossene Buchungsmaske, separate URL, Datumswechsel, verspätete Antworten, Mindestaufenthalt, Fehler/Fallback, Menü, alle 14 Fotos, Tastatur/Fokusrückgabe und Kalenderhöhe.');

// Complete incoming age groups: check exactly once, reveal the existing flow,
// and never ask the guest to repeat the party or manually repeat the price check.
async function incoming(query) {
  const dom=new JSDOM(html,{url:'https://irisborck.github.io/borck-webseite-neu/apartments/saphir/'+query,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window, q=selector=>w.document.querySelector(selector), requests=[];
  w.Date=class extends Date {constructor(...args){super(...(args.length?args:['2026-09-28T12:00:00Z']));}};
  w.AbortController=AbortController;w.matchMedia=()=>({matches:false,addEventListener(){}});
  w.ResizeObserver=class{observe(){}};w.HTMLElement.prototype.scrollIntoView=function(){};
  w.fetch=(url,options)=>new Promise((resolve,reject)=>requests.push({url:new URL(url),options,resolve,reject}));
  q('[data-saphir-booking]').dataset.endpoint='https://api.nordsee-buesum-fewo.de/availability';
  await tick();w.eval(outputFiles[0].text);
  const change=(name,value)=>{const f=q(`[name=${name}]`);f.value=value;f.dispatchEvent(new w.Event('input',{bubbles:true}));f.dispatchEvent(new w.Event('change',{bubbles:true}));};
  return {w,q,requests,change};
}
const debounce=()=>new Promise(resolve=>setTimeout(resolve,350));
const familyQuery='?arrival=2026-10-05&departure=2026-10-09&guests=4&adults16=2&children3to15=2&infants2=1';
const family=await incoming(familyQuery), f=family.q;
assert.equal(family.requests.length,1);
family.w.dispatchEvent(new family.w.PageTransitionEvent('pageshow'));await debounce();assert.equal(family.requests.length,1);
assert.equal(f('[data-journey-editor]').open,false);
assert.equal(f('button[form=saphir-travel-form]').hidden,true);
for(const [key,value] of Object.entries({adults16:'2',children3to15:'2',infants2:'1'}))assert.equal(f(`[name=${key}]`).value,value);
assert.match(f('[data-group-note]').textContent,/5 Personen insgesamt · 4 reguläre Schlafplätze/);
assert.equal(family.requests[0].url.searchParams.get('guests'),'4');
assert.deepEqual([...family.requests[0].url.searchParams.keys()].sort(),['arrival','departure','guests']);
assert.match(f('[data-tax-amount]').textContent,/40,00/);
assert.equal(f('[data-tax-result]').querySelectorAll('h4').length,3,'Two individual adults and one group of children');
assert.match(f('[data-tax-result] h4:last-of-type').textContent,/3 Kinder bis 15 Jahre · befreit: 0,00/);
reply(family.requests[0],{status:'available',baseCents:42000,currency:'EUR'});await tick();
assert.equal(f('[data-booking-flow]').hidden,false);
assert.match(f('[data-price-sum]').textContent,/545,00/);
assert.equal(f('[data-book-saphir]').textContent,legacy?'Zur Buchung':'Zur Simulation');
assert.match(f('[data-travel-summary]').textContent,/2 Erwachsene · 2 Kinder · 1 Kleinkind/);
assert.equal(Boolean(f('[data-booking-frame]')?.hasAttribute('src')),false,'Background price check never opens provider booking');
f('#saphir-travel-form').dispatchEvent(new family.w.Event('submit',{bubbles:true,cancelable:true}));assert.equal(family.requests.length,1,'Enter on confirmed state cannot repeat the check');
f('[data-edit-travel]').click();assert.equal(f('[data-journey-editor]').open,true);
family.change('departure','2026-10-10');family.change('departure','2026-10-11');await debounce();assert.equal(family.requests.length,2);
assert.equal(f('[data-booking-flow]').hidden,true);
const obsolete=family.requests[1];family.change('infants2','2');assert.equal(obsolete.options.signal.aborted,true);await debounce();assert.equal(family.requests.length,3);
reply(family.requests[2],{status:'unavailable'});await tick();reply(obsolete,{status:'available',baseCents:1,currency:'EUR'});await tick();
assert.equal(f('[data-booking-flow]').hidden,true);assert.match(f('[data-primary-status]').textContent,/Wunschtermin belegt/);
const back=new URL(f('[data-back-apartments]').href);assert.equal(back.pathname,legacy?'/apartments/':'/borck-webseite-neu/apartments/');assert.equal(back.searchParams.get('infants2'),'2');
assert.equal(f('[data-book-saphir]').textContent,'Zeitraum ändern');
family.change('departure','2026-10-05');await debounce();assert.equal(family.requests.length,3,'Invalid dates never requery');
family.w.close();
const direct=await incoming('');assert.equal(direct.requests.length,0);assert.equal(direct.q('[data-journey-editor]').open,true);assert.equal(direct.q('[type=submit]').hidden,false);
for(const [key,value] of Object.entries({arrival:'2026-10-05',departure:'2026-10-09',adults16:'2',children3to15:'2',infants2:'1'}))direct.change(key,value);
await debounce();assert.equal(direct.requests.length,0,'Direct first entry retains its explicit check button');
direct.q('#saphir-travel-form').dispatchEvent(new direct.w.Event('submit',{cancelable:true,bubbles:true}));assert.equal(direct.requests.length,1);
reply(direct.requests[0],{status:'available',baseCents:42000,currency:'EUR'});await tick();assert.equal(direct.q('[data-booking-flow]').hidden,false);
direct.w.dispatchEvent(new direct.w.PageTransitionEvent('pagehide'));
direct.w.dispatchEvent(new direct.w.PageTransitionEvent('pageshow',{persisted:true}));assert.equal(direct.requests.length,2,'Back refreshes the preserved journey once');
assert.equal(direct.q('[name=infants2]').value,'1');
reply(direct.requests[1],{status:'minimum_stay',minimumNights:5});await tick();assert.equal(direct.q('[data-booking-flow]').hidden,true);
direct.w.close();
console.log('Saphir-Automatik geprüft: Dreiteilung 2+2+1, genau ein Hintergrundaufruf, direkter Einstieg, Änderungen ohne Prüfklick, Buchungsfreigabe nur nach Bestätigung, Sticky, Kurabgabe, verspätete Antworten und Zurücknavigation.');
