import {departureOption} from './detail-travel';
import {calendarCache} from './calendar-cache';
import {compareTrips,type CalendarView} from './trip-comparison';
import {rangeIssue} from '../lib/calendar-selection.mjs';
import {addDays,bookingWindow,arrivalStatus} from '../lib/booking-window.mjs';
import {monthDates, shiftMonth, calendarMonths} from '../lib/calendar-month.mjs';

const fullDate = new Intl.DateTimeFormat('de-DE',{dateStyle:'full',timeZone:'UTC'});
const monthName = new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric',timeZone:'UTC'});

const views=new Map<string,CalendarView>();
let update:((id:string)=>void)|undefined;
for (const root of document.querySelectorAll<HTMLElement>('[data-rate-calendar]')) {
  const get = <T extends HTMLElement>(selector:string) => root.querySelector<T>(selector)!;
  const id=root.dataset.calendarId || root.dataset.apartment!;
  const verified=Boolean(root.dataset.currency);
  const home=Boolean(root.dataset.calendarId);
  const holder=home?root.closest<HTMLDetailsElement>('[data-calendar-panel]'):null;
  // Closed calendars stay dormant, also on focus and in older browsers.
  const active=()=>!holder || holder.open && !holder.closest('article')?.hidden;
  const form=document.querySelector<HTMLFormElement>(home?'#availability-form':id==='saphir'?'#saphir-travel-form':'#detail-travel');
  const field=(key:string)=>form?.elements.namedItem(key) as HTMLInputElement|null;
  const selection=get('[data-selection]');
  const minimum=get<HTMLButtonElement>('[data-calendar-minimum]');
  function hideMinimum(){
    minimum.hidden=true;
    minimum.onclick=null;
  }
  const {dayAt,read,remaining}=calendarCache(root,id);
  const retry=get<HTMLButtonElement>('[data-calendar-retry]');
  function notify(input:HTMLInputElement){
    input.dispatchEvent(Object.assign(new Event('input',{bubbles:true}),{calendar:id,anchor:root.getBoundingClientRect()}));
  }
  for(const input of root.querySelectorAll<HTMLInputElement>('[data-person]')){
    input.addEventListener('input',()=>{
      const central=field(input.dataset.person!)!;
      central.value=input.value;
      notify(central);
    });
  }
  let pending='', ownRange=false, syncing=false;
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
  // A return from the guide can reconstruct the document without the browser's page cache.
  const previousMonth = history.state?.aquamarinVisit?.view?.months?.[id];
  let month = (typeof previousMonth==='string' && previousMonth) || field('arrival')?.value.slice(0,7) || new URLSearchParams(location.search).get('arrival')?.slice(0,7) || firstMonth();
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
      const marker=date===arrival && dayAt(date)?.availability==='available'?'A':date===departure?'E':'';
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
  function changeFieldDates(arrival:string,departure:string){
    syncing=true;
    try{
      field('arrival')!.value=arrival;
      field('departure')!.value=departure;
      notify(field('departure')!);
    }finally{syncing=false;}
  }
  table.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('[data-day]');
    if(!button || button.disabled || !form)return;
    if(needsRefresh()){resume();return;}
    const date=button.dataset.day!;
    hideMinimum();
    if(!pending || date<=pending){
      if(dayAt(date)?.availability!=='available' || arrivalStatus(date)!=='regular')return;
      pending=date;ownRange=false;
      changeFieldDates(date,'');
      selection.textContent='Anreise '+date.split('-').reverse().join('.')+' gewählt. Bitte wähle deine Abreise.';
    }else{
      const problem=rangeIssue(pending,date,dayAt);
      if(problem){
        selection.textContent=problem;
        const nights=dayAt(pending)?.minimumNights;
        if(Number.isSafeInteger(nights) && nights>=1 && nights<=366 &&
           date<addDays(pending,nights) && !rangeIssue(pending,addDays(pending,nights),dayAt)){
          const start=pending;
          departureOption(minimum,start,nights,day=>{
            hideMinimum();
            if(start!==pending || needsRefresh()){resume();return;}
            const issue=rangeIssue(start,day,dayAt);
            if(issue){selection.textContent=issue;return;}
            complete(start,day);
            paint();
          });
        }
        return;
      }
      complete(pending,date);
    }
    paint();
  });
  function complete(start:string,date:string){
      pending='';ownRange=true;
      changeFieldDates(start,date);
      selection.textContent='Gewählt: '+start.split('-').reverse().join('.')+' bis '+date.split('-').reverse().join('.')+'.';
      if(!home)form?.requestSubmit();
  }
  form?.addEventListener('input',event=>{
    if(syncing)return;
    if(['arrival','departure'].includes((event.target as HTMLInputElement).name)){
      hideMinimum();pending='';ownRange=false;
      const target=field('arrival')?.value.slice(0,7);
      // Restoring the home search must not undo the guest's month navigation.
      const keepMonth='restoringTrip' in event && previousMonth;
      if(!keepMonth && target && target!==month && target>=firstMonth() && target<shiftMonth(firstMonth(),calendarMonths)){
        generation++;
        loadingMonth='';
        delete message.dataset.loadingWeeks;
        retry.hidden=true;
        month=target;
        table.hidden=true;
        if(nearby)void load();
      }
      selection.textContent='Wähle Anreise und Abreise im Kalender.';
    }
    paint();
  });
  const datesSelected=()=>[field('arrival')?.value||'',field('departure')?.value||''];
  // Refresh only months used by this selection, never all previously visited months.
  function needed(){
    const keys=new Set([month]);
    const [start,end]=datesSelected();
    if(pending || ownRange){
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
      hideMinimum();maskExpired();
      if(home)update?.(id);
    }
    if(!active() || !nearby || document.visibilityState==='hidden' || !retry.hidden)return;
    if(rendered!==month || needsRefresh())void load();
    else{
      schedule();

    }
  }
  retry.onclick=()=>{
    retry.hidden=true;

    void load();
  };

  async function load() {
    if(!active())return;
    const first = firstMonth();
    if(month<first)month=first;
    if(loadingMonth===month)return;

    hideMinimum();loadingMonth=month;
    clearTimeout(timer);
    const run=++generation;
    retry.hidden=true;
    const dates = monthDates(month);
    const name = monthName.format(new Date(dates[0]+'T12:00Z'));
    root.dataset.calendarMonth=month;
    get('[data-month]').textContent = name;
    prev.setAttribute('aria-disabled',String(month === first));
    next.setAttribute('aria-disabled',String(month === shiftMonth(first,calendarMonths-1)));
    if(rendered!==month)table.hidden=true;
    maskExpired();
    // Keep the legend and subsequent cards in place while awaiting a new
    // month. No dummy prices or clickable placeholder days are rendered.
    const offset = (new Date(dates[0]+'T12:00Z').getUTCDay()+6)%7;
    if(table.hidden)message.dataset.loadingWeeks=String(Math.ceil((dates.length+offset)/7));
    message.classList.toggle('sr',!table.hidden);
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
      if(home)update?.(id);
    } catch {
      if(run!==generation)return;
      maskExpired();
      // Another selected month may have failed while this one is still valid.
      const ttl=remaining(month);
      if(ttl>0)timer=setTimeout(maskExpired,Math.ceil(ttl)+1);
      fallbackNeeded=true;
      updateFallback();
      retry.hidden=!root.dataset.endpoint;
      if(home)update?.(id);
      message.classList.remove('sr');
      message.textContent='Wir konnten den Kalender gerade nicht aktualisieren.'+
        (calendar?' Du kannst auch den alternativen Kalender nutzen.':' Du kannst die Verfügbarkeit auch persönlich erfragen.');
    } finally {
      if(run===generation){
        loadingMonth='';
        delete message.dataset.loadingWeeks;
      }
    }
  }
  get('[data-month-controls]').hidden=!root.dataset.endpoint;
  if(home)views.set(id,{
    root,nearby:()=>nearby && active(),
    check({arrival,departure}){
      if(!retry.hidden)return 'Bitte lade die Kalenderdaten erneut.';
      // The selected calendar must still verify every night. Other calendars
      // use the shared stay response, without eagerly fetching hidden months.
      if(ownRange)return rangeIssue(arrival,departure,dayAt);
      const first=dayAt(arrival);
      if(first && (!Number.isSafeInteger(first.minimumNights)||first.minimumNights<1))
        return 'Der Mindestaufenthalt ist noch unbekannt.';
      if(first && addDays(arrival,first.minimumNights)>departure)
        return 'Mindestaufenthalt: '+first.minimumNights+' Nächte.';
      for(let d=arrival;d<departure;d=addDays(d,1)){
        const day=dayAt(d);
        if(day && day.availability!=='available')return day.availability==='unavailable'
          ?'In diesem Zeitraum ist mindestens eine Nacht belegt.':'Verfügbarkeit noch ungeklärt.';
      }
      return '';
    }
  });
  holder?.addEventListener('toggle',()=>{
    if(holder.open){resume();update?.(id);}
  });
  if(home && 'IntersectionObserver' in window){
    nearby=false;
    const observer=new IntersectionObserver(entries=>{
      nearby=entries[0].isIntersecting;
      if(nearby){resume();update?.(id);}
    },{rootMargin:'240px'});
    observer.observe(root);
  }else void load();
  window.addEventListener('pageshow',event=>{if(event.persisted)resume();});
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('focus',resume);
}
const search=document.querySelector<HTMLFormElement>('#availability-form');
if(search && views.size)update=compareTrips(search,views);
