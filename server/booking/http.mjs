import {protectedRoutes} from './protected-http.mjs';
import {bookingDeadline} from '../../src/lib/booking-window.mjs';
import {bookingPolicy} from '../../src/data/booking-policy.mjs';
import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {BookingError,SCOPE} from './domain.mjs';
const assets=new Map([['/pilot/',['index.html','text/html; charset=utf-8']],['/pilot/app.js',['app.js','text/javascript; charset=utf-8']],['/pilot/style.css',['style.css','text/css; charset=utf-8']]]);
export async function createBookingServer({service,config}){
 const files=new Map(await Promise.all([...assets].map(async([path,[name,type]])=>[path,{body:await readFile(new URL('ui/'+name,import.meta.url)),type}])));
 const expected=createHash('sha256').update('Basic '+Buffer.from(config.user+':'+config.password).toString('base64')).digest();
 const routes=protectedRoutes(service,config);
 let assetReads=0;
 let active=0,count=0,start=Date.now(),authFailures=0;
 const server=createServer({requestTimeout:20000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"};
  const send=(status,data,type='application/json; charset=utf-8',extra={})=>{res.writeHead(status,{...headers,'Content-Type':type,...extra});res.end(type.startsWith('application/json')?JSON.stringify(data):data);};
  if(Date.now()-start>60000){start=Date.now();count=0;authFailures=0;}
  if(authFailures>=20)return send(429,{error:'busy'});
  const supplied=createHash('sha256').update(req.headers.authorization||'').digest();
  const role=routes.role(req,(req.url||'').split('?')[0]);
  if(role===false||(role===null&&!timingSafeEqual(expected,supplied))){authFailures++;return send(401,{error:'authentication_required'},undefined,{'WWW-Authenticate':'Basic realm="Aquamarin Buchungstest", charset="UTF-8"'});}
  const staticAsset=role==='direct'&&req.method==='GET'&&req.url.startsWith('/borck-webseite-neu/');
  if(staticAsset?assetReads>=64:(active>=4||count>=100))return send(429,{error:'busy'});
  if(staticAsset)assetReads++;else{count++;active++;}
  try{
   if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.length>200)throw new BookingError('invalid_path');
   const url=new URL(req.url,config.origin);
   async function readBody(){
   if(req.method!=='POST')throw new BookingError('method_not_allowed',405);
   if(req.headers.origin!==config.origin)throw new BookingError('request_origin',403);
   if(req.headers['content-type']!=='application/json')throw new BookingError('request_content_type',403);
   if(req.headers['x-aquamarin-request']!=='booking')throw new BookingError('request_marker',403);
   let bytes=0;const chunks=[];
   for await(const chunk of req){bytes+=chunk.length;if(bytes>(role?65536:8192))throw new BookingError('body_too_large',413);chunks.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new BookingError('invalid_json');}
   return body;
   }
   if(role)return await routes.handle({req,res,url,send,role,readBody});
   if(url.search)throw new BookingError('query_not_allowed');
   if(req.method==='GET'&&files.has(url.pathname)){const f=files.get(url.pathname);return send(200,f.body,f.type);}
   if(req.method==='GET'&&url.pathname==='/pilot/config')return send(200,{scope:SCOPE,serverTime:service.clock().getTime(),deadline:bookingDeadline(SCOPE.arrival),cutoffHour:bookingPolicy.cutoffHour,mode:service.provider.mode,liveWriteEnabled:service.provider.mode==='live'&&service.env.BOOKING_ENABLE_LIVE_WRITE==='SAPHIR-09-14-NOV-2026'});
   if(req.method==='GET'&&/^\/pilot\/(?:attempts|bookings)\/[0-9a-f-]{36}$/.test(url.pathname)){
    const id=url.pathname.split('/').at(-1);
    const booking=url.pathname.includes('/attempts/')?await service.store.byKey(id):await service.store.get(id);
    if(booking?.quote.selection.apartment)throw new BookingError('booking_not_found',404);
    return send(200,service.public(booking));
   }
   const body=await readBody();
   if(body?.apartment)throw new BookingError('direct_session_required',403);
   if(body?.quoteId&&service.store&&(await service.store.quote(body.quoteId))?.selection.apartment)throw new BookingError('direct_session_required',403);
   if(url.pathname==='/pilot/quotes')return send(200,await service.offer(body));
   if(url.pathname==='/pilot/bookings')return send(200,await service.submit(body));
   if(/^\/pilot\/bookings\/[0-9a-f-]{36}\/reconcile$/.test(url.pathname)){const id=url.pathname.split('/')[3];if((await service.store.get(id))?.quote.selection.apartment)throw new BookingError('booking_not_found',404);return send(200,await service.reconcile(id));}
   throw new BookingError('not_found',404);
  }catch(e){send(e instanceof BookingError?e.status:503,{error:e instanceof BookingError?e.code:'temporarily_unavailable'});}
  finally{if(staticAsset)assetReads--;else active--;}
 });
 if(routes.alerts){
  let running=false;
  const timer=setInterval(async()=>{
   if(running)return;
   running=true;
   try{await routes.alerts.check();}catch{console.error('Reisewunschprüfung vorübergehend unterbrochen.');}
   finally{running=false;}
  },10*60000);
  timer.unref();server.once('close',()=>clearInterval(timer));
 }
 return server;
}
