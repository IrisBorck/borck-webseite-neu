import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {chromium as pw} from 'playwright';
import chromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=createServer(async(req,res)=>{try{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(!pathname.startsWith('/borck-webseite-neu/')){res.writeHead(404).end();return;}
 const relative=pathname.slice('/borck-webseite-neu/'.length);
 const file=resolve('dist',relative+(pathname.endsWith('/')?'index.html':''));
 if(!file.startsWith(resolve('dist')+'/')){res.writeHead(403).end();return;}
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
 res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader'],headless:true});
await mkdir('docs/package1-review',{recursive:true});
try {
 for(const [name,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  const context=await browser.newContext({viewport:{width,height}});
  // No provider/calendar/third-party traffic is permitted during this local review.
  await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base=`http://127.0.0.1:${server.address().port}/borck-webseite-neu`;
  await page.goto(base+'/');
  assert.equal(await page.title(),'Ferienwohnungen in Büsum an der Perlebucht | Haus Aquamarin');
  assert.equal(await page.locator('h1').innerText(),'Ferienwohnungen in Büsum an der Perlebucht');
  assert.equal(await page.locator('.hero-claim').innerText(),'Zeit für Nordseeluft.');
  assert.equal(await page.locator('.benefits>div').count(),6);
  assert.match(await page.locator('.benefits').innerText(),/Glasfaser-WLAN/);
  if(name==='mobile'){
   const menu=page.locator('.menu-toggle');await menu.click();assert.equal(await menu.getAttribute('aria-expanded'),'true');await menu.click();
  }
  await page.screenshot({path:`docs/package1-review/${name}-home.png`,fullPage:false});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole('link',{name:'Langzeitaufenthalte & Monatspreise'}).click();
  assert.match(await page.locator('h1').innerText(),/Langzeitaufenthalte/);
  assert.equal(await page.getByRole('link',{name:'Langzeitaufenthalt anfragen'}).count(),1);
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  await page.screenshot({path:`docs/package1-review/${name}-longstay.png`,fullPage:true});
  await page.goto(base+'/apartments/saphir/');
  assert.match(await page.locator('body').innerText(),/Glasfaser-WLAN/);
  assert.doesNotMatch(await page.locator('body').innerText(),/Stand 2026/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:`docs/package1-review/${name}-saphir.png`,fullPage:true});
  assert.deepEqual(errors,[]);console.log(`${name}: title, content, navigation, noindex, overflow and JavaScript checks passed`);
  await context.close();
 }
} finally {await browser.close();await new Promise(r=>server.close(r));}
