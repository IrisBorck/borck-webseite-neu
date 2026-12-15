// Optional local helper for cooperating services. It has no provider
// credentials or HTTP listener. Socket permissions separate privileged jobs.
import {createServer} from 'node:net';
import {chmod} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {createProviderBudget} from './provider-budget.mjs';

export function createPermitServer(budget,allowBooking=false) {
  const server=createServer(socket=>{
    const stop=new AbortController();
    const {signal}=stop;
    socket.on('error',()=>socket.destroy());
    socket.once('close',()=>{if(!granted)stop.abort();});
    socket.setTimeout(11000,()=>socket.destroy());
    let buffer='',requested=false,granted=false,complete=false;
    socket.on('data',chunk=>{
      buffer+=chunk.toString('ascii');
      if(buffer.length>64) return socket.destroy();
      while(buffer.includes('\n')) {
        const offset=buffer.indexOf('\n');
        const line=buffer.slice(0,offset);
        buffer=buffer.slice(offset+1);
        if(!requested) {
          requested=true;
          if(!['search','calendar','background'].includes(line) && !(allowBooking&&line==='booking')){
            return socket.destroy();
          }
          budget.run(line,async permit=>{
            // A dropped connection cancels a queued job or returns a slot.
            // A closed broker connection in turn aborts the client's fetch.
            granted=true;
            const close=()=>socket.destroy();
            permit.addEventListener('abort',close,{once:true});
            const finished=new Promise(resolve=>socket.once('close',resolve));
            socket.write('go\n');
            await finished;
            permit.removeEventListener('abort',close);
            if(!complete) throw Error('provider_interrupted');
          },{signal}).catch(error=>{
            if(!socket.destroyed) socket.end('busy '+(error.retryAfter??1)+'\n');
          });
        } else if(granted && (line==='done'||line==='failed')) {
          complete=line==='done';
        } else {
          const match=/^pause ([1-9]\d{0,4})$/.exec(line);
          if(!granted || !match || Number(match[1])>86400) return socket.destroy();
          budget.pause(Number(match[1]));
        }
      }
    });
  });
  server.maxConnections=allowBooking ? 32 : 64;
  return server;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {SMOOBU_BUDGET_READ_SOCKET:read,SMOOBU_BUDGET_BOOKING_SOCKET:booking}=process.env;
  if(![read,booking].every(s=>s?.startsWith('/') && Buffer.byteLength(s)<=100) || read===booking ||
      process.env.SMOOBU_API_KEY || process.env.SMOOBU_API_SECRET || process.env.DATABASE_URL)
    throw Error('Separate local budget configuration required');
  process.umask(0o117);
  // A fresh broker has lost its previous sliding window. Do not grant a
  // second minute budget during a restart.
  const budget=createProviderBudget({limit:Number(process.env.SMOOBU_REQUESTS_PER_MINUTE??60),
    initialPauseMs:60000});
  const servers=[];
  try {
    for(const path of [read,booking]) {
      const server=createPermitServer(budget,path===booking);
      server.listen(path);
      await once(server,'listening');
      servers.push(server);
      await chmod(path,0o660);
    }
  } catch(error) {
    for(const server of servers) server.close();
    throw error;
  }
  process.on('SIGUSR2',()=>console.log(JSON.stringify(budget.snapshot())));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
    for(const server of servers) server.close();
  });
}
