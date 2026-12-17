// Reads a previously built static site; no network requests or provider calls.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { publicOrigin,previewOrigin,previewBase } from '../src/data/site.mjs';
import { searchApartments } from '../src/data/apartment-search.mjs';
import { smoobuApartmentURL } from '../src/lib/travel-search.mjs';
import { guestEntry } from '../src/lib/saphir-handoff.mjs';
import { house } from '../src/data/house.mjs';
const [dir='dist',mode='preview']=process.argv.slice(2);
assert.ok(['production','preview'].includes(mode));
const production = mode==='production';
const origin = production ? publicOrigin : previewOrigin+previewBase;
const read=p=>readFileSync(join(dir,p),'utf8');
const apartmentIds=searchApartments.map(row=>row.id);
const docFor=route=>new JSDOM(read(route+'index.html')).window.document;
const directory=docFor('apartments/');
const visibleText=el=>el.textContent.replace(/\s+/g,' ').trim();
const ids = new Set(), titles = new Set(), descriptions = new Set(), urls=new Set();
const findPages=p=>readdirSync(join(dir,p),{withFileTypes:true}).flatMap(e=>e.isDirectory()?findPages(join(p,e.name)):e.name==='index.html'?[join(p,e.name)]:[]);
for(const file of findPages('')){
  const route='/'+file.replace(/index\.html$/,'');
  const canonical=origin+route;
  const doc=new JSDOM(read(file)).window.document;
  for (const js of doc.querySelectorAll('script:not([src]):not([type="application/ld+json"])')) {
    assert.ok(!js.textContent.trim(),file+': Inline-Skript mit CSP unvereinbar');
  }
  for (const a of doc.querySelectorAll('a[href]')) {
    const target=new URL(a.getAttribute('href'),canonical);
    if(target.origin!==new URL(origin).origin) continue;
    const pathname=decodeURIComponent(target.pathname.slice(new URL(origin).pathname.replace(/\/$/,'').length));
    const local=join(dir,pathname.endsWith('/')?pathname+'index.html':pathname);
    assert.ok(existsSync(local),file+': Ziel fehlt '+target.pathname);
    if(target.hash && local.endsWith('.html')){
      const targetDoc=target.pathname===new URL(canonical).pathname?doc:new JSDOM(readFileSync(local,'utf8')).window.document;
      assert.ok(targetDoc.getElementById(decodeURIComponent(target.hash.slice(1))),file+': Sprungziel fehlt '+target.hash);
    }
  }
  if(production){
    assert.equal(doc.querySelectorAll('.preview-banner,[data-preview-link],[data-preview-handoff],[data-booking-preview]').length,0,file);
    assert.ok(!read(file).includes('/pilot/direct/')&&!read(file).includes(previewOrigin),file);
  }
  assert.equal(doc.documentElement.lang,'de'); assert.equal(doc.querySelectorAll('h1').length,1,file);
  assert.equal(doc.querySelector('[rel=canonical]').href,canonical,file);
  assert.equal(doc.querySelector('[property="og:url"]').content,canonical);
  assert.equal(doc.querySelector('[name=robots]').content,production?'index, follow':'noindex, nofollow, noarchive');
  const desc=doc.querySelector('[name=description]').content;
  assert.ok(desc.trim() && !titles.has(doc.title) && !descriptions.has(desc),file);
  titles.add(doc.title); descriptions.add(desc); urls.add(canonical);
  const graph=JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
  const find=type=>graph.find(x=>x['@type']===type);
  if(route==='/'){
    const link=doc.querySelector('a[data-home-compare]');
    assert.equal(link.getAttribute('href'),(production?'':previewBase)+'/apartments/');
    assert.match(visibleText(link),/Alle 7 Apartments vergleichen/);
    for(const id of apartmentIds){
      const card=doc.querySelector('[data-apartment="'+id+'"]');
      assert.ok(card.querySelector('a[href="'+(production?'':previewBase)+'/apartments/'+id+'/"]'),id);
      assert.ok(visibleText(card.querySelector('.home-facts')).length>10);
      assert.ok(card.querySelector('details[data-calendar-panel]:not([open]) > summary'));
    }
    const h=find('LodgingBusiness'); assert.equal(h.address.streetAddress,house.street); assert.equal(h.containsPlace.length,7);
    const person=find('Person');
    assert.equal(person.worksFor['@id'],h['@id']);
    assert.equal(person.name,'Iris Borck');
    assert.equal(person.image,origin+'/images/iris-mia-1024.webp');
    assert.equal(h.geo.longitude,house.longitude);
    assert.equal(h.geo.latitude,house.latitude);
  } else {assert.equal(find('BreadcrumbList').itemListElement.at(-1).item,canonical);}
  if(route==='/apartments/'){
    const list=find('ItemList');
    assert.equal(list.numberOfItems,7);
    assert.deepEqual(new Set(list.itemListElement.map(e=>e.url)),
      new Set([...doc.querySelectorAll('[data-directory-apartment]')].map(e=>canonical+e.id+'/')));
    for(const a of doc.querySelectorAll('[data-travel-link]')){
      assert.equal(new URL(a.getAttribute('href'),canonical).href,canonical+a.closest('article').id+'/');
    }
  }
  if(/^\/apartments\/[^/]+\/$/.test(route)){
    const a=find('VacationRental'), room=a.containsPlace;
    const unit=searchApartments.find(item=>item.id===a.identifier);
    assert.ok(unit && route==='/apartments/'+unit.id+'/',route);
    const facts=doc.querySelector('ul.key-facts');
    const factValues=[...facts.querySelectorAll('li')].map(visibleText);
    assert.equal(room.occupancy.value,unit.guests);
    assert.equal(room.floorSize.value,Number(factValues[0].match(/\d+/)[0]));
    assert.equal(factValues[1],'bis '+room.occupancy.value+' Personen');
    assert.equal(factValues[2],room.floorLevel);
    assert.equal(factValues[3],room.numberOfBedrooms ? room.numberOfBedrooms+' Schlafzimmer':'1-Raum-Apartment');
    assert.equal(a.petsAllowed,factValues.includes('Hunde willkommen'));
    const overview=directory.getElementById(a.identifier);
    const summary=visibleText(overview.querySelector('.directory-details'));
    assert.ok(visibleText(overview).includes(factValues[0]) && summary.includes(factValues[3]) && summary.includes(factValues[4]));
    assert.ok(!overview.closest('[hidden],details') && !facts.closest('[hidden],details'));
    // Match the static comparison cells to the content readers see without JS.
    const cells=[...directory.querySelectorAll('tbody td[data-column="'+unit.id+'"]')].map(visibleText);
    const equipment=visibleText(doc.querySelector('.equipment-grid'));
    for(const row of ['beds','kitchen']){
      const value=visibleText(directory.querySelector('[data-row="'+row+'"] [data-column="'+unit.id+'"]'));
      assert.ok(value && cells.includes(value) && summary.includes(value),unit.id+' '+row);
      for(const part of value.split(/ und |, /))assert.ok(equipment.includes(part),unit.id+' '+part);
    }
    const dishwasher=room.amenityFeature.find(f=>/geschirrspüler/i.test(f.name));
    assert.ok(dishwasher,unit.id);
    assert.ok(summary.includes(dishwasher.value ? dishwasher.name : 'Kein Geschirrspüler'),unit.id);
    assert.equal(dishwasher.value,!equipment.includes('Kein Geschirrspüler'),unit.id);
    if(unit.id==='bernstein'){
      assert.match(summary,/Eigener Eingang, eine Stufe/);
      assert.match(visibleText(doc.querySelector('.practical')),/eigenen Eingang mit einer Stufe/);
    }
    if(production){
      const expected=smoobuApartmentURL(unit.providerId,null);
      const handoff=doc.querySelector(unit.id==='saphir'?'[data-booking-window]':'[data-existing-booking]');
      assert.equal(handoff.getAttribute('href'),expected.href);
      assert.equal(expected.origin,'https://booking.smoobu.com');
      assert.deepEqual([...expected.searchParams],[['apartmentId',String(unit.providerId)]]);
      if(unit.id==='saphir'){
        const frame=doc.querySelector('[data-booking-frame]');
        assert.equal(frame.dataset.src,expected.href);
        assert.ok(!frame.hasAttribute('src'));
      }
    }else if(unit.id==='saphir'){
      assert.equal(doc.querySelector('[data-preview-handoff]').getAttribute('href'),guestEntry);
      assert.equal(doc.querySelectorAll('iframe:not(#saphir-calendar),[data-existing-booking]').length,0);
      const calendar=doc.querySelector('#saphir-calendar');
      assert.equal(calendar.dataset.src,previewBase+'/calendar/saphir.html');
      assert.ok(!calendar.hasAttribute('src'));
    }else{
      assert.equal(doc.querySelector('[data-existing-booking]').getAttribute('href'),publicOrigin+'/'+unit.id);
    }
    assert.equal(a['@id'],publicOrigin+route+'#ferienwohnung'); assert.ok(!ids.has(a['@id'])); ids.add(a['@id']);
    assert.equal(room['@type'],'Accommodation'); assert.ok(room.occupancy.value>=2&&room.floorSize.value>0);
    assert.equal(a.geo.latitude,house.latitude); assert.ok(a.image.length>=5);
    assert.equal(new Set(a.image).size,a.image.length);
    assert.equal(a.image.length,doc.querySelectorAll('[data-photo-entry]').length);
    assert.ok(room.amenityFeature.length>2 && Number.isInteger(room.numberOfBedrooms));
    assert.ok([...doc.querySelectorAll('img')].every(img=>img.hasAttribute('alt')),file+' fehlender Bildtext');
    assert.equal(doc.querySelectorAll('[data-photo-entry][data-alt=""]').length,0);
    if(!production && a.identifier!=='saphir'){
      assert.equal(doc.querySelectorAll('[data-preview-handoff], iframe, [data-booking-frame]').length,0);
      assert.ok(!read(file).includes('/pilot/direct/'));
    }
    for(const url of a.image){assert.ok(url.startsWith(origin+'/images/'));assert.ok(existsSync(join(dir,decodeURIComponent(url.slice(origin.length)))),url);}
    assert.ok(!('offers' in a)&&!('aggregateRating' in a));
  }
}
assert.equal(ids.size,7);
const secondary=readdirSync(dir,{recursive:true}).filter(p=>p.endsWith('.html')&&!p.endsWith('index.html'));
assert.deepEqual(secondary.sort(),['404.html','calendar/saphir.html','qa/apartments.html','qa/saphir.html']);
for(const file of secondary){
  const doc=new JSDOM(read(file)).window.document;
  assert.equal(doc.querySelector('[name=robots]').content.replace(/\s/g,''),'noindex,nofollow,noarchive',file);
}
assert.equal(read('robots.txt'),'User-agent: *\nAllow: /\n'+(production?'Sitemap: '+origin+'/sitemap.xml\n':''));
const routes=['/','/apartments/','/kontakt/','/reisefuehrer/','/langzeitaufenthalte/','/agb/','/datenschutz/','/impressum/',...apartmentIds.map(id=>'/apartments/'+id+'/')];
assert.deepEqual(urls,new Set(routes.map(route=>origin+route)));
assert.equal(existsSync(join(dir,'sitemap.xml')),production);
if(production){
 // Offline-Prüfung der zehn Bestandsadressen, ohne Serverregeln zu installieren.
 const redirects=new Map([['/','/'],['/apartments','/apartments/'],['/ueber-mich','/'],
    ...apartmentIds.map(id=>['/'+id,'/apartments/'+id+'/'])]);
 assert.equal(redirects.size,10);
 for(const [oldPath,target] of redirects){
   assert.ok(urls.has(publicOrigin+target),oldPath);
   assert.ok(!redirects.has(target)||target==='/',oldPath);
 }
 const landing=docFor(redirects.get('/ueber-mich'));
 for(const anchor of ['iris','kontakt','AGBundBuchungsbedingungen'])assert.ok(landing.getElementById(anchor),anchor);
 assert.equal(landing.getElementById('AGBundBuchungsbedingungen').getAttribute('href'),'/agb/');
 assert.ok(landing.querySelector('a[href="/kontakt/"]'));
 console.log('10 Bestandsadressen und Alt-Anker lokal zugeordnet. Keine Serverumleitung ausgeführt.');
 const xml=new JSDOM(read('sitemap.xml'),{contentType:'application/xml'}).window.document;
 assert.deepEqual(new Set([...xml.querySelectorAll('loc')].map(x=>x.textContent)),urls);
 assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
}else assert.ok(!read('robots.txt').includes('Sitemap:'));
console.log(mode+': '+urls.size+' individuelle HTML-Seiten, 7 Wohnungsidentitäten, JSON-LD, Bilder, Canonicals, OG, robots und Sitemap geprüft.');
