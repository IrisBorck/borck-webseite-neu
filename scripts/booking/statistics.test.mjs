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
