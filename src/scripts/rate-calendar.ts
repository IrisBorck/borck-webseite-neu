import {bookingWindow} from '../lib/booking-window.mjs';
import {monthDates, shiftMonth, calendarMonths} from '../lib/calendar-month.mjs';

const fullDate = new Intl.DateTimeFormat('de-DE',{dateStyle:'full',timeZone:'UTC'});
const monthName = new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric',timeZone:'UTC'});

for (const root of document.querySelectorAll<HTMLElement>('[data-rate-calendar]')) {
  const get = <T extends HTMLElement>(selector:string) => root.querySelector<T>(selector)!;
  const currency = new Intl.NumberFormat('de-DE',{style:'currency',currency:root.dataset.currency,minimumFractionDigits:0});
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
  let month = firstMonth();
  let active:AbortController;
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
  async function load() {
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
      url.search = new URLSearchParams({apartment:root.dataset.apartment!,month}).toString();
      const res = await fetch(url,{signal:controller.signal,cache:'no-store',credentials:root.hasAttribute('data-private-calendar')?'same-origin':'omit',redirect:'error'});
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      if (data.month!==month || data.apartment!==root.dataset.apartment || data.currency!==root.dataset.currency ||
          data.baseGuests!==Number(root.dataset.guests) || !Array.isArray(data.days) || data.days.length!==dates.length) throw Error();
      const remaining = Date.parse(data.expiresAt)-Date.now();
      if (!(remaining>0)) throw Error('calendar_stale');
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
        const known=d.priceStatus==='known' && Number.isSafeInteger(d.priceCents) && d.priceCents>=0;
        incomplete ||= (!free && !busy) || (!known && free) || d.minimumNights==null;
        const price=known ? currency.format(d.priceCents/100) : '';
        const status=free?'Nacht verfügbar':busy?'Nacht nicht verfügbar':'Verfügbarkeit unbekannt';
        cell.className=['day',busy?'unavailable':'',d.boundary==='start'?'start':d.boundary==='end'?'end':'',past?'past':''].join(' ');
        const time=document.createElement('time');time.dateTime=date;
        const number=document.createElement('span');number.setAttribute('aria-hidden','true');number.textContent=String(Number(date.slice(-2)));
        const spoken=document.createElement('span');spoken.className='sr';
        spoken.textContent=[fullDate.format(new Date(date+'T12:00Z')),past?'Vergangen':'',status,
          free && !past ? (known ? price+' für '+data.baseGuests+(data.baseGuests===1?' Person':' Personen') : 'Preis unbekannt') : '',
          d.minimumNights ? 'Mindestaufenthalt '+d.minimumNights+' Nächte' : 'Mindestaufenthalt unbekannt',
          d.boundary==='start'?'Beginn nicht verfügbarer Nächte':d.boundary==='end'?'Ende nicht verfügbarer Nächte':''].filter(Boolean).join('. ');
        time.append(number,spoken);
        const info=document.createElement('small');info.setAttribute('aria-hidden','true');
        info.textContent=past?'–':busy?'×':free && known?price:'?';
        cell.append(time,info);
      }
      while(row.cells.length<7) row.insertCell();
      if(controller!==active)return;
      table.tBodies[0].replaceChildren(...Array.from(body.rows));
      table.caption!.textContent=name+' · Nächte und Grundpreise';
      table.hidden=false;
      fallbackNeeded = incomplete;
      updateFallback();
      message.classList.toggle('sr', !incomplete);
      message.textContent=name+(incomplete?' · Einzelne Angaben fehlen.':' · Tagesdaten geladen.');
      timer=setTimeout(()=>void load(),Math.min(remaining,300_000));
    } catch (error) {
      if(controller!==active)return;
      fallbackNeeded = true;
      updateFallback();
      message.classList.remove('sr');
      message.textContent=(error instanceof Error && error.message==='calendar_stale'?'Kalenderdaten veraltet.':'Kalenderdaten momentan nicht verfügbar.')+(calendar?' Bitte nutze den alternativen Kalender.':' Bitte frage die Verfügbarkeit persönlich an.');
    } finally {clearTimeout(timeout);}
  }
  get('[data-month-controls]').hidden=!root.dataset.endpoint;
  void load();
  window.addEventListener('pageshow',event=>{if(event.persisted)void load();});
}
