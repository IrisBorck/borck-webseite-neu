import {calendarProperties} from '../data/calendar-bases.mjs';

// A reference night is meaningful only for its verified apartment, date and occupancy.
export function referenceNight(data, apartment, date, now = Date.now()) {
  const basis = calendarProperties.get(apartment)?.rateBase;
  const expires = Date.parse(data?.expiresAt);
  const updated = Date.parse(data?.updatedAt);
  if (!basis || data?.apartment !== apartment || data.month !== date.slice(0,7) ||
      data.currency !== basis.currency || data.baseGuests !== basis.baseGuests ||
      !(updated <= now && now < expires && expires - updated <= 300000) || !Array.isArray(data.days)) return null;
  const matches = data.days.filter(day => day?.date === date);
  const day = matches[0];
  if (matches.length !== 1 || day.availability !== 'available' || day.priceStatus !== 'known' ||
      !Number.isSafeInteger(day.priceCents) || day.priceCents < 0) return null;
  const amount = new Intl.NumberFormat('de-DE',{style:'currency',currency:basis.currency}).format(day.priceCents/100);
  const label = date.split('-').reverse().join('.');
  return {text:`${amount} pro Nacht am ${label} für ${basis.baseGuests} Personen · zzgl. Kurabgabe und ggf. Kurzreisezuschlag`, expires};
}
