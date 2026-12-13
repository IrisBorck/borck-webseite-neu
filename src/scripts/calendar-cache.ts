import {monthDates} from '../lib/calendar-month.mjs';

// Each calendar owns its cache. A server timestamp avoids relying on the
// device clock. Both clocks count elapsed time, including suspended tabs.
export function calendarCache(root:HTMLElement,id:string){
  type Entry={days:Map<string,any>, data:any, until:number, monotonic:number};
  const months=new Map<string,Entry>();
  const flights=new Map<string,Promise<Entry>>();
  const remaining=(key:string)=>{
    const entry=months.get(key);
    return entry?Math.min(entry.until-Date.now(),entry.monotonic-performance.now()):0;
  };
  const dayAt=(date:string)=>{
    const key=date.slice(0,7);
    return remaining(key)>0?months.get(key)?.days.get(date):null;
  };
  async function fetchMonth(month:string,allowRetry=true):Promise<Entry>{
    const url=new URL(root.dataset.endpoint!,location.origin);
    url.search=new URLSearchParams({apartment:id,month}).toString();
    if(!root.dataset.currency)url.searchParams.set('view','availability');
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    try{
      const start=Date.now(),tick=performance.now();
      const response=await fetch(url,{signal:controller.signal,cache:'no-store',
        credentials:root.hasAttribute('data-private-calendar')?'same-origin':'omit',redirect:'error'});
      if(!response.ok)throw Error();
      const data=await response.json();
      const dates=monthDates(month);
      if(data.month!==month || data.apartment!==id || (data.currency!==null && data.currency!==root.dataset.currency) ||
         data.priceBasis!==(data.currency?'dailyBase':null) || !Array.isArray(data.days) ||
         data.days.length!==dates.length || dates.some((d:string,i:number)=>data.days[i]?.date!==d))throw Error();
      const updated=Date.parse(data.updatedAt),expires=Date.parse(data.expiresAt);
      const served=data.servedAt===undefined?Date.now():Date.parse(data.servedAt);
      const age=Number(response.headers?.get?.('Age')??0);
      if(!(updated<=served && served<expires && expires-updated<=300000 && age===0))throw Error();
      if(Math.abs(served-Date.now())>60000 || served<=Date.parse(months.get(month)?.data.servedAt))throw Error();
      // Charge the entire transport time. Never restart a cached five-minute TTL.
      const ttl=expires-served;
      const entry={data,days:new Map<string,any>(data.days.map((d:any)=>[d.date,d])),
        until:start+ttl,monotonic:tick+ttl};
      if(Math.min(entry.until-Date.now(),entry.monotonic-performance.now())<1000){
        // A conservative client deadline may precede server eviction by one RTT.
        // Wait out this last cache fragment once, without polling a failed API.
        if(!allowRetry || ttl>12000 || document.visibilityState==='hidden')throw Error();
        clearTimeout(timeout);
        await new Promise<void>(resolve=>setTimeout(resolve,ttl+50));
        if(document.visibilityState==='hidden')throw Error();
        return fetchMonth(month,false);
      }
      months.set(month,entry);
      return entry;
    }finally{clearTimeout(timeout);}
  }
  function read(key:string){
    if(remaining(key)>0)return Promise.resolve(months.get(key)!);
    if(!flights.has(key))flights.set(key,fetchMonth(key).finally(()=>flights.delete(key)));
    return flights.get(key)!;
  }
  return {remaining,dayAt,read};
}
