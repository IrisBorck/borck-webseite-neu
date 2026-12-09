import {accommodationQuote} from '../lib/apartment-quotes.mjs';
import {calculateVisitorTax} from '../lib/visitor-tax.mjs';
import {euro} from '../data/booking-policy.mjs';
import {travelURL} from '../lib/travel-search.mjs';
import {readSearchTravel} from '../lib/search-party.mjs';

export async function calendarOffer(form:HTMLFormElement,id:string,endpoint:string,signal:AbortSignal){
  const travel=readSearchTravel(new URLSearchParams(new FormData(form) as any));
  if(!travel)return 'Bitte prüfe deine Reisedaten und Reisegruppe.';
  const url=travelURL(endpoint,travel,location.origin);
  const response=await fetch(url,{signal,credentials:'omit',cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error();
  const data=await response.json();
  if(data.travel?.arrival!==travel.arrival || data.travel?.departure!==travel.departure || data.travel?.guests!==travel.guests ||
     !Array.isArray(data.apartments))throw Error();
  const matches=data.apartments.filter((a:any)=>a?.id===id);
  if(matches.length!==1)throw Error();
  const item=matches[0];
  if(item.status==='capacity')return 'Die Reisegruppe ist für dieses Apartment zu groß.';
  if(item.status==='unavailable')return 'Dein Wunschtermin ist belegt.';
  if(item.status!=='available' || item.currency!=='EUR')return 'Für diesen Zeitraum liegt kein bestätigter Preis vor.';
  const quote=accommodationQuote(item.baseCents,travel);
  const tax=calculateVisitorTax({...travel,categories:Array(travel.adults16).fill('regular'),children:travel.children3to15+travel.infants2});
  const price=euro(quote.totalCents);
  const fee=quote.shortStayCents?' (inkl. '+euro(quote.shortStayCents)+' Kurzreisezuschlag)':'';
  return quote.nights+' '+(quote.nights===1?'Nacht':'Nächte')+' · '+price+fee+
    (Number.isSafeInteger(tax.cents)?' + '+euro(tax.cents)+' reguläre Kurabgabe = '+euro(quote.totalCents+tax.cents)+' vor Extras.':' · Kurabgabe noch offen.');
}
