import {publicOrigin,previewOrigin} from '../src/data/site.mjs';
import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {createCalendarReader} from './calendar.mjs';
import {handleAvailability} from './availability.mjs';
import {providerBudget} from './provider-budget.mjs';

// Each route has a bounded rolling ingress window even for hits and invalid queries.
// Public client fairness by address belongs at the trusted reverse proxy. No IP
// or forwarded header is used as a quota key here.
const ingressWindow = (limit) => {
  const starts=[];
  return () => {
    const now=performance.now();
    while(starts.length && starts[0]<=now-60000) starts.shift();
    if(starts.length>=limit) return Math.max(1,Math.ceil((starts[0]+60000-now)/1000));
    starts.push(now);
    return 0;
  };
};
function isBackground(req,env){
  const supplied=req.headers['x-aquamarin-background'];
  const token=env.AQUAMARIN_BACKGROUND_TOKEN;
  if(!supplied || req.headers.origin || typeof token!=='string' || token.length<32 ||
     !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return false;
  const a=Buffer.from(supplied),b=Buffer.from(token);
  return a.length===b.length && timingSafeEqual(a,b);
}

export function createAvailabilityServer(env, handler=handleAvailability, metrics=null, fetchImpl=fetch) {
  const counters={calendar:0,search:0,background:0,searchJoins:0,ingressBusy:0,providerBusy:0,failed:0};
  const calendar=createCalendarReader(env,fetchImpl);
  const pending=new Map();
  const ingress={calendar:ingressWindow(240),search:ingressWindow(60),background:ingressWindow(30)};
  const server=createServer({requestTimeout:15000,headersTimeout:10000,maxHeaderSize:8192},async(req,res)=>{
    const finish=(status,body,extra={})=>{
      if(res.destroyed)return;
      if(status>=500)counters.failed++;
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra});
      res.end(JSON.stringify(body));
    };
    if(metrics && req.url==='/site-count')return metrics.collect(req,res);
    if(req.method!=='GET') return finish(405,{error:'method_not_allowed'},{Allow:'GET'});
    if(!req.url?.startsWith('/') || req.url.startsWith('//') || req.url.length>512) return finish(400,{error:'invalid_request'});
    let url;
    try{url=new URL(req.url,'http://localhost');}catch{return finish(400,{error:'invalid_request'});}
    if(url.origin!=='http://localhost'||!['/calendar','/availability'].includes(url.pathname)) return finish(404,{error:'not_found'});
    const origin=req.headers.origin;
    // Forward exactly one of the configured origins to the single-origin handler.
    if(origin && origin!==previewOrigin && origin!==publicOrigin && origin!==metrics?.origin) return finish(403,{error:'forbidden'});
    const cors=origin?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{};
    const background=req.headers['x-aquamarin-background']!==undefined;
    if(background && (url.pathname!=='/availability'||!isBackground(req,env)))return finish(403,{error:'forbidden'});
    const lane=url.pathname==='/calendar'?'calendar':background?'background':'search';
    counters[lane]++;
    const retry=ingress[lane]();
    if(retry){
      counters.ingressBusy++;
      return finish(429,{error:'busy'},{...cors,'Retry-After':String(retry)});
    }
    try {
      if(lane==='calendar'){
        const [status,data,retryAfter]=await calendar(url.searchParams);
        if(status===429)counters.providerBusy++;
        if(status!==200)return finish(status,data,retryAfter?{...cors,'Retry-After':String(retryAfter)}:cors);
        const servedAt=new Date().toISOString();
        if(servedAt<data.updatedAt||servedAt>=data.expiresAt)return finish(503,{error:'calendar_stale'},cors);
        return finish(200,{...data,servedAt},cors);
      }
      const response=await handler(new Request(url,{headers:origin?{Origin:origin}:{}}),
        env,fetchImpl,origin||undefined,{lane,pending,counters});
      if(metrics && origin===metrics.origin && response.ok){
        void response.clone().json().then(({travel,apartments})=>
          metrics.stats.search(travel.arrival,apartments)).catch(()=>{});
      }
      if(response.status===429)counters.providerBusy++;
      if(response.status>=500)counters.failed++;
      const body=await response.text();
      if(res.destroyed)return;
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(body);
    }catch{finish(502,{error:'provider_unavailable'},cors);}
  });
  // Internal counters only. No public metrics endpoint, dates, keys or travel histories.
  server.performanceSnapshot=()=>({...counters,...calendar.snapshot(),provider:providerBudget(env).snapshot()});
  return server;
}
