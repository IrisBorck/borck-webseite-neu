// node scripts/check-guest-redirects.mjs <production build> <preview build>
// No servers, provider requests or JavaScript execution in the checked pages.
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {JSDOM} from 'jsdom';
import {publicOrigin,previewOrigin,previewBase} from '../src/data/site.mjs';
import {apartmentBooking} from '../src/data/booking-policy.mjs';
import {legacyRedirect} from '../src/lib/legacy-routes.mjs';
import {smoobuApartmentURL} from '../src/lib/travel-search.mjs';

const [production,preview,old,first]=process.argv.slice(2);
assert.ok(production && preview,'Specify local production and preview build directories');
const bare='https://nordsee-buesum-fewo.de';
assert.equal(publicOrigin,'https://www.nordsee-buesum-fewo.de');
// Independent fixtures from the 22 December review. Saphir was a separate path.
const forms={rubin:133683,opal:133658,tuerkis:133656,topas:133657,bernstein:133660,smaragd:133659};
const legal={AGBundBuchungsbedingungen:'/agb/',Datenschutzerklaerung:'/datenschutz/'};
const documents=new Map();
function readTarget(location) {
  const url=new URL(location);
  assert.equal(url.origin,publicOrigin);
  assert.equal(legacyRedirect(url),null,'Second redirect or loop at '+location);
  const file=join(production,url.pathname,'index.html');
  if (!documents.has(file)) {
    // Simulate file serving. An unknown target cannot fall back to the home page.
    const response=existsSync(file)?{status:200,html:readFileSync(file,'utf8')}:{status:404};
    assert.equal(response.status,200,file);
    const doc=new JSDOM(response.html,{url:location}).window.document;
    assert.equal(doc.querySelectorAll('link[rel=canonical]').length,1,file);
    assert.equal(doc.querySelector('link[rel=canonical]').href,publicOrigin+url.pathname,file);
    assert.equal(doc.querySelector('[name=robots]').content,'index, follow',file);
    assert.equal(doc.querySelector('meta[http-equiv=refresh i]'),null,file);
    documents.set(file,doc);
  }
  return documents.get(file);
}
function redirected(from,path) {
  const request=new URL(from);
  const fragment=request.hash;
  request.hash='';
  const route=legacyRedirect(request);
  assert.deepEqual(route,{status:301,location:publicOrigin+path},from);
  const doc=readTarget(route.location);
  // Browsers inherit the original fragment when Location has none.
  if (!fragment) return doc;
  const anchors=doc.querySelectorAll(fragment);
  assert.equal(anchors.length,1,from);
  const anchor=anchors[0];
  assert.ok(anchor.matches('a[href]') && !anchor.closest('[hidden],template'),from);
  assert.equal(anchor.href,publicOrigin+legal[fragment.slice(1)],from);
  return readTarget(anchor.href);
}
for (const host of [publicOrigin,bare]) {
  for (const id of ['saphir',...Object.keys(forms)]) {
    const doc=redirected(host+'/'+id,'/apartments/'+id+'/');
    const unit=doc.querySelector('[data-guest-apartment]');
    assert.equal(unit?.dataset.guestApartment,id);
    assert.ok(doc.querySelector('[data-guest-start]'));
    assert.equal(doc.querySelector('[data-existing-booking],a[href*="booking.smoobu.com"]'),null,id);
    for(const target of Object.values(legal)) {
      const link=unit.querySelector('a[href="'+target+'"]');
      assert.ok(link,id+' '+target);
      readTarget(link.href);
    }
  }
  for(const anchor of Object.keys(legal)) redirected(host+'/ueber-mich#'+anchor,'/');
  redirected(host+'/apartments','/apartments/');
}
redirected(bare+'/','/');
for(const origin of [bare,publicOrigin]){
 for(const scheme of ['http:','https:']){
  const host=origin.replace('https:',scheme);
  for(const id of Object.keys(apartmentBooking)){
   const path='/apartments/'+id+'/';
   redirected(host+'/'+id+'/?ignored=1',path);
   if(scheme==='http:')redirected(host+'/'+id,path);
   if(host!==publicOrigin)redirected(host+path,path);
  }
  for(const anchor of Object.keys(legal))redirected(host+'/ueber-mich/#'+anchor,'/');
  for(const path of ['/kontakt/','/agb/','/datenschutz/','/impressum/']){
   redirected(host+path.slice(0,-1),path);
   if(host!==publicOrigin)redirected(host+path,path);
  }
 }
}
for(const path of ['/pilot/manage/','/buchung/','/api/'])assert.equal(legacyRedirect(bare+path),null);
assert.equal(legacyRedirect(publicOrigin+'/unbekannt'),null);
assert.equal(legacyRedirect(previewOrigin+previewBase+'/rubin'),null);
for(const [id,providerId] of Object.entries(forms)) {
  const url=smoobuApartmentURL(apartmentBooking[id].providerId,null);
  assert.equal(url.href,'https://booking.smoobu.com/9A40536?apartmentId='+providerId,id);
  assert.equal(legacyRedirect(url),null);
  // All six forms used the same two non-www links verified above.
}
console.log('Lokales Modell · 14 Wohnungswege mit einem 301 und simuliertem 200, Canonicals, 7 Direktziele, 6 bisherige Formular-URLs und beide Rechtsanker mit und ohne www geprüft. Keine Live-Abrufe.');

// Inspect the whole publication candidate, not just the seven detail pages.
// The home page and the comparison must each lead to every enabled apartment.
const ids=Object.keys(apartmentBooking);
const published=readdirSync(production,{recursive:true}).filter(file=>file.endsWith('.html'));
let paths=0,local=0,fragments=0;
for(const file of published){
 const dom=new JSDOM(readFileSync(join(production,file),'utf8'),{url:publicOrigin+'/'+file.replace(/index\.html$/,'')});
 const doc=dom.window.document;
 assert.equal(doc.querySelector('[data-existing-booking],[data-booking-frame],[data-preview-handoff],[data-booking-window],[data-saphir-booking]'),null,file);
 const linked=new Set();
 for(const a of doc.querySelectorAll('a[href],form[action],iframe[src],iframe[data-src]')){
  const url=new URL(a.getAttribute('href')||a.getAttribute('action')||a.getAttribute('src')||a.dataset.src||'',dom.window.location.href);
  assert.notEqual(url.hostname,'booking.smoobu.com',file);
  if(url.origin!==publicOrigin)continue;
  assert(!url.pathname.startsWith('/pilot/'),file);
  if(a.matches('a[href]')){
   local++;
   if(url.pathname.endsWith('/')){
    const page=readTarget(url.origin+url.pathname);
    const anchor=decodeURIComponent(url.hash.slice(1).split('?')[0]);
    if(anchor){
     assert.ok(page.getElementById(anchor),file+' → '+url.pathname+'#'+anchor);
     fragments++;
    }
   }else assert.ok(existsSync(join(production,decodeURIComponent(url.pathname))),file+' → '+url.pathname);
  }
  assert(!ids.some(id=>url.pathname==='/'+id),file+' still uses an old apartment URL');
  if(a.getAttribute('href')?.startsWith('#'))continue;
  const detail=url.pathname.match(/^\/apartments\/([^/]+)\/$/);
  if(!detail)continue;
  const id=detail[1];
  assert(ids.includes(id),file+' → '+url.pathname);
  const target=readTarget(publicOrigin+url.pathname);
  assert.equal(target.querySelectorAll('[data-guest-start]').length,1);
  assert.equal(target.querySelector('[data-guest-apartment]')?.dataset.guestApartment,id);
  if(url.hash)assert.ok(target.getElementById(url.hash.slice(1)),file+' → '+url.hash);
  linked.add(id);paths++;
 }
 if(['index.html','apartments/index.html'].includes(file))assert.deepEqual(linked,new Set(ids),file);
 dom.window.close();
}
console.log('Direktstart · '+published.length+' HTML-Dateien, '+paths+' interne Wohnungslinks, keine externen Buchungsformulare.');
console.log('Interne Verweise · '+local+' lokal aufgelöste Ziele, darunter '+fragments+' Sprungmarken.');

// Preview indexing is independent of the production redirect model.
assert.ok(!existsSync(join(preview,'sitemap.xml')));
assert.doesNotMatch(readFileSync(join(preview,'robots.txt'),'utf8'),/Sitemap:/i);
const pages=readdirSync(preview,{recursive:true}).filter(file=>file.endsWith('.html'));
assert.ok(pages.includes('index.html'));
for(const id of ['saphir',...Object.keys(forms)]) assert.ok(pages.includes('apartments/'+id+'/index.html'));
for(const file of pages) {
  const {window}=new JSDOM(readFileSync(join(preview,file),'utf8'));
  const doc=window.document;
  assert.equal(doc.querySelector('[name=robots]')?.content.replace(/\s/g,''),'noindex,nofollow,noarchive',file);
  if(file.endsWith('index.html')) {
    assert.equal(doc.querySelector('[rel=canonical]')?.href,previewOrigin+previewBase+'/'+file.slice(0,-'index.html'.length),file);
  }
  window.close();
}
console.log('Vorschau · '+pages.length+' HTML-Dateien mit Indexierungsschutz, ohne Sitemap.');

// Negative controls only. Never publish either of these static variants.
for(const [dir,enabled] of [[old,[]],[first,['saphir','rubin']]]){
 if(!dir)continue;
 for(const [id,n] of Object.entries({saphir:133655,...forms})){
  const path='/apartments/'+id+'/';
  for(const origin of [bare,publicOrigin]){
   assert.deepEqual(legacyRedirect(origin+'/'+id),{status:301,location:publicOrigin+path});
  }
  const dom=new JSDOM(readFileSync(join(dir,path,'index.html'),'utf8'),{url:publicOrigin+path});
  const doc=dom.window.document;
  assert.equal(doc.querySelector('[rel=canonical]').href,publicOrigin+path);
  const oldLink=doc.querySelector(id==='saphir'?'[data-booking-window]':'[data-existing-booking]');
  const frame=doc.querySelector('[data-booking-frame]');
  const form=doc.querySelector('[data-guest-apartment]');
  if(enabled.includes(id)){
   assert.equal(form?.dataset.guestApartment,id);
   assert.equal(oldLink,null);assert.equal(frame,null);
  }else{
   assert.equal(form,null);
   const target='https://booking.smoobu.com/9A40536?apartmentId='+n;
   assert.equal(oldLink?.href,target,id);
   if(id==='saphir')assert.equal(frame?.dataset.src,target);
   assert.equal(legacyRedirect(target),null);
  }
  dom.window.close();
 }
 console.log('Ungeeignete Variante · '+enabled.length+' eigene und '+(7-enabled.length)+' bisherige Wege. Keine Veröffentlichung.');
}
