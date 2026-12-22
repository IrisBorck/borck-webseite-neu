import {createHash,createHmac,randomUUID} from 'node:crypto';
import {providerBudget} from '../provider-budget.mjs';
import {normalizeAvailability} from '../availability.mjs';
import {assignedUnit,SCOPE,BookingError,requireThat,reservationPayload,reservationMarker,positiveId} from './domain.mjs';
import {validDate} from '../../src/lib/travel-search.mjs';
import {websiteChannelId} from './config.mjs';
const base='https://login.smoobu.com';

function lookupPage(data,page,previous){
 const {bookings,page_count:pages,page_size:size,total_items:total}=data??{};
 requireThat(Array.isArray(bookings)&&data.page===page&&
  Number.isSafeInteger(size)&&size>0&&size<=100&&bookings.length<=size&&Number.isSafeInteger(total)&&total>=0&&
  Number.isSafeInteger(pages)&&pages>=0&&pages<=100,'invalid_lookup_response',502);
 // Even a truncated page can prove a conflict. It can never prove uniqueness.
 const complete=(pages===Math.ceil(total/size)||(total===0&&pages===1))&&
  (!previous||(previous.size===size&&previous.total===total&&previous.pages===pages))&&
  bookings.length===Math.min(size,total-(page-1)*size);
 return {pages,size,total,complete};
}

// Only a complete, exact reference counts as evidence, never the operator's hint.
// A cancellation with the same reference is still relevant to the investigation.
export function markedStay(row,booking){
 const {selection}=booking.quote;
 const marker=reservationMarker(booking);
 return positiveId(row?.id)&&positiveId(row.apartment?.id)&&
  Number(row.apartment.id)===assignedUnit(selection).providerId&&
  row.arrival===selection.arrival&&row.departure===selection.departure&&
  typeof row.notice==='string'&&row.notice.split('\n',1)[0]===marker&&
  !/Aquamarin booking |AQUAMARIN-TEST-/i.test(row.notice.slice(marker.length));
}

export class SmoobuProvider {
 constructor(env,fetchImpl=fetch){this.env=env;this.fetch=fetchImpl;this.mode='live';}
 get reservationChannelId(){return websiteChannelId(this.env);}
 headers(method,url,body){
  const stamp=new Date().toISOString(),nonce=randomUUID();
  const encode=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());
  const query=[...url.searchParams].sort(([a,av],[b,bv])=>a.localeCompare(b)||av.localeCompare(bv)).map(([k,v])=>`${encode(k)}=${encode(v)}`).join('&');
  const key=this.env.SMOOBU_API_KEY;
  const canonical=[method,url.pathname,query,stamp,nonce,createHash('sha256').update(body).digest('hex'),key].join('\n');
  return {'Content-Type':'application/json','X-API-Key':key,'X-Timestamp':stamp,'X-Nonce':nonce,'X-Signature':createHmac('sha256',this.env.SMOOBU_API_SECRET).update(canonical).digest('base64')};
 }
 async call(method,path,payload,lane='search'){
  requireThat((method==='POST' && path==='/booking/checkApartmentAvailability') ||
   (method==='GET' && /^\/api\/reservations(?:\/\d+|\?)/.test(path)),'invalid_provider_target',403);
  const url=new URL(path,base);requireThat(url.origin===base,'invalid_provider_target',500);
  const body=payload===undefined?'':JSON.stringify(payload);
  const budget=providerBudget(this.env);
  return budget.run(method==='GET'?'booking':lane,async signal=>{
   const headers=this.headers(method,url,body);
   let response;
   try{response=await this.fetch(url,{method,headers,...(body?{body}:{}),redirect:'error',cache:'no-store',signal});}
   catch{throw new BookingError('provider_unavailable',502);}
   budget.observe(response);
   if(!response.ok||Number(response.headers?.get?.('Age')??0)!==0){
    try{await response.body?.cancel();}catch{}
    const e=new BookingError('provider_error',502);e.upstreamStatus=response.status;throw e;
   }
   try{return await response.json();}
   catch{throw new BookingError('invalid_provider_response',502);}
  });
 }
 async availability(selection=SCOPE,lane='search'){
  const {arrival,departure,guests=2}=selection;
  const apt=assignedUnit(selection);
  requireThat(Number.isSafeInteger(guests)&&guests>=1&&guests<=apt.guests,'invalid_party');
  const customerId=Number(this.env.SMOOBU_CUSTOMER_ID);requireThat(Number.isSafeInteger(customerId)&&customerId>0,'provider_configuration',503);
  const raw=await this.call('POST','/booking/checkApartmentAvailability',{arrivalDate:arrival,departureDate:departure,guests,apartments:[apt.providerId],customerId,...(selection.discountCode?{discountCode:selection.discountCode}:{})},lane);
  // A foreign positive result must never count as proof of a blocked calendar.
  requireThat(Array.isArray(raw?.availableApartments)&&raw.availableApartments.length<=1&&
   raw.availableApartments.every(id=>id===apt.providerId)&&
   [raw.prices,raw.errorMessages].every(map=>Object.keys(map??{}).every(key=>key===apt.apartmentId)),
   'wrong_offer_apartment',502);
  const item=normalizeAvailability(raw,{arrival,departure,guests},this.env.SMOOBU_PRICE_UNIT).find(x=>x.id===apt.id);
  if(item.status==='available'&&selection.apartment){
   const elements=raw.prices[apt.providerId].priceElements;
   if(selection.discountCode){
    requireThat(Array.isArray(elements),'discount_unverified',409);
    const coupons=elements.filter(e=>e?.type==='coupon');
    requireThat(coupons.length>0,'discount_not_applicable',409);
    requireThat(coupons.length===1,'discount_unverified',409);
    const amount=coupons[0].amount*(this.env.SMOOBU_PRICE_UNIT==='major'?100:1);
    requireThat(typeof coupons[0].amount==='number'&&coupons[0].currencyCode==='EUR'&&Number.isSafeInteger(Math.round(amount))&&Math.abs(amount-Math.round(amount))<0.00001&&amount<0,'discount_unverified',409);
    item.discountCents=-Math.round(amount);
   }
   if(Array.isArray(elements))item.priceElements=elements;
  }
  return item;
 }
 async create(booking){
  // Keep the historical diagnostics, but permanently retire the November dispatch.
  requireThat(this.env.BOOKING_ENABLE_LIVE_WRITE==='SAPHIR-09-14-NOV-2026','live_write_disabled',403);
  requireThat(!booking.quote?.selection?.apartment,'direct_live_write_disabled',403);
  websiteChannelId(this.env);
  throw new BookingError('historical_pilot_closed',403);
 }
 async read(id){requireThat(Number.isSafeInteger(id)&&id>0,'invalid_reservation',502);return this.call('GET',`/api/reservations/${id}?includePriceElements=true`);}
 async find(booking,hint=undefined){
  requireThat(hint===undefined||Number.isSafeInteger(hint)&&hint>0,'invalid_reservation');
  const {arrival:from,departure:to}=booking.quote.selection;
  const apartmentId=assignedUnit(booking.quote.selection).providerId;
  requireThat(validDate(from)&&validDate(to)&&from<to,'invalid_date');
  const references=[booking.id,booking.pilot_marker].filter(Boolean).map(id=>id.toLowerCase());
  const marked=new Map(),seen=new Set();
  let metadata,hiddenHint,problem,unresolved=false;
  for(let page=1;page<=100;page++){
   const query=new URLSearchParams({apartmentId:String(apartmentId),from,to,showCancellation:'true',pageSize:'100',page:String(page)});
   const data=await this.call('GET','/api/reservations?'+query);
   metadata=lookupPage(data,page,metadata);
   for(const row of data.bookings){
    // A bad row prevents confirmation. Keep checking for stronger evidence
    // on valid pages, independently of the order and of any manual hint.
    if(!positiveId(row?.id)){problem='invalid_lookup_response';continue;}
    const id=Number(row.id);
    if(seen.has(id))problem='lookup_incomplete';
    seen.add(id);
    const note=row.notice??'';
    if(typeof note!=='string'||(note&&!note.trim())){problem='invalid_lookup_response';continue;}
    if(note){
     const lower=note.toLowerCase();
     if(id!==hint&&!references.some(ref=>lower.includes(ref)))continue;
     if(!markedStay(row,booking)){problem='invalid_lookup_response';continue;}
     marked.set(id,row);
     // No later row, outage or exhausted page budget can disprove this pair.
     if(marked.size===2)return [...marked.values()];
     continue;
    }
    if(!positiveId(row.apartment?.id)||!validDate(row.arrival)||!validDate(row.departure)){
     problem='invalid_lookup_response';continue;
    }
    const sameStay=row.arrival===from&&row.departure===to&&Number(row.apartment.id)===apartmentId;
    if(id!==hint){unresolved ||= sameStay;continue;}
    if(!sameStay){problem='invalid_lookup_response';continue;}
    hiddenHint=row;
   }
   requireThat(metadata.complete,'lookup_incomplete',502);
   if(page>=metadata.pages){
    if(problem)throw new BookingError(problem,502);
    const found=[...marked.values()];
    if(hiddenHint)found.push(hiddenHint);
    requireThat(!unresolved||(!found.length&&hint===undefined),'lookup_incomplete',502);
    if(hint!==undefined&&found.length===1)requireThat(Number(found[0].id)===hint,'lookup_incomplete',502);
    return found;
   }
  }
  throw new BookingError('lookup_incomplete',502);
 }
}
// Local simulation only. No URL, credentials or external network calls.
export class SimulationProvider {
 constructor({simulateRubin=false}={}){this.simulateRubin=simulateRubin===true;this.reservationChannelId=700070;this.mode='simulation';this.baseCents=55000;this.records=new Map();this.calls=0;this.fault=null;}
 overlaps(selection){
  const apt=assignedUnit(selection);
  return [...this.records.values()].some(r=>{
   requireThat(Number.isSafeInteger(r.apartment?.id),'invalid_simulation_record',503);
   return r.apartment.id===apt.providerId && r.arrival<selection.departure && r.departure>selection.arrival;
  });
 }
 async availability(selection=SCOPE){if(this.fault==='availability')throw Error('simulated upstream outage');const applied=selection.discountCode==='TEST-10';
  if(selection.discountCode&&!applied)throw new BookingError('discount_not_applicable',409);
  const discount=applied?Math.round(this.baseCents/10):0;
  return {status:this.overlaps(selection)?'unavailable':'available',baseCents:this.baseCents-discount,currency:'EUR',...(applied?{discountCents:discount,priceElements:[{type:'basePrice',amount:this.baseCents/100,currencyCode:'EUR'},{type:'coupon',amount:-discount/100,currencyCode:'EUR'}]}:{})};}
 async create(b){
  this.calls++;const p=reservationPayload(b),id=900000+this.calls;
  if(this.fault==='before_create')throw Error('simulated response loss');
  this.records.set(id,{id,type:'reservation',
   ...(b.quote.selection.guestMode?{firstname:p.firstName,lastname:p.lastName,phone:p.phone,'price-paid':'No','prepayment-paid':'No'}:{}),
   'is-blocked-booking':false,apartment:{id:p.apartmentId},channel:{id:700070,name:'Website'},arrival:p.arrivalDate,departure:p.departureDate,adults:p.adults,children:p.children,email:p.email,notice:p.notice,priceElements:structuredClone(p.priceElements),price:p.price,prepayment:p.prepayment});
  if(this.fault==='after_create')throw Error('simulated response loss');return id;
 }
 async read(id){if(this.fault==='read')throw Error('simulated read failure');return this.records.get(id);}
 async find(b,hint){
  const marker=reservationMarker(b);
  return [...this.records.values()].filter(r=>r.notice?.split('\n',1)[0]===marker||(!r.notice&&r.id===hint));
 }
}
