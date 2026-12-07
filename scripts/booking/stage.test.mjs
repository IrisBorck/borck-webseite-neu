import {termsVersion} from '../../src/data/legal-version.mjs';
import {request} from 'node:http';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {offerReader} from '../../server/booking/stage-reader.mjs';
import {runtime} from '../../server/booking/runtime.mjs';
import {bookingWindow,addDays} from '../../src/lib/booking-window.mjs';
import {BookingService} from '../../server/booking/service.mjs';

test('Saphir reader uses only the offer endpoint; simulated records remain local across restart',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'aq-reader-'));
 const requests=[];
 const reader=offerReader({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic',SMOOBU_CUSTOMER_ID:'1',SMOOBU_PRICE_UNIT:'major'},async(url,init)=>{
  assert.equal(String(url),'https://login.smoobu.com/booking/checkApartmentAvailability');
  assert.equal(init.method,'POST');
  const data=JSON.parse(init.body);requests.push(data);
  assert.deepEqual(data.apartments,[133655]);assert.equal(data.guests,2);
  assert.deepEqual(Object.keys(data).sort(),['apartments','arrivalDate','customerId','departureDate','discountCode','guests']);
  return Response.json({availableApartments:[133655],errorMessages:[],prices:{133655:{price:495,currency:'EUR',priceElements:[{type:'basePrice',amount:550,currencyCode:'EUR'},{type:'coupon',amount:-55,currencyCode:'EUR'}]}}});
 });
 const socket=join(dir,'reader.sock');let readerTransport;
 try{await new Promise((ok,fail)=>{reader.once('error',fail);reader.listen(socket,ok);});}
 catch(e){
  if(e.code!=='EPERM')throw e;
  t.diagnostic('Unix-Socket im lokalen Testsystem gesperrt; gleicher HTTP-Vertrag über Loopback geprüft.');
  await new Promise(ok=>reader.listen(0,'127.0.0.1',ok));
  readerTransport=({socketPath,...opts},cb)=>{assert.equal(socketPath,socket);return request({...opts,host:'127.0.0.1',port:reader.address().port},cb);};
 }
 t.after(()=>new Promise(r=>reader.close(r)));
 const env={BOOKING_READ_SOCKET:socket,BOOKING_SIMULATION_DIRECTORY:join(dir,'db')};
 await assert.rejects(runtime({...env,BOOKING_MODE:'live'}),/Isolated/);
 let r=await runtime(env,{readerTransport});t.after(async()=>{await r.close();await rm(dir,{recursive:true,force:true});});
 const service=new BookingService({...r,env});
 const arrival=addDays(bookingWindow().today,35),departure=addDays(arrival,7);
 const q=await service.offer({apartment:'saphir',arrival,departure,adults16:2,children3to15:0,infants2:0,
  categories:['regular','regular'],extras:{linen:0,towels:0,cot:0,chair:0,dogs:0},discountCode:'MUSTER'});
 assert.equal(q.price.baseCents,49500);
 const lead={firstName:'Test',lastName:'Muster',email:'gast@example.invalid',phone:'00000000',street:'Testweg',postalCode:'00000',city:'Testort',country:'Deutschland'};
 const guest={lead,travellers:[lead,{...lead,firstName:'Zwei'}].map(({firstName,lastName})=>({firstName,lastName,birthDate:'1980-02-04'})),dogNames:[],wishes:'',payment:'transfer',guestCard:'paper',digitalConsent:false,termsVersion};
 const input={quoteId:q.id,key:crypto.randomUUID(),accepted:true,guest};
 const result=await service.submit(input);assert.equal(result.state,'confirmed');
 assert.equal(requests.length,2);
 await r.close();r=await runtime(env,{readerTransport});
 assert.equal((await r.provider.availability(q.selection)).status,'unavailable');
 assert.equal((await new BookingService({...r,env}).submit(input)).id,result.id);assert.equal(requests.length,2);
});

test('private calendar reads only the installed local Saphir calendar',async t=>{
 const {StageProvider}=await import('../../server/booking/stage-provider.mjs');
 const provider=new StageProvider('/unused');
 const month=bookingWindow().today.slice(0,7);
 const dayData={apartment:'saphir',month,days:[{availability:'available',priceCents:11000}]};
 const outbound=t.mock.method(globalThis,'fetch',async(url,init)=>{
  assert.equal(String(url),'http://127.0.0.1:8787/calendar?apartment=saphir&month='+month);
  assert.equal(init.redirect,'error');return Response.json(dayData);
 });
 assert.deepEqual(await provider.calendar(new URLSearchParams({apartment:'saphir',month})),[200,dayData]);
 await assert.rejects(provider.calendar(new URLSearchParams({apartment:'opal',month})),/invalid_request/);
 assert.equal(outbound.mock.callCount(),1);
});
