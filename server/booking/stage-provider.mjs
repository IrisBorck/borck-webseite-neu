import {protectedApartment as unit} from '../../src/data/booking-policy.mjs';
import {request} from 'node:http';
import {assignedUnit,BookingError,requireThat} from './domain.mjs';
import {SimulationProvider} from './provider.mjs';

function localOffer(socketPath,body,transport,lane) {
 return new Promise((resolve,reject)=>{
  const req=transport({socketPath,path:'/offer',method:'POST',headers:{'Content-Type':'application/json',...(lane==='background'?{'X-Aquamarin-Background':'1'}:{})},signal:AbortSignal.timeout(12000)},async res=>{
   try{
    const chunks=[];let bytes=0;
    for await(const part of res){bytes+=part.length;requireThat(bytes<=65536,'invalid_reader_response',502);chunks.push(part);}
    const data=JSON.parse(Buffer.concat(chunks));
    if(res.statusCode!==200)throw new BookingError(data.error||'reader_unavailable',res.statusCode);
    resolve(data);
   }catch(e){reject(e);}
  });
  req.on('error',reject);req.end(JSON.stringify(body));
 });
}

// Only offer lookup changes. Create, find and read always use local simulation records.
export class StageProvider extends SimulationProvider {
 constructor(socketPath,transport=request){super();this.socketPath=socketPath;this.transport=transport;this.realOffers=true;}
 async availability(selection,lane='search'){
  const {arrival,departure,guests=2,discountCode}=selection;
  requireThat(assignedUnit(selection)===unit,'invalid_apartment');
  if(this.overlaps(selection))return {status:'unavailable'};
  const offer=await localOffer(this.socketPath,{apartment:unit.id,arrival,departure,guests,discountCode},this.transport,lane);
  requireThat(offer?.id===unit.id,'invalid_reader_response',502);
  return offer;
 }
 async calendar(params){
  requireThat(params.size===2&&params.get('apartment')===unit.id&&/^\d{4}-\d{2}$/.test(params.get('month')||''),'invalid_request');
  const response=await fetch('http://127.0.0.1:8787/calendar?'+params,{redirect:'error',signal:AbortSignal.timeout(12000)});
  return [response.status,await response.json()];
 }
}
