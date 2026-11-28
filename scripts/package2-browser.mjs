// Local static review only. External requests can be observed and mocked but never forwarded.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import binary from '@sparticuz/chromium';

const root = resolve(process.argv[2] || 'dist');
const mode = process.argv[3] || 'review';
const output = process.argv[4] || 'docs/package3-review';
const prefix = '/borck-webseite-neu/';
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const server = createServer(async (req,res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(root,path.slice(prefix.length) + (path.endsWith('/')?'index.html':''));
    if (req.method !== 'GET' || !path.startsWith(prefix) || !file.startsWith(root+sep)) throw Error();
    const data = await readFile(file);
    res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream','Content-Length':data.length}).end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin = 'http://127.0.0.1:'+server.address().port;
const home = origin+prefix;
const browser = await chromium.launch({executablePath:await binary.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader']});
const dimensions = [['desktop',1440,960],['tablet',768,1024],['mobile',390,844]];
async function measure(width,height) {
  const metrics=[];
  for(let i=0;i<3;i++){
    const context=await browser.newContext({viewport:{width,height}});
    await context.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await context.addInitScript(()=>{
      Object.assign(globalThis,{reviewLcp:0,reviewCls:0});
      new PerformanceObserver(list=>{for(const entry of list.getEntries()) globalThis.reviewLcp=entry.startTime;}).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(list=>{for(const entry of list.getEntries()) if(!entry.hadRecentInput) globalThis.reviewCls+=entry.value;}).observe({type:'layout-shift',buffered:true});
    });
    const page=await context.newPage();
    await page.goto(home,{waitUntil:'networkidle'}); await page.evaluate(()=>document.fonts.ready);
    metrics.push(await page.evaluate(()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      const entries=performance.getEntriesByType('resource');
      return {html:nav.encodedBodySize,bytes:nav.encodedBodySize+entries.reduce((a,r)=>a+r.encodedBodySize,0),requests:1+entries.length,LCP_ms:Math.round(globalThis.reviewLcp),CLS:globalThis.reviewCls};
    }));
    await context.close();
  }
  return Object.fromEntries(Object.keys(metrics[0]).map(k=>[k,metrics.map(m=>m[k]).sort((a,b)=>a-b)[1]]));
}
try {
  if(mode==='metrics'){
    for(const [name,w,h] of dimensions) console.log(name,await measure(w,h));
  } else {
    await mkdir(output,{recursive:true});
    for(const [name,w,h] of dimensions) await review(name,w,h);
  }
} finally {await browser.close();await new Promise(r=>server.close(r));}

async function review(name,width,height) {
  const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block'});
  const external=[],issues=[],contactRequests=[];
  let contactResult='fail',expectedFailure=false;
  await ctx.route('**/*', async r=>{
    const req=r.request(), url=new URL(req.url());
    if(url.origin===origin)return r.continue();
    external.push(url);
    if(url.hostname==='contact.invalid' && url.pathname==='/v1/contact'){
      assert.equal(req.method(),'POST');contactRequests.push(req.postDataJSON());
      const success=contactResult==='success';
      return r.fulfill({status:contactResult==='fail'?503:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':origin},body:JSON.stringify({accepted:success})});
    }
    // Zero live network to external providers, even after guest activation.
    if(['www.google.com','www.youtube-nocookie.com','booking.smoobu.com'].includes(url.hostname))return r.fulfill({contentType:'text/html',body:'<!doctype html><title>Lokaler Testinhalt</title><p>Simulierte Anbieterantwort</p>'});
    return r.abort();
  });
  try {
    const p=await ctx.newPage();
    p.on('pageerror',e=>issues.push(e.message));
    p.on('console',m=>{if(m.type()==='error'&&!(expectedFailure && m.text().includes('503')))issues.push(m.text());});
    p.on('response',r=>{if(new URL(r.url()).origin===origin && r.status()>=400)issues.push(r.status()+' '+r.url());});
    async function go(path){const res=await p.goto(home+path);assert.equal(res.status(),200,path);await p.evaluate(()=>document.fonts.ready);}
    async function shot(key){if(name!=='tablet')await p.screenshot({path:output+'/'+name+'-'+key+'.jpg',quality:78,type:'jpeg'});}
    async function fits(){const over=await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth?[]:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,10).map(e=>e.tagName+'.'+e.className+': '+e.getBoundingClientRect().right));assert.deepEqual(over,[],name+' '+p.url()+': horizontal overflow');}
    await go('');
    await fits();await shot('start');
    // First Tab must make the keyboard skip link accessible.
    await p.keyboard.press('Tab');assert.equal(await p.locator(':focus').getAttribute('href'),'#inhalt');
    if(await p.locator('.menu-toggle').isVisible()){
      await p.locator('.menu-toggle').focus();await p.keyboard.press('Enter');
      assert.equal(await p.locator('.menu-toggle').getAttribute('aria-expanded'),'true');
      await p.keyboard.press('Escape');assert.equal(await p.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
    }
    const today=new Date(),iso=new Date(Date.UTC(today.getUTCFullYear()+1,6,12)).toISOString().slice(0,10);
    await p.locator('#arrival').fill(iso);
    assert.ok(await p.locator('#departure').getAttribute('min')>iso);
    const links=await p.locator('[data-apartment] a.button').evaluateAll(els=>els.map(x=>x.href));
    assert.equal(new Set(links).size,7); assert.ok(links.every(x=>x.startsWith(home+'apartments/')));
    for(const href of links){assert.equal((await ctx.request.get(href)).status(),200);}
    for (const [filter,count] of [['zwei',7],['vier',5],['fuenf',1]]) {
      const button=p.locator('[data-filter='+filter+']');
      await button.focus();await p.keyboard.press('Enter');
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator('[data-apartment]:visible').count(),count);
    }
    await p.locator('#apartments .filters').scrollIntoViewIfNeeded();await shot('filter');
    await p.locator('[data-filter=alle]').click();assert.equal(await p.locator('[data-apartment]:visible').count(),7);
    await p.locator('#iris').evaluate(async el=>{el.scrollIntoView({block:'start'}); await el.querySelector('img').decode();});
    if(name==='desktop') await p.locator('#iris .container').screenshot({path:output+'/desktop-iris.jpg',quality:80,type:'jpeg'});
    else await shot('iris');
    if(name==='mobile'){await p.waitForFunction(()=>!document.querySelector('.mobile-booking').hidden);}
    await p.locator('#lage').scrollIntoViewIfNeeded();
    await p.locator('footer').scrollIntoViewIfNeeded();
    assert.equal(external.length,0,'Keine fremde Verbindung auf der gesamten Startseite vor Aktivierung');
    await testMedia(p,external,shot);
    await go('langzeitaufenthalte/');
    await p.getByRole('link',{name:'Langzeitaufenthalt anfragen'}).click();
    await p.waitForLoadState('load');
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(new URL(p.url()).pathname,prefix+'kontakt/');
    await fits();
    await shot('kontakt');
    const form=p.locator('#contact-form');
    if(name==='mobile'){await form.evaluate(el=>el.scrollIntoView({block:'start'})); await shot('formular');}
    const send=form.getByRole('button',{name:'Nachricht an Iris schicken'});
    if(mode==='fixture'){
      assert.ok(await send.isEnabled());
      await send.click();assert.equal(contactRequests.length,0);
      await p.locator('#contact-name').fill('Lokaler Browsertest');
      await p.locator('#contact-email').fill('ungueltig');assert.equal(await p.locator('#contact-email').evaluate(e=>e.validity.valid),false);
      await p.locator('#contact-email').fill('probe@example.invalid');
      await p.locator('#contact-message').fill('Lokale simulierte Anfrage ohne Versand.');
      await p.locator('#contact-phone').fill('0123 456789');
      async function attempt(expected){
        const response=p.waitForResponse(r=>r.url()==='https://contact.invalid/v1/contact');
        await send.click();await response;assert.equal(contactRequests.length,expected);
      }
      expectedFailure=true;await attempt(1);await p.locator('#contact-status').filter({hasText:/\S/}).waitFor();
      assert.ok(!await p.locator('#contact-success').isVisible());
      assert.equal(await p.locator('#contact-message').inputValue(),'Lokale simulierte Anfrage ohne Versand.');
      assert.equal(await p.locator('#contact-phone').inputValue(),'0123 456789');
      expectedFailure=false;contactResult='notAccepted';await attempt(2);
      assert.ok(!await p.locator('#contact-success').isVisible());
      contactResult='success';await attempt(3);await p.locator('#contact-success').waitFor();
      assert.match(await p.locator('#contact-success').innerText(),/Vielen Dank für deine Nachricht/);
    }else {
      assert.ok(!await send.isEnabled(),'Unconfigured form must not send');
    }
    await go('reisefuehrer/');await fits();
    assert.deepEqual(issues,[],name+': keine JS-/Konsolenfehler außer bewusst simuliertem 503');
    console.log(name+': Layout, Tastatur, Reisedatum, Apartmentlinks, Filter, Medien, Kontakt, Langzeit und Reiseführer OK');
  }finally{await ctx.close();}
}

async function testMedia(p,external,shot) {
  const zoom=p.getByRole('link',{name:/Karte in Originalgröße öffnen/});
  await p.locator('#lage .region figure').evaluate(async el=>{el.scrollIntoView({block:'center'});await el.querySelector('img').decode();});await shot('region');
  const image=await zoom.getAttribute('href');
  const asset=await p.request.get(new URL(image,p.url()).href);
  assert.equal(asset.status(),200);assert.equal(asset.headers()['content-type'],'image/jpeg');
  assert.ok(!await p.locator('#route-result iframe').count());
  const before=external.length;
  if(await p.locator('#prepare-route').count()){
    await p.locator('#prepare-route').click();
    assert.equal(external.length,before,'Erste Freigabe lädt Google noch nicht');
    await p.locator('#route-start').fill('Lokaler Testort');
    assert.ok(await p.getByLabel('Auto',{exact:true}).isChecked());
    await p.locator('#route-input').scrollIntoViewIfNeeded();await shot('route');
    for(const mode of ['driving','transit','bicycling']){
      await p.locator('input[value="'+mode+'"]').check();
      const requested=p.waitForRequest(r=>new URL(r.url()).hostname==='www.google.com');
      await p.locator('#route-input button').click();
      const u=new URL((await requested).url());
      assert.equal(u.pathname,'/maps/embed/v1/directions');
      assert.equal(u.searchParams.get('origin'),'Lokaler Testort');
      assert.equal(u.searchParams.get('mode'),mode);
      assert.equal(u.searchParams.get('destination'),'Haus Aquamarin, Große Tiefe 31, 25761 Büsum');
    }
    await p.locator('#prepare-route').click();
    assert.equal(await p.locator('#route-result iframe').count(),0);
    assert.equal(await p.locator('#route-start').inputValue(),'');
  }else {
    const fallback=p.locator('#lage a[href*="google.com/maps"]');
    assert.ok(await fallback.count()>0,'Fallback für fehlenden Maps-Schlüssel');
  }
  const old=external.length;
  await p.locator('#video-consent summary').click();
  assert.equal(external.length,old,'Noch kein YouTube beim Öffnen des Hinweises');
  const videoReq=p.waitForRequest(r=>new URL(r.url()).hostname==='www.youtube-nocookie.com');
  await p.locator('#load-video').click();
  assert.equal(new URL((await videoReq).url()).pathname,'/embed/ftqUvt3vdLI');
  await p.locator('#video-player iframe').waitFor();
  assert.ok(external.every(url=>['www.google.com','www.youtube-nocookie.com'].includes(url.hostname)));

}
