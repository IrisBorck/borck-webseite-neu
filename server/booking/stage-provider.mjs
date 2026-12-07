import {request} from 'node:http';
import {BookingError,requireThat} from './domain.mjs';
import {SimulationProvider} from './provider.mjs';

function localOffer(socketPath,body,transport) {
 return new Promise((resolve,reject)=>{
  const req=transport({socketPath,path:'/offer',method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(12000)},async res=>{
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
 async availability({arrival,departure,guests=2,discountCode}){
  if([...this.records.values()].some(r=>r.arrival<departure&&r.departure>arrival))return {status:'unavailable'};
  return localOffer(this.socketPath,{arrival,departure,guests,discountCode},this.transport);
 }
 async calendar(params){
  requireThat(params.size===2&&params.get('apartment')==='saphir'&&/^\d{4}-\d{2}$/.test(params.get('month')||''),'invalid_request');
  const response=await fetch('http://127.0.0.1:8787/calendar?'+params,{redirect:'error',signal:AbortSignal.timeout(12000)});
  return [response.status,await response.json()];
 }
}
