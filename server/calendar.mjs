// Public read-only projection. Price bases must be verified apartment by apartment.
import {readProviderJson} from './availability.mjs';
import {addDays, bookingWindow} from '../src/lib/booking-window.mjs';
import {calendarMonths, monthDates, shiftMonth} from '../src/lib/calendar-month.mjs';
import {calendarProperties} from '../src/data/calendar-bases.mjs';
const ttl=300_000;
const batchMs=15;

function availability(row) {
  if (!Number.isSafeInteger(row?.available) || row.available < 0) return 'unknown';
  return row.available === 0 ? 'unavailable' : 'available';
}

function project(apartment,month,dates,previousDate,rows,currency,updatedAt,expiresAt) {
  if (!rows || typeof rows!=='object' || Array.isArray(rows)) throw Error('missing apartment');
  let previous=availability(rows[previousDate]);
  const days=dates.map(date=>{
    const row=rows[date];
    const status=availability(row);
    const raw=row?.price;
    const cents=Math.round(raw*100);
    const currencyMatches=[row?.currencyCode,row?.currency].every(
      value=>value==null || value===currency || (value==='€' && currency==='EUR'));
    const valid=status!=='unknown' && currency!==null && currencyMatches && Number.isFinite(raw) &&
      raw>=0 && Number.isSafeInteger(cents) && Math.abs(raw*100-cents)<0.00001;
    const boundary=previous!=='unknown' && status!=='unknown' && previous!==status
      ? (status==='available'?'end':'start') : null;
    previous=status;
    return {date,availability:status,boundary,priceCents:valid?cents:null,
      priceStatus:valid?'known':'unknown',
      minimumNights:Number.isSafeInteger(row?.min_length_of_stay) && row.min_length_of_stay>0?row.min_length_of_stay:null};
  });
  return {apartment:apartment.id,month,currency,priceBasis:currency?'dailyBase':null,days,
    updatedAt:new Date(updatedAt).toISOString(),expiresAt:new Date(expiresAt).toISOString()};
}

export function createCalendarReader(env, fetchImpl=fetch, now=Date.now, properties=calendarProperties) {
  const cache=new Map(),pending=new Map(),batches=new Map();
  const currencies=new Map(),pendingCurrencies=new Map();
  const counts={calendarHits:0,calendarJoins:0,calendarMisses:0,groupedMonths:0,currencyHits:0,currencyJoins:0};
  const get=url=>readProviderJson(env,fetchImpl,'calendar',url);
  const stamp=()=>({start:now(),tick:performance.now()});
  const valid=entry=>entry && entry.start<=now() && now()<entry.end &&
    performance.now()-entry.tick<entry.end-entry.start;

  function currencyFor(apartment) {
    if (!apartment.rateBase) return null;
    const id=apartment.providerId;
    const entry=currencies.get(id);
    // Avoid returning a nearly expired month when another month supplied the currency.
    if(valid(entry) && entry.end-now()>12000) {
      counts.currencyHits++;
      return entry;
    }
    if(!pendingCurrencies.has(id)){
      const time=stamp();
      const url=new URL('/api/apartments/'+id,'https://login.smoobu.com');
      pendingCurrencies.set(id,get(url).then(details=>{
        const verified={...time,end:time.start+ttl,currency:details?.currency};
        if(verified.currency!==apartment.rateBase.currency || !valid(verified))return null;
        currencies.set(id,verified);
        return verified;
      }).catch(()=>null).finally(()=>pendingCurrencies.delete(id)));
    }else counts.currencyJoins++;
    return pendingCurrencies.get(id);
  }

  // Group only the misses actually requested in a short window. Do not retry
  // a failed batch as seven single requests. Each apartment owns its own result.
  function dispatch(month,batch){
    const dates=monthDates(month);
    const previous=addDays(dates[0],-1);
    const url=new URL('https://login.smoobu.com/api/rates');
    // Repeated keys and their values are in canonical order on the wire and
    // in the HMAC. Brackets are encoded as %5B%5D by URLSearchParams.
    for(const id of batch.map(x=>String(x.apartment.providerId)).sort()){
      url.searchParams.append('apartments[]',id);
    }
    url.searchParams.set('end_date',dates.at(-1));
    url.searchParams.set('start_date',previous);
    if(batch.length>1)counts.groupedMonths++;
    const time=stamp();
    const rates=get(url);
    for(const {apartment,key,resolve} of batch){
      resolve(Promise.all([rates,currencyFor(apartment)]).then(([data,verified])=>{
        const rows=data?.data?.[apartment.providerId];
        const currency=valid(verified)?verified.currency:null;
        const end=Math.min(time.start+ttl,verified?.end??Infinity);
        const entry={...time,end};
        if(!valid(entry))throw Error('expired');
        entry.month=project(apartment,month,dates,previous,rows,currency,time.start,end);
        cache.set(key,entry);
        return entry.month;
      }));
    }
  }

  function schedule(apartment,month,key){
    const {promise,resolve,reject}=Promise.withResolvers();
    const flight=promise.finally(()=>pending.delete(key));
    pending.set(key,flight);
    const group=env.AQUAMARIN_RATES_BATCH==='off'?key:month;
    if(!batches.has(group)){
      const batch=[];
      batches.set(group,batch);
      setTimeout(()=>{
        batches.delete(group);
        try{dispatch(month,batch);}
        catch(error){for(const item of batch)item.reject(error);}
      },batchMs);
    }
    batches.get(group).push({apartment,key,resolve,reject});
    return flight;
  }

  async function read(params) {
    const month=params.get('month');
    const id=params.get('apartment');
    const apartment=properties.get(id);
    const current=bookingWindow(new Date(now())).today.slice(0,7);
    const availabilityOnly=!apartment?.rateBase && params.get('view')==='availability';
    if (!apartment || params.size!==(availabilityOnly?3:2) || (!availabilityOnly && !apartment.rateBase) ||
        !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month<current ||
        month>=shiftMonth(current,calendarMonths)) return [400,{error:'invalid_request'}];
    const key=id+'/'+month;
    const cached=cache.get(key);
    if(valid(cached)){counts.calendarHits++;return [200,cached.month];}
    for(const [k,v] of cache) if(v.month.month<current)cache.delete(k);
    if(pending.has(key))counts.calendarJoins++;
    else counts.calendarMisses++;
    try{return [200,await (pending.get(key)??schedule(apartment,month,key))];}
    catch(error){
      if(error?.code==='provider_busy')return [429,{error:'busy'},error.retryAfter??1];
      return [503,{error:cached?'calendar_stale':'calendar_unavailable'}];
    }
  }
  read.snapshot=()=>({...counts});
  return read;
}
