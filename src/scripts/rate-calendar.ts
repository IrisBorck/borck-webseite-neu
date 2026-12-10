import {renderCalendarPrice} from './calendar-price';
import {searchTravelURL} from '../lib/search-party.mjs';
import {calendarOffer} from './calendar-offer';
import {rangeIssue} from '../lib/calendar-selection.mjs';
import {bookingWindow,arrivalStatus} from '../lib/booking-window.mjs';
import {monthDates, shiftMonth, calendarMonths} from '../lib/calendar-month.mjs';

const fullDate = new Intl.DateTimeFormat('de-DE',{dateStyle:'full',timeZone:'UTC'});
const monthName = new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric',timeZone:'UTC'});

for (const root of document.querySelectorAll<HTMLElement>('[data-rate-calendar]')) {
  const get = <T extends HTMLElement>(selector:string) => root.querySelector<T>(selector)!;
  const id=root.dataset.calendarId || root.dataset.apartment!;
  const verified=Boolean(root.dataset.currency);
  const home=Boolean(root.dataset.calendarId);
  const form=document.querySelector<HTMLFormElement>(home?'#availability-form':'#saphir-travel-form');
  const field=(key:string)=>form?.elements.namedItem(key) as HTMLInputElement|null;
  const selection=get('[data-selection]');
  const offer=get('[data-offer]');
  const months=new Map<string,{expires:number,days:Map<string,any>}>();
  function dayAt(date:string){
    const entry=months.get(date.slice(0,7));
    return entry && entry.expires>Date.now()?entry.days.get(date):null;
  }
  let pending='', ownOffer=false, syncing=false;
  let request:AbortController|undefined;
  let offerExpiry:ReturnType<typeof setTimeout>;
  const currency = new Intl.NumberFormat('de-DE',{style:'currency',currency:root.dataset.currency || 'EUR',minimumFractionDigits:0});
  const table = get<HTMLTableElement>('table');
  const message = get('[data-calendar-message]');
  const fallback = get<HTMLDetailsElement>('[data-fallback]');
  const calendar = root.querySelector<HTMLIFrameElement>('iframe');
  if (calendar) {
    get('[data-fallback-help]').hidden = true;
    window.addEventListener('message', event => {
      // Das sandboxed Widget hat absichtlich einen opaken Origin. Die genaue
      // sendende Window-Referenz ist daher die entscheidende Vertrauensgrenze.
      if (event.source !== calendar.contentWindow || event.data?.type !== 'aquamarin-calendar-size') return;
      const { height, ready } = event.data;
      if (typeof height !== 'number' || !Number.isFinite(height) || height < 30 || height > 10000) return;
      calendar.height = String(Math.ceil(height));
      get('[data-frame-status]').hidden = ready === true;
    });
  }
  let fallbackNeeded = true;
  function updateFallback() {
    fallback.hidden = !fallbackNeeded && !fallback.open && !fallback.contains(document.activeElement);
  }
  fallback.addEventListener('focusout', () => queueMicrotask(updateFallback));
  fallback.addEventListener('toggle', () => {
    updateFallback();
    const frame = get<HTMLIFrameElement>('iframe');
    if (frame && fallback.open && !frame.hasAttribute('src')) {
      frame.hidden = false;
      get('[data-frame-status]').hidden = false;
      frame.src = frame.dataset.src!;
    }
  });
  const firstMonth = () => bookingWindow().today.slice(0,7);
  let month = field('arrival')?.value.slice(0,7) || new URLSearchParams(location.search).get('arrival')?.slice(0,7) || firstMonth();
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month<firstMonth() || month>=shiftMonth(firstMonth(),calendarMonths))month=firstMonth();
  let active:AbortController;
  let loadingMonth='';
  const payloads=new Map<string,any>();
  let timer:ReturnType<typeof setTimeout>;
  const prev = get('[data-prev]'), next = get('[data-next]');
  function move(delta:number) {
    const target = shiftMonth(month,delta), first = firstMonth();
    if (target < first || target >= shiftMonth(first,calendarMonths)) return;
    month = target;
    void load();
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  function paint(){
    const arrival=pending || field('arrival')?.value || '';
    const departure=pending?'':field('departure')?.value || '';
    for(const button of table.querySelectorAll<HTMLButtonElement>('[data-day]')){
      const date=button.dataset.day!;
      const marker=date===arrival?'A':date===departure?'E':'';
      const cell=button.closest('td')!;
      cell.classList.toggle('endpoint',Boolean(marker));
      cell.classList.toggle('in-range',date>arrival && date<departure && Boolean(arrival) && dayAt(date)?.availability==='available');
      button.querySelector('sup')!.textContent=marker;
      button.setAttribute('aria-pressed',String(Boolean(marker)));
      const d=dayAt(date);
      button.disabled=!form || (pending && date>pending ? !d || date<bookingWindow().first :
        arrivalStatus(date)!=='regular' || d?.availability!=='available');
    }
  }
  async function refreshOffer(){
    if(!home)return;
    request?.abort();request=undefined;clearTimeout(offerExpiry);
    offer.textContent='';
    if(!ownOffer || !form || !root.dataset.endpoint)return;
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    offer.textContent='Aufenthaltspreis wird geprüft …';
    try{
      const value=await calendarOffer(form,id,new URL('availability',root.dataset.endpoint).href,controller.signal);
      if(controller===request){
        if(typeof value==='string')offer.textContent=value;
        else renderCalendarPrice(offer,value.travel,value.quote,value.taxCents,
          searchTravelURL(offer.dataset.nextUrl,value.travel,location.origin).href);
        offerExpiry=setTimeout(()=>{offer.textContent='Bitte prüfe den Aufenthaltspreis erneut.';},300000);
      }
    }catch{if(controller===request)offer.textContent='Aufenthaltspreis derzeit nicht abrufbar.';}
    finally{clearTimeout(timeout);}
  }
  function changeFieldDates(arrival:string,departure:string){
    syncing=true;
    try{
      field('arrival')!.value=arrival;
      field('departure')!.value=departure;
      field('departure')!.dispatchEvent(new Event('input',{bubbles:true}));
    }finally{syncing=false;}
  }
  table.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('[data-day]');
    if(!button || button.disabled || !form)return;
    const date=button.dataset.day!;
    if(!pending || date<=pending){
      if(dayAt(date)?.availability!=='available' || arrivalStatus(date)!=='regular')return;
      pending=date;ownOffer=false;void refreshOffer();
      changeFieldDates(date,'');
      selection.textContent='Anreise '+date.split('-').reverse().join('.')+' gewählt. Bitte wähle deine Abreise.';
    }else{
      const problem=rangeIssue(pending,date,dayAt);
      if(problem){selection.textContent=problem;return;}
      const start=pending;
      pending='';ownOffer=true;
      changeFieldDates(start,date);
      selection.textContent='Gewählt: '+start.split('-').reverse().join('.')+' bis '+date.split('-').reverse().join('.')+'.';
      if(home)void refreshOffer();
      else form.requestSubmit();
    }
    paint();
  });
  form?.addEventListener('input',event=>{
    if(syncing)return;
    if(['arrival','departure'].includes((event.target as HTMLInputElement).name)){
      const target=field('arrival')?.value.slice(0,7);
      if(target && target!==month && target>=firstMonth() && target<shiftMonth(firstMonth(),calendarMonths)){
        month=target;
        table.hidden=true;
        if(nearby)void load();
      }
      pending='';ownOffer=false;selection.textContent='Wähle Anreise und Abreise im Kalender.';
    }
    void refreshOffer();
    paint();
  });
  let nearby=true;
  async function load() {
    if(loadingMonth===month)return;
    loadingMonth=month;
    active?.abort();
    clearTimeout(timer);
    const controller = active = new AbortController();
    const first = firstMonth();
    if (month < first) month = first;
    const dates = monthDates(month);
    const name = monthName.format(new Date(dates[0]+'T12:00Z'));
    get('[data-month]').textContent = name;
    prev.setAttribute('aria-disabled',String(month === first));
    next.setAttribute('aria-disabled',String(month === shiftMonth(first,calendarMonths-1)));
    table.hidden = true;
    message.classList.add('sr');
    message.textContent = name+' wird geladen …';
    const timeout = setTimeout(()=>controller.abort(),12000);
    try {
      if (!root.dataset.endpoint) throw Error();
      const url = new URL(root.dataset.endpoint,location.origin);
      url.search = new URLSearchParams(verified?{apartment:id,month}:{apartment:id,month,view:'availability'}).toString();
      let data=payloads.get(month);
      if(!data || Date.parse(data.expiresAt)<=Date.now()){
        const res = await fetch(url,{signal:controller.signal,cache:'no-store',credentials:root.hasAttribute('data-private-calendar')?'same-origin':'omit',redirect:'error'});
        data=await res.json();
        if (!res.ok) throw Error(data.error);
      }
      if (data.month!==month || data.apartment!==id || (data.currency!==null && data.currency!==root.dataset.currency) ||
          data.priceBasis!==(data.currency ? 'dailyBase' : null) || !Array.isArray(data.days) || data.days.length!==dates.length) throw Error();
      const remaining = Date.parse(data.expiresAt)-Date.now();
      if (!(remaining>0 && remaining<=300000) || !(Date.parse(data.updatedAt)<=Date.now() && Date.parse(data.expiresAt)-Date.parse(data.updatedAt)<=300000)) throw Error('calendar_stale');
      const body = document.createElement('tbody');
      const today = bookingWindow().today;
      let row = body.insertRow();
      const offset = (new Date(dates[0]+'T12:00Z').getUTCDay()+6)%7;
      for(let i=0;i<offset;i++) row.insertCell();
      let incomplete=false;
      for (const [i,date] of dates.entries()) {
        const d = data.days[i];
        if (d.date!==date) throw Error();
        if (row.cells.length===7) row=body.insertRow();
        const cell=row.insertCell();
        const past=date<today, free=d.availability==='available', busy=d.availability==='unavailable';
        const known=verified && data.priceBasis==='dailyBase' && d.priceStatus==='known' && Number.isSafeInteger(d.priceCents) && d.priceCents>=0;
        incomplete ||= (!free && !busy) || (verified && !known && free) || d.minimumNights==null;
        const price=known ? currency.format(d.priceCents/100) : '';
        const status=free?'Nacht verfügbar':busy?'Nacht nicht verfügbar':'Verfügbarkeit unbekannt';
        cell.className=['day',busy?'unavailable':'',d.boundary==='start'?'start':d.boundary==='end'?'end':'',past?'past':''].join(' ');
        const time=document.createElement('time');time.dateTime=date;
        const number=document.createElement('span');number.setAttribute('aria-hidden','true');number.textContent=String(Number(date.slice(-2)));
        const spoken=document.createElement('span');spoken.className='sr';
        spoken.textContent=[fullDate.format(new Date(date+'T12:00Z')),past?'Vergangen':'',status,
          free && !past ? (known ? 'Tagesgrundpreis '+price : 'Preis unbekannt') : '',
          d.minimumNights ? 'Mindestaufenthalt '+d.minimumNights+' Nächte' : 'Mindestaufenthalt unbekannt',
          d.boundary==='start'?'Beginn nicht verfügbarer Nächte':d.boundary==='end'?'Ende nicht verfügbarer Nächte':''].filter(Boolean).join('. ');
        time.append(number,spoken);
        const info=document.createElement('small');info.setAttribute('aria-hidden','true');
        info.textContent=past?'–':busy?'×':free && known?price:free?'○':'?';
        const button=document.createElement('button');button.type='button';button.dataset.day=date;
        const marker=document.createElement('sup');
        button.append(time,info,marker);cell.append(button);
      }
      while(row.cells.length<7) row.insertCell();
      if(controller!==active)return;
      table.tBodies[0].replaceChildren(...Array.from(body.rows));
      table.caption!.textContent=name+' · Nächte und Grundpreise';
      payloads.set(month,data);
      months.set(month,{expires:Date.parse(data.expiresAt),days:new Map(data.days.map((d:any)=>[d.date,d]))});
      table.hidden=false;paint();
      fallbackNeeded = incomplete;
      updateFallback();
      message.classList.toggle('sr', !incomplete);
      message.textContent=name+(incomplete?' · Einzelne Angaben fehlen.':' · Tagesdaten geladen.');
      timer=setTimeout(()=>{table.hidden=true;if(nearby)void load();},Math.min(remaining,300_000));
    } catch (error) {
      if(controller!==active)return;
      months.delete(month);
      fallbackNeeded = true;
      updateFallback();
      message.classList.remove('sr');
      message.textContent=(error instanceof Error && error.message==='calendar_stale'?'Kalenderdaten veraltet.':'Kalenderdaten momentan nicht verfügbar.')+(calendar?' Bitte nutze den alternativen Kalender.':' Bitte frage die Verfügbarkeit persönlich an.');
    } finally {clearTimeout(timeout);if(controller===active)loadingMonth='';}
  }
  get('[data-month-controls]').hidden=!root.dataset.endpoint;
  // Cached pages may resume after both the offer and the monthly response expired.
  window.addEventListener('pagehide',()=>{
    if(!home)return;
    if(home){request?.abort();request=undefined;clearTimeout(offerExpiry);offer.textContent='';}
  });
  if(home && 'IntersectionObserver' in window){
    nearby=false;
    const observer=new IntersectionObserver(entries=>{
      nearby=entries[0].isIntersecting;
      if(nearby && (table.hidden || !(Number(months.get(month)?.expires)>Date.now())))void load();
    },{rootMargin:'240px'});
    observer.observe(root);
  }else void load();
  window.addEventListener('pageshow',event=>{if(event.persisted){if(nearby)void load();if(ownOffer)void refreshOffer();}});
}
