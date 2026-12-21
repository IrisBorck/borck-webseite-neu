import {suggestDeparture} from './stay-suggestion';
import {setupComparison} from './apartment-comparison';
import {fetchOffers,stayPrice,type Travel,type Result} from './calendar-offer';
import {navigationURL,readPartyOnly,syncTravelNavigation} from './travel-navigation';
import {addDays,arrivalStatus,bookingWindow} from '../lib/booking-window.mjs';
import { partyKeys, readParty, readSearchTravel, partySummary } from '../lib/search-party.mjs';
import { readTravel, todayISO } from '../lib/travel-search.mjs';
import { minimumStayMessage } from '../lib/apartment-quotes.mjs';
const form=document.querySelector<HTMLFormElement>('#directory-search')!;
const arrival=form.elements.namedItem('arrival') as HTMLInputElement;
const departure=form.elements.namedItem('departure') as HTMLInputElement;
const partyField=(key:string)=>form.elements.namedItem(key) as HTMLInputElement;
const status=document.querySelector<HTMLElement>('#travel-status')!;
const results=document.querySelector<HTMLElement>('#search-results')!;
const cards=[...document.querySelectorAll<HTMLElement>('[data-directory-apartment]')];
const links=[...document.querySelectorAll<HTMLAnchorElement>('[data-travel-link], [data-info-link]')];
const euro=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});
const summary=document.querySelector<HTMLElement>('#result-summary')!;
const grid=document.querySelector<HTMLElement>('.directory-cards')!;
const compare=setupComparison(cards,grid);
function clearSummary(){
  summary.textContent=cards.length+' Apartments zur Auswahl';

}
let controller:AbortController|null=null;
let generation=0;
let timer:ReturnType<typeof setTimeout>|undefined;
let expiry=0,monotonicExpiry=0;
let observed="";
const fingerprint=()=>JSON.stringify([...new FormData(form)]);
const currentTravel=()=>readSearchTravel(new URLSearchParams(new FormData(form) as any)) as Travel|null;
function cardState(card:HTMLElement,message:string) {
  card.querySelector<HTMLElement>('[data-card-status]')!.textContent=message;
  card.querySelector<HTMLElement>('[data-card-status]')!.hidden=false;
  for(const selector of ['[data-card-price]','[data-card-fee]','[data-card-tax]','[data-card-contact]']) card.querySelector<HTMLElement>(selector)!.hidden=true;
  card.querySelector('.check-longer-stay')?.remove();
  card.classList.remove('capacity-mismatch','is-unavailable');
}
const originalTargets=new Map(links.map(link=>[link,link.href]));
let hasParty=false;
function updateLinks(travel:Travel|null) {
  const party=hasParty && !travel ? readParty(new URLSearchParams(new FormData(form) as any)) : null;
  syncTravelNavigation(travel,party);
  history.replaceState(history.state,'',navigationURL(location.href,travel,party));
  const restricted=['request','past'].includes(arrivalStatus(arrival.value));
  links.forEach(link=>{
    const url=navigationURL(originalTargets.get(link)!,travel,party);
    if(restricted && link.hasAttribute('data-travel-link')){
      link.href='#directory-search';link.querySelector('[data-directory-label]')!.textContent='Persönlich anfragen';
    }else{
      link.href=url.href;
      if(link.hasAttribute('data-travel-link')){
        const name=link.closest('article')!.querySelector('h3')!.textContent;
        link.querySelector('[data-directory-label]')!.textContent='Apartment '+name+' ansehen';
      }
    }
  });
}
function invalidate() {
  clearSummary();
  expiry=monotonicExpiry=0;
  clearTimeout(timer); generation++; controller?.abort(); controller=null;
  results.removeAttribute('aria-busy');
  arrival.min=todayISO(); departure.min=addDays(arrival.value||arrival.min,1);
  departure.setCustomValidity(arrival.value&&departure.value&&departure.value<=arrival.value?'Die Abreise muss nach der Anreise liegen.':'');
  const party=readParty(new URLSearchParams(new FormData(form) as any));
  partyField('children3to15').setCustomValidity(party ? '' : 'Bitte gib ganze, nicht negative Zahlen und insgesamt eine bis fünf Personen ab 3 Jahren an.');
  form.querySelector<HTMLElement>('[data-party-note]')!.textContent=party ? partySummary(party) : 'Bitte vervollständige deine Reisegruppe. Kleinkinder bis 2 Jahre zählen nicht zur regulären Maximalbelegung.';
  const travel=currentTravel(); updateLinks(travel);
  status.textContent=travel?'Preise und Verfügbarkeit werden aktualisiert …':'Wähle deinen Reisezeitraum und deine Reisegruppe.';
  cards.forEach(card=>cardState(card,travel?'Wird geprüft …':'Preis & Verfügbarkeit nach Reisedatum'));
  compare.clear(travel);
}
function render(card:HTMLElement,item:Result,travel:Travel) {
  if(item.status==='available') {
    const {quote,taxCents,total}=stayPrice(item,travel);
    cardState(card,'');
    card.querySelector<HTMLElement>('[data-card-status]')!.hidden=true;
    const price=card.querySelector<HTMLElement>('[data-card-price]')!;
    price.textContent=total===null ? `${quote.nights} Nächte · ${euro.format(quote.totalCents/100)} ohne Kurabgabe` : `Gesamt ${euro.format(total/100)} für ${quote.nights} ${quote.nights===1?'Nacht':'Nächte'}`;
    price.hidden=false;
    if(quote.shortStayCents) {
      const note=card.querySelector<HTMLElement>('[data-card-fee]')!;
      note.textContent=`inkl. ${euro.format(quote.shortStayCents / 100)} Kurzreisezuschlag`; note.hidden=false;
    }
    const taxLine=card.querySelector<HTMLElement>('[data-card-tax]')!;
    taxLine.textContent=total===null?'Kurabgabe noch offen':
      euro.format(quote.totalCents/100)+' für den Aufenthalt + '+euro.format(taxCents!/100)+' reguläre Kurabgabe · ohne Extras';
    taxLine.hidden=false;
    return total;
  } else if(item.status==='unavailable') {
    cardState(card,'Gewünschter Zeitraum nicht verfügbar'); card.classList.add('is-unavailable');
  } else if(item.status==='minimum_stay') {
    cardState(card,minimumStayMessage(item.minimumNights,travel));
    card.querySelector<HTMLElement>('[data-card-contact]')!.hidden=false;
    suggestDeparture(card.querySelector<HTMLElement>('.card-result')!,form,travel,item.minimumNights!,
      ()=>expiry>Date.now() && monotonicExpiry>performance.now() && fingerprint()===observed);
  } else if(item.status==='capacity') {
    cardState(card,`Für ${travel.guests} Personen ab 3 Jahren zu klein`); card.classList.add('capacity-mismatch');
  } else if(item.status==='restriction') {
    cardState(card,'Für diese Reisedaten nicht direkt buchbar');
  } else if(item.status==='price_unknown') {
    cardState(card,'Preis derzeit nicht abrufbar');
  } else cardState(card,'Verfügbarkeit derzeit nicht abrufbar');
  return null;
}
async function search() {
  arrival.min=todayISO();
  if(!form.checkValidity()) return;
  const travel=currentTravel(); if(!travel) return;
  if(arrivalStatus(travel.arrival)!=='regular'){
    status.textContent='Für diese Anreise bitte persönlich anfragen.';
    cards.forEach(card=>cardState(card,'Auf Anfrage'));compare.clear(travel);return;
  }
  controller?.abort(); const request=new AbortController(); controller=request;
  const run=++generation;
  updateLinks(travel);
  cards.forEach(card=>cardState(card,'Wird geprüft …'));
  status.textContent='Preise und Verfügbarkeit werden aktualisiert …';
  results.setAttribute('aria-busy','true');
  const timeout=setTimeout(()=>request.abort(),12000);
  try {
    const endpoint=form.dataset.endpoint;
    if(!endpoint) throw Error('Search is not configured');
    const start=Date.now(),tick=performance.now();
    const items=await fetchOffers(travel,endpoint,request.signal);
    if(run!==generation) return;
    if(Date.now()-start>=12000 || performance.now()-tick>=12000)throw Error('Offer timeout');
    const byId=new Map(items.map(item=>[item.id,item]));
    const ranked=cards.map(card=>{
      const item=byId.get(card.dataset.directoryApartment!)!;
      const tooSmall=Number(card.dataset.guests)<travel.guests;
      const total=render(card,tooSmall?{...item,status:'capacity'}:item,travel);
      const rank=tooSmall || item.status==='capacity'?3:item.status==='available'?0:
        ['unknown','price_unknown'].includes(item.status)?1:2;
      if(rank===2)card.classList.add('is-unavailable');
      return {card,rank,total};
    });
    compare.show(travel,new Map(ranked.map(({card,rank,total})=>[card.id,{rank,total}])));
    const available=ranked.filter(item=>item.rank===0).length;
    summary.textContent=available+' von '+cards.length+' Apartments als verfügbar bestätigt';
    expiry=start+300000;monotonicExpiry=tick+300000;
    timer=setTimeout(refreshExpired,Math.max(1,Math.ceil(Math.min(expiry-Date.now(),monotonicExpiry-performance.now()))+1));
    const unknown=items.some(item=>['unknown','price_unknown'].includes(item.status));
    status.textContent=unknown?'Nicht alle Angaben konnten abgerufen werden.':'Preise und Verfügbarkeit wurden aktualisiert.';
  } catch {
    if(run!==generation) return;
    cards.forEach(card=>cardState(card,'Preis & Verfügbarkeit derzeit nicht abrufbar'));
    compare.clear(travel);
    status.textContent='Die Suche ist gerade nicht möglich. Ruf Iris an: 0172 7952082.';
  } finally {
    clearTimeout(timeout);
    if(run===generation) {controller=null;results.removeAttribute('aria-busy');}
  }
}
arrival.min=todayISO(); departure.min=addDays(arrival.min,1);
function refreshExpired(){
  if(!expiry || (Date.now()<expiry && performance.now()<monotonicExpiry))return;
  if(document.visibilityState==='hidden')return;
  invalidate();
  if(currentTravel() && form.checkValidity())void search();
}
document.addEventListener('visibilitychange',refreshExpired);
window.addEventListener('focus',refreshExpired);
function changed(event?:Event) {
  const key=fingerprint(); if(key===observed)return;
  // The suggested arrival is set automatically, even after clearing the search.
  hasParty ||= partyKeys.some(k=>partyField(k)===event?.target || partyField(k).value!==partyField(k).defaultValue);
  observed=key; invalidate();
  if(currentTravel() && form.checkValidity())timer=setTimeout(()=>void search(),300);
}
form.addEventListener('input',changed);
form.addEventListener('change',changed);
form.addEventListener('submit',event=>{event.preventDefault();changed();});
document.querySelector('#clear-search')!.addEventListener('click',()=>{form.reset();hasParty=false;invalidate();observed=fingerprint();arrival.focus();});
function restoreSearch() {
  const params=new URLSearchParams(location.search), restored=readSearchTravel(params);
  const party=restored??readPartyOnly(params);
  hasParty=!!party;
  const legacy=!partyKeys.some(key=>params.has(key)) ? readTravel(params) : null;
  arrival.value=restored?.arrival || legacy?.arrival || ''; departure.value=restored?.departure || legacy?.departure || '';
  for(const key of partyKeys) partyField(key).value=party ? String(party[key]) : legacy ? '' : key==='adults16' ? '2' : '0';
  invalidate(); observed=fingerprint();
  if(legacy) form.querySelector<HTMLElement>('[data-party-note]')!.textContent=`Übernommen: ${legacy.guests} Personen. Bitte ergänze die drei Altersgruppen; es wird keine Aufteilung angenommen.`;
  if(restored) void search();
}
document.addEventListener('booking-window-closed',()=>{
  expiry=monotonicExpiry=0;clearSummary();updateLinks(currentTravel());clearTimeout(timer);generation++;controller?.abort();controller=null;results.removeAttribute('aria-busy');
  status.textContent='Für diese Anreise bitte persönlich anfragen.';
  cards.forEach(card=>cardState(card,'Auf Anfrage'));
  compare.clear(currentTravel());
});
restoreSearch();
window.addEventListener('pageshow',event=>{if(event.persisted) restoreSearch();else updateLinks(currentTravel());});
window.addEventListener('pagehide',()=>{clearTimeout(timer);generation++;controller?.abort();controller=null;});
