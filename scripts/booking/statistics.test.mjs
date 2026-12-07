import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {runtime} from '../../server/booking/runtime.mjs';
import {statistics} from '../../server/statistics/service.mjs';
import {collector} from '../../server/statistics/collector.mjs';

test('Statistik aggregiert Tage und Herkunft, trennt Umgebungen und berücksichtigt nur belegte Nächte',async t=>{
 const r=await runtime({});t.after(r.close);
 let now=new Date('2026-12-05T23:15Z');
 const stats=statistics(r.db,'test',()=>now),publicStats=statistics(r.db,'production',()=>now);
 const origin='https://example.invalid';
 await stats.page('/apartments/topas/','https://google.de/search?q=PRIVATE',origin);
 await stats.page('/apartments/topas/','https://google.de/search?q=OTHER',origin);
 await stats.page('/private/123','https://example.invalid/secret',origin);
 await stats.availability('topas','2027-01-15','restriction');
 await stats.availability('topas','2027-01-15','unavailable');
 await stats.form('topas');
 await publicStats.search('2027-01-15',[{id:'topas',status:'unavailable'},{id:'saphir',status:'available'}]);
 const view=await stats.report({from:'2026-12-06',until:'2026-12-06'});
 for(const [preset,from] of Object.entries({today:'2026-12-06',week:'2026-11-30',month:'2026-11-07',year:'2026-01-01'})){
  const period=await stats.report({preset});assert.equal(period.from,from);assert.equal(period.until,'2026-12-06');
  assert.deepEqual(period.totals,view.totals);
 }
 await assert.rejects(stats.report({preset:'other'}));
 await assert.rejects(stats.report({preset:'today',from:'2026-10-01'}));
 assert.equal(view.totals.length,4);assert.equal(view.totals.find(x=>x.event==='page').hits,'2');
 assert.equal(view.totals.find(x=>x.event==='occupied').stay_month,'2027-01');
 assert(!JSON.stringify(view).match(/PRIVATE|OTHER|google\.de|2027-01-15/));
 assert.equal((await stats.report({from:'2026-12-05',until:'2026-12-05'})).totals.length,0);
 await assert.rejects(stats.report({from:'2026-12-07',until:'2026-12-07'}));
 const server=createServer(collector(publicStats,origin));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const send=(data,site=origin)=>fetch('http://127.0.0.1:'+server.address().port+'/site-count',{method:'POST',
  headers:{origin:site,'content-type':'application/json'},body:JSON.stringify(data)});
 assert.equal((await send({path:'/',source:'Suchmaschine'})).status,204);
 assert.equal((await send({path:'/',source:'Suchmaschine'},'https://other.invalid')).status,403);
 assert.equal((await send({path:'/private/?secret',source:'intern'})).status,400);
 assert.equal((await send({path:'/',source:'https://example.invalid/private'})).status,400);
 assert.equal((await send({path:'/',source:'intern',email:'private'})).status,400);
 assert.equal((await publicStats.report({})).totals.length,3);
});

test('Dashboard zeigt leere, einzelne und mehrere Datenreihen mit lesbaren Werten',async t=>{
 const {JSDOM}=await import('jsdom');
 const {renderStatistics,apartmentStyles}=await import('../../server/booking/ui/statistics.js');
 const dom=new JSDOM('<div id="result"></div>');
 globalThis.document=dom.window.document;
 t.after(()=>{delete globalThis.document;dom.window.close();});
 const target=document.getElementById('result');
 const rows=[],draw=()=>renderStatistics(target,{totals:rows,bookings:{count:'0',cents:'0'}},()=> '0,00 €');
 draw();assert.equal(target.querySelectorAll('.stats-ring,progress').length,0);
 rows.push({event:'page',page:'saphir',source:'intern',hits:'2'});
 draw();assert.equal(target.querySelectorAll('.stats-ring circle').length,1);assert.match(target.textContent,/Saphir · 2 \(100/);
 rows.push({event:'page',page:'tuerkis',source:'Suchmaschine',hits:'3'},{event:'page',page:'start',source:'intern',hits:'3'},
  {event:'occupied',page:'topas',stay_month:'2027-01',hits:'2'},{event:'occupied',page:'saphir',stay_month:'2027-01',hits:'4'},
  {event:'occupied',page:'saphir',stay_month:'2026-12',hits:'1'});
 draw();assert.equal(apartmentStyles.size,7);
 assert.deepEqual([...target.querySelectorAll('.stats-ring circle')].map(e=>e.getAttribute('stroke-dasharray')),['40 60','60 40']);
 assert.match(target.textContent,/Türkis · 3 \(60/);assert.match(target.textContent,/intern · 5 \(62,5/);
 assert.deepEqual([...target.querySelectorAll('progress')].map(e=>[e.value,e.max]),[[1,6],[6,6]]);
});
