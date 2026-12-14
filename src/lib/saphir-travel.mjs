import { euro } from '../data/booking-policy.mjs';
import { extraLines } from '../data/extras.mjs';
import { protectedApartment as saphir } from '../data/booking-policy.mjs';
import { readTravel, todayISO } from './travel-search.mjs';
import { readSearchTravel } from './search-party.mjs';
import { accommodationQuote } from './apartment-quotes.mjs';

// Only public journey data is shared. Age, disability and eligibility stay in the calculator.
export function saphirTravel(params, today = todayISO()) {
  const travel = readTravel(params, today);
  return travel && travel.guests <= saphir.guests ? travel : null;
}
export const sameTravel = (a, b) => Boolean(a && b && a.arrival === b.arrival && a.departure === b.departure && a.guests === b.guests);
export function saphirResult(data, travel) {
  if (!sameTravel(data?.travel, travel) || !Array.isArray(data?.apartments)) throw Error('Invalid response');
  const matches = data.apartments.filter(a => a?.id === saphir.id);
  if (matches.length !== 1) throw Error('Missing or duplicate Saphir');
  const item = matches[0];
  if (!['available','unavailable','minimum_stay','capacity','restriction','price_unknown','unknown'].includes(item.status)) throw Error('Invalid status');
  if (item.status === 'available') {
    if (item.currency !== 'EUR') throw Error('Invalid currency');
    return {...item, quote: accommodationQuote(item.baseCents, travel)};
  }
  if (item.status === 'minimum_stay' && (!Number.isSafeInteger(item.minimumNights) || item.minimumNights <= accommodationQuote(0, travel).nights)) throw Error('Invalid minimum stay');
  return item;
}
export function compatibleTax(tax, travel) {
  return Boolean(travel && tax && tax.arrival === travel.arrival && tax.departure === travel.departure && tax.people === (travel.totalPeople ?? travel.guests) && Number.isSafeInteger(tax.cents) && tax.cents >= 0);
}

// These age bands belong to the local tax calculation, not provider age bands.
export function readSaphirJourney(params, today = todayISO()) {
  return readApartmentJourney(params,today,saphir);
}
export function readApartmentJourney(params,today,unit) {
  if (params.getAll('apartment').some(id=>id!==unit.id)) return null;
  const journey = readSearchTravel(params, today);
  // children15 is derived only for the unchanged local tax rules, never guessed.
  return journey && journey.guests <= unit.guests
    ? {...journey, children15: journey.children3to15 + journey.infants2} : null;
}
export const emptyExtras = () => ({linen:0,towels:0,cot:0,chair:0,dogs:0});
export function selectedExtras(values, guests, unit=saphir) {
  if (!unit.limits) return emptyExtras();
  const limits = {...unit.limits,linen:guests || 0};
  return Object.fromEntries(Object.entries(limits).map(([key,max]) => [key,Number.isSafeInteger(values[key]) ? Math.max(0,Math.min(max,values[key])) : 0]));
}
export function extrasCents(e) {
  return extraLines(e).reduce((sum, line) => sum + line.cents, 0);
}

export function stayPriceLabel(confirmed, taxCents, extrasCents) {
  const title = confirmed ? 'Gesamtpreis' : 'Vorläufiger Gesamtpreis';
  const extras = extrasCents ? ' und '+euro(extrasCents)+' Extras' : '';
  return taxCents == null ? 'Zwischensumme ohne Kurabgabe'+(extrasCents?' · inkl. '+euro(extrasCents)+' Extras':'') :
    title+' inkl. '+euro(taxCents)+' Kurabgabe'+extras;
}
