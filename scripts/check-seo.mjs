// Reads a previously built static site; no network requests or provider calls.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { checkGuestNotices } from './check-guest-notices.mjs';
import { publicOrigin,previewOrigin,previewBase } from '../src/data/site.mjs';
import { searchApartments } from '../src/data/apartment-search.mjs';
import { smoobuApartmentURL } from '../src/lib/travel-search.mjs';
import {guestApartments} from '../src/lib/guest-apartments.mjs';
const directUnits=guestApartments(process.env.AQUAMARIN_GUEST_APARTMENTS);
import { guestEntry } from '../src/lib/saphir-handoff.mjs';
import { distances,formatDistance } from '../src/data/distances.mjs';
import { house } from '../src/data/house.mjs';
const [dir='dist',mode='preview']=process.argv.slice(2);
assert.ok(['production','preview'].includes(mode));
const production = mode==='production';
const origin = production ? publicOrigin : previewOrigin+previewBase;
const read=p=>readFileSync(join(dir,p),'utf8');
const apartmentIds=searchApartments.map(row=>row.id);
const docFor=route=>new JSDOM(read(route+'index.html')).window.document;
const directory=docFor('apartments/');
const home=docFor('');
const homeGraph=JSON.parse(home.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
const lodging=homeGraph.find(node=>node['@type']==='LodgingBusiness');
const visibleText=el=>el.textContent.replace(/\s+/g,' ').trim();
const ids = new Set(), titles = new Set(), descriptions = new Set(), urls=new Set();
const findPages=p=>readdirSync(join(dir,p),{withFileTypes:true}).flatMap(e=>e.isDirectory()?findPages(join(p,e.name)):e.name==='index.html'?[join(p,e.name)]:[]);
for(const file of findPages('')){
  const route='/'+file.replace(/index\.html$/,'');
  const canonical=origin+route;
  const doc=file==='index.html'?home:new JSDOM(read(file)).window.document;
  checkGuestNotices(doc,route,production);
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
    assert.equal(doc.querySelectorAll('.preview-banner,[data-preview-link],[data-preview-handoff],[data-booking-preview]:not([data-guest-apartment])').length,0,file);
    assert.equal(doc.querySelectorAll("[data-guest-apartment]").length, directUnits.some(id=>file==="apartments/"+id+"/index.html")?1:0,file);
    assert.ok(!read(file).includes('/pilot/direct/')&&!read(file).includes(previewOrigin),file);
  }
  assert.equal(doc.documentElement.lang,'de'); assert.equal(doc.querySelectorAll('h1').length,1,file);
  assert.equal(doc.querySelector('[rel=canonical]').href,canonical,file);
  assert.equal(doc.querySelector('[property="og:url"]').content,canonical);
  assert.equal(doc.querySelector('[name=robots]').content,production?'index, follow':'noindex, nofollow, noarchive');
  const desc=doc.querySelector('[name=description]').content;
  assert.ok(desc.trim() && !titles.has(doc.title) && !descriptions.has(desc),file);
  titles.add(doc.title); descriptions.add(desc); urls.add(canonical);
  const graph=doc===home?homeGraph:JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'];
  const find=type=>graph.find(x=>x['@type']===type);
  if(route==='/'){
    // Static HTML only. Neither DOM scripts nor user actions provide these answers.
    const printed=selector=>{
      const el=doc.querySelector(selector);
      assert.ok(el&&!el.closest('details,dialog,[hidden],[aria-hidden=true],template'),selector);
      return visibleText(el);
    };
    for(const text of [doc.title,desc]){
      for(const keyword of [house.name,house.city,'Perlebucht'])assert.ok(text.includes(keyword),text);
    }
    assert.ok(printed('h1').includes(house.city));
    assert.equal(printed('#faq-title'),'Noch eine Frage im Gepäck?');
    assert.ok(printed('.hero-lead').includes('Familienlagune Perlebucht'));
    assert.match(printed('#lage .arrival-copy'),/kostenloser Parkplatz/);
    assert.match(printed('#lage .nearby'),/ungefähre Angaben/);
    const walks=[...doc.querySelectorAll('#lage .nearby dt')];
    assert.deepEqual(walks.map(dt=>[visibleText(dt),visibleText(dt.nextElementSibling)]),
      distances.filter(d=>d.home).map(d=>[d.label,formatDistance(d.walk.meters)+' · '+d.walk.minutes+' Min.']));
    assert.match(printed('.benefits'),/Hund ist in allen sieben Apartments willkommen/);
    assert.match(printed('[data-apartment=bernstein] .home-facts'),/Eigener Eingang, eine Stufe/);
    for(const img of doc.images)assert.ok(img.alt.trim(),img.getAttribute('src'));
    const page=find('WebPage');
    assert.equal(page.mainEntity['@id'],lodging['@id']);
    assert.equal(page.name,doc.title);
    assert.equal(page.description,desc);
    assert.equal(lodging.url,canonical);
    assert.equal(lodging.name,house.name);
    assert.equal(lodging.address.addressLocality,house.city);
    assert.ok(!lodging.offers);
    assert.equal(find('Person').url,canonical+'#iris');
    const link=doc.querySelector('a[data-home-compare]');
    assert.ok(printed('a[data-home-compare]'));
    assert.equal(link.getAttribute('href'),(production?'':previewBase)+'/apartments/');
    assert.match(visibleText(link),/Alle 7 Apartments vergleichen/);
    for(const id of apartmentIds){
      const card=doc.querySelector('[data-apartment="'+id+'"]');
      assert.ok(card.querySelector('a[href="'+(production?'':previewBase)+'/apartments/'+id+'/"]'),id);
      assert.ok(printed('[data-apartment="'+id+'"] .home-facts').length>10);
      assert.ok(printed('[data-apartment="'+id+'"] a.view-unit'));
      assert.equal(card.querySelector('h3').id,id+'-home-title');
      assert.equal(visibleText(card.querySelector('h4')), 'Belegungskalender für '+visibleText(card.querySelector('h3')));
      assert.ok(card.querySelector('details[data-calendar-panel]:not([open]) > summary'));
    }
    assert.equal(lodging.address.streetAddress,house.street);
    assert.equal(lodging.containsPlace.length,apartmentIds.length);
    const person=find('Person');
    assert.equal(person.worksFor['@id'],lodging['@id']);
    assert.equal(person.name,'Iris Borck');
    assert.equal(person.image,origin+'/images/iris-mia-1024.webp');
    assert.equal(lodging.geo.longitude,house.longitude);
    assert.equal(lodging.geo.latitude,house.latitude);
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
    // Resolve each house reference against the actual VacationRental document.
    assert.equal(lodging.containsPlace.filter(ref=>ref['@id']===a['@id']).length,1,unit.id);
    assert.equal(a.containedInPlace['@id'],lodging['@id']);
    assert.equal(a.url,canonical);
    assert.equal(a.petsAllowed,true,unit.id+' widerspricht dem Hundehinweis auf der Startseite');
    const card=home.querySelector('[data-apartment="'+unit.id+'"]');
    assert.equal(visibleText(card.querySelector('h3')),room.name);
    assert.ok(card.querySelector('img').alt.includes(room.name));
    assert.equal(visibleText(card.querySelector('.photo-tag')),room.floorLevel);
    assert.deepEqual([...card.querySelectorAll('.feature-capsules li')].map(visibleText),
      [factValues[0],'bis '+room.occupancy.value+' Pers.',factValues[4].split(' · ')[0],factValues[3]],unit.id);
    const overview=directory.getElementById(a.identifier);
    const summary=visibleText(overview.querySelector('.directory-details'));
    const outdoor=unit.id==='opal'?'2 Balkone · einer mit seitlichem Deichblick':factValues[4];
    if(unit.id==='opal')assert.equal(factValues[4],'2 Balkone · Blick zum Deich');
    assert.ok(visibleText(overview).includes(factValues[0]) && summary.includes(factValues[3]) && summary.includes(outdoor));
    assert.equal(visibleText(directory.querySelector('[data-row=capacity] [data-column="'+unit.id+'"]')),factValues[1]);
    assert.ok(!overview.closest('[hidden],details') && !facts.closest('[hidden],details'));
    // Match the static comparison cells to the content readers see without JS.
    const cells=[...directory.querySelectorAll('tbody td[data-column="'+unit.id+'"]')].map(visibleText);
    const equipment=[...doc.querySelectorAll('.equipment-grid li')].map(visibleText).join(' ');
    // In Fließtext sind „zwei“ und „drei“ ausgeschrieben, bei Topas steht „mit Grill“.
    const normalized=value=>value.toLowerCase().replace(/\b(zwei|drei) einzelbetten/g,
      (_,n)=>(n==='zwei'?'2':'3')+' einzelbetten').replace('mikrowelle mit grillfunktion','mikrowelle mit grill');
    for(const row of ['beds','kitchen']){
      const value=visibleText(directory.querySelector('[data-row="'+row+'"] [data-column="'+unit.id+'"]'));
      assert.ok(value && cells.includes(value) && summary.includes(value),unit.id+' '+row);
      for(const part of value.split(/ und |, /))assert.ok(normalized(equipment).includes(normalized(part)),unit.id+' '+part);
    }
    const dishwasher=room.amenityFeature.find(f=>/geschirrspüler/i.test(f.name));
    assert.ok(dishwasher,unit.id);
    assert.ok(summary.includes(dishwasher.value ? dishwasher.name : 'Kein Geschirrspüler'),unit.id);
    assert.equal(dishwasher.value,!/kein Geschirrspüler/i.test(equipment),unit.id);
    const dishCell=visibleText(directory.querySelector('[data-row=dishwasher] [data-column="'+unit.id+'"]'));
    assert.equal(dishCell,dishwasher.value ? (dishwasher.name.startsWith('Mini-')?'Mini':'Ja') : 'Nein');
    const photos=[...doc.querySelectorAll('[data-photo-entry]')];
    assert.deepEqual(photos.map(el=>new URL(el.dataset.src,origin).href),a.image);
    assert.ok(photos.every(el=>el.dataset.alt.trim().length>0));
    const order=['[data-rate-calendar]','#equipment-title','#'+unit.id+'-travel-title','#tips-title',
      '#prices-title','#tax-info-title','#location-title','section.personal.apartment'].map(sel=>doc.querySelector(sel));
    for(let i=1;i<order.length;i++)assert.ok(order[i-1].compareDocumentPosition(order[i])&4,unit.id+' Reihenfolge '+i);
    for(const [title,copy] of [['Schlafen','Bettwäsche kannst du selbst mitbringen oder dazubuchen.'],
      ['Badezimmer','Handtücher kannst du selbst mitbringen oder dazubuchen. Das Paket enthält ein Handtuch und ein Duschtuch.']]){
      const group=[...doc.querySelectorAll('.equipment-grid section')].find(el=>visibleText(el.querySelector('h3'))===title);
      assert.equal(visibleText(group.querySelector('p')),copy);
    }
    if(unit.id==='bernstein'){
      assert.match(summary,/Eigener Eingang, eine Stufe/);
      assert.match(equipment,/Eigener Eingang mit einer Stufe/);
      assert.equal(room.amenityFeature.find(f=>f.name==='Backofen')?.value,false);
    }
    if(unit.id==='smaragd'){
      assert.doesNotMatch(equipment,/Backofen|Pizza/i);
      assert.match(equipment,/Mikrowelle mit Grillfunktion/);
    }
    if(directUnits.includes(unit.id)){
      assert.equal(doc.querySelector('[data-guest-apartment]')?.dataset.guestApartment,unit.id);
      assert.ok(doc.querySelector('[data-guest-start]'));
      assert.ok(!doc.querySelector('[data-booking-window],[data-existing-booking],[data-booking-frame],[data-preview-handoff],a[href*="booking.smoobu.com"]'));
      for(const path of ['agb','datenschutz'])assert.ok(doc.querySelector('[data-guest-apartment] a[href="'+(production?'':previewBase)+'/'+path+'/"]'));
    }else if(production){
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
assert.deepEqual(secondary.sort(),['404.html','calendar/saphir.html',...(production?[]:['qa/apartments.html','qa/saphir.html'])]);
if(production)assert.equal(readdirSync(dir,{recursive:true}).some(path=>path.startsWith('qa/')),false);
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
 assert.equal(landing.getElementById('Datenschutzerklaerung').getAttribute('href'),'/datenschutz/');
 assert.ok(landing.querySelector('a[href="/kontakt/"]'));
 console.log('10 Bestandsadressen und Alt-Anker lokal zugeordnet. Keine Serverumleitung ausgeführt.');
 const xml=new JSDOM(read('sitemap.xml'),{contentType:'application/xml'}).window.document;
 assert.deepEqual(new Set([...xml.querySelectorAll('loc')].map(x=>x.textContent)),urls);
 assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
}else assert.ok(!read('robots.txt').includes('Sitemap:'));
console.log(mode+': '+urls.size+' individuelle HTML-Seiten, 7 Wohnungsidentitäten, JSON-LD, Bilder, Canonicals, OG, robots und Sitemap geprüft.');
