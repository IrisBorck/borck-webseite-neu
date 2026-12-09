import {syncTravelNavigation} from './travel-navigation';
import {referenceNight} from '../lib/reference-night.mjs';
import {addDays,arrivalStatus,bookingWindow} from '../lib/booking-window.mjs';
import { partyKeys, readParty, readSearchTravel, searchTravelURL, partySummary } from '../lib/search-party.mjs';
import { readTravel, todayISO, travelURL } from '../lib/travel-search.mjs';
import { accommodationQuote, minimumStayMessage, stayNights } from '../lib/apartment-quotes.mjs';
type Travel = {arrival:string;departure:string;guests:number;adults16:number;children3to15:number;infants2:number;totalPeople:number};
type Result = {id:string;status:string;baseCents?:number;currency?:string;minimumNights?:number};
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
let referenceGeneration=0;
let expireNight:ReturnType<typeof setTimeout>;
function clearSummary(){
  summary.textContent=cards.length+' Apartments zur Auswahl';
  for(const [index,card] of cards.entries())if(grid.children[index]!==card)grid.insertBefore(card,grid.children[index]);
}
function resetNight(){
  referenceGeneration++;
  clearTimeout(expireNight);
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-reference-night]')){
    button.hidden=Boolean(departure.value || (arrival.value && arrivalStatus(arrival.value)!=='regular'));
    button.disabled=false;
  }
}
for(const button of document.querySelectorAll<HTMLButtonElement>('[data-reference-night]')){
  button.addEventListener('click',async()=>{
    const run=++referenceGeneration;
    button.disabled=true;
    const card=button.closest<HTMLElement>('[data-directory-apartment]')!;
    const label=card.querySelector<HTMLElement>('[data-card-status]')!;
    const id=card.dataset.directoryApartment!;
    const date=arrival.value || bookingWindow().first;
    label.textContent='Tagespreis wird geprüft …';
    try{
      const url=new URL('calendar',form.dataset.endpoint);
      url.search=new URLSearchParams({apartment:id,month:date.slice(0,7)}).toString();
      const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error();
      const night=referenceNight(await response.json(),id,date);
      if(run!==referenceGeneration)return;
      if(!night)throw Error();
      label.textContent=night.text;
      clearTimeout(expireNight);
      expireNight=setTimeout(()=>{if(run===referenceGeneration)label.textContent='Tagespreis bitte erneut prüfen.';},night.expires-Date.now());
    }catch{if(run===referenceGeneration)label.textContent='Für diesen Tag ist kein bestätigter Tagespreis verfügbar.';}
    finally{if(run===referenceGeneration)button.disabled=false;}
  });
}
let controller:AbortController|null=null;
let generation=0;
let timer:ReturnType<typeof setTimeout>|undefined;
let observed="";
const fingerprint=()=>JSON.stringify([...new FormData(form)]);
const currentTravel=()=>readSearchTravel(new URLSearchParams(new FormData(form) as any)) as Travel|null;
function cardState(card:HTMLElement,message:string) {
  card.querySelector<HTMLElement>('[data-card-status]')!.textContent=message;
  card.querySelector<HTMLElement>('[data-card-status]')!.hidden=false;
  for(const selector of ['[data-card-price]','[data-card-fee]','[data-card-tax]','[data-card-contact]']) card.querySelector<HTMLElement>(selector)!.hidden=true;
  card.classList.remove('capacity-mismatch','is-unavailable');
}
const originalTargets=new Map(links.map(link=>[link,link.href]));
function updateLinks(travel:Travel|null) {
  syncTravelNavigation(travel);
  const restricted=['request','past'].includes(arrivalStatus(arrival.value));
  links.forEach(link=>{
    const url=searchTravelURL(originalTargets.get(link)!,travel,location.origin);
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
  clearSummary(); resetNight();
  clearTimeout(timer); generation++; controller?.abort(); controller=null;
  results.removeAttribute('aria-busy');
  arrival.min=todayISO(); departure.min=addDays(arrival.value||arrival.min,1);
  departure.setCustomValidity(arrival.value&&departure.value&&departure.value<=arrival.value?'Die Abreise muss nach der Anreise liegen.':'');
  const party=readParty(new URLSearchParams(new FormData(form) as any));
  partyField('children3to15').setCustomValidity(party ? '' : 'Bitte gib ganze, nicht negative Zahlen und insgesamt eine bis fünf Personen ab 3 Jahren an.');
  form.querySelector<HTMLElement>('[data-party-note]')!.textContent=party ? partySummary(party) : 'Bitte vervollständige deine Reisegruppe. Kleinkinder bis 2 Jahre zählen nicht zur regulären Maximalbelegung.';
  const travel=currentTravel(); updateLinks(travel);
  history.replaceState(null,'',searchTravelURL(location.href,travel,location.origin));
  status.textContent=travel?'Preise und Verfügbarkeit werden aktualisiert …':'Wähle deinen Reisezeitraum und deine Reisegruppe.';
  cards.forEach(card=>cardState(card,'Preis & Verfügbarkeit nach Reisedatum'));
}
function render(card:HTMLElement,item:Result,travel:Travel) {
  if(item.status==='available') {
    const quote=accommodationQuote(item.baseCents,travel);
    cardState(card,'');
    card.querySelector<HTMLElement>('[data-card-status]')!.hidden=true;
    const price=card.querySelector<HTMLElement>('[data-card-price]')!;
    price.textContent=`${quote.nights} ${quote.nights===1?'Nacht':'Nächte'} · ${euro.format(quote.totalCents/100)} Unterkunftspreis`;
    price.hidden=false;
    if(quote.shortStayCents) {
      const note=card.querySelector<HTMLElement>('[data-card-fee]')!;
      note.textContent=`inkl. ${euro.format(quote.shortStayCents / 100)} Kurzreisezuschlag`; note.hidden=false;
    }
    card.querySelector<HTMLElement>('[data-card-tax]')!.hidden=false;
  } else if(item.status==='unavailable') {
    cardState(card,'Gewünschter Zeitraum nicht verfügbar'); card.classList.add('is-unavailable');
  } else if(item.status==='minimum_stay') {
    cardState(card,minimumStayMessage(item.minimumNights,travel));
    card.querySelector<HTMLElement>('[data-card-contact]')!.hidden=false;
  } else if(item.status==='capacity') {
    cardState(card,`Für ${travel.guests} Personen ab 3 Jahren zu klein`); card.classList.add('capacity-mismatch');
  } else if(item.status==='restriction') {
    cardState(card,'Für diese Reisedaten nicht direkt buchbar');
  } else if(item.status==='price_unknown') {
    cardState(card,'Preis derzeit nicht abrufbar');
  } else cardState(card,'Verfügbarkeit derzeit nicht abrufbar');
}
function checkedResults(data:any,travel:Travel):Result[] {
  if(!data || data.travel?.arrival!==travel.arrival || data.travel?.departure!==travel.departure || data.travel?.guests!==travel.guests || !Array.isArray(data.apartments) || data.apartments.length!==cards.length) throw Error('Invalid response');
  const expected=new Set(cards.map(c=>c.dataset.directoryApartment));
  for(const item of data.apartments) {
    if(!item || !expected.delete(item.id) || !['available','unavailable','minimum_stay','capacity','restriction','price_unknown','unknown'].includes(item.status)) throw Error('Invalid result');
    if(item.status==='available' && (item.currency!=='EUR' || !Number.isSafeInteger(item.baseCents) || item.baseCents<0)) throw Error('Invalid price');
    if(item.status==='minimum_stay' && (!Number.isSafeInteger(item.minimumNights) || item.minimumNights<=stayNights(travel))) throw Error('Invalid minimum stay');
  }
  return data.apartments;
}
async function search() {
  arrival.min=todayISO();
  if(!form.checkValidity()) return;
  const travel=currentTravel(); if(!travel) return;
  if(arrivalStatus(travel.arrival)!=='regular'){
    status.textContent='Für diese Anreise bitte persönlich anfragen.';
    cards.forEach(card=>cardState(card,'Auf Anfrage'));return;
  }
  controller?.abort(); const request=new AbortController(); controller=request;
  const run=++generation;
  updateLinks(travel); history.replaceState(null,'',searchTravelURL(location.href,travel,location.origin));
  cards.forEach(card=>cardState(card,'Wird geprüft …'));
  status.textContent='Preise und Verfügbarkeit werden aktualisiert …';
  results.setAttribute('aria-busy','true');
  const timeout=setTimeout(()=>request.abort(),12000);
  try {
    const endpoint=form.dataset.endpoint;
    if(!endpoint) throw Error('Search is not configured');
    const url=travelURL(endpoint,travel,location.origin);
    const response=await fetch(url,{signal:request.signal,cache:'no-store',credentials:'omit',redirect:'error',headers:{Accept:'application/json'}});
    if(!response.ok) throw Error('Search unavailable');
    const items=checkedResults(await response.json(),travel);
    if(run!==generation) return;
    const byId=new Map(items.map(item=>[item.id,item]));
    const ranked=cards.map(card=>{
      const item=byId.get(card.dataset.directoryApartment!)!;
      const tooSmall=Number(card.dataset.guests)<travel.guests;
      render(card,tooSmall?{...item,status:'capacity'}:item,travel);
      const rank=tooSmall || item.status==='capacity'?3:item.status==='available'?0:
        ['unknown','price_unknown'].includes(item.status)?1:2;
      if(rank===2)card.classList.add('is-unavailable');
      return {card,rank};
    }).sort((a,b)=>a.rank-b.rank);
    for(const [index,{card}] of ranked.entries())if(grid.children[index]!==card)grid.insertBefore(card,grid.children[index]);
    const available=ranked.filter(item=>item.rank===0).length;
    summary.textContent=available+' von '+cards.length+' Apartments als verfügbar bestätigt';
    const unknown=items.some(item=>['unknown','price_unknown'].includes(item.status));
    status.textContent=unknown?'Nicht alle Angaben konnten abgerufen werden.':'Preise und Verfügbarkeit wurden aktualisiert.';
  } catch {
    if(run!==generation) return;
    cards.forEach(card=>cardState(card,'Preis & Verfügbarkeit derzeit nicht abrufbar'));
    status.textContent='Die Suche ist gerade nicht möglich. Ruf Iris an: 0172 7952082.';
  } finally {
    clearTimeout(timeout);
    if(run===generation) {controller=null;results.removeAttribute('aria-busy');}
  }
}
arrival.min=todayISO(); departure.min=addDays(arrival.min,1);
function changed() {
  const key=fingerprint(); if(key===observed)return;
  observed=key; invalidate();
  if(currentTravel() && form.checkValidity())timer=setTimeout(()=>void search(),300);
}
form.addEventListener('input',changed);
form.addEventListener('change',changed);
form.addEventListener('submit',event=>{event.preventDefault();changed();});
document.querySelector('#clear-search')!.addEventListener('click',()=>{form.reset();invalidate();observed=fingerprint();arrival.focus();});
function restoreSearch() {
  const params=new URLSearchParams(location.search), restored=readSearchTravel(params);
  const legacy=!partyKeys.some(key=>params.has(key)) ? readTravel(params) : null;
  arrival.value=restored?.arrival || legacy?.arrival || ''; departure.value=restored?.departure || legacy?.departure || '';
  for(const key of partyKeys) partyField(key).value=restored ? String(restored[key]) : legacy ? '' : key==='adults16' ? '2' : '0';
  invalidate(); observed=fingerprint();
  if(legacy) form.querySelector<HTMLElement>('[data-party-note]')!.textContent=`Übernommen: ${legacy.guests} Personen. Bitte ergänze die drei Altersgruppen; es wird keine Aufteilung angenommen.`;
  if(restored) void search();
}
document.addEventListener('booking-window-closed',()=>{
  clearSummary();resetNight();updateLinks(currentTravel());clearTimeout(timer);generation++;controller?.abort();controller=null;results.removeAttribute('aria-busy');
  status.textContent='Für diese Anreise bitte persönlich anfragen.';
  cards.forEach(card=>cardState(card,'Auf Anfrage'));
});
restoreSearch();
window.addEventListener('pageshow',event=>{if(event.persisted) restoreSearch();else updateLinks(currentTravel());});
window.addEventListener('pagehide',()=>{clearTimeout(timer);generation++;controller?.abort();controller=null;});
