import {renderCalendarPrice} from './calendar-price';
import {syncTravelNavigation} from './travel-navigation';
import {guestEntryURL, readEntry} from '../lib/saphir-handoff.mjs';
import {setupWish} from './availability-wish';
import { initBookingPreview } from './booking-preview';
import {addDays,arrivalStatus} from '../lib/booking-window.mjs';
import { todayISO, travelURL, validDate, smoobuApartmentURL } from '../lib/travel-search.mjs';
import { stayPriceLabel, saphirTravel, readSaphirJourney, saphirResult, compatibleTax, emptyExtras, selectedExtras, extrasCents } from '../lib/saphir-travel.mjs';
import { partyKeys, searchTravelURL } from '../lib/search-party.mjs';
import { minimumStayMessage, stayNights } from '../lib/apartment-quotes.mjs';
import { euro, apartmentBooking } from '../data/booking-policy.mjs';

type Journey = {arrival:string;departure:string;guests:number;adults16:number;children15:number;children3to15:number;infants2:number;totalPeople:number};
const bar = document.querySelector<HTMLElement>('[data-saphir-booking]')!;
const form = document.querySelector<HTMLFormElement>('#saphir-travel-form')!;
const field = (name:string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
const arrival = field('arrival') as HTMLInputElement, departure = field('departure') as HTMLInputElement;
const action = bar.querySelector<HTMLButtonElement>('[data-book-saphir]')!;
const submit = document.querySelector<HTMLButtonElement>('button[form=saphir-travel-form]')!;
const editor = form.querySelector<HTMLDetailsElement>('[data-journey-editor]')!;
const back = document.querySelector<HTMLAnchorElement>('[data-back-apartments]')!;
let automatic=false;
let timer:ReturnType<typeof setTimeout>|undefined;
const summary = bar.querySelector<HTMLElement>('[data-travel-summary]')!;
const price = bar.querySelector<HTMLElement>('[data-stay-price]')!;
const status = bar.querySelector<HTMLElement>('[data-stay-status]')!;
const primary = document.querySelector<HTMLElement>('[data-primary-status]')!;
const groupNote = form.querySelector<HTMLElement>('[data-group-note]')!;
const breakdown = document.querySelector<HTMLElement>('[data-price-breakdown]')!;
const flow = document.querySelector<HTMLElement>('[data-booking-flow]')!;
const empty = document.querySelector<HTMLElement>('[data-price-empty]')!;
const extraFields = [...document.querySelectorAll<HTMLSelectElement>('[data-extra]')];
const extraNote = document.querySelector<HTMLElement>('[data-extras-note]')!;
const preview = document.querySelector<HTMLElement>('[data-booking-preview]')!;
const simulation=preview.hasAttribute('data-server-simulation');
const setWish=setupWish(simulation);
const wishForm=document.querySelector<HTMLFormElement>('[data-wish]')!;
function showWish(next:Journey|null){
  setWish(next);
  form.closest('.travel-box')!.toggleAttribute('data-occupied',!wishForm.hidden);
}
const providerBooking=document.querySelector<HTMLDetailsElement>('[data-booking]');
const providerFrame=document.querySelector<HTMLIFrameElement>('[data-booking-frame]');
const directLink=document.querySelector<HTMLAnchorElement>('[data-direct-link]');
const handoff=document.querySelector<HTMLAnchorElement>('[data-preview-handoff]');
const guestDestination=handoff?.href;
const taxChoice=document.querySelector<HTMLInputElement>('#tax-special')!;
const taxLink=handoff ? document.createElement('a') : null;
if(taxLink){
  taxChoice.closest('label')!.hidden=true;
  taxChoice.disabled=true;
  taxLink.textContent='Kurabgabe im geschützten Test anpassen';
  taxChoice.closest('label')!.after(taxLink);
}
let entryStep:string|null=null;
let requestedForm=false;
let openingCounted=false;
function openDirectForm(){
  requestedForm=true;
  renderPrice();
  const target=preview.hidden ? document.querySelector<HTMLElement>('#tax-special')! : preview.querySelector<HTMLElement>('h2')!;
  target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
}
(directLink ?? document.querySelector('[data-preview-link] a'))?.addEventListener('click',event=>{event.preventDefault();openDirectForm();});
let correcting=false;
let preserveTax=false;
const updatePreview = initBookingPreview(preview, counts=>{
  const params=new URLSearchParams({arrival:arrival.value,departure:departure.value});
  for(const [key,n] of Object.entries(counts))params.set(key,String(n));
  if(!readSaphirJourney(params) || arrivalStatus(arrival.value)!=='regular')return false;
  for(const [key,n] of Object.entries(counts))field(key).value=String(n);
  correcting=true;preserveTax=true;
  try {return applyForm();} finally {preserveTax=false;}
},()=>void checkPrice());
let travel:Journey|null = null;
let quote:any = null, tax:any = null;
let extras = emptyExtras();
let request:AbortController|null = null;
let generation = 0, checked = false;
let accepted = new Map<string,string>();
const date = (value:string) => new Date(`${value}T12:00:00Z`).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'});
const emitTravel = () => document.dispatchEvent(new CustomEvent('saphir-travel-change',{detail:preserveTax && travel ? {...travel,preserveTax:true} : travel}));
const readForm = () => readSaphirJourney(new URLSearchParams(Object.fromEntries(['arrival','departure',...partyKeys].map(k=>[k,field(k).value]))));
let boxVisible=false;
function updateBar(){
  bar.toggleAttribute('data-box-visible',boxVisible && !quote && !bar.contains(document.activeElement));
}
bar.addEventListener('focusout',()=>queueMicrotask(updateBar));
function showState(title:string,description:string) {
  price.textContent=title; status.textContent=description; primary.querySelector('[data-result-title]')!.textContent=title;
  const amount = primary.querySelector<HTMLElement>('[data-result-amount]')!;
  amount.hidden = !quote;
  amount.textContent = quote ? euro(quote.totalCents) : '';
  primary.querySelector('[data-result-description]')!.textContent=(quote?'':' · ')+description;
  primary.toggleAttribute('data-available',Boolean(quote));
}
function renderPrice(failure?:string) {
  updateBar();
  const calendarOffer=document.querySelector<HTMLElement>('[data-rate-calendar] [data-offer]');
  if(calendarOffer){
    if(quote && travel){
      const taxCents=compatibleTax(tax,travel) ? tax.cents : null;
      renderCalendarPrice(calendarOffer,travel,quote,taxCents,'#optional-title','Kurabgabe');
    }else calendarOffer.replaceChildren();
  }
  breakdown.hidden = !quote; empty.hidden = Boolean(quote);
  flow.hidden = !quote && !correcting;
  flow.toggleAttribute('data-repricing',!quote && correcting);
  action.hidden=false;
  if (!quote) { updatePreview(null, travel, failure); if(providerBooking)providerBooking.open=false; return; }
  const write = (selector:string,value:string) => { breakdown.querySelector<HTMLElement>(selector)!.textContent=value; };
  const validTax = compatibleTax(tax,travel) && tax.adults16===travel?.adults16 && tax.children15===travel?.children15;
  write('[data-base-price]',euro(quote.baseCents)); write('[data-short-price]',euro(quote.shortStayCents));
  write('[data-extras-price]',euro(extrasCents(extras)));
  const names:Record<string,string>={linen:'Bettwäsche',towels:'Handtuchpaket',cot:'Babybett',chair:'Hochstuhl',dogs:'Hund'};
  write('[data-extras-description]',Object.entries(extras).filter(([,n])=>n>0).map(([key,n])=>`${n} × ${names[key]}`).join(' · ') || 'Keine ausgewählt');
  write('[data-tax-price]',validTax?euro(tax.cents):'Noch nicht berechenbar');
  write('[data-sum-label]',validTax?'Voraussichtliche Aufenthaltsgesamtkosten':'Zwischensumme ohne Kurabgabe');
  const total = euro(quote.totalCents+extrasCents(extras)+(validTax?tax.cents:0));
  preview.hidden = !validTax || !requestedForm;
  if(simulation && !openingCounted && !preview.hidden){
    openingCounted=true;
    void fetch('/pilot/direct/form-open',{method:'POST',credentials:'same-origin',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:'{}'}).catch(()=>{});
  }
  action.hidden=simulation && !preview.hidden;
  for(const [selector,hide] of [['[data-short-price]',!quote.shortStayCents],['[data-extras-price]',!extrasCents(extras)],['[data-tax-price]',validTax && tax.cents===0]] as const){
    breakdown.querySelector(selector)!.parentElement!.hidden=Boolean(hide);
  }
  const link=document.querySelector<HTMLElement>('[data-preview-link]') || directLink;
  if(link)link.hidden=!validTax || (simulation && !preview.hidden);
  write('[data-price-sum]',total);
  price.textContent = total;
  status.textContent = stayPriceLabel(false,validTax?tax.cents:null,extrasCents(extras));
  if(handoff && travel && taxLink){
    handoff.href=guestEntryURL(travel,extras,'formular',guestDestination);
    taxLink.href=guestEntryURL(travel,extras,'auswahl',guestDestination);
  }
  if (validTax) updatePreview({travel: travel!, quote, extras, taxCents: validTax ? tax.cents : null,
    totalCents: validTax ? quote.totalCents + extrasCents(extras) + tax.cents : null});
  else updatePreview(null,travel,'Die Kurabgabe ist noch offen.');

}
function updateExtras() {
  const previous = extras.linen;
  if(travel)extras=selectedExtras(extras,travel.guests);
  for (const input of extraFields) {
    input.disabled=!travel;
    if (input.dataset.extra==='linen') for (const option of input.options) option.disabled=Number(option.value)>(travel?.guests || 0);
    input.value=String(extras[input.dataset.extra!]);
  }
  extraNote.textContent=previous!==extras.linen?'Die Bettwäschemenge wurde an deine kleinere Reisegruppe angepasst.':travel?'Deine Vorauswahl wird in der Kostenübersicht berücksichtigt. Bis zu acht Handtuchpakete sind auswählbar.':'Bitte zuerst oben deine Reisegruppe angeben.';
}
function updateURL(next:Journey|null) {
  const url=searchTravelURL(location.href,next,location.origin);
  if(!simulation)syncTravelNavigation(next);
  back.href=searchTravelURL(back.href,next,location.origin).href;
  history.replaceState(null,'',url);
}
function acceptJourney(next:Journey|null) {
  showWish(null);clearTimeout(timer);generation++;request?.abort();request=null;travel=next;quote=null;tax=null;checked=false;
  action.disabled=false;action.textContent=automatic?'Reisedaten ändern':'Preis prüfen'; submit.disabled=false;submit.hidden=automatic;
  accepted=new Map(['arrival','departure',...partyKeys].map(k=>[k,field(k).value]));
  groupNote.textContent=next?`Deine Reisegruppe: ${next.totalPeople} ${next.totalPeople===1?'Person':'Personen'} insgesamt · ${next.guests} ${next.guests===1?'regulärer Schlafplatz':'reguläre Schlafplätze'}.`:'Bitte vervollständige die drei Altersgruppen. Kleinkinder bis 2 Jahre zählen nicht zur regulären Belegung.';
  const dates=next ? `${date(next.arrival)} – ${date(next.departure)}` : '';
  const party=next ? `${next.adults16} ${next.adults16===1?'Erwachsener':'Erwachsene'} · ${next.children3to15} ${next.children3to15===1?'Kind':'Kinder'} · ${next.infants2} ${next.infants2===1?'Kleinkind':'Kleinkinder'}` : '';
  summary.textContent=next ? dates+' · '+party : 'Reisedaten vervollständigen';
  document.querySelector('[data-occupied-party]')!.textContent=party;
  const nights=next ? stayNights(next) : 0;
  document.querySelector('[data-occupied-dates]')!.textContent=next ? dates+' · '+nights+(nights===1?' Nacht':' Nächte') : '';
  document.querySelector('[data-journey-note]')!.textContent=next
    ? 'Deine Reisedaten haben wir übernommen. Stelle dir jetzt deinen Aufenthalt ganz nach deinen Wünschen zusammen.'
    : 'Wähle deinen Reisezeitraum und gib an, wer mitreist.';
  showState('Deine Nordsee-Auszeit',next?(automatic?'Wir prüfen deinen Wunschtermin …':'Schau jetzt, ob dein Wunschtermin verfügbar ist und was dein Aufenthalt kostet.'):'Wähle deinen Reisezeitraum und deine Reisegruppe.');
  empty.textContent='Prüfe oben deinen Reisezeitraum, um die Kostenübersicht zu sehen.';
  updateURL(next);updateExtras();renderPrice();emitTravel();
}
function validate() {
  arrival.min=todayISO();departure.min=addDays(arrival.value||arrival.min,1);
  departure.setCustomValidity(arrival.value && departure.value && departure.value<=arrival.value?'Die Abreise muss nach der Anreise liegen.':'');
  const a=field('adults16'),c=field('children3to15');
  const sum=Number(a.value)+Number(c.value);
  c.setCustomValidity(a.value!=='' && c.value!=='' && (sum<1 || sum>4)?'Bitte wähle eine bis vier Personen ab 3 Jahren.':'');
}
function applyForm() {
  validate();
  const next=readForm();
  const unchanged=JSON.stringify(next)===JSON.stringify(travel) && [...accepted].every(([k,v])=>field(k).value===v);
  if(unchanged)return true;
  const frame=providerFrame;
  const newURL=smoobuApartmentURL(apartmentBooking.saphir.apartmentId,next).href;
  if(frame?.hasAttribute('src') && frame.src!==newURL && !window.confirm('Reisedaten ändern? Angaben, die du bereits im Buchungsformular gemacht hast, gehen dabei verloren.')) {
    for(const [key,value] of accepted)field(key).value=value;
    validate();return false;
  }
  if(!preserveTax){entryStep=null;correcting=false;requestedForm=false;openingCounted=false;}
  acceptJourney(next);if(automatic && next)timer=setTimeout(()=>void checkPrice(),300);return true;
}
async function checkPrice() {
  if(!travel || request || quote || arrivalStatus(travel.arrival)!=='regular')return;
  clearTimeout(timer);
  showWish(null);
  const selected=travel,run=++generation;
  request?.abort();const controller=new AbortController();request=controller;
  const focusOnCheck=document.activeElement===submit;
  action.disabled=true;submit.disabled=true;quote=null;checked=false;renderPrice();
  showState('Wird geprüft …','Preis & Verfügbarkeit');
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    if(!bar.dataset.endpoint)throw Error('No endpoint');
    // Regular occupancy only: infants remain in the journey but not API guests.
    const url=travelURL(bar.dataset.endpoint,selected,location.origin);
    const response=await fetch(url,{signal:controller.signal,cache:'no-store',credentials:preview.hasAttribute('data-server-simulation')?'same-origin':'omit',redirect:'error',headers:{Accept:'application/json'}});
    if(!response.ok)throw Error('Unavailable');
    const item=saphirResult(await response.json(),selected);
    if(run!==generation)return;
    if(item.status==='unavailable')showWish({...selected});
    checked=true;
    if(item.status==='available') {
      quote=item.quote;
      showState('Unterkunftspreis',`Freie Fahrt – wenn das mal kein gutes Zeichen ist! Dein Wunschtermin ist verfügbar. · ${quote.nights} Nächte · Unterkunft${quote.shortStayCents ? ` inkl. ${euro(quote.shortStayCents)} Zuschlag` : ''} · ohne Kurabgabe und optionale Leistungen`);
      automatic=true;submit.hidden=true;editor.open=false;action.textContent='Zur Buchung';
    } else {
      showState(item.status==='minimum_stay'?minimumStayMessage(item.minimumNights,selected):item.status==='unavailable'?'Hier hat schon jemand Anker geworfen. Leider ist dein Wunschtermin belegt.':item.status==='restriction'?'Nicht direkt buchbar':'Preis derzeit nicht abrufbar',item.status==='minimum_stay'?'Frag Iris, ob eine kürzere Buchung möglich ist.':'Prüfe einen anderen Zeitraum.');
      editor.open=wishForm.hidden;
      submit.hidden=!wishForm.hidden;
      action.textContent='Zeitraum ändern';empty.textContent=price.textContent;
      if(!wishForm.hidden && focusOnCheck && (document.activeElement===document.body || document.activeElement===submit)){
        document.querySelector<HTMLButtonElement>('.wish-edit')!.focus({preventScroll:true});
      }
    }
    renderPrice(quote?undefined:price.textContent || 'Kein Angebot verfügbar.');
    if(quote && entryStep){
      if(entryStep==='formular')openDirectForm();
      else {
        taxChoice.focus({preventScroll:true});
        taxChoice.scrollIntoView({block:'center'});
      }
      entryStep=null;
    }
  } catch {
    if(run!==generation)return;
    showState('Preis derzeit nicht abrufbar','Iris hilft: 0172 7952082');
    empty.textContent='Bitte versuche es erneut oder frag Iris.';action.textContent='Erneut prüfen';renderPrice('Preis derzeit nicht abrufbar. Bitte erneut prüfen.');
  } finally {clearTimeout(timeout);if(run===generation){action.disabled=false;submit.disabled=false;request=null;}}
}
document.addEventListener('booking-window-closed',()=>{
  showWish(null);clearTimeout(timer);generation++;request?.abort();request=null;quote=null;checked=false;correcting=false;renderPrice();
  action.disabled=false;submit.disabled=false;action.textContent='Persönlich anfragen';
  showState('Auf Anfrage','Für diese Anreise bitte persönlich melden.');
});
document.querySelector('.wish-edit')!.addEventListener('click',editTravel);
function editTravel(){if(!wishForm.hidden){showWish(null);submit.hidden=false;}editor.open=true;document.getElementById('saphir-price-entry')!.scrollIntoView({block:'start'});arrival.focus({preventScroll:true});}
bar.querySelector('[data-edit-travel]')!.addEventListener('click',editTravel);
form.addEventListener('input',()=>{validate();if(!providerFrame?.hasAttribute('src'))applyForm();});
form.addEventListener('change',applyForm);
// Segment editing can emit change while the year is still being typed.
let typingArrival=false;
function advanceToDeparture(){
  if(document.activeElement!==arrival || arrivalStatus(arrival.value)!=='regular' || !arrival.validity.valid)return;
  departure.focus();
  try { departure.showPicker?.(); } catch { /* Focus still permits manual date entry. */ }
}
arrival.addEventListener('pointerdown',()=>{typingArrival=false;});
arrival.addEventListener('focus',()=>{typingArrival=false;});
arrival.addEventListener('keydown',event=>{
  if(event.key==='Enter' && typingArrival && arrivalStatus(arrival.value)==='regular'){
    event.preventDefault();advanceToDeparture();
  } else if(/^\d$/.test(event.key) || ['ArrowUp','ArrowDown','Backspace','Delete'].includes(event.key)){
    typingArrival=true;
  }
});
arrival.addEventListener('change',()=>{if(!typingArrival)advanceToDeparture();});
form.addEventListener('submit',event=>{event.preventDefault();if(!applyForm() || !form.reportValidity() || !travel)return;void checkPrice();});
action.addEventListener('click',()=>{
  if(!travel || (checked && !quote)){editTravel();return;}
  if(!quote){void checkPrice();return;}
  if(simulation){openDirectForm();return;}
  if(handoff){location.assign(handoff.href);return;}
  const booking=document.querySelector<HTMLDetailsElement>('[data-booking]')!;booking.open=true;booking.scrollIntoView({block:'start'});booking.querySelector<HTMLElement>('summary')!.focus({preventScroll:true});
});
for(const input of extraFields)input.addEventListener('change',()=>{extras={...extras,[input.dataset.extra!]:Number(input.value)};updateExtras();renderPrice();});
document.addEventListener('saphir-tax-result',event=>{tax=(event as CustomEvent).detail;renderPrice();});
document.addEventListener('saphir-journey-request',emitTravel);
// Shared anchor and keyboard-focus clearance; no additional journey selector.
document.documentElement.classList.add('saphir-page');
const header=document.querySelector<HTMLElement>('.site-header')!;
const box=document.querySelector<HTMLElement>('.travel-box')!;
let observer:IntersectionObserver|undefined;
let observedHeaderHeight=-1;
const measure=()=>{
  const h=Math.ceil(header.getBoundingClientRect().height),b=getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().height:0;
  if('IntersectionObserver' in window && observedHeaderHeight!==h){
    observedHeaderHeight=h;
    observer?.disconnect();
    observer=new IntersectionObserver(([entry])=>{
      boxVisible=entry.isIntersecting;
      updateBar();
    },{rootMargin:`-${h}px 0px 0px 0px`});
    observer.observe(box);
  }
  document.documentElement.style.setProperty('--saphir-header-height',`${h}px`);
  document.documentElement.style.setProperty('--saphir-scroll-offset',`${Math.ceil(h+b+18)}px`);
};
new ResizeObserver(measure).observe(header);new ResizeObserver(measure).observe(bar);window.addEventListener('resize',measure);measure();
document.addEventListener('focusin',event=>{
  const element=event.target as HTMLElement;if(!element.matches(':focus-visible') || element.closest('dialog,.site-header,[data-saphir-booking]'))return;
  const limit=header.getBoundingClientRect().bottom+(getComputedStyle(bar).visibility==='visible' && getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().height:0);
  const rect=element.getBoundingClientRect();if(rect.top<limit && rect.bottom>0)element.scrollIntoView({block:'center'});
});
function restore(){
  const params=new URLSearchParams(location.search),legacy=saphirTravel(params),next=readSaphirJourney(params);
  for(const key of ['arrival','departure'])field(key).value=validDate(params.get(key))?params.get(key)!:'';
  for(const key of partyKeys)field(key).value=next?String(next[key]):key!=='adults16' && !legacy ? (params.get(key) ?? '0') : '';
  const entry=simulation && readEntry(location.hash,next);
  if(entry){
    extras=entry.extras;
    entryStep=entry.step;
    history.replaceState(null,'',location.pathname+location.search);
  }
  automatic=Boolean(next);editor.open=!next;
  acceptJourney(next);
  if(next)void checkPrice();
  if(!next && legacy){
    const url=travelURL(location.href,legacy,location.origin);history.replaceState(null,'',url);
    groupNote.textContent=`Übernommen: ${legacy.guests} Personen. Bitte gib einmal an, wie viele davon ab 16, 3–15 bzw. bis 2 Jahre alt sind. Es wird keine Aufteilung angenommen.`;
  }
  validate();
}
window.addEventListener('pagehide',()=>{showWish(null);clearTimeout(timer);generation++;request?.abort();request=null;});
window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
restore();
