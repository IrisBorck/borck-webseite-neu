import { searchApartments } from './apartment-search.mjs';
const saphir = searchApartments.find(a => a.id === 'saphir');
export const bookingPolicy = {
  cutoffHour: 16,
  shortStayCents: 8500,
  shortStayBelowNights: 5,
  depositCents: 5000,
  depositDays: 7,
  balanceDays: 30,
  fourNightHint: 'Hinweis bei 4 Übernachtungen: Ab 5 Nächten entfällt der Kurzreisezuschlag von 85,00 €. Dadurch kann der Gesamtpreis für 5 Nächte günstiger sein. Vergleiche am besten beide Varianten.',
};
// Identity and capacity always come from the same inventory as calendar and search.
// Selection limits are not permissions to book or promises of item availability.
export const extraLimits=Object.freeze({linen:'guests',towels:8,cot:1,chair:1,dogs:2});
const details = {
  saphir: {
    name:'Saphir', floor:'Erdgeschoss',
    photoSet:'saphir',
    url:`https://booking.smoobu.com/9A40536?apartmentId=${saphir.providerId}`,
    showFourNightHint:false,
  },
  rubin: {name:'Rubin', floor:'Erdgeschoss'},
  opal: {name:'Opal', floor:'1. Obergeschoss'},
  tuerkis: {name:'Türkis', floor:'1. Obergeschoss'},
  topas: {name:'Topas', floor:'2. Obergeschoss'},
  bernstein: {name:'Bernstein', floor:'Erdgeschoss'},
  smaragd: {name:'Smaragd', floor:'1. Obergeschoss'},
};
const ids = new Set();
const registry = Object.create(null);
for (const item of searchApartments) {
  const {id,providerId,guests} = item;
  if (!Object.hasOwn(details,id) || registry[id] || ids.has(providerId) ||
      !Number.isSafeInteger(providerId) || providerId<=0 || !Number.isSafeInteger(guests) || guests<1)
    throw Error('Invalid booking inventory');
  ids.add(providerId);
  registry[id] = Object.freeze({...item,apartmentId:String(providerId),limits:extraLimits,photoSet:null,...details[id]});
}
if (ids.size!==Object.keys(details).length) throw Error('Incomplete booking inventory');
export const apartmentBooking = Object.freeze(registry);
export const protectedApartment = apartmentBooking.saphir;
export function bookingApartment(id,providerId) {
  const item = typeof id==='string' && apartmentBooking[id];
  if (!item || (providerId!==undefined && providerId!==item.providerId)) throw Error('invalid_apartment');
  return item;
}
export const euro = cents => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
