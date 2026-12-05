import {createServer} from 'node:http';
import {BookingError} from '../booking/domain.mjs';
const actionPage='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Reisewunsch · Haus Aquamarin</title><main><h1>Dein Reisewunsch</h1><p role="status">Bitte öffne deinen persönlichen Link aus der E-Mail.</p><button hidden></button></main><script src="/reisewunsch/aktion.js"></script></html>';
const actionScript=`
const match=/^#(confirm|cancel)=([a-f0-9]{64})$/.exec(location.hash);
history.replaceState(null,'',location.pathname);
if(match){
 const button=document.querySelector('button'),status=document.querySelector('[role=status]');
 status.textContent='Haus Aquamarin · Verfügbarkeitsbenachrichtigung';
 button.hidden=false;button.textContent=match[1]==='confirm'?'E-Mail-Adresse bestätigen':'Reisewunsch abmelden';
 button.onclick=async()=>{
  button.disabled=true;
  try{
   const r=await fetch('/reisewunsch/'+match[1],{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:match[2]})});
   if(!r.ok)throw Error();
   status.textContent=match[1]==='confirm'?'Dein Reisewunsch ist bestätigt. Den Abmeldelink findest du in deiner E-Mail.':'Dein Reisewunsch wurde gelöscht.';button.hidden=true;
  }catch{status.textContent='Der Link ist abgelaufen oder der Dienst ist gerade nicht erreichbar.';button.disabled=false;}
 };
}`;
export function wishServer(alerts,origin){
 let window=0,requests=0;
 return createServer({requestTimeout:12000,headersTimeout:12000},async(req,res)=>{
  const reply=(status,type,body)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'origin','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});res.end(body);};
  if(req.method==='GET'&&req.url==='/reisewunsch/aktion')return reply(200,'text/html;charset=utf-8',actionPage);
  if(req.method==='GET'&&req.url==='/reisewunsch/aktion.js')return reply(200,'text/javascript;charset=utf-8',actionScript);
  const action={'/reisewunsch/request':'request','/reisewunsch/confirm':'confirm','/reisewunsch/cancel':'cancel'}[req.url];
  if(!['request','confirm','cancel'].includes(action))return reply(404,'text/plain','');
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,'text/plain','');
  const minute=Math.floor(Date.now()/60000);
  if(window!==minute){window=minute;requests=0;}
  if(++requests>40)return reply(429,'text/plain','');
  try{
   let bytes=0;const chunks=[];
   for await(const part of req){bytes+=part.length;if(bytes>2048)return reply(413,'text/plain','');chunks.push(part);}
   let data;try{data=JSON.parse(Buffer.concat(chunks));}catch{return reply(400,'text/plain','');}
   if(action==='request')await alerts.request(data,'external');
   else await alerts.act(action,data?.token);
   reply(200,'application/json','{"ok":true}');
  }catch(error){reply(error instanceof BookingError?error.status:503,'text/plain','');}
 });
}
