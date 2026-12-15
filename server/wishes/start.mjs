// Standalone, opt-in. The booking, contact and availability services never start this entry point.
import pg from 'pg';
import {PostgresStore} from '../booking/store.mjs';
import {wishes} from './service.mjs';
import {dispatch,smtpSender} from './mail.mjs';
import {wishServer} from './http.mjs';
import {publicOrigin} from '../../src/data/site.mjs';
const env=process.env;
if(env.WISH_DELIVERY!=='enabled'||!env.WISH_DATABASE_URL||!env.WISH_SMTP_USER||!env.WISH_SMTP_PASSWORD)throw Error('Separate Reisewunsch-Konfiguration erforderlich');
if((env.AQUAMARIN_BACKGROUND_TOKEN||'').length<32)throw Error('Missing local background marker');
const port=Number(env.WISH_PORT);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Eigenen lokalen Port festlegen');
const db=new pg.Pool({connectionString:env.WISH_DATABASE_URL,max:3,connectionTimeoutMillis:3000,statement_timeout:5000});
await db.query('SELECT 1 FROM aq_wish_delivery LIMIT 0');
const store=new PostgresStore(db),clock=()=>new Date();
async function lookup(id,j){
 const query=new URLSearchParams({arrival:j.arrival,departure:j.departure,guests:String(j.guests)});
 const response=await fetch('http://127.0.0.1:8787/availability?'+query,{
  headers:{'X-Aquamarin-Background':env.AQUAMARIN_BACKGROUND_TOKEN},redirect:'error',signal:AbortSignal.timeout(12000)
 });
 if(!response.ok)throw Error('Lesedienst nicht erreichbar');
 const data=await response.json();
 if(data.travel?.arrival!==j.arrival||data.travel?.departure!==j.departure||data.travel?.guests!==j.guests)throw Error('Abweichender Reisezeitraum');
 const matches=data.apartments.filter(a=>a.id===id);
 if(matches.length!==1)throw Error('Apartment nicht zuordenbar');
 return matches[0];
}
const alerts=wishes({store,clock,lookup,externalMail:true,bookingUrl:id=>new URL('/apartments/'+id+'/',publicOrigin)});
const send=smtpSender(env);let running=false,lastCheck=0;
async function tick(){
 if(running)return;running=true;
 try{if(Date.now()-lastCheck>=600000){await alerts.check();lastCheck=Date.now();}
  await dispatch({store,lookup,clock,send,origin:publicOrigin});}
 catch{console.error('Reisewunsch-Verarbeitung vorübergehend unterbrochen.');}
 finally{running=false;}
}
const timer=setInterval(tick,60000);
const server=wishServer(alerts,publicOrigin);
server.listen(port,'127.0.0.1');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{clearInterval(timer);server.close(()=>db.end());});
