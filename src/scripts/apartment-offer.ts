// Shared search and price preview. Only opted-in units render the separate
// checkout. Nothing is submitted when a guest merely opens an apartment.
import {initBookingPreview} from './booking-preview';
import {fetchOffers,stayPrice,type Travel} from './calendar-offer';
import {renderCalendarPrice} from './calendar-price';
import {departureOption,displayDate,linkDateFields,offerClock,setupAlternatives,setupTravelBar,showBreakdown} from './detail-travel';
import {navigationURL,readPartyOnly,syncTravelNavigation} from './travel-navigation';
import {bookingApartment,euro} from '../data/booking-policy.mjs';
import {minimumStayMessage,stayNights} from '../lib/apartment-quotes.mjs';
import {addDays,arrivalStatus} from '../lib/booking-window.mjs';
import {partyKeys,readParty,readSearchTravel} from '../lib/search-party.mjs';
import {readTravel,todayISO,validDate} from '../lib/travel-search.mjs';
import {emptyExtras,readApartmentJourney} from '../lib/saphir-travel.mjs';

const find=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const bar=find('[data-detail-offer]');
const unit=bookingApartment(bar.dataset.detailOffer);
const form=find<HTMLFormElement>('#detail-travel,#saphir-travel-form');
const field=(key:string)=>form.elements.namedItem(key) as HTMLInputElement|HTMLSelectElement;
const arrival=field('arrival') as HTMLInputElement,departure=field('departure') as HTMLInputElement;
const editor=find<HTMLDetailsElement>('[data-journey-editor]');
const submit=find<HTMLButtonElement>('button[form='+form.id+']');
const action=find<HTMLButtonElement>('[data-offer-action]');
const minimum=find<HTMLButtonElement>('[data-minimum-option]');
const primary=find('[data-primary-status]');
const review=find('[data-review-offer]');
const summary=find('[data-price-breakdown]');
const flow=find('[data-booking-flow]');
const calendar=find('[data-rate-calendar] [data-offer]');
const price=find('[data-stay-price]'), status=find('[data-stay-status]');
const existing=find<HTMLAnchorElement>('[data-existing-booking]');
const guest=find<HTMLElement>('[data-guest-apartment]');
const start=find<HTMLButtonElement>('[data-guest-start]');
let requested=false;
const updateGuest=guest ? initBookingPreview(guest,counts=>{
  if(counts.adults16+counts.children3to15>unit.guests || counts.adults16+counts.children3to15<1)return false;
  for(const name of partyKeys)field(name).value=String(counts[name as keyof typeof counts]);
  refresh();
  return true;
},()=>form.requestSubmit()) : null;
const extraFields=[...flow.querySelectorAll<HTMLSelectElement>('[data-extra]')];
const links=[...document.querySelectorAll<HTMLAnchorElement>('[data-inquire]')];
const inquiryURL=links[0].href;
const comparison=find<HTMLAnchorElement>('[data-back-apartments]');
const alternatives=setupAlternatives(unit.id,comparison.href);
const dateKeys=['arrival','departure'];
type Journey=NonNullable<ReturnType<typeof readApartmentJourney>>;
type Tax=Parameters<typeof showBreakdown>[5];
let travel:Travel|null=null,journey:Journey|null=null,tax:Tax=null;
let quote:ReturnType<typeof stayPrice>['quote']|null=null;
let extras:Record<string,number>=emptyExtras();
// Only public quantities are kept with this history entry. Recalculate prices
// on every return. Guest data and medical information never enter history.
if(guest && history.state?.aqExtras?.id===unit.id){
  for(const name of Object.keys(extras)){
    const value=history.state.aqExtras[name];
    if(Number.isSafeInteger(value)&&value>=0)extras[name]=value;
  }
  requested=history.state.aqExtras.open===true;
}
function remember(){
  if(guest)history.replaceState({...history.state,aqExtras:{id:unit.id,...extras,open:requested}},'');
}
let changePeriod=false;
let request:AbortController|null=null, generation=0, key='',visible=false;
let debounce:ReturnType<typeof setTimeout>;
const prices=offerClock(()=>{
  clear();
  state('Erneut prüfen','Die letzte Abfrage ist abgelaufen. Deine Reisedaten bleiben erhalten.');
  submit.hidden=false;action.textContent='Erneut prüfen';
});

function sticky(){
  bar.toggleAttribute('data-box-visible',visible && !quote && !bar.contains(document.activeElement));
}
function state(title:string,detail:string){
  price.textContent=find('[data-result-title]').textContent=title;
  status.textContent=detail;
  find('[data-result-description]').textContent=detail?' · '+detail:'';
  find('[data-result-amount]').hidden=true;
  primary.removeAttribute('data-available');
}
function clear(){
  generation++;request?.abort();request=null;clearTimeout(debounce);prices.clear();
  quote=null;changePeriod=false;
  flow.hidden=summary.hidden=review.hidden=true;
  if(existing)existing.hidden=true;
  updateGuest?.(null);
  submit.hidden=submit.disabled=action.disabled=false;
  primary.removeAttribute('aria-busy');
  alternatives();
  calendar.replaceChildren();
  departureOption(minimum,'',undefined,()=>{});
  action.textContent='Preis prüfen';
  comparison.textContent='Zurück zur Apartments-Übersicht';
  sticky();
}
function inquiry(){
  // Only choice IDs and counts. No private guest data or tax concessions in links.
  const data=new URLSearchParams({apartment:unit.id});
  if(travel){
    for(const key of [...dateKeys,...partyKeys])data.set(key,String(travel[key]));
    if(quote)for(const [key,n] of Object.entries(extras))if(n)data.set(key,String(n));
  }
  for(const a of links)a.href=inquiryURL+'#reiseanfrage='+data;
}
function render(){
  if(!quote || !journey || prices.check())return;
  const {validTax,amount,extraCents}=showBreakdown(summary,price,status,quote,extras,tax,journey);
  renderCalendarPrice(calendar,journey,quote,validTax?tax!.cents:null,'#optional-title','Kurabgabe',extraCents);
  find('[data-result-title]').textContent=unit.name+' · '+quote.nights+(quote.nights===1?' Nacht':' Nächte');
  const total=find('[data-result-amount]');
  total.hidden=false;total.textContent=euro(amount);
  find('[data-result-description]').textContent=status.textContent;
  primary.toggleAttribute('data-available',true);
  find('[data-price-empty]').hidden=true;
  review.hidden=summary.hidden=flow.hidden=false;
  // Do not suggest a definitive checkout when mandatory costs are unknown.
  const needsReply=Boolean(guest && (extras.cot || extras.chair));
  const eligible=validTax && !needsReply;
  if(existing)existing.hidden=!validTax;
  if(guest){
    start.hidden=!eligible;
    find('[data-request-note]').hidden=!needsReply;
    guest.hidden=!requested || !eligible;
    updateGuest?.(guest.hidden?null:{travel:journey,quote,extras:{...extras},taxCents:tax!.cents,totalCents:amount});
    start.textContent=requested?'Zu deinen Buchungsangaben':'Weiter zur Buchung';
    remember();
  }
  find('[data-next-note]').hidden=!eligible;
  find('[data-tax-note]').hidden=validTax;
  action.textContent=eligible?'Zum Reisepreis':'Zur Anfrage';
  sticky();inquiry();
}
function updateExtras(){
  for(const input of extraFields){
    const type=input.dataset.extra!;
    input.disabled=!journey;
    if(type==='linen')for(const option of input.options)option.disabled=Number(option.value)>(journey?.guests??0);
    if(journey)extras[type]=Math.min(extras[type],type==='linen'?journey.guests:input.options.length-1);
    input.value=String(extras[type]);
  }
  find('[data-extras-note]').textContent=guest?'Wähle die Mengen für deinen gesamten Aufenthalt. Wir aktualisieren den Preis direkt.':'Die Auswahl dient der Preisvorschau. Die Verfügbarkeit deiner Extras klären wir bei der Anfrage.';
}
function emit(){
  document.dispatchEvent(new CustomEvent('saphir-travel-change',{detail:journey}));
}
function refresh(force=false){
  const params=new URLSearchParams([...dateKeys,...partyKeys].map(k=>[k,field(k).value]));
  if(!force && key===params.toString())return;
  key=params.toString();clear();tax=null;
  const group=readParty(params);
  const next=readSearchTravel(params);
  const tooLong=next && stayNights(next)>366;
  arrival.min=todayISO();
  departure.min=addDays(validDate(arrival.value)?arrival.value:arrival.min,1);
  departure.setCustomValidity(tooLong?'Für längere Aufenthalte frage bitte bei Iris an.':'');
  field('children3to15').setCustomValidity(group?'':'Bitte gib insgesamt ein bis fünf Personen ab drei Jahren an.');
  travel=tooLong?null:next;
  journey=travel?readApartmentJourney(params,todayISO(),unit):null;
  const party=force ? readPartyOnly(new URLSearchParams(location.search)) : group;
  syncTravelNavigation(travel,party);
  history.replaceState(history.state,'',navigationURL(location.href,travel,party));
  find('[data-group-note]').textContent=group
    ? group.totalPeople+' Reisende insgesamt · '+group.guests+' reguläre Schlafplätze · '+group.infants2+' bis 2 Jahre'
    : 'Bitte fülle alle drei Altersgruppen aus. Kleinkinder bis zwei Jahre zählen nicht zur regulären Belegung.';
  find('[data-travel-summary]').textContent=travel
    ? displayDate(travel.arrival)+' – '+displayDate(travel.departure)+' · '+travel.totalPeople+(travel.totalPeople===1?' Person':' Personen')
    : 'Reisedaten auswählen';
  find('[data-journey-note]').textContent=travel?'Ändere deine Auswahl hier oder direkt im Kalender.':'Wähle An- und Abreise im Kalender oder in den Datumsfeldern.';
  state('Deine Nordsee-Auszeit',tooLong?'Für längere Aufenthalte frage direkt bei Iris an.':'Wähle Reisezeit und Gäste.');
  updateExtras();inquiry();emit();
  if(!travel)return;
  if(arrivalStatus(travel.arrival)!=='regular'){state('Auf Anfrage','Melde dich bitte direkt bei Iris.');action.textContent='Persönlich anfragen';return;}
  if(!journey){
    state('Mehr Platz nötig',unit.name+' hat Platz für '+unit.guests+' Personen ab 3 Jahren.');
    comparison.textContent='Größere Wohnungen für diese Reise vergleichen';
    action.textContent='Vergleichen';
    submit.hidden=true;
    return;
  }
  state('Wird geprüft …','Preis und Verfügbarkeit');
  debounce=setTimeout(check,300);
}
async function check(){
  clearTimeout(debounce);
  if(request || quote || !journey || arrivalStatus(journey.arrival)!=='regular' || !form.checkValidity())return;
  const trip=journey;
  clear();
  const run=generation,controller=new AbortController();
  request=controller;
  submit.disabled=action.disabled=true;
  primary.setAttribute('aria-busy','true');
  state('Wird geprüft …','Preis und Verfügbarkeit');
  const start=Date.now(),tick=performance.now();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    if(!bar.dataset.endpoint)throw Error('Missing endpoint');
    const items=await fetchOffers(trip,bar.dataset.endpoint,controller.signal);
    if(run!==generation)return;
    if(Date.now()-start>=12000 || performance.now()-tick>=12000 || arrivalStatus(trip.arrival)!=='regular')throw Error('Offer expired');
    const item=items.find(r=>r.id===unit.id)!;
    prices.watch(start,tick);
    if(item.status==='available'){
      quote=stayPrice(item,trip).quote;
      submit.hidden=true;
      render();
    }else{
      const reason=item.status==='minimum_stay'?minimumStayMessage(item.minimumNights,trip)
        :item.status==='unavailable'?'Der Wunschtermin ist belegt.'
        :item.status==='restriction'?'Für diese Anreise nur auf Anfrage.'
        :item.status==='capacity'?'Die Wohnung ist zu klein.':'Noch keine bestätigte Auskunft.';
      state(reason,'Wähle andere Reisedaten oder frage Iris.');
      if(item.status==='minimum_stay')departureOption(minimum,trip.arrival,item.minimumNights,day=>{
        if(prices.check() || trip!==journey)return;
        departure.value=day;
        departure.dispatchEvent(new Event('input',{bubbles:true}));
        form.requestSubmit();
      });
      alternatives(trip,items);
      changePeriod=true;action.textContent='Reise ändern';
      editor.open=true;
    }
  }catch{
    if(run!==generation)return;
    clear();state('Auskunft gerade nicht möglich','Bitte versuche es erneut oder frage Iris.');
    action.textContent='Erneut prüfen';
  }finally{
    clearTimeout(timeout);
    if(run===generation){request=null;submit.disabled=action.disabled=false;primary.removeAttribute('aria-busy');}
  }
}

function edit(){
  editor.open=true;
  find('#verfuegbarkeit').scrollIntoView({block:'start'});
  arrival.focus({preventScroll:true});
}
find('[data-edit-travel]').addEventListener('click',edit);
action.addEventListener('click',()=>{
  if(prices.check())return;
  if(quote){find('#buchung').focus();find('#buchung').scrollIntoView({block:'start'});return;}
  if(travel && arrivalStatus(travel.arrival)==='request'){find('[data-open-inquiry]').click();return;}
  if(travel && !journey){comparison.click();return;}
  if(!travel || changePeriod){edit();return;}
  form.requestSubmit();
});
if(existing)existing.onclick=event=>{if(prices.check() || existing.hidden || !quote)event.preventDefault();};
start?.addEventListener('click',()=>{
  if(prices.check() || start.hidden || !quote || !journey)return;
  requested=true;
  render();
  if(!guest.hidden){
    const target=guest.querySelector<HTMLElement>('h2')!;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start'});
  }
});
bar.addEventListener('focusout',()=>queueMicrotask(sticky));
form.addEventListener('input',()=>refresh());
form.addEventListener('change',()=>refresh());
form.addEventListener('submit',event=>{event.preventDefault();refresh();void check();});
for(const input of extraFields)input.addEventListener('change',()=>{
  if(!quote || prices.check())return;
  extras[input.dataset.extra!]=Number(input.selectedOptions[0]?.value || 0);
  updateExtras();render();
});
document.addEventListener('booking-window-closed',()=>refresh(true));
document.addEventListener('saphir-journey-request',emit);
document.addEventListener('saphir-tax-result',event=>{tax=(event as CustomEvent).detail;render();});
function restore(){
  const params=new URLSearchParams(location.search);
  const restored=readSearchTravel(params);
  const party=restored??readPartyOnly(params);
  const specified=partyKeys.some(k=>params.has(k));
  const unknown=(!party && (specified || params.has('guests')));
  for(const key of dateKeys)field(key).value=validDate(params.get(key))?params.get(key)!:'';
  for(const key of partyKeys)field(key).value=party?String(party[key]):unknown?'':key==='adults16'?'2':'0';
  editor.open=!restored;
  refresh(true);
  if(unknown){
    const legacy=readTravel(params);
    find('[data-group-note]').textContent=(legacy?legacy.guests+' Personen. ':'')+'Ergänze bitte alle drei Altersgruppen.';
  }
  if(restored)void check();
}
linkDateFields(arrival,departure);
setupTravelBar(bar,v=>{visible=v;sticky();});
restore();
window.addEventListener('pagehide',clear);
window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
