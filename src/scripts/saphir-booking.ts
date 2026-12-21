import {validatedOffers} from './calendar-offer';
import {setupAlternatives,departureOption,linkDateFields,offerClock,setupTravelBar,showBreakdown} from './detail-travel';
import {renderCalendarPrice} from './calendar-price';
import {navigationURL,readPartyOnly,syncTravelNavigation} from './travel-navigation';
import {guestEntryURL, readEntry} from '../lib/saphir-handoff.mjs';
import {setupWish} from './availability-wish';
import { initBookingPreview } from './booking-preview';
import {addDays,arrivalStatus} from '../lib/booking-window.mjs';
import { todayISO, travelURL, validDate, smoobuApartmentURL } from '../lib/travel-search.mjs';
import { saphirTravel, readSaphirJourney, saphirResult, emptyExtras, selectedExtras } from '../lib/saphir-travel.mjs';
import { partyKeys, readParty, readSearchTravel } from '../lib/search-party.mjs';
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
const preview = document.querySelector<HTMLElement>('[data-booking-preview]');
const simulation=preview?.hasAttribute('data-server-simulation')===true;
const setWish=setupWish(simulation);
const wishForm=document.querySelector<HTMLFormElement>('[data-wish]');
const hasWish=()=>wishForm?.hidden===false;
function showWish(next:Journey|null){
  setWish(next);
  form.closest('.travel-box')!.toggleAttribute('data-occupied',hasWish());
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
  if(!preview)return;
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
const updatePreview = preview ? initBookingPreview(preview, counts=>{
  const params=new URLSearchParams({arrival:arrival.value,departure:departure.value});
  for(const [key,n] of Object.entries(counts))params.set(key,String(n));
  if(!readSaphirJourney(params) || arrivalStatus(arrival.value)!=='regular')return false;
  for(const [key,n] of Object.entries(counts))field(key).value=String(n);
  correcting=true;preserveTax=true;
  try {return applyForm();} finally {preserveTax=false;}
},()=>void checkPrice()) : ()=>{};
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
  amount.hidden = true;
  amount.textContent = '';
  primary.querySelector('[data-result-description]')!.textContent=' · '+description;
  primary.removeAttribute('data-available');
}
function renderPrice(failure?:string) {
  updateBar();
  const calendarOffer=document.querySelector<HTMLElement>('[data-rate-calendar] [data-offer]');
  if(!quote || !travel)calendarOffer?.replaceChildren();
  breakdown.hidden = !quote; empty.hidden = Boolean(quote);
  flow.hidden = !quote && !correcting;
  flow.toggleAttribute('data-repricing',!quote && correcting);
  action.hidden=false;
  if (!quote) { updatePreview(null, travel, failure); if(providerBooking)providerBooking.open=false; return; }
  const {validTax,amount,extraCents}=showBreakdown(breakdown,price,status,quote,extras,tax,travel!);
  // The result, calendar, mobile bar and full breakdown refer to the same selection.
  primary.querySelector('[data-result-title]')!.textContent='Saphir · '+quote.nights+(quote.nights===1?' Nacht':' Nächte');
  const total=primary.querySelector<HTMLElement>('[data-result-amount]')!;
  total.hidden=false;
  total.textContent=euro(amount);
  primary.querySelector('[data-result-description]')!.textContent='Dein Wunschtermin ist verfügbar. '+status.textContent;
  primary.setAttribute('data-available','');
  if(calendarOffer && travel)renderCalendarPrice(calendarOffer,travel,quote,validTax?tax!.cents:null,'#optional-title','Kurabgabe',extraCents);
  if(preview)preview.hidden = !validTax || !requestedForm;
  if(simulation && preview && !openingCounted && !preview.hidden){
    openingCounted=true;
    void fetch('/pilot/direct/form-open',{method:'POST',credentials:'same-origin',referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:'{}'}).catch(()=>{});
  }
  action.hidden=simulation && preview?.hidden===false;
  const link=document.querySelector<HTMLElement>('[data-preview-link]') || directLink;
  if(link)link.hidden=!validTax || action.hidden;
  if(handoff && travel && taxLink){
    handoff.href=guestEntryURL(travel,extras,'formular',guestDestination);
    taxLink.href=guestEntryURL(travel,extras,'auswahl',guestDestination);
  }
  if (validTax) updatePreview({travel: travel!, quote, extras, taxCents: validTax ? tax.cents : null,
    totalCents: amount});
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
function updateURL(next:ReturnType<typeof readSearchTravel>) {
  let party=null;
  if(!simulation && !next){
    party=readParty(new URLSearchParams(partyKeys.map(k=>[k,field(k).value])));
    // Saphir has no five-person option. Keep an unrepresentable age band
    // exclusively in public return links, never substitute a smaller group.
    const incoming=readPartyOnly(new URLSearchParams(location.search));
    if(!party && incoming && Math.max(incoming.adults16,incoming.children3to15)>apartmentBooking.saphir.guests){
      party=incoming;
    }
  }
  const url=navigationURL(location.href,next,party);
  if(!simulation)syncTravelNavigation(next,party);
  if(new URL(back.href).origin===location.origin)back.href=navigationURL(back.href,next,party).href;
  history.replaceState(history.state,'',url);
}
const minimumButton=document.querySelector<HTMLButtonElement>('[data-minimum-option]')!;
const alternatives=setupAlternatives('saphir',back.href);
function removeSuggestion(){alternatives();departureOption(minimumButton,'',undefined,()=>{});}
// Protected checkout owns its own signed quote lifecycle. Never interrupt a pending checkout.
const publicClock=offerClock(()=>{
  removeSuggestion();showWish(null);quote=null;checked=false;correcting=false;
  action.textContent='Erneut prüfen';submit.hidden=false;
  showState('Preis erneut prüfen','Die letzte Abfrage ist abgelaufen. Deine Reisedaten bleiben erhalten.');
  renderPrice('Bitte prüfe deinen Aufenthalt erneut.');
});
document.addEventListener('click',event=>{
  if(event.target instanceof Element && event.target.closest('[data-preview-handoff],[data-book-saphir],[data-booking]') && publicClock.check()){
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
function acceptJourney(next:Journey|null) {
  removeSuggestion();publicClock.clear();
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
  back.textContent='Zurück zur Apartments-Übersicht';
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
  const selected=travel,run=++generation,start=Date.now(),tick=performance.now();
  publicClock.clear();removeSuggestion();
  request?.abort();const controller=new AbortController();request=controller;
  const focusOnCheck=document.activeElement===submit;
  action.disabled=true;submit.disabled=true;quote=null;checked=false;renderPrice();
  showState('Wird geprüft …','Preis & Verfügbarkeit');
  const timeout=setTimeout(()=>controller.abort(),12000);
  try {
    if(!bar.dataset.endpoint)throw Error('No endpoint');
    // Regular occupancy only: infants remain in the journey but not API guests.
    const url=travelURL(bar.dataset.endpoint,selected,location.origin);
    const response=await fetch(url,{signal:controller.signal,cache:'no-store',credentials:simulation?'same-origin':'omit',redirect:'error',headers:{Accept:'application/json'}});
    if(!response.ok || Number(response.headers?.get('Age')??0)!==0)throw Error('Unavailable');
    const data=await response.json();
    const item=saphirResult(data,selected);
    if(run!==generation)return;
    if(controller.signal.aborted || Date.now()-start>=12000 || performance.now()-tick>=12000 || arrivalStatus(selected.arrival)!=='regular')throw Error('Stale offer');
    if(!simulation)publicClock.watch(start,tick);
    if(item.status==='unavailable')showWish({...selected});
    checked=true;
    if(item.status==='available') {
      quote=item.quote;
      automatic=true;submit.hidden=true;editor.open=false;action.textContent=handoff?'Zur Simulation':'Zur Buchung';
    } else {
      showState(item.status==='minimum_stay'?minimumStayMessage(item.minimumNights,selected):item.status==='unavailable'?'Hier hat schon jemand Anker geworfen. Leider ist dein Wunschtermin belegt.':item.status==='restriction'?'Nicht direkt buchbar':'Preis derzeit nicht abrufbar',item.status==='minimum_stay'?'Frag Iris, ob eine kürzere Buchung möglich ist.':'Prüfe einen anderen Zeitraum.');
      if(item.status==='minimum_stay')departureOption(minimumButton,selected.arrival,item.minimumNights,day=>{
        if(selected!==travel || publicClock.check())return;
        departure.value=day;
        departure.dispatchEvent(new Event('input',{bubbles:true}));
        form.requestSubmit();
      });
      if(!simulation){
        // Saphir can also use single-unit responses. Only complete public batches qualify for alternatives.
        try {alternatives(selected,validatedOffers(data,selected));} catch {alternatives();}
      }
      editor.open=!hasWish();
      submit.hidden=hasWish();
      action.textContent='Zeitraum ändern';empty.textContent=price.textContent;
      if(hasWish() && focusOnCheck && (document.activeElement===document.body || document.activeElement===submit)){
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
  publicClock.clear();removeSuggestion();
  showWish(null);clearTimeout(timer);generation++;request?.abort();request=null;quote=null;checked=false;correcting=false;renderPrice();
  action.disabled=false;submit.disabled=false;action.textContent='Persönlich anfragen';
  showState('Auf Anfrage','Für diese Anreise bitte persönlich melden.');
});
document.querySelector('.wish-edit')!.addEventListener('click',editTravel);
function editTravel(){if(hasWish()){showWish(null);submit.hidden=false;}editor.open=true;document.getElementById('saphir-price-entry')!.scrollIntoView({block:'start'});arrival.focus({preventScroll:true});}
bar.querySelector('[data-edit-travel]')!.addEventListener('click',editTravel);
form.addEventListener('input',()=>{validate();if(!providerFrame?.hasAttribute('src'))applyForm();});
form.addEventListener('change',applyForm);
linkDateFields(arrival,departure);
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
setupTravelBar(bar,visible=>{boxVisible=visible;updateBar();});
function restore(){
  const params=new URLSearchParams(location.search),legacy=saphirTravel(params),next=readSaphirJourney(params);
  for(const key of ['arrival','departure'])field(key).value=validDate(params.get(key))?params.get(key)!:'';
  const party=next??(simulation ? null : readPartyOnly(params));
  for(const key of partyKeys)field(key).value=party?String(party[key]):key!=='adults16' && !legacy ? (params.get(key) ?? '0') : '';
  const entry=simulation && readEntry(location.hash,next);
  if(entry){
    extras=entry.extras;
    entryStep=entry.step;
    history.replaceState(history.state,'',location.pathname+location.search);
  }
  automatic=Boolean(next);editor.open=!next;
  acceptJourney(next);
  if(next)void checkPrice();
  const incoming=!simulation && !next ? readSearchTravel(params) : null;
  const compared=incoming??party;
  if(compared && compared.guests>apartmentBooking.saphir.guests){
    // Retain the full group for comparison only. Never reduce it for the protected checkout.
    if(incoming)updateURL(incoming);
    showState('Mehr Platz nötig','Saphir hat bis zu vier reguläre Schlafplätze.');
    groupNote.textContent='Für deine Suche mit '+compared.guests+' Personen ab 3 Jahren brauchst du mehr Platz. Deine Reisegruppe bleibt beim Vergleich erhalten.';
    back.textContent='Größere Wohnungen für diese Reise vergleichen';
  } else if(!next && legacy){
    const url=travelURL(location.href,legacy,location.origin);history.replaceState(history.state,'',url);
    groupNote.textContent=`Übernommen: ${legacy.guests} Personen. Bitte gib einmal an, wie viele davon ab 16, 3–15 bzw. bis 2 Jahre alt sind. Es wird keine Aufteilung angenommen.`;
  }
  validate();
}
window.addEventListener('pagehide',()=>{showWish(null);clearTimeout(timer);generation++;request?.abort();request=null;});
window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
restore();
