// Read-only API handler. Requires a secret-capable server runtime.
// No booking/create/update API is present. Never imported by client code.
import {createHash, createHmac, randomUUID} from 'node:crypto';
import {providerBudget} from './provider-budget.mjs';
import {readTravel} from '../src/lib/travel-search.mjs';
import {stayNights} from '../src/lib/apartment-quotes.mjs';
import {searchApartments} from '../src/data/apartment-search.mjs';
const upstream='https://login.smoobu.com/booking/checkApartmentAvailability';
const object = x => x && typeof x==='object' && !Array.isArray(x);
const providerMap = x => object(x) ? x : (Array.isArray(x) && x.length===0 ? {} : null);
function eurPrice(price) {
  const values = [price?.currency,price?.currencyCode];
  if (Array.isArray(price?.priceElements)) {
    for (const element of price.priceElements) values.push(element?.currencyCode);
  }
  const supplied = values.filter(v=>v!=null);
  return supplied.length>0 && supplied.every(v=>v==='EUR' || v==='€');
}
export function normalizeAvailability(raw, travel, priceUnit) {
  const prices=providerMap(raw?.prices);
  const errorMessages=providerMap(raw?.errorMessages);
  if (!object(raw) || !Array.isArray(raw.availableApartments) || !raw.availableApartments.every(Number.isSafeInteger) || !prices || !errorMessages) throw Error('Invalid provider response');
  const available=new Set(raw.availableApartments);
  return searchApartments.map(a=>{
    const item={id:a.id,status:'unknown'};
    if (travel.guests>a.guests) return {...item,status:'capacity'};
    const error=errorMessages[a.providerId];
    if (error) {
      // Do not turn restrictions on arrival/lead time/buffer into booked dates.
      // A minimum-stay rule describes why booking is rejected, not whether
      // the dates are free. Preserve it even without an availableApartments entry.
      if (error.errorCode===401 && Number.isSafeInteger(error.minimumLengthOfStay) && error.minimumLengthOfStay>stayNights(travel)) return {...item,status:'minimum_stay',minimumNights:error.minimumLengthOfStay};
      return {...item,status:'restriction'};
    }
    if (!available.has(a.providerId)) return {...item,status:'unavailable'};
    const price=prices[a.providerId];
    // Iris confirmed: provider accommodation prices EXCLUDE the short-stay fee.
    if (!['major','minor'].includes(priceUnit) || !price || !eurPrice(price) || typeof price.price!=='number' || !Number.isFinite(price.price) || price.price<0) return {...item,status:'price_unknown'};
    const amount=price.price*(priceUnit==='major'?100:1);
    const cents=Math.round(amount);
    if (!Number.isSafeInteger(cents) || Math.abs(amount-cents)>0.00001) return {...item,status:'price_unknown'};
    return {...item,status:'available',baseCents:cents,currency:'EUR'};
  });
}
export function signedHeaders(body,key,secret,method='POST',url=new URL(upstream)) {
  const timestamp=new Date().toISOString();
  const nonce=randomUUID();
  const digest=createHash('sha256').update(body).digest('hex');
  const canonical=[method,url.pathname,url.search.slice(1),timestamp,nonce,digest,key].join('\n');
  return {'Content-Type':'application/json','X-API-Key':key,'X-Timestamp':timestamp,'X-Nonce':nonce,'X-Signature':createHmac('sha256',secret).update(canonical).digest('base64')};
}
// The method and destination are fixed by the read operation, never by HTTP input.
// Sign when capacity is actually assigned, not while the request is queued.
export function readProviderJson(env, fetchImpl, lane, endpoint, body) {
  const url = new URL(endpoint);
  const post = body !== undefined;
  if (post ? url.href!==upstream || !['search','background'].includes(lane) :
      lane!=='calendar' || url.origin!=='https://login.smoobu.com' ||
      !/^\/api\/(rates|apartments\/[1-9]\d*)$/.test(url.pathname)) throw Error('Unsupported read');
  const budget=providerBudget(env);
  return budget.run(lane,async signal=>{
    const method=post?'POST':'GET';
    const headers=signedHeaders(body??'',env.SMOOBU_API_KEY,env.SMOOBU_API_SECRET,method,url);
    const response=await fetchImpl(endpoint,{method,headers,...(post?{body}:{}),redirect:'error',cache:'no-store',signal});
    const retryAfter=budget.observe(response);
    if(!response.ok || Number(response.headers?.get?.('Age')??0)!==0){
      await response.body?.cancel().catch(()=>{});
      if(response.status===429) throw Object.assign(Error('Provider busy'),{code:'provider_busy',retryAfter});
      throw Error('Provider unavailable');
    }
    const result=await response.json();
    signal.throwIfAborted();
    return result;
  });
}

// Share only pending public reads within this server instance. Each visitor keeps their
// own input validation, CORS response and accounting. Never cache a finished offer.
export async function handleAvailability(request,env,fetchImpl=fetch,allowed='https://irisborck.github.io',
    {lane='search',pending=new Map(),counters}={}) {
  const origin=request.headers.get('Origin');

  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'};
  if (origin && origin!==allowed) return new Response(null,{status:403,headers});
  if (origin===allowed) headers['Access-Control-Allow-Origin']=allowed;
  const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(request.method!=='GET') return reply({error:'method_not_allowed'},405);
  const url=new URL(request.url);
  if(url.pathname!=='/availability') return reply({error:'not_found'},404);
  if([...url.searchParams.keys()].some(k=>!['arrival','departure','guests'].includes(k)) || ['arrival','departure','guests'].some(k=>url.searchParams.getAll(k).length!==1)) return reply({error:'invalid_request'},400);
  const travel=readTravel(url.searchParams);
  if(!travel || stayNights(travel)>366) return reply({error:'invalid_request'},400);
  if(!env.SMOOBU_API_KEY || !env.SMOOBU_API_SECRET || !/^\d+$/.test(env.SMOOBU_CUSTOMER_ID||'')) return reply({error:'not_configured'},503);
  try {
    const customerId=Number(env.SMOOBU_CUSTOMER_ID);
    if(!Number.isSafeInteger(customerId)||customerId<=0) return reply({error:'not_configured'},503);
    const priceUnit=env.SMOOBU_PRICE_UNIT;
    if (!['major','minor'].includes(priceUnit)) return reply({error:'not_configured'},503);
    const body=JSON.stringify({arrivalDate:travel.arrival,departureDate:travel.departure,guests:travel.guests,apartments:searchApartments.map(a=>a.providerId),customerId});
    const key=lane+'/'+priceUnit+'/'+body;
    if(!pending.has(key)){
      const flight=readProviderJson(env,fetchImpl,lane,upstream,body)
        .then(raw=>normalizeAvailability(raw,travel,priceUnit))
        .finally(()=>pending.delete(key));
      pending.set(key,flight);
    }else if(counters)counters.searchJoins++;
    const apartments=await pending.get(key);
    return reply({travel,apartments});
  } catch(error) {
    if(error?.code==='provider_busy'){
      return new Response(JSON.stringify({error:'busy'}),{status:429,
        headers:{...headers,'Retry-After':String(error.retryAfter??1)}});
    }
    return reply({error:'provider_unavailable'},502);
  }
}
