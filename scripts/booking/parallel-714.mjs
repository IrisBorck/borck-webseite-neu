// Run only against an explicitly supplied fresh ephemeral localhost cluster.
import assert from 'node:assert/strict';
import pg from 'pg';
import {generateKeyPairSync,sign,randomUUID} from 'node:crypto';
import {migration} from '../../server/booking/runtime.mjs';
import {PostgresStore} from '../../server/booking/store.mjs';
import {SimulationProvider,SmoobuProvider} from '../../server/booking/provider.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {manage} from '../../server/booking/management.mjs';
import {verifyCancellation} from '../../server/booking/cancellation.mjs';
import {operatorSchema,pilotDatabase,runApprovedPilot,approvalDocument,checkInApproval} from '../../server/booking/operator-pilot.mjs';
import {bookingWindow,addDays} from '../../src/lib/booking-window.mjs';
import {directGuest} from '../../server/booking/direct.mjs';
import {trip,submit} from './fixtures-714.mjs';

const url=new URL(process.env.BOOKING_TEST_DATABASE_URL);
assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/postgres');assert.equal(url.search,'');
const root=new pg.Client({connectionString:url.href});
await root.connect();
const pools=[];
let created=false;
try{
 await root.query('CREATE DATABASE '+pilotDatabase);
 created=true;
 url.pathname='/'+pilotDatabase;
 function connect(){
  const db=new pg.Pool({connectionString:url.href,max:1,statement_timeout:8000});
  pools.push(db);return db;
 }
 const a=connect(),b=connect();
 const pids=await Promise.all([a,b].map(async db=>(await db.query('SELECT pg_backend_pid() AS pid')).rows[0].pid));
 assert.notEqual(...pids);console.log('Independent backend PIDs',pids);
 const schema=await migration();
 await a.query(schema);
 await a.query(operatorSchema);
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 await a.query('INSERT INTO aq_714_key VALUES (true,$1)',[publicKey.export({format:'pem',type:'spki'})]);
 const arrival=addDays(bookingWindow().today,90),departure=addDays(arrival,7);
 const store=new PostgresStore(a);
 let posts=0,reads=0,amount=600,raw;
 const provider=new SmoobuProvider({SMOOBU_CUSTOMER_ID:'123',SMOOBU_WEBSITE_CHANNEL_ID:'70',SMOOBU_PRICE_UNIT:'major',
  SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async (url,options)=>{
   if(url.pathname==='/booking/checkApartmentAvailability'){
    reads++;
    return Response.json({availableApartments:posts?[]:[133655],errorMessages:[],prices:posts?{}:{
     133655:{price:amount,currency:'EUR',priceElements:[{type:'basePrice',amount,currencyCode:'EUR'}]}}});
   }
   if(options.method==='GET'){
    assert.equal(url.search,'?includePriceElements=true');return Response.json(raw);
   }
   assert.equal(url.pathname,'/api/reservations');posts++;
   const p=JSON.parse(options.body);
   if(teamMailbox)assert(!options.body.includes(teamMailbox));
   if(mail)assert(!options.body.includes(hostMailbox));
   raw={id:714,type:'reservation',channel:{id:70},apartment:{id:133655},arrival,departure,adults:2,children:0,
    'is-blocked-booking':false,notice:p.notice,email:p.email,price:p.price,prepayment:p.prepayment,priceElements:p.priceElements};
   throw Error('lost reply');
  });
 const service=new BookingService({store,provider});
 const mail=process.argv.includes('--check-in');
 const mailbox='pilot@example.invalid',hostMailbox='owner@example.invalid';
 const teamMailbox=mail&&process.argv.includes('--team')?'team@example.invalid':undefined;
 const push=mail&&!process.argv.includes('--no-push')?{devices:['b'.repeat(64),'c'.repeat(64)],events:['new-booking','cancellation']}:undefined;
 async function prepare(offset){
  const quote=await service.offer({...trip(),arrival:addDays(arrival,offset),departure:addDays(departure,offset)});
  const input=submit(quote);
  const plan={marker:randomUUID(),quoteId:quote.id,apartment:'saphir',providerId:133655,
   arrival:quote.selection.arrival,departure:quote.selection.departure,adults:2,start:Date.now()-500,end:Date.now()+90000};
  if(mail)input.guest.lead.email=mailbox;
  const approval=(mail?checkInApproval:approvalDocument)(plan,quote,directGuest(input.guest,quote.selection,new Date()),'123','a'.repeat(64),17,70,hostMailbox,push,teamMailbox);
  const signature=sign(null,Buffer.from(JSON.stringify(approval)),privateKey).toString('base64');
  if(mail)return {input,config:{store,provider,approval,signature,testMailbox:mailbox,hostMailbox,push,teamMailbox,
   verifyIsolation:async fields=>({...fields,checkedAt:Date.now(),messages:structuredClone(approval.confirmation),
    team:structuredClone(approval.team),mailboxControl:'verified',otherRecipients:'disabled',otherMessages:'disabled',delayed:'disabled',
    cancellation:'disabled',hostNotifications:structuredClone(approval.hostNotification),
    hostMailboxControl:'verified',hostUpdates:'disabled',hostCancellations:{event:'cancellation',delivery:'account-email',
     maxCount:1,recipientDigest:approval.hostNotification.recipientDigest},
    push:structuredClone(approval.internal.push),forwarding:'disabled',payments:'disabled',invoices:'disabled',guestCards:'disabled'})}};
  return {input,config:{store,provider,approval,signature,verifyIsolation:async fields=>({...fields,
   messages:'disabled',payments:'disabled',invoices:'disabled',guestCards:'disabled'})}};
 }
 const {config,input}=await prepare(0);
 await assert.rejects(runApprovedPilot({...config,signature:'invalid'},input),/approval_invalid/);
 await assert.rejects(runApprovedPilot({...config,verifyIsolation:async()=>({})},input),/automation_not_excluded/);
 if(mail){
  for(const testMailbox of [undefined,'guest@example.invalid','pilot@example.invalid,other@example.invalid']){
   await assert.rejects(runApprovedPilot({...config,testMailbox},input),/confirmation_mismatch|invalid_confirmation_policy/);
  }
  for(const other of [undefined,mailbox,'unknown@example.invalid',hostMailbox+',cc@example.invalid']){
   await assert.rejects(runApprovedPilot({...config,hostMailbox:other},input),/confirmation_mismatch|invalid_confirmation_policy/);
  }
  const old=structuredClone(config.approval);
  old.purpose='AQUAMARIN-714-ONE-CHECKIN';
  delete old.hostNotification;
  await assert.rejects(runApprovedPilot({...config,approval:old},input),/pilot_disabled/);
  old.purpose='AQUAMARIN-714-ONE-CHECKIN-AND-HOST';
  await assert.rejects(runApprovedPilot({...config,approval:old},input),/pilot_disabled/);
  for(const other of [{devices:[],events:['new-booking']},{devices:['b'.repeat(64)],events:['update']},
    {devices:['d'.repeat(64)],events:['cancellation']}]){
   await assert.rejects(runApprovedPilot({...config,push:other},input),/invalid_push_policy|confirmation_mismatch/);
  }
  old.purpose='AQUAMARIN-714-ONE-CHECKIN-AND-HOST-V2';
  await assert.rejects(runApprovedPilot({...config,approval:old},input),/pilot_disabled/);
  for(const other of ['other@example.invalid','team@example.invalid,cc@example.invalid',...(teamMailbox?[undefined]:[])]){
   await assert.rejects(runApprovedPilot({...config,teamMailbox:other},input),/confirmation_mismatch|invalid_confirmation_policy/);
  }
  const changedHost=structuredClone(config.approval);
  changedHost.hostNotification.recipientDigest=config.approval.confirmation.recipientDigest;
  await assert.rejects(runApprovedPilot({...config,approval:changedHost},input),/confirmation_mismatch/);
  const different=structuredClone(input);
  different.guest.lead.email='other@example.invalid';
  await assert.rejects(runApprovedPilot(config,different),/confirmation_mismatch/);
  const tampered=structuredClone(config.approval);
  tampered.confirmation.templateId++;
  await assert.rejects(runApprovedPilot({...config,approval:tampered},input),/approval_invalid/);
  for(const delta of [{checkedAt:1},{delayed:'enabled'},{cancellation:'enabled'},{otherRecipients:'enabled'},
    {team:'unknown'},...['recipientDigest','delivery','event','apartment','maxCount'].map(k=>({
     team:{...config.approval.team,[k]:k==='maxCount'?2:'wrong'}})),
    {hostNotifications:'unknown'},{hostMailboxControl:'unknown'},{forwarding:'enabled'},
    {hostUpdates:'unknown'},
    ...[{maxCount:2},{recipientDigest:config.approval.confirmation.recipientDigest},{event:'update'}]
     .map(fields=>({hostCancellations:{...config.approval.internal.cancellation,...fields}})),
    ...[{control:'unknown'},{devicesDigest:'other'},{events:['update']},{maxPerDevicePerEvent:2}]
     .map(fields=>({push:{...config.approval.internal.push,...fields}})),
    {hostCancellations:'enabled'},{push:'enabled'},
    ...[{recipientDigest:'wrong'},{count:2},{event:'cancellation'},{delivery:'push'}]
     .map(fields=>({hostNotifications:{...config.approval.hostNotification,...fields}})),
    {otherMessages:'enabled'},{mailboxControl:'unknown'},{payments:'enabled'},
    {invoices:'enabled'},{guestCards:'unknown'},{messages:'disabled'},...[
     {templateId:18},{channelId:71},{count:2},{recipientDigest:'wrong'},{content:'other'}
    ].map(fields=>({messages:{...config.approval.confirmation,...fields}}))]){
   const verifyIsolation=async fields=>({...await config.verifyIsolation(fields),...delta});
   await assert.rejects(runApprovedPilot({...config,verifyIsolation},input),/automation_not_excluded/);
  }
  const late=await prepare(36);
  let checks=0;
  const verifyIsolation=async fields=>({...await late.config.verifyIsolation(fields),
    hostCancellations:++checks===1?late.config.approval.internal.cancellation:'unknown'});
  assert.equal((await runApprovedPilot({...late.config,verifyIsolation},late.input)).state,'rejected');
  assert.equal(checks,2);assert.equal(posts,0);assert.equal((await a.query('SELECT FROM aq_714_dispatch')).rowCount,0);
  console.log('Recipient, signature, scope, stale evidence and changed automation blocked');
 }
 const changed=await prepare(12),another=await prepare(24);
 amount=601;
 assert.equal((await runApprovedPilot(changed.config,changed.input)).state,'price_changed');
 assert.equal(posts,0);amount=600;
 const result=await runApprovedPilot(config,input);
 assert.equal(result.state,'uncertain');assert.equal(posts,1);assert.equal(reads,mail?7:5);
 if(mail)assert.equal(raw.email,mailbox);
 assert(raw.notice.includes(config.approval.plan.marker));
 const resumed=new PostgresStore(b);
 assert.equal((await runApprovedPilot({...config,store:resumed},input)).id,result.id);
 assert.equal(posts,1);
 provider.find=async()=>[raw];
 const restarted=new BookingService({store:resumed,provider});
 assert.equal((await restarted.reconcile(result.id)).state,'confirmed');
 assert.equal((await manage(resumed,'tasks',{})).invoice,0);
 await assert.rejects(manage(resumed,'customer-export',{id:result.id}),/pilot_followup_disabled/);
 raw.type='cancellation';
 assert.equal(await verifyCancellation(restarted,result.id,714),'cancelled');
 await assert.rejects(runApprovedPilot({...another.config,store:resumed},another.input),/pilot_unavailable/);
 assert.equal((await a.query('SELECT * FROM aq_714_dispatch')).rowCount,1);
 console.log('Isolated approval, changed price, lost reply, readback and permanent slot OK');
 if(!mail){
 const sim=new SimulationProvider({simulateRubin:true});
 const clients=[a,b].map(db=>new BookingService({store:new PostgresStore(db),provider:sim,clock:()=>new Date('2026-12-14T10:00Z')}));
 const [one,two]=clients;
 const [s,r]=await Promise.all([one.offer(trip()),two.offer(trip('rubin'))]);
 const [first,other]=await Promise.all([one.submit(submit(s)),two.submit(submit(r))]);
 assert.deepEqual([first.state,other.state],['confirmed','confirmed']);
 sim.records.get(first.reservationId).type='cancellation';
 const cancellations=await Promise.all(clients.map(c=>verifyCancellation(c,first.id,first.reservationId)));
 assert.deepEqual(cancellations,['cancelled','cancelled']);
 assert.equal((await a.query("SELECT FROM aq_booking_events WHERE booking_id=$1 AND state='cancelled'",[first.id])).rowCount,1);
 assert.equal((await a.query("SELECT FROM aq_stay_nights WHERE apartment='rubin'")).rowCount,7);
 const offers=await Promise.all([one.offer(trip()),two.offer({...trip(),arrival:'2027-03-10'})]);
 const race=await Promise.allSettled(clients.map((c,i)=>c.submit(submit(offers[i]))));
 assert.equal(race.filter(x=>x.value?.state==='confirmed').length,1);
 assert.equal(race.find(x=>x.status==='rejected').reason.code,'pilot_already_used');
 const body=submit(await one.offer({...trip(),arrival:'2027-04-08',departure:'2027-04-15'}));
 const repeat=await Promise.all(clients.map(c=>c.submit(body)));
 assert.equal(repeat[0].id,repeat[1].id);assert.equal(sim.calls,4);
 console.log('Overlapping requests, independent apartments, duplicate submission and concurrent cancellation OK');
 }
}finally{
 await Promise.all(pools.map(db=>db.end()));
 if(created)await root.query('DROP DATABASE '+pilotDatabase);
 await root.end();
}
