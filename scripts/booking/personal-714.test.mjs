// Disposable PGlite only. No external credentials, sockets, provider calls or accounts.
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {providerBudget} from '../../server/provider-budget.mjs';
import {migration} from '../../server/booking/runtime.mjs';
import {PostgresStore} from '../../server/booking/store.mjs';
import {localSignature} from './sign-714.mjs';
import {prepareBundle,checkManualReturn,executeSignedOrder} from './operator-714.mjs';
import {verifyCancellation} from '../../server/booking/cancellation.mjs';

import {addDays,bookingWindow} from '../../src/lib/booking-window.mjs';
import {runPersonalPilot,runApprovedPilot,operatorSchema,pilotDatabase} from '../../server/booking/operator-pilot.mjs';

import {blankReview} from './review-714.mjs';
import {trip,submit} from './fixtures-714.mjs';

const root=new PGlite();
await root.exec('CREATE DATABASE '+pilotDatabase);
const loadDataDir=await root.dumpDataDir();
await root.close();
let db=new PGlite({database:pilotDatabase,loadDataDir});
const {privateKey,publicKey}=generateKeyPairSync('ed25519');

const notes=Buffer.from('synthetic only');

try{
 await db.exec(await migration());
 await db.exec(operatorSchema);
 const docs=await readFile(new URL('../../docs/SAPHIR-714-C.md',import.meta.url),'utf8');
 await db.exec(docs.split('```sql\n')[1].split('```')[0]);
 await db.query('INSERT INTO aq_714_key VALUES(true,$1)',[publicKey.export({format:'pem',type:'spki'})]);
 await db.exec('CREATE ROLE aq714_operator INHERIT LOGIN; GRANT aq714_executor TO aq714_operator');
 const pristine=await db.dumpDataDir();
 for(const scenario of ['success','revoked-second','revoked-final','changed-price','lost-response','busy-before','busy-after']){
  await db.close();
  db=new PGlite({database:pilotDatabase,loadDataDir:pristine});
  await db.exec('SET SESSION AUTHORIZATION aq714_operator');
  const store=new PostgresStore(db);
  let checks=0,posts=0,raw,reads=0;
  const provider={mode:'live',env:{SMOOBU_CUSTOMER_ID:'123'},reservationChannelId:471,
   availability:async()=>{const amount=scenario==='changed-price'&&reads>0?701:700;reads++;
    return {status:posts?'unavailable':'available',currency:'EUR',baseCents:amount*100,
     priceElements:[{type:'basePrice',amount,currencyCode:'EUR'}]};},
   headers:()=>({}),fetch:async(url,options)=>{
    posts++;
    const p=JSON.parse(options.body);
    assert.equal(p.channelId,70);
    raw={id:71,apartment:{id:p.apartmentId},channel:{id:471},type:'reservation',arrival:p.arrivalDate,
     departure:p.departureDate,adults:p.adults,children:0,'is-blocked-booking':false,email:p.email,
     notice:p.notice,price:p.price,prepayment:p.prepayment,priceElements:p.priceElements,
     'price-paid':'No','prepayment-paid':'No'};
    if(scenario==='busy-after')throw Object.assign(Error('lost after dispatch'),{code:'provider_busy'});
    if(scenario==='lost-response')throw Error('timeout');
    return Response.json({id:71});
   },read:async()=>raw};
  const travel=trip();
  travel.arrival=addDays(bookingWindow().today,85);
  travel.departure=addDays(travel.arrival,7);
  travel.extras.linen=travel.extras.towels=2;
  const guest=submit({id:randomUUID()}).guest;
  const policy={testMailbox:guest.lead.email,hostMailbox:'host@example.invalid',teamMailbox:'team@example.invalid',
   push:{devices:['e'.repeat(64)],events:['new-booking','cancellation']},templateId:12,portals:['smoobu','public','sample'],
   account:'123',channelId:471};
  const bundle=await prepareBundle({store,provider,travel,guest,policy,notes:notes.toString()});
  const {input,plan}=bundle;
  const confirm=()=>Object.keys(blankReview()).map((k,i)=>i+1).join(' ');
  assert.throws(()=>localSignature('pruefung',bundle,privateKey,()=>''),/incomplete/);
  const prior=localSignature('pruefung',bundle,privateKey,confirm);
  const {record,reviewSignature,evidence}=prior;
  assert.throws(()=>localSignature('einmalauftrag',{...bundle,prior},privateKey,()=>''),/not_authorized/);
  const order=localSignature('einmalauftrag',{...bundle,prior},privateKey,()=>'ANLAGE '+plan.marker);
  const {approval,signature}=order;
  const config={...policy,store,provider,approval,signature,loadReview:async()=>{
   checks++;
   const active=!(scenario==='revoked-second'&&checks===2||scenario==='revoked-final'&&checks===3);
   return {active,record,notes,reviewSignature,evidence};
  }};
  if(scenario==='success'){
   await assert.rejects(executeSignedOrder({store,provider,policy,input,order,reviewDir:'/missing-714-test-notes'}),/shared_provider_budget_required/);
   const configured={...provider,env:{...provider.env,SMOOBU_BUDGET_SOCKET:'/missing-714-test-socket'}};
   await assert.rejects(executeSignedOrder({store,provider:configured,policy,input,order,reviewDir:'/missing-714-test-notes'}),/ENOENT/);
   await assert.rejects(runPersonalPilot({...config,approval:{...approval,purpose:'AQUAMARIN-714-ONE-CHECKIN-AND-HOST-V3'}},input),/pilot_disabled/);
   await assert.rejects(runApprovedPilot({...config,verifyIsolation:async()=>true},input),/pilot_disabled/);
   for(const change of [{signature:reviewSignature},{verifyIsolation:()=>true},{signature:''},{loadReview:undefined},
    {env:{BOOKING_ENABLE_LIVE_WRITE:'yes'}},{templateId:13},{teamMailbox:'wrong@example.invalid'},
    {loadReview:()=>({active:true,evidence,record,notes,reviewSignature:signature})},
    {loadReview:()=>({active:true,evidence,record,notes:Buffer.from('modified'),reviewSignature})}]){
    await assert.rejects(runPersonalPilot({...config,...change},input));
   }
   await assert.rejects(runPersonalPilot(config,{...input,key:randomUUID()}));
   assert.equal(posts,0);
   assert.equal((await db.query('SELECT FROM aq_bookings')).rowCount,0);
   checks=0;
  }
  if(scenario==='busy-before')providerBudget(provider.env).pause(60);
  const result=await runPersonalPilot(config,input);
  const sent=['success','lost-response','busy-after'].includes(scenario);
  assert.equal(result.state,({success:'confirmed','revoked-second':'rejected','revoked-final':'uncertain',
   'changed-price':'price_changed','lost-response':'uncertain','busy-before':'rejected','busy-after':'uncertain'})[scenario],JSON.stringify(result));
  assert.equal(checks,scenario==='changed-price'?1:['revoked-second','busy-before'].includes(scenario)?2:3);
  if(scenario.startsWith('busy-')){
   const before=scenario==='busy-before';
   assert.equal(result.reason,before?'budget_not_dispatched':'create_result_unknown');
   assert.equal(result.attempts,before?0:1);
   assert.equal((await db.query('SELECT FROM aq_stay_nights')).rowCount,before?0:7);
  }
  assert.equal((await db.query('SELECT FROM aq_714_dispatch')).rowCount,Number(sent||scenario==='revoked-final'));
  await runPersonalPilot(config,input);
  assert.equal(posts,Number(sent));
  if(scenario==='success'){
   const b=await store.get(result.id);
   const detail={...bundle,confirmedReservationId:71,confirmedAt:+new Date(b.updated_at),creationEvidence:evidence};
   const review=localSignature('storno-pruefung',detail,privateKey,confirm);
   const options={store,provider,policy,input,order,loadReview:()=>({...review,notes,active:true})};
   const verified=await checkManualReturn(options,result.id);
   assert.equal(verified.writeEnabled,false);
   await assert.rejects(checkManualReturn({...options,loadReview:()=>({...prior,notes,active:true})},result.id));
   await assert.rejects(checkManualReturn({...options,loadReview:()=>({...review,notes,active:false})},result.id));
   raw['price-paid']='Yes';
   await assert.rejects(checkManualReturn(options,result.id),/payment_not_verified/);
   raw['price-paid']='No';
   raw.type='cancellation';
   assert.equal(await verifyCancellation({store,provider},result.id,71),'cancelled');
   assert.equal((await db.query('SELECT FROM aq_stay_nights')).rowCount,0);
   assert.equal((await db.query('SELECT FROM aq_714_dispatch')).rowCount,1);
   console.log('OK separate cancellation review, readback and persistent dispatch');
  }
  console.log('OK',scenario,'posts to mock',posts);
 }
}finally{await db.close();}
