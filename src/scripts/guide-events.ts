import { readSearchTravel } from '../lib/search-party.mjs';
import { todayISO, validDate } from '../lib/travel-search.mjs';

function mount(calendar:HTMLElement) {
  const form=calendar.querySelector<HTMLFormElement>('#aq-event-search')!;
  const from=form.querySelector<HTMLInputElement>('#aq-date-from')!;
  const to=form.querySelector<HTMLInputElement>('#aq-date-to')!;
  const category=form.querySelector<HTMLSelectElement>('#aq-category')!;
  const applyTrip=form.querySelector<HTMLButtonElement>('#aq-use-trip')!;
  const status=calendar.querySelector<HTMLElement>('[data-status]')!;
  const more=calendar.querySelector<HTMLButtonElement>('#mehr-termine')!;
  const entries=[...calendar.querySelectorAll<HTMLLIElement>('[data-event-id]')];
  const limit=Number(calendar.dataset.limit)||entries.length;
  let matches:HTMLLIElement[]=[];
  const clock=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  let displayedAt='';

  function display(expanded:boolean) {
    matches.forEach((entry,index)=>entry.hidden=!expanded && index>=limit);
    more.hidden=matches.length<=limit;
    more.setAttribute('aria-expanded',String(expanded));
    more.textContent=expanded?'Weniger Termine anzeigen':'Alle '+matches.length+' Termine anzeigen';
  }
  function search(report=false,refresh=false) {
    const today=todayISO(), time=clock.format(new Date());
    displayedAt=today+time;
    const start=from.value||today;
    const end=to.value;
    const invalid=!validDate(start)?from:end&&(!validDate(end)||end<start)?to:null;
    from.removeAttribute('aria-invalid');
    to.removeAttribute('aria-invalid');
    // Match overlapping local calendar days. Neither endpoint is exclusive.
    matches=entries.filter(entry=>{
      const {start:first,end:last,topic,cutoff}=entry.dataset;
      // Hide departed boats and finished overnight events. An explicit date
      // search retains the historical schedule, with an unambiguous label.
      const earlier=!!last && (last<today || (last===today && !!cutoff && cutoff<=time));
      entry.querySelector<HTMLElement>('.earlier')!.hidden=!earlier;
      entry.hidden=Boolean(invalid || !last || !first || (!from.value&&earlier) || last<start || (end && first>end) ||
        (category.value && topic!==category.value));
      return !entry.hidden;
    });
    display(refresh && more.getAttribute('aria-expanded')==='true' && matches.length>limit);
    if(invalid){
      invalid.setAttribute('aria-invalid','true');
      status.textContent=from.value?'Bitte wähle einen gültigen Zeitraum. „Bis“ darf nicht vor „Von“ liegen.':
        'Für vergangene Termine wähle bitte auch ein Anfangsdatum.';
      if(report)invalid.focus();
      return;
    }
    const n=matches.length;
    status.textContent=n?n+(n===1?' Termin gefunden':' Termine gefunden'):
      'Für deine Auswahl sind hier noch keine bestätigten Termine eingetragen.';
  }
  more.addEventListener('click',()=>{
    const expand=more.getAttribute('aria-expanded')!=='true';
    display(expand);
    const target=matches[expand?limit:0];
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'start'});
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    search(true);
  });
  form.addEventListener('reset',event=>{
    event.preventDefault();
    from.value=to.value=category.value='';
    search();
  });

  // Copy a validated stay only on request. The search has no route or booking state of its own.
  const trip=readSearchTravel(new URLSearchParams(location.hash.split('?')[1]));
  if(trip){
    const showDate=(iso:string)=>iso.split('-').reverse().join('.');
    applyTrip.textContent='Reisedaten übernehmen · '+showDate(trip.arrival)+' – '+showDate(trip.departure);
    applyTrip.hidden=false;
    applyTrip.addEventListener('click',()=>{
      from.value=trip.arrival;
      to.value=trip.departure;
      search();
    });
  }
  form.hidden=false;
  search();
  function refreshClock(){
    if(!document.hidden && displayedAt!==todayISO()+clock.format(new Date()))search(false,true);
  }
  document.addEventListener('visibilitychange',refreshClock);
  window.addEventListener('pageshow',refreshClock);
  window.setInterval(refreshClock,60000);
}

const calendar=document.querySelector<HTMLElement>('[data-aq-calendar]');
if(calendar)mount(calendar);
