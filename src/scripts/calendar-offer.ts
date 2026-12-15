import {accommodationQuote,stayNights} from '../lib/apartment-quotes.mjs';
import {calculateVisitorTax} from '../lib/visitor-tax.mjs';
import {travelURL} from '../lib/travel-search.mjs';
import {searchApartments} from '../data/apartment-search.mjs';
import type {readSearchTravel} from '../lib/search-party.mjs';

export type Travel=NonNullable<ReturnType<typeof readSearchTravel>>;
export type Result={id:string;status:string;baseCents?:number;currency?:string;minimumNights?:number};

export function stayPrice(item:Result,travel:Travel){
  if(item.status!=='available'||item.currency!=='EUR')throw Error('Missing EUR offer');
  const quote=accommodationQuote(item.baseCents,travel);
  const tax=calculateVisitorTax({...travel,categories:Array(travel.adults16).fill('regular'),children:travel.children3to15+travel.infants2});
  const taxCents=tax.cents??null;
  const total=taxCents===null?null:quote.totalCents+taxCents;
  if(total!==null && !Number.isSafeInteger(total))throw Error('Invalid total');
  return {quote,taxCents,total};
}

export async function fetchOffers(travel:Travel,endpoint:string,signal:AbortSignal):Promise<Result[]>{
  const url=travelURL(endpoint,travel,location.origin);
  const response=await fetch(url,{signal,credentials:'omit',cache:'no-store',redirect:'error',headers:{Accept:'application/json'}});
  if(!response.ok || Number(response.headers?.get('Age')??0)!==0)throw Error('Search unavailable');
  const data=await response.json();
  if(signal.aborted)throw Error('Search cancelled');
  return validatedOffers(data,travel);
}

export function validatedOffers(data:{travel?:Travel;apartments?:Result[]},travel:Travel):Result[]{
  if(data?.travel?.arrival!==travel.arrival || data.travel.departure!==travel.departure ||
      data.travel.guests!==travel.guests || !Array.isArray(data.apartments) ||
      data.apartments.length!==searchApartments.length)throw Error('Invalid response');
  const ids=new Set(searchApartments.map(a=>a.id));
  for(const item of data.apartments){
    if(!item || !ids.delete(item.id) || !['available','unavailable','minimum_stay','capacity','restriction','price_unknown','unknown'].includes(item.status))throw Error('Invalid result');
    if(item.status==='available' && (item.currency!=='EUR'||!Number.isSafeInteger(item.baseCents)||item.baseCents<0))throw Error('Invalid price');
    if(item.status==='minimum_stay' && (!Number.isSafeInteger(item.minimumNights)||item.minimumNights<=stayNights(travel)))throw Error('Invalid minimum stay');
  }
  return data.apartments;
}
