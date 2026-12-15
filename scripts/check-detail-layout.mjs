// After the preview build: node scripts/check-detail-layout.mjs [--screenshots /tmp/review]
// No server or network access. The synthetic rates live only in these browser contexts.
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, realpath} from 'node:fs/promises';
import {resolve, sep} from 'node:path';
import {parseArgs} from 'node:util';
import executable from '@sparticuz/chromium';
import {chromium} from 'playwright';
import {monthDates} from '../src/lib/calendar-month.mjs';
import {calendarProperties} from '../src/data/calendar-bases.mjs';
import {previewBase} from '../src/data/site.mjs';

const {values} = parseArgs({options:{dist:{type:'string', default:'dist'}, screenshots:{type:'string'}}});
const root = resolve(values.dist);
const origin = 'https://layout.example.invalid', base = previewBase + '/';
const ids = [...calendarProperties.keys()];
const sizes = [[320,740],[390,844],[768,1024],[1440,970]];
const instant = new Date('2026-12-09T12:00:00Z');
const trip = '?arrival=2027-03-08&departure=2027-03-15&guests=2&adults16=2&children3to15=0&infants2=0';
let output;
if (values.screenshots) {
  const project = await realpath('.');
  const external = path => assert(path !== project && !path.startsWith(project+sep),'Screenshots nur außerhalb des Projekts');
  const folder = resolve(values.screenshots);
  external(folder);
  await mkdir(folder,{recursive:true});
  external(await realpath(folder));
  output = await mkdtemp(folder+'/detail-');
}

// Keep both configured and unconfigured preview builds independent of external URLs.
const pages = new Map(await Promise.all(ids.map(async id => {
  const path = 'apartments/'+id+'/';
  const html = (await readFile(resolve(root,path,'index.html'),'utf8'))
    .replace(/(<[^>]*?\bdata-endpoint)(?:="[^"]*")?(?=[\s>])/g, (_,tag) =>
      tag+'="'+origin+(tag.includes('data-rate-calendar')?'/calendar':'/availability')+'"')
    .replace(/connect-src [^;"]+;/, "connect-src 'self';");
  return [base+path,html];
})));

async function offline(route) {
  const req = route.request(), url = new URL(req.url());
  if (req.method()!=='GET' || url.origin!==origin) return route.abort();
  if (pages.has(url.pathname)) return route.fulfill({contentType:'text/html',body:pages.get(url.pathname)});
  if (url.pathname==='/calendar') {
    const apartment=url.searchParams.get('apartment'), month=url.searchParams.get('month');
    return route.fulfill({json:{apartment,month,priceBasis:'dailyBase',currency:'EUR',
      updatedAt:instant.toISOString(),expiresAt:new Date(+instant+300000).toISOString(),
      days:monthDates(month).map(date=>({date,availability:'available',minimumNights:2,priceStatus:'known',priceCents:10800,boundary:null}))}});
  }
  if (url.pathname==='/availability') {
    const {arrival,departure,guests} = Object.fromEntries(url.searchParams);
    return route.fulfill({json:{travel:{arrival,departure,guests:Number(guests)},
      apartments:ids.map((id,i)=>({id,status:'available',baseCents:30000+i*1500,currency:'EUR'}))}});
  }
  if (url.pathname.startsWith(base)) {
    const path = resolve(root,decodeURIComponent(url.pathname.slice(base.length)));
    if (path.startsWith(root+sep)) return route.fulfill({path}).catch(()=>route.abort());
  }
  return route.abort();
}

function swipe(locator, dx, dy=0) {
  return locator.evaluate((target,[x,y])=>{
    const touch=(clientX,clientY)=>new Touch({identifier:1,target,clientX,clientY});
    target.dispatchEvent(new TouchEvent('touchstart',{touches:[touch(150,90)],bubbles:true}));
    target.dispatchEvent(new TouchEvent('touchend',{changedTouches:[touch(150+x,90+y)],bubbles:true,cancelable:true}));
  },[dx,dy]);
}

async function review(browser,[width,height]) {
  const context = await browser.newContext({viewport:{width,height},locale:'de-DE',reducedMotion:'reduce',
    isMobile:width<800,hasTouch:true,offline:true});
  const errors = [];
  try {
    await context.route('**/*',offline);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.clock.setFixedTime(instant);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    const el = selector=>page.locator(selector);
    for (const id of ids) {
      const label = id+' · '+width+' px';
      await page.goto(origin+base+'apartments/'+id+'/'+trip);
      await el('[data-booking-flow]').waitFor();
      await el('[data-rate-calendar] table').waitFor();
      const data = await page.evaluate(async ()=>{
        await Promise.all([document.fonts.ready,document.querySelector('#gallery-photo').decode()]);
        return {
          width:document.documentElement.scrollWidth,
          photos:document.querySelectorAll('[data-photo-entry]').length,
          headings:document.querySelectorAll('h1').length,
          calendars:document.querySelectorAll('[data-rate-calendar]').length,
          missing:[...document.querySelectorAll('a[href^="#"]')].map(a=>a.hash.slice(1)).filter(v=>v&&!document.getElementById(v))
        };
      });
      assert.equal(data.width,width,label);
      assert.equal(data.headings,1,label);
      assert.equal(data.calendars,1,label);
      assert.deepEqual(data.missing,[],label);
      assert(data.photos>=3,label);
      if (output) await page.screenshot({path:output+'/'+id+'-'+width+'.png'});
      const opener=el('[data-gallery-open]'), dialog=el('#photo-viewer'), photo=el('#viewer-image');
      const count = async (target,n)=>assert.equal(await el('#'+target+'-status [data-photo-count]').innerText(),n+' / '+data.photos,label);
      if (width===390) {
        await swipe(opener,-88); await count('gallery',2);
        await swipe(opener,88,150); await count('gallery',2);
        await swipe(opener,88); await count('gallery',1);
      }
      await opener.click();
      assert(await dialog.isVisible(),label);
      await page.keyboard.press('ArrowLeft'); await count('viewer',data.photos);
      if (width===390) {
        await swipe(photo,-88); await count('viewer',1);
        await swipe(photo,88); await count('viewer',data.photos);
      }
      await el('#photo-viewer .gallery-next').click(); await count('viewer',1);
      await page.keyboard.press('Escape');
      await el('[data-gallery-open]:focus').waitFor();
      await el('[data-photo="2"]').click();
      await photo.evaluate(image=>image.decode());
      await count('viewer',3);
      await el('#photo-viewer .dialog-close').click();
      await el('[data-photo="2"]:focus').waitFor();
      if (width<800) {
        await el('.menu-toggle').click();
        assert.equal(await el('.menu-toggle').getAttribute('aria-expanded'),'true',label);
        await page.keyboard.press('Escape');
        assert.equal(await el('.menu-toggle').getAttribute('aria-expanded'),'false',label);
      }
      await el('.jumps a[href="#equipment-title"]').click();
      await page.waitForFunction(()=>{
        const top=document.querySelector('#equipment-title').getBoundingClientRect().top;
        const bar=document.querySelector('.saphir-booking-bar').getBoundingClientRect();
        return top>=bar.bottom-1 && top<innerHeight;
      });
      assert.deepEqual(errors,[],label);
    }
  } finally {await context.close();}
}
// This DOM and image check does not need software GPU emulation.
const browser = await chromium.launch({executablePath:await executable.executablePath(),args:['--disable-gpu']});
try {
  await Promise.all(sizes.map(size=>review(browser,size)));
} finally {await browser.close();}
console.log(`Detailseiten geprüft · ${ids.length*sizes.length} Ansichten · Galerie, Wischen, Fokus, Menü, Sprungmarken, Kalender und Platzbedarf.`);
if(output) console.log(output);
