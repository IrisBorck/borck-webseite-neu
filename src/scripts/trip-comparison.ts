import {suggestDeparture} from './stay-suggestion';
import {calendarProperties} from '../data/calendar-bases.mjs';
import {euro} from '../data/booking-policy.mjs';
import {arrivalStatus} from '../lib/booking-window.mjs';
import {readSearchTravel, searchTravelURL} from '../lib/search-party.mjs';
import {minimumStayMessage,stayNights} from '../lib/apartment-quotes.mjs';
import {fetchOffers,stayPrice,type Travel,type Result} from './calendar-offer';
import {renderCalendarPrice} from './calendar-price';

export type CalendarView={
  root:HTMLElement;
  check:(travel:Travel)=>string;
  nearby:()=>boolean;
};

function unavailable(item:Result,travel:Travel){
  switch(item.status){
    case 'available':return '';
    case 'minimum_stay':return minimumStayMessage(item.minimumNights,travel);
    case 'capacity':return 'Reisegruppe zu groß';
    case 'unavailable':return 'Zeitraum belegt';
    case 'restriction':return 'Für diese Reisedaten nicht direkt buchbar';
    case 'price_unknown':return 'Preis derzeit nicht abrufbar';
    default:return 'Verfügbarkeit derzeit nicht abrufbar';
  }
}

// One in-memory snapshot for this document. Never cache a price in a link or storage.
export function compareTrips(form:HTMLFormElement,views:Map<string,CalendarView>){
  const panel=document.querySelector<HTMLDetailsElement>('#trip-comparison');
  const top=document.querySelector<HTMLElement>('[data-central-comparison]');
  const retry=panel?.querySelector<HTMLButtonElement>('[data-compare-retry]');
  const endpoint=form.ownerDocument.querySelector<HTMLElement>('[data-calendar-id]')!.dataset.endpoint;
  const read=()=>readSearchTravel(new URLSearchParams(new FormData(form) as any));
  const field=(key:string)=>(form.elements.namedItem(key) as HTMLInputElement).value;
  const key=()=>JSON.stringify([...new FormData(form)]);
  let previous='',origin='',trip:Travel|null=null;
  let request:AbortController|undefined;
  let timer:ReturnType<typeof setTimeout>;
  let until=0,monotonic=0,failed=false,due=false;
  let results=new Map<string,Result>();
  const displayed=new Map<string,Result>();
  const fresh=()=>Date.now()<until && performance.now()<monotonic;
  const permitted=()=>trip && arrivalStatus(trip.arrival)==='regular' && stayNights(trip)<=366;
  const date=(s:string)=>s.split('-').reverse().join('.');
  function present(open:boolean){
    if(!panel || !top)return;
    const card=views.get(origin)?.root.closest('article');
    if(card && !card.hidden){
      if(card.nextElementSibling!==panel)card.after(panel);
    }else if(panel.parentElement!==top)top.append(panel);
    panel.hidden=!trip;
    if(!trip)return;
    if(open)panel.open=true;
    panel.querySelector('[data-comparison-title]')!.textContent=origin?'Entdecke auch unsere anderen Apartments':'Deine Apartments im Vergleich';
    const group=[trip.adults16+(trip.adults16===1?'\u00a0Erwachsener':'\u00a0Erwachsene')];
    if(trip.children3to15)group.push(trip.children3to15+(trip.children3to15===1?'\u00a0Kind':'\u00a0Kinder'));
    if(trip.infants2)group.push(trip.infants2+(trip.infants2===1?'\u00a0Kleinkind':'\u00a0Kleinkinder'));
    panel.querySelector('[data-trip]')!.textContent=date(trip.arrival)+' – '+date(trip.departure)+' · '+group.join(', ');
  }

  function render(id:string){
    const view=views.get(id)!;
    const root=view.root;
    const box=root.querySelector<HTMLElement>('[data-offer]')!;
    const party=root.querySelector<HTMLElement>('[data-party]')!;
    const again=root.querySelector<HTMLButtonElement>('[data-offer-retry]')!;
    const link=panel?.querySelector<HTMLElement>('[data-jump="'+id+'"]');
    const start=field('arrival'),end=field('departure');
    party.hidden=!start || !end || start>=end;
    party.querySelector('[data-period]')!.textContent=date(start)+' – '+date(end);
    for(const input of root.querySelectorAll<HTMLInputElement>('[data-person]')){
      const value=field(input.dataset.person!);
      if(input.value!==value)input.value=value;
    }
    const capacity=calendarProperties.get(id)!.capacity;
    const item=results.get(id);
    const status=party.hidden?'':!trip?'Bitte prüfe deine Reisedaten und Reisegruppe.':
      !permitted()?'Für diese Reise bitte persönlich anfragen.':
      trip.guests>capacity?'Für dieses Apartment sind höchstens '+capacity+' Personen ab 3 Jahren möglich.':
      failed?'Der Aufenthaltspreis konnte nicht geladen werden.':
      !item?'Aufenthaltspreis wird geprüft …':unavailable(item,trip)||view.check(trip);
    const price=trip && item && !status ? stayPrice(item,trip) : null;
    again.hidden=!failed || !trip || trip.guests>capacity;
    if(price && trip){
      // A lazy calendar can finish loading while its link is focused or being clicked.
      // Keep that node alive when the shared result has not changed.
      if(item && displayed.get(id)!==item){
        renderCalendarPrice(box,trip,price.quote,price.taxCents,searchTravelURL(box.dataset.nextUrl,trip,location.origin).href);
        displayed.set(id,item);
      }
    }else{
      if(!item && !failed && trip && box.querySelector('dl'))box.style.minHeight=box.offsetHeight+'px';
      displayed.delete(id);
      if(box.firstChild?.textContent!==status || !status)box.textContent=status;
      if(trip && item?.status==='minimum_stay' && permitted() && trip.guests<=capacity && !box.querySelector('.check-longer-stay')){
        suggestDeparture(box,form,trip,item.minimumNights!,()=>fresh() && key()===previous);
      }
    }
    if(item || failed || !trip || !permitted())box.style.removeProperty('min-height');
    if(link){
      link.hidden=origin===id;
      link.classList.toggle('priced',price?.total!=null);
      link.querySelector('[data-result]')!.textContent=price?.total!=null?euro(price.total):status||'Kurabgabe noch offen';
    }
  }
  // Earlier cards can grow by several screen heights. Preserve the current
  // visual position in engines without native scroll anchoring. Never bring
  // the comparison into view or take focus away from the guest.
  function preservePosition(id:string,write:()=>void,before?:DOMRect){
    const anchor=views.get(id)?.root;
    const rect=before??anchor?.getBoundingClientRect();
    write();
    if(!anchor || !rect || rect.bottom<=0 || rect.top>=innerHeight)return;
    const delta=anchor.getBoundingClientRect().top-rect.top;
    if(Math.abs(delta)>1)window.scrollBy({top:delta,behavior:'instant'});
  }
  function show(){
    if(retry)retry.hidden=!failed;
    preservePosition(origin,()=>views.forEach((_,id)=>render(id)));
  }
  function clear(){
    clearTimeout(timer);
    request?.abort();request=undefined;
    results.clear();failed=false;until=monotonic=0;
    due=Boolean(permitted());
    show();
  }
  function schedule(){
    if(!due || document.visibilityState==='hidden')return;
    due=false;
    timer=setTimeout(()=>void query(),180);
  }
  async function query(){
    if(!trip || !permitted() || document.visibilityState==='hidden'){due=true;return;}
    const current=request=new AbortController();
    const timeout=setTimeout(()=>current.abort(),12000);
    const start=Date.now(),tick=performance.now();
    try{
      if(!endpoint)throw Error();
      const items=await fetchOffers(trip,new URL('availability',endpoint).href,current.signal);
      if(current!==request)return;
      if(key()!==previous){change();return;}
      if(!permitted() || Date.now()-start>=12000 || performance.now()-tick>=12000)throw Error();
      results=new Map(items.map(item=>[item.id,item]));
      until=start+300000;monotonic=tick+300000;
      show();
      timer=setTimeout(resume,Math.max(1,Math.ceil(Math.min(until-Date.now(),monotonic-performance.now()))+1));
    }catch{
      if(current===request){results.clear();failed=true;show();}
    }finally{
      clearTimeout(timeout);
      if(current===request)request=undefined;
    }
  }
  function resume(){
    if(key()!==previous){change();return;}
    if(results.size && (!fresh() || !permitted()))clear();
    const rect=panel?.getBoundingClientRect();
    if([...views.values()].some(view=>view.nearby()) || (rect && rect.top<innerHeight && rect.bottom>0))schedule();
  }
  function change(event?:Event){
    const next=key();
    if(next===previous)return;
    previous=next;
    const source=event as (Event & {calendar?:string;anchor?:DOMRect})|undefined;
    origin=source?.calendar||'';
    trip=read();
    preservePosition(origin,()=>present(true),source?.anchor);
    clear();schedule();
  }
  function repeat(){if(failed){clear();schedule();}}
  if(retry)retry.onclick=repeat;
  for(const [id,view] of views){
    view.root.querySelector<HTMLButtonElement>('[data-offer-retry]')!.onclick=repeat;
    view.root.querySelector('[data-offer]')!.addEventListener('click',event=>{
      if(!fresh() || !permitted() || key()!==previous || !trip || view.check(trip)){
        event.preventDefault();resume();render(id);
      }
    });
  }
  function reveal(id:string){
    const view=views.get(id);
    if(!view)return;
    if(view.root.closest('article')?.hidden)document.querySelector<HTMLButtonElement>('[data-filter=alle]')?.click();
    const holder=view.root.closest<HTMLDetailsElement>('[data-calendar-panel]');
    if(holder)holder.open=true;
    const heading=view.root.querySelector<HTMLElement>('[id$="-calendar-title"]')!;
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  }
  for(const jump of document.querySelectorAll<HTMLAnchorElement>('[data-jump],[data-calendar-jump]')){
    jump.addEventListener('click',event=>{
      if(!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
        reveal(jump.dataset.jump || jump.dataset.calendarJump!);
    });
  }
  function followHash(){
    const match=/^#([a-z]+)-calendar-title$/.exec(location.hash);
    if(match)reveal(match[1]);
  }
  window.addEventListener('hashchange',followHash);
  followHash();
  document.querySelector('.filters')?.addEventListener('click',()=>{
    if(views.get(origin)?.root.closest('article')?.hidden){origin='';present(false);show();}
  });
  if(panel && 'IntersectionObserver' in window)new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))resume();
  }).observe(panel);
  form.addEventListener('input',change);
  form.addEventListener('change',change);
  window.addEventListener('pageshow',resume);
  window.addEventListener('pagehide',clear);
  window.addEventListener('focus',resume);
  document.addEventListener('visibilitychange',resume);
  document.addEventListener('booking-window-closed',clear);
  change();
  return (id:string)=>{resume();if(results.size)render(id);};
}
