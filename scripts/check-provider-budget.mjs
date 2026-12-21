// Isolated fake jobs only. No provider, API or database credentials required.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import net from 'node:net';
import {mock} from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {providerBudget,createProviderBudget,requireSharedBudget} from '../server/provider-budget.mjs';
import {createPermitServer} from '../server/provider-broker.mjs';
import {SmoobuProvider} from '../server/booking/provider.mjs';

const fail=()=>assert.fail('Unexpected dispatch');
const busy=error=>error.code==='provider_busy' && error.retryAfter>0;
async function until(test){
  for(let i=0;i<200;i++){
    if(test())return;
    await delay(5);
  }
  assert.fail('Budget did not converge');
}
assert.throws(()=>createProviderBudget({limit:Infinity}));
assert.throws(()=>requireSharedBudget({}),/shared_provider_budget_required/);
const changed={};
providerBudget(changed);
changed.SMOOBU_BUDGET_SOCKET='/placeholder';
assert.throws(()=>requireSharedBudget(changed),/provider_budget_config_changed/);
assert.throws(()=>providerBudget({SMOOBU_BUDGET_SOCKET:''}),/invalid_provider_socket/);
assert.throws(()=>providerBudget({SMOOBU_BUDGET_SOCKET:'not-absolute'}));

{
  // 47 ordinary credits, one wish, twelve protected bookings in a rolling minute.
  let t=0;
  const budget=createProviderBudget({now:()=>t});
  for(let n=0;n<47;n++)await budget.run('calendar',()=>true);
  await assert.rejects(budget.run('search',fail),e=>busy(e)&&e.retryAfter===60);
  await budget.run('background',()=>true);
  for(let n=0;n<12;n++)await budget.run('booking',()=>true);
  await assert.rejects(budget.run('booking',fail),busy);
  t=60000;
  await budget.run('search',()=>true);
  assert.equal(budget.snapshot().used,1);
  assert.equal(budget.snapshot().started,61);
}
{
  const budget=createProviderBudget();
  const gate=Promise.withResolvers();
  const work=['background','search','calendar','search'].map(l=>budget.run(l,()=>gate.promise));
  const order=[];
  const extra=['calendar','search','background'].map(l=>budget.run(l,()=>order.push(l)));
  const keys=['booking','booking','booking'].map(l=>budget.run(l,()=>order.push(l)));
  await Promise.all(keys);
  assert.deepEqual(order,['booking','booking','booking']);
  assert.equal(budget.snapshot().peak,6);
  gate.resolve();
  await Promise.all([...work,...extra]);
  assert.deepEqual(order.slice(3),['search','calendar','background']);
  assert.equal(budget.snapshot().active,0);
}
{
  const budget=createProviderBudget({waitMs:35,totalMs:1000});
  const gate=Promise.withResolvers();
  const active=Array.from({length:4},()=>budget.run('calendar',()=>gate.promise));
  const cancel=new AbortController();
  const abandoned=budget.run('search',fail,{signal:cancel.signal});
  cancel.abort();
  await assert.rejects(abandoned,{name:'AbortError'});
  const waiting=Array.from({length:32},()=>assert.rejects(budget.run('search',fail),busy));
  assert.equal(budget.snapshot().waiting,32);
  await assert.rejects(budget.run('calendar',fail),busy);
  await budget.run('booking',()=>true);
  await Promise.all(waiting);
  gate.resolve();
  await Promise.all(active);
  assert.equal(budget.snapshot().started,5);
  assert.equal(budget.snapshot().waiting,0);
}
{
  const env={SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'};
  const budget=providerBudget(env);
  assert.equal(budget,providerBudget(env));
  let attempts=0;
  const provider=new SmoobuProvider(env,async()=>{
    attempts++;
    return new Response(null,{status:429,headers:{'X-RateLimit-Retry-After':String(Math.floor(Date.now()/1000)+55)}});
  });
  await assert.rejects(provider.read(1),e=>e.upstreamStatus===429);
  await assert.rejects(provider.read(1),e=>busy(e)&&e.retryAfter>=50&&e.retryAfter<=55);
  assert.equal(attempts,1);
  assert.equal(budget.snapshot().lanes.booking,1);
  assert.equal(budget.snapshot().failed,1);
  assert(!JSON.stringify(budget.snapshot()).includes('synthetic'));
  const other=createProviderBudget();
  assert.equal(other.observe(new Response(null,{status:429,headers:{'Retry-After':'12'}})),12);
  await assert.rejects(other.run('search',fail),busy);
  const last=createProviderBudget();
  assert.equal(last.observe(new Response(null,{headers:{'X-RateLimit-Remaining':'0'}})),60);
  await assert.rejects(last.run('search',fail),busy);
}
{
  const budget=createProviderBudget({initialPauseMs:60000});
  await assert.rejects(budget.run('booking',fail),busy);
}
{
  const budget=createProviderBudget({waitMs:30,totalMs:55});
  await assert.rejects(budget.run('calendar',signal=>delay(1000,null,{signal})),{name:'AbortError'});
  assert.equal(budget.snapshot().active,0);
}
{
  // Separate read and booking endpoints, no shared customer, credential or HTTP context.
  const dir=await mkdtemp(join(tmpdir(),'aq-budget-'));
  const paths=[join(dir,'read'),join(dir,'private')];
  let elapsed=0;
  const budget=createProviderBudget({now:()=>performance.now()+elapsed});
  const servers=[createPermitServer(budget),createPermitServer(budget,true)];
  const original=net.connect;
  let ports=[];
  try {
    try {
      for(const [i,s] of servers.entries()){
        s.listen(paths[i]);
        await once(s,'listening');
      }
    } catch(e) {
      if(e.code!=='EPERM'||servers.some(s=>s.listening))throw e;
      console.log('Unix bind denied here, checking the same protocol via isolated loopback.');
      for(const s of servers){
        s.listen(0,'127.0.0.1');
        await once(s,'listening');
      }
      ports=servers.map(s=>s.address().port);
      mock.method(net,'connect',({path})=>{
        assert(paths.includes(path));
        return original({host:'127.0.0.1',port:ports[paths.indexOf(path)]});
      });
    }
    const reader=providerBudget({SMOOBU_BUDGET_SOCKET:paths[0]});
    const second=providerBudget({SMOOBU_BUDGET_SOCKET:paths[0]});
    const env={SMOOBU_BUDGET_SOCKET:paths[1],SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'};
    const gate=Promise.withResolvers();
    const active=['calendar','background','search','search'].map(l=>reader.run(l,()=>gate.promise));
    await until(()=>reader.snapshot().active===4);
    await assert.rejects(second.run('booking',fail),busy);
    // A real, independent Node process still shares the same reserved slots.
    const child=await promisify(execFile)(process.execPath,['--input-type=module','-e',`
      import net from 'node:net';
      import {mock} from 'node:test';
      import {providerBudget} from ${JSON.stringify(new URL('../server/provider-budget.mjs',import.meta.url).href)};
      const [path,port]=process.argv.slice(1);
      const original=net.connect;
      if(port)mock.method(net,'connect',()=>original({host:'127.0.0.1',port:Number(port)}));
      const remote=providerBudget({SMOOBU_BUDGET_SOCKET:path});
      console.log(await remote.run('booking',()=>714));
    `,paths[1],String(ports[1]??'')],{timeout:5000,env:{}});
    assert.equal(child.stdout.trim(),'714');
    let joined=false;
    const queued=second.run('search',()=>{joined=true;});
    const provider=new SmoobuProvider(env,async(url,init)=>{
      assert.equal(init.method,'GET');
      assert.equal(url.pathname,'/api/reservations/42');
      return Response.json({id:42});
    });
    assert.deepEqual(await provider.read(42),{id:42});
    assert.equal(joined,false);
    assert.equal(budget.snapshot().lanes.booking,2);
    gate.resolve();
    await Promise.all([...active,queued]);
    await until(()=>budget.snapshot().active===0);
    assert.equal(budget.snapshot().failed,0);
    assert.equal(budget.snapshot().started,7);
    await reader.run('calendar',()=>{
      reader.observe(new Response(null,{status:429,headers:{'Retry-After':'12'}}));
    });
    await until(()=>budget.snapshot().paused===1);
    await assert.rejects(provider.read(42),busy);
    assert.equal(budget.snapshot().started,8);

    // Conversely, a lookup without a number must pause both socket clients.
    elapsed+=12000;
    const selection={apartment:'saphir',arrival:'2027-05-04',departure:'2027-05-11'};
    const missing={id:'00000000-0000-4000-8000-000000000001',reservation_id:null,quote:{selection}};
    let lookups=0;
    const lookup=new SmoobuProvider(env,async(url,init)=>{
      lookups++;
      assert.equal(init.method,'GET');
      assert.equal(url.pathname,'/api/reservations');
      assert.equal(url.searchParams.get('from'),selection.arrival);
      assert.equal(url.searchParams.get('to'),selection.departure);
      return new Response(null,{status:429,headers:{'Retry-After':'30'}});
    });
    await assert.rejects(lookup.find(missing),e=>e.upstreamStatus===429);
    await until(()=>budget.snapshot().paused===2 && budget.snapshot().active===0);
    assert.equal(budget.snapshot().lanes.booking,3);
    await assert.rejects(reader.run('calendar',fail),busy);
    await assert.rejects(provider.read(42),busy);
    assert.equal(budget.snapshot().started,9);
    elapsed+=30000;
    await reader.run('calendar',()=>true);
    assert.equal(lookups,1);
    assert.equal(budget.snapshot().started,10);
    await new Promise(resolve=>servers[0].close(resolve));
    await assert.rejects(reader.run('search',fail),busy);
    await new Promise(resolve=>servers[1].close(resolve));
    await assert.rejects(lookup.find(missing),busy);
    assert.equal(lookups,1);
  } finally {
    mock.restoreAll();
    for(const s of servers)if(s.listening)await new Promise(resolve=>s.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
}
console.log('Provider budget OK: shared slots and minute reserve, priority, timeout, 429, broker, separation.');
