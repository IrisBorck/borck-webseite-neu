// Reads a previously built static site; no network requests or provider calls.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { publicOrigin,previewOrigin,previewBase } from '../src/data/site.mjs';
import { house } from '../src/data/house.mjs';
const [dir='dist',mode='preview']=process.argv.slice(2);
assert.ok(['production','preview'].includes(mode));
const production = mode==='production';
const origin = production ? publicOrigin : previewOrigin+previewBase;
const read=p=>readFileSync(join(dir,p),'utf8');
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
    // Existing live destinations in the approved transition plan are not built by Astro.
    if(production && a.getAttribute('href').startsWith(publicOrigin+'/') &&
      /^\/(?:rubin|bernstein|tuerkis|opal|topas|smaragd|ueber-mich)$/.test(target.pathname)) continue;
    const pathname=decodeURIComponent(target.pathname.slice(new URL(origin).pathname.replace(/\/$/,'').length));
    const local=join(dir,pathname.endsWith('/')?pathname+'index.html':pathname);
    assert.ok(existsSync(local),file+': Ziel fehlt '+target.pathname);
    if(target.hash && local.endsWith('.html')){
      const targetDoc=target.pathname===new URL(canonical).pathname?doc:new JSDOM(readFileSync(local,'utf8')).window.document;
      assert.ok(targetDoc.getElementById(decodeURIComponent(target.hash.slice(1))),file+': Sprungziel fehlt '+target.hash);
    }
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
for(const p of ['404.html','calendar/saphir.html'])assert.match(read(p),/name="robots" content="noindex, nofollow, noarchive"/);
assert.equal(existsSync(join(dir,'sitemap.xml')),production);
if(production){
 const xml=new JSDOM(read('sitemap.xml'),{contentType:'application/xml'}).window.document;
 assert.deepEqual(new Set([...xml.querySelectorAll('loc')].map(x=>x.textContent)),urls);
 assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
}else assert.ok(!read('robots.txt').includes('Sitemap:'));
console.log(mode+': '+urls.size+' individuelle HTML-Seiten, 7 Wohnungsidentitäten, JSON-LD, Bilder, Canonicals, OG, robots und Sitemap geprüft.');
