import {calendarCache} from './calendar-cache';
import {calendarProperties} from '../data/calendar-bases.mjs';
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
  const {dayAt,read,remaining}=calendarCache(root,id);
  const retry=get<HTMLButtonElement>('[data-calendar-retry]');
  const retryOffer=root.querySelector<HTMLButtonElement>('[data-offer-retry]');
  if(retryOffer)retryOffer.onclick=()=>refreshOffer();
  const party=root.querySelector<HTMLElement>('[data-party]');
  const inputs=root.querySelectorAll<HTMLInputElement>('[data-person]');
  function syncParty(){
    for(const input of inputs){
      const value=field(input.dataset.person!)?.value??'';
      if(input.value!==value)input.value=value;
    }
  }
  for(const input of inputs)input.addEventListener('input',()=>{
    const central=field(input.dataset.person!)!;
    central.value=input.value;
    central.dispatchEvent(new Event('input',{bubbles:true}));
  });
  let offerDue=false;
  let delay:ReturnType<typeof setTimeout>;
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
  let rendered='',loadingMonth='',generation=0;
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
      cell.classList.toggle('in-range',date>arrival && date<departure && Boolean(arrival) && (!dayAt(date) || dayAt(date)?.availability==='available'));
      button.querySelector('sup')!.textContent=marker;
      button.setAttribute('aria-pressed',String(Boolean(marker)));
      const d=dayAt(date);
      button.disabled=!form || (pending && date>pending ? !d || date<bookingWindow().first :
        arrivalStatus(date)!=='regular' || d?.availability!=='available');
    }
  }
  function invalidate(){
    if(!home)return;
    request?.abort();request=undefined;clearTimeout(offerExpiry);clearTimeout(delay);
    if(retryOffer)retryOffer.hidden=true;
    // Keep the previous footprint while the old amounts and link are removed.
    if(ownOffer && offer.querySelector('dl'))offer.style.minHeight=offer.offsetHeight+'px';
    if(!ownOffer)offer.style.removeProperty('min-height');
    offerDue=ownOffer;
    offer.textContent=ownOffer?'Aufenthaltspreis wird geprüft …':'';
    if(party)party.hidden=!ownOffer;
  }
  function refreshOffer(){
    invalidate();
    if(!home || !ownOffer || !form)return;
    syncParty();
    const [arrival,departure]=datesSelected();
    get('[data-period]').textContent=[arrival,departure].map(d=>d.split('-').reverse().join('.')).join(' – ');
    const capacity=calendarProperties.get(id)!.capacity;
    if(Number(field('adults16')!.value)+Number(field('children3to15')!.value)>capacity){
      offer.style.removeProperty('min-height');
      offer.textContent='Für dieses Apartment sind höchstens '+capacity+' Personen ab 3 Jahren möglich.';
      offerDue=false;
      return;
    }
    const problem=rangeIssue(arrival,departure,dayAt);
    if(problem){
      if(!needsRefresh()){
        offerDue=false;
        offer.style.removeProperty('min-height');
      }
      offer.textContent=problem;
      if(needsRefresh() && retry.hidden)resume();
      return;
    }
    if(!root.dataset.endpoint || document.visibilityState==='hidden')return;
    offerDue=false;
    delay=setTimeout(()=>void queryOffer(),180);
  }
  async function queryOffer(){
    if(!form || !root.dataset.endpoint)return;
    if(document.visibilityState==='hidden'){offerDue=true;return;}
    const controller=request=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),12000);
    offer.textContent='Aufenthaltspreis wird geprüft …';
    try{
      const value=await calendarOffer(form,id,new URL('availability',root.dataset.endpoint).href,controller.signal);
      if(controller===request){
        if(needsRefresh()){invalidate();resume();return;}
        if(typeof value==='string')offer.textContent=value;
        else renderCalendarPrice(offer,value.travel,value.quote,value.taxCents,
          searchTravelURL(offer.dataset.nextUrl,value.travel,location.origin).href);
        offerExpiry=setTimeout(()=>{invalidate();resume();},300000);
      }
    }catch{if(controller===request){
      offer.textContent='Der Aufenthaltspreis konnte nicht geladen werden.';
      retryOffer!.hidden=false;
    }}
    finally{
      clearTimeout(timeout);
      if(controller===request)offer.style.removeProperty('min-height');
    }
  }
  offer.addEventListener('click',event=>{
    if(home && needsRefresh()){
      event.preventDefault();
      resume();
    }
  });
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
    if(needsRefresh()){resume();return;}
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
      pending='';ownOffer=false;
      const target=field('arrival')?.value.slice(0,7);
      if(target && target!==month && target>=firstMonth() && target<shiftMonth(firstMonth(),calendarMonths)){
        generation++;
        loadingMonth='';
        retry.hidden=true;
        month=target;
        table.hidden=true;
        if(nearby)void load();
      }
      selection.textContent='Wähle Anreise und Abreise im Kalender.';
    }
    void refreshOffer();
    paint();
  });
  const datesSelected=()=>[field('arrival')?.value||'',field('departure')?.value||''];
  // Refresh only months used by this selection, never all previously visited months.
  function needed(){
    const keys=new Set([month]);
    const [start,end]=datesSelected();
    if(pending || ownOffer){
      const last=pending?month:end.slice(0,7);
      for(let m=(pending||start).slice(0,7);m && m<=last && keys.size<=calendarMonths;m=shiftMonth(m,1))keys.add(m);
    }
    return [...keys];
  }
  const needsRefresh=()=>needed().some(m=>remaining(m)<=0);
  let nearby=true;
  function maskExpired(){
    if(rendered!==month || remaining(month)>0)return;
    for(const button of table.querySelectorAll<HTMLButtonElement>('[data-day]')){
      button.disabled=true;
      button.closest('td')!.classList.remove('unavailable','start','end');
      button.querySelector('small')!.textContent='?';
      button.querySelector('.sr')!.textContent=fullDate.format(new Date(button.dataset.day+'T12:00Z'))+' · Angaben ausstehend';
    }
  }
  function schedule(){
    clearTimeout(timer);
    const ms=Math.min(...needed().map(remaining));
    timer=setTimeout(resume,Math.max(1,Math.ceil(ms)+1));
  }
  function resume(){
    if(!root.dataset.endpoint)return;
    if(needsRefresh()){
      maskExpired();
      if(home && ownOffer && retry.hidden)invalidate();
    }
    if(!nearby || document.visibilityState==='hidden' || !retry.hidden)return;
    if(rendered!==month || needsRefresh())void load();
    else{
      schedule();
      if(offerDue)refreshOffer();
    }
  }
  retry.onclick=()=>{
    retry.hidden=true;
    if(ownOffer && home)invalidate();
    void load();
  };

  async function load() {
    const first = firstMonth();
    if(month<first)month=first;
    if(loadingMonth===month)return;
    if(ownOffer && needsRefresh())invalidate();
    loadingMonth=month;
    clearTimeout(timer);
    const run=++generation;
    retry.hidden=true;
    const dates = monthDates(month);
    const name = monthName.format(new Date(dates[0]+'T12:00Z'));
    get('[data-month]').textContent = name;
    prev.setAttribute('aria-disabled',String(month === first));
    next.setAttribute('aria-disabled',String(month === shiftMonth(first,calendarMonths-1)));
    if(rendered!==month)table.hidden=true;
    maskExpired();
    message.classList.add('sr');
    message.textContent = name+' wird geladen …';
    try {
      if (!root.dataset.endpoint) throw Error();
      const {data}=await read(month);
      if(run!==generation)return;
      for(const key of needed()){
        if(remaining(key)<=0)await read(key);
        if(run!==generation)return;
      }
      if(needsRefresh())throw Error();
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
        cell.className=['day',!free && !busy?'unknown':'',busy?'unavailable':'',d.boundary==='start'?'start':d.boundary==='end'?'end':'',past?'past':''].join(' ');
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
      const focus=table.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.day:null;
      table.tBodies[0].replaceChildren(...Array.from(body.rows));
      table.caption!.textContent=name+' · Nächte und Grundpreise';
      rendered=month;
      table.hidden=false;paint();
      if(focus)table.querySelector<HTMLButtonElement>('[data-day="'+focus+'"]')?.focus({preventScroll:true});
      fallbackNeeded = incomplete;
      updateFallback();
      message.classList.toggle('sr', !incomplete);
      message.textContent=name+(incomplete?' · Einzelne Angaben fehlen.':' · Tagesdaten geladen.');
      schedule();
      if(offerDue && nearby && document.visibilityState!=='hidden')refreshOffer();
    } catch {
      if(run!==generation)return;
      maskExpired();
      // Another selected month may have failed while this one is still valid.
      const ttl=remaining(month);
      if(ttl>0)timer=setTimeout(maskExpired,Math.ceil(ttl)+1);
      if(home && ownOffer){invalidate();offer.style.removeProperty('min-height');offer.textContent='Bitte lade die Kalenderdaten erneut.';}
      fallbackNeeded=true;
      updateFallback();
      retry.hidden=!root.dataset.endpoint;
      message.classList.remove('sr');
      message.textContent='Wir konnten den Kalender gerade nicht aktualisieren.'+
        (calendar?' Du kannst auch den alternativen Kalender nutzen.':' Du kannst die Verfügbarkeit auch persönlich erfragen.');
    } finally {if(run===generation)loadingMonth='';}
  }
  get('[data-month-controls]').hidden=!root.dataset.endpoint;
  // Cached pages may resume after both the offer and the monthly response expired.
  window.addEventListener('pagehide',()=>{
    invalidate();
  });
  if(home && 'IntersectionObserver' in window){
    nearby=false;
    const observer=new IntersectionObserver(entries=>{
      nearby=entries[0].isIntersecting;
      if(nearby)resume();
    },{rootMargin:'240px'});
    observer.observe(root);
  }else void load();
  window.addEventListener('pageshow',event=>{if(event.persisted)resume();});
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('focus',resume);
}
