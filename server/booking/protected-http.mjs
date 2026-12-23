import {bankRoutes,isBankPath} from './bank-http.mjs';
import {protectedApartment as unit} from '../../src/data/booking-policy.mjs';
import {statistics} from '../statistics/service.mjs';
import {wishes} from '../wishes/service.mjs';
import {confirmationHtml,confirmationPdf,startPage} from './confirmation.mjs';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {requireThat} from './domain.mjs';
import {manage} from './management.mjs';
import {readTravel} from '../../src/lib/travel-search.mjs';
import {bookingWindow} from '../../src/lib/booking-window.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const cookie=(req,name)=>req.headers.cookie?.split('; ').find(s=>s.startsWith(name+'='))?.slice(name.length+1)||'';
const ttl=8*3600;
const staticRoot=new URL('../../dist/',import.meta.url);
const prefix='/borck-webseite-neu/';
const types={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.jpeg':'image/jpeg','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.avif':'image/avif'};

function previewLinks(html){
 return html.replaceAll(/href="\/borck-webseite-neu\/(agb|impressum|datenschutz)\/"/g,'href="/pilot/direct/$1"')
   .replaceAll(/href="(\/borck-webseite-neu\/(?!_astro|fonts|images)[^"]*)"/g,'href="https://irisborck.github.io$1"');
}

export function protectedRoutes(service,config){
 const env=service.env||{},admins=new Map();
 const bank=service.bank&&bankRoutes(service.bank);
 const stats=service.store && service.provider.mode==='simulation' ? statistics(service.store.db,'test',service.clock):null;
 const alerts=service.store && service.provider.mode==='simulation' ? wishes({
  store:service.store,clock:service.clock,lookup:(id,journey)=>{
   requireThat(id===unit.id,'invalid_apartment');
   return service.provider.availability({...journey,apartment:id},'background');
  },bookingUrl:()=>new URL('/pilot/direct/',config.origin)
 }):null;
 function role(req,path){
  if(bank&&!isBankPath(path))return false;
  const admin=path.startsWith('/pilot/manage/');
  const direct=path.startsWith('/pilot/direct/')||path.startsWith(prefix);
  if(!admin&&!direct)return null;
  const user=env[admin?'BOOKING_ADMIN_USER':'BOOKING_DIRECT_USER'];
  const password=env[admin?'BOOKING_ADMIN_PASSWORD':'BOOKING_DIRECT_PASSWORD'];
  if(!user||password?.length<24||!password||password===config.password||
    password===env[admin?'BOOKING_DIRECT_PASSWORD':'BOOKING_ADMIN_PASSWORD'])return false;
  const actual=hash(req.headers.authorization||''),expected=hash('Basic '+Buffer.from(user+':'+password).toString('base64'));
  return timingSafeEqual(Buffer.from(actual),Buffer.from(expected))?(admin?'admin':'direct'):false;
 }
 async function handle({req,res,url,send,readBody,role}){
  const store=service.store,path=url.pathname,secure=config.origin.startsWith('https:')?'; Secure':'';
  function issue(name,prefix,maxAge=ttl){
   const token=randomBytes(32).toString('hex');
   res.setHeader('Set-Cookie',name+'='+token+'; Path='+prefix+'; HttpOnly; SameSite=Strict; Max-Age='+maxAge+secure);
   return hash(token);
  }
  if(bank){
   requireThat(role==='admin','authentication_required',403);
   return bank({req,url,send,readBody,key:hash(cookie(req,'aq_bank')),issue});
  }
  if(role==='admin'){
   requireThat(!isBankPath(path),'bank_disabled',503);
   const base='/pilot/manage/',key=hash(cookie(req,'aq_admin'));
   if(path===base&&req.method==='GET'){
    for(const [k,end] of admins)if(end<Date.now())admins.delete(k);
    if(!(admins.get(key)>Date.now()))admins.set(issue('aq_admin',base),Date.now()+ttl*1000);
    return send(200,await readFile(new URL('ui/manage.html',import.meta.url)),'text/html; charset=utf-8',{'Referrer-Policy':'same-origin'});
   }
   requireThat(admins.get(key)>Date.now(),'session_required',403);
   if(req.method==='GET'&&['app.js','avs.js','statistics.js','style.css','manage.css','manrope.woff2','source-sans-3.woff2'].includes(path.slice(base.length))){
    const file=path.slice(base.length);
    if(file.endsWith('.woff2'))return send(200,await readFile(new URL('fonts/'+file,staticRoot)),'font/woff2');
    if(['avs.js','statistics.js','manage.css'].includes(file))return send(200,await readFile(new URL('ui/'+file,import.meta.url)),file.endsWith('.css')?'text/css':'text/javascript');
    const css=path.endsWith('.css');return send(200,await readFile(new URL(css?'ui/style.css':'ui/manage.js',import.meta.url)),css?'text/css':'text/javascript');
   }
   const action=path.slice(base.length),data=await readBody();
   if(action==='statistics' && stats)return send(200,await stats.report(data));
   if(action==='wishes' && alerts)return send(200,await alerts.overview());
   const result=await manage(store,action,data);
   if(action==='detail')result.allowTestXml=service.provider.mode==='simulation';
   return send(200,result);
  }
  if(path.startsWith(prefix)){
   const asset=decodeURIComponent(path.slice(prefix.length)),type=types[extname(asset)];
   requireThat(req.method==='GET'&&type&&/^(?:_astro|fonts|images)\/[\p{L}\p{N}_. /-]+$/u.test(asset)&&!asset.includes('..'),'not_found',404);
   return send(200,await readFile(new URL(asset.split('/').map(encodeURIComponent).join('/'),staticRoot)),type);
  }
  const base='/pilot/direct/',key=hash(cookie(req,'aq_guest'));
  const session=(await store.db.query('SELECT 1 FROM aq_guest_sessions WHERE token_hash=$1 AND expires_at>now()',[key])).rows.length;
  if(req.method==='GET'&&path===base){
   requireThat(service.provider.mode==='simulation','direct_live_write_disabled',403);
   if(!session)await store.db.query("INSERT INTO aq_guest_sessions VALUES($1,now()+interval '8 hours')",[issue('aq_guest',base)]);
   const html=(await readFile(new URL('apartments/'+unit.id+'/index.html',staticRoot),'utf8'))
    .replace(/data-saphir-booking data-endpoint(?:="[^"]*")?/,'data-saphir-booking data-endpoint="'+base+'availability"')
    .replace(/<!--saphir-provider-start-->[\s\S]*?<!--saphir-provider-end-->/, '<a class="button" href="#formularvorschau" data-direct-link>Zur Buchung</a>')
    .replace('data-booking-preview ', (service.provider.realOffers?'data-real-offers ':'')+'data-server-simulation data-booking-preview ')
    .replace(/data-rate-calendar[^>]*?data-endpoint(?:="[^"]*")?/g,match=>match.replace(/data-endpoint(?:="[^"]*")?/,service.provider.realOffers?'data-private-calendar data-endpoint="'+base+'calendar"':'data-endpoint=""'))
    .replace(/connect-src [^;"]+/,"connect-src 'self'");
   requireThat(html.includes('data-direct-link') && !html.includes('data-booking-frame') && !html.includes('data-booking-window'),'simulation_build_required',503);
   const policy="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'";
   await stats?.page('/apartments/'+unit.id+'/',req.headers.referer,config.origin);
   return send(200,previewLinks(html),'text/html; charset=utf-8',{'Content-Security-Policy':policy,'Referrer-Policy':'same-origin'});
  }
  if(req.method==='GET' && ['agb','datenschutz','impressum'].includes(path.slice(base.length))){
   const html=await readFile(new URL(path.slice(base.length)+'/index.html',staticRoot),'utf8');
   await stats?.page('/'+path.slice(base.length)+'/',req.headers.referer,config.origin);
   return send(200,previewLinks(html),'text/html; charset=utf-8');
  }
  requireThat(session,'session_required',403);
  if(req.method==='GET'){
   if(path===base+'confirmed.css')return send(200,await readFile(new URL('ui/confirmed.css',import.meta.url)),'text/css');
   if(path===base+'start')return send(200,await startPage(),'text/html; charset=utf-8');
   const ref=/^\/pilot\/direct\/confirmed\/B-([1-9]\d{0,17})(\.pdf|-druck\.pdf)?$/.exec(path);
   if(ref){
    const row=(await store.db.query("SELECT b.booking_no,b.guest->>'firstName' AS first_name,b.guest->>'lastName' AS last_name,b.guest->>'payment' AS payment,q.document AS quote FROM aq_bookings b JOIN aq_quotes q ON q.id=b.quote_id WHERE b.booking_no=$1 AND b.state='confirmed' AND q.owner_hash=$2",[ref[1],key])).rows[0];
    requireThat(row,'booking_not_found',404);
    if(ref[2])return send(200,await confirmationPdf(row,ref[2]==='-druck.pdf'),'application/pdf',{'Content-Disposition':'attachment; filename="Buchungsbestaetigung-B-'+row.booking_no+ref[2]+'"'});
    return send(200,await confirmationHtml(row),'text/html; charset=utf-8');
   }
  }
  
  if(req.method==='GET'&&path===base+'calendar'&&service.provider.realOffers){
   const [status,data]=await service.provider.calendar(url.searchParams);
   return send(status,data);
  }
  if(req.method==='GET'&&path===base+'availability'){
   const travel=readTravel(url.searchParams,bookingWindow(service.clock()).today);
   requireThat(travel&&travel.guests<=unit.guests,'invalid_party');
   const offer=await service.provider.availability({...travel,apartment:unit.id});
   await stats?.availability(unit.id,travel.arrival,offer.status);
   return send(200,{travel,apartments:[{id:unit.id,...offer}]});
  }
  const data=await readBody();
  if(path===base+'form-open' && stats){await stats.form(unit.id);return send(200,{ok:true});}
  if(path.startsWith(base+'wishes/') && alerts){
   const action=path.slice((base+'wishes/').length);
   if(action==='inbox')return send(200,await alerts.inbox(key));
   if(action==='request'){requireThat(data?.apartment===unit.id,'invalid_apartment');await alerts.request(data,key);}
   else await alerts.act(action,data?.token);
   return send(200,{ok:true});
  }
  if(path===base+'quotes'){requireThat(data?.apartment===unit.id,'invalid_apartment');return send(200,await service.offer(data,key));}
  requireThat(typeof data?.quoteId==='string'&&/^[a-f0-9-]{36}$/i.test(data.quoteId),'invalid_id');
  const owns=(await store.db.query('SELECT 1 FROM aq_quotes WHERE id=$1 AND owner_hash=$2',[data.quoteId,key])).rows.length;
  requireThat(owns,'quote_not_found',404);
  if(path===base+'bookings')return send(200,await service.submit(data));
  requireThat(path===base+'status','not_found',404);
  const attempt=await store.byKey(data.key);
  requireThat(attempt&&attempt.quote.id===data.quoteId,'booking_not_found',404);
  return send(200,await service.reconcile(attempt.id));
 }
 return {role,handle,alerts};
}
