import {protectedApartment as unit} from '../../src/data/booking-policy.mjs';
// Private Unix socket. The caller can request only Saphir accommodation offers.
import {createServer} from 'node:http';
import {SmoobuProvider} from './provider.mjs';
import {BookingError,exactKeys,requireThat} from './domain.mjs';
import {readTravel} from '../../src/lib/travel-search.mjs';

export function offerReader(env, fetchImpl=fetch) {
 const provider=new SmoobuProvider(env,(url,init)=>{
  requireThat(url.href==='https://login.smoobu.com/booking/checkApartmentAvailability' &&
   init.method==='POST','invalid_reader_target',500);
  return fetchImpl(url,init);
 });
 let active=0;
 return createServer({requestTimeout:12000},async(req,res)=>{
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  if(req.method!=='POST'||req.url!=='/offer')return reply(404,{error:'not_found'});
  if(active>=4)return reply(429,{error:'busy'});
  active++;
  try{
   const parts=[];let size=0;
   for await(const part of req){size+=part.length;requireThat(size<=1024,'invalid_request');parts.push(part);}
   let input;try{input=JSON.parse(Buffer.concat(parts));}catch{throw new BookingError('invalid_request');}
   requireThat(input?.apartment===unit.id,'invalid_apartment');
   exactKeys(input,['apartment','arrival','departure','guests','discountCode']);
   const {arrival,departure,guests,discountCode=''}=input;
   const travel=readTravel(new URLSearchParams({arrival,departure,guests}));
   requireThat(travel&&Number.isSafeInteger(guests)&&guests<=unit.guests&&typeof discountCode==='string'&&discountCode.length<=80,'invalid_request');
   // The private simulation socket can only lower priority, never claim a booking slot.
   const lane=req.headers['x-aquamarin-background']==='1'?'background':'search';
   reply(200,await provider.availability({...travel,apartment:unit.id,discountCode},lane));
  }catch(e){reply(e instanceof BookingError?e.status:503,{error:e instanceof BookingError?e.code:'provider_unavailable'});}
  finally{active--;}
 });
}
