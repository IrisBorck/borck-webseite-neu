import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {SmoobuProvider} from '../../server/booking/provider.mjs';
import {BookingError,reservationPayload} from '../../server/booking/domain.mjs';
import {apartmentBooking} from '../../src/data/booking-policy.mjs';

function fixture(apartment='saphir',pilot=false){
 const selection={apartment,providerId:apartmentBooking[apartment].providerId,arrival:'2028-02-28',departure:'2028-03-02'};
 const booking={id:randomUUID(),quote:{selection,price:{lines:[],totalCents:10000,payments:[]}},guest:{},...(pilot?{pilot_marker:randomUUID()}:{})};
 const {arrivalDate,departureDate,apartmentId,notice}=reservationPayload(booking);
 return {booking,row:{id:701,arrival:arrivalDate,departure:departureDate,apartment:{id:apartmentId},notice,type:'reservation'}};
}
function list(bookings,fields={}){
 return {page_count:1,page_size:100,total_items:bookings.length,page:1,bookings,...fields};
}
function mock(...pages){
 const urls=[];
 const adapter=new SmoobuProvider({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async(url,init)=>{
  assert.equal(init.method,'GET');
  assert.equal(init.body,undefined);
  assert.equal(url.pathname,'/api/reservations');
  assert.ok(urls.length<pages.length,'unexpected fetch');
  urls.push(url);
  return Response.json(pages[urls.length-1]);
 });
 return {adapter,urls};
}
function blocked(error){
 assert(error instanceof BookingError);
 assert(['invalid_lookup_response','lookup_incomplete'].includes(error.code));
 assert.equal(error.status,502);
 assert.equal(error.message,error.code);
 return true;
}

test('7.14-F searches one apartment from arrival to departure, without sending guest or marker fields',async()=>{
 for(const apartment of Object.keys(apartmentBooking)){
  const {booking,row}=fixture(apartment,apartment==='saphir');
  const {adapter,urls}=mock(list([{...row,id:1,arrival:'2028-03-01',notice:null},{...row,id:2,notice:'other'},row]));
  const hits=await adapter.find(booking);
  assert.deepEqual(hits.map(b=>b.id),[row.id]);
  assert.equal(urls.length,1);
  assert.deepEqual(Object.fromEntries(urls[0].searchParams),{apartmentId:String(row.apartment.id),
   from:row.arrival,to:row.departure,showCancellation:'true',pageSize:'100',page:'1'});
 }
});

test('7.14-F counts all matching references across pages, including cancellations',async()=>{
 const {booking,row}=fixture();
 const pages={page_count:2,page_size:100,total_items:101};
 const others=Array.from({length:99},(_,i)=>({...row,id:1000+i,notice:'other'}));
 const {adapter,urls}=mock(list([row,...others],pages),list([{...row,id:702,type:'cancellation'}],{...pages,page:2}));
 assert.equal((await adapter.find(booking)).length,2);
 assert.deepEqual(urls.map(url=>url.searchParams.get('page')),['1','2']);
});

test('7.14-F unrelated results and valid empty lists supply no candidate',async()=>{
 const {booking,row}=fixture();
 for(const data of [list([],{page_count:0}),list([]),list([{...row,notice:'Aquamarin booking '+randomUUID()}])]){
  assert.deepEqual(await mock(data).adapter.find(booking),[]);
 }
});

test('7.14-F only a matching numeric hint selects a row with a hidden list note',async()=>{
 const {booking,row}=fixture('saphir',true);
 for(const notice of [undefined,null,'']){
  const hidden={...row,notice,id:String(row.id),apartment:{id:String(row.apartment.id)}};
  assert.deepEqual(await mock(list([hidden])).adapter.find(booking),[]);
  const {adapter,urls}=mock(list([hidden,{...row,arrival:'2028-02-25',id:720,notice:null}]));
  const results=await adapter.find(booking,row.id);
  assert.equal(results.length,1);
  assert.equal(Number(results[0].id),row.id);
  assert.equal(results[0].notice,notice);
  assert.equal(urls[0].searchParams.has('id'),false);
  await assert.rejects(mock(list([hidden])).adapter.find(booking,702),blocked);
 }
 const {adapter,urls}=mock();
 for(const invalid of [null,0,-1,'701',1.2,Number.MAX_SAFE_INTEGER+1,[701]]){
  await assert.rejects(adapter.find(booking,invalid),{code:'invalid_reservation'});
 }
 assert.equal(urls.length,0);
});

test('7.14-F a hint cannot override an incorrect marker, dates, apartment or competing rows',async()=>{
 const {booking,row}=fixture();
 const hidden={...row,notice:null};
 for(const changes of [{notice:'other'},{notice:' '},{arrival:'2028-03-01'},{departure:'2028-03-03'},
                        {apartment:{id:apartmentBooking.rubin.providerId}},{apartment:null}]){
  await assert.rejects(mock(list([{...hidden,...changes}])).adapter.find(booking,row.id),blocked);
 }
 const pages={page_count:2,page_size:1,total_items:2};
 for(const other of [{...row,id:702,notice:'   '},{...row,id:702,notice:null},{...row,id:702,notice:undefined}]){
  const second=list([other],{...pages,page:2});
  await assert.rejects(mock(list([hidden],pages),second).adapter.find(booking,row.id),blocked);
  await assert.rejects(mock(list([row],pages),second).adapter.find(booking),blocked);
 }
 assert.equal((await mock(list([hidden,{...row,id:702}])).adapter.find(booking,row.id)).length,2);
 await assert.rejects(mock(list([row])).adapter.find(booking,702),blocked);
});

test('7.14-F never drops a competing reference with contradictory or incomplete booking data',async()=>{
 const {booking,row}=fixture('saphir',true);
 const first=row.notice.split('\n')[0];
 for(const changes of [
  {arrival:'2028-02-27'},{departure:'2028-03-01'},{arrival:undefined},{departure:null},
  {apartment:{id:apartmentBooking.rubin.providerId}},{apartment:null},{apartment:{id:[row.apartment.id]}},
  {notice:'text\n'+first},{notice:first+'-extra'},{notice:'Aquamarin booking '+booking.id},
  {notice:first.replace(booking.pilot_marker,randomUUID())},{notice:first.replace(booking.id,randomUUID())},
  {notice:first+'\n'+first},{id:null},{id:'007'},{id:Number.MAX_SAFE_INTEGER+1},{id:[72]},
 ]){
  const other={...row,id:702,...changes};
  await assert.rejects(mock(list([other])).adapter.find(booking),blocked);
  await assert.rejects(mock(list([row,other])).adapter.find(booking),blocked);
 }
});

test('7.14-F rejects missing, truncated, shifted or inconsistent page information',async()=>{
 const {booking,row}=fixture();
 for(const data of [null,{},list([null]),list([{...row,notice:7}]),list([row,{...row,id:String(row.id)}]),
  ...[{page:2},{page_count:101},{page_count:0},{page_count:1.5},{page_count:2},{page_size:0},
   {page_size:undefined},{total_items:2},{total_items:'1'},{total_items:undefined},{bookings:null}].map(fields=>list([row],fields))]){
  await assert.rejects(mock(data).adapter.find(booking),blocked);
 }
 const pages={page_count:2,page_size:1,total_items:2};
 const start=list([row],pages);
 const second=list([{...row,id:702,notice:null}],{...pages,page:2});
 for(const fields of [{page:1},{page_size:2},{bookings:[]},{bookings:[row]},
                     {total_items:1,page_count:1},{total_items:3,page_count:3}]){
  await assert.rejects(mock(start,{...second,...fields}).adapter.find(booking),blocked);
 }
});

test('7.14-F.1 two exact IDs take precedence over incomplete rows in any order and across pages',async()=>{
 const {booking,row}=fixture('saphir',true);
 const second={...row,id:'702',type:'cancellation'};
 for(const extra of [{...row,id:703,notice:null},{...row,id:703,notice:undefined},{...row,id:703,notice:' '},
                     {...row,id:703,apartment:null},{...row,id:703,notice:'unrelated'},null]){
  for(const rows of [[row,second,extra],[row,extra,second],[extra,second,row]]){
   for(const size of [1,2,3]){
    const count=Math.ceil(rows.length/size);
    const pages=Array.from({length:count},(_,i)=>list(rows.slice(i*size,(i+1)*size),
     {page:i+1,page_size:size,page_count:count,total_items:rows.length}));
    for(const hint of [undefined,701,703,704]){
     const {adapter,urls}=mock(...pages);
     const hits=await adapter.find(booking,hint);
     assert.deepEqual(hits.map(b=>Number(b.id)).sort(),[701,702]);
     const last=Math.max(rows.indexOf(row),rows.indexOf(second));
     assert.equal(urls.length,Math.floor(last/size)+1);
    }
   }
  }
 }
});

test('7.14-F.1 no further lookup once proof exists, a page failure before proof stays inconclusive',async()=>{
 const {booking,row}=fixture();
 for(const two of [true,false]){
  let calls=0;
  const adapter=new SmoobuProvider({SMOOBU_API_KEY:'synthetic',SMOOBU_API_SECRET:'synthetic'},async()=>{
   if(++calls===1)return Response.json(list([row,{...row,id:702,notice:two?row.notice:null}],{page_size:2,total_items:3,page_count:2}));
   throw Error('synthetic interruption');
  });
  if(two)assert.equal((await adapter.find(booking)).length,2);
  else await assert.rejects(adapter.find(booking),{code:'provider_unavailable'});
  assert.equal(calls,two?1:2);
 }
});

test('7.14-F.1 a truncated page may prove a conflict but never a unique match',async()=>{
 const {booking,row}=fixture();
 const pair=[row,{...row,id:702}];
 const partial=rows=>mock(list(rows,{total_items:3})).adapter.find(booking);
 assert.deepEqual((await partial(pair)).map(r=>r.id),[701,702]);
 await assert.rejects(partial([row]),blocked);
 await assert.rejects(partial([row,{...row,id:702,notice:null}]),blocked);
 await assert.rejects(partial([row,{...row,id:String(row.id)}]),blocked);
});
