import {startGuest} from './guest-runtime.mjs';
try{
 const server=await startGuest(process.env);
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close());
}catch{
 console.error('Gastabschluss gesperrt. Freigaben und Betriebsstand prüfen.');
 process.exitCode=1;
}
