import {protectedApartment} from '../data/booking-policy.mjs';
import { emptyExtras, selectedExtras } from './saphir-travel.mjs';
import { searchTravelURL } from './search-party.mjs';

export const guestEntry = 'https://api.nordsee-buesum-fewo.de/pilot/direct/';

// Construct from a fixed destination. Only public trip fields and package counts travel.
export function guestEntryURL(journey, extras, step = 'formular', destination = guestEntry) {
  if (journey.apartment!==undefined && journey.apartment!==protectedApartment.id) throw Error('invalid_apartment');
  const url = searchTravelURL(destination, journey, destination);
  const fragment = new URLSearchParams({schritt: step});
  for (const [key, count] of Object.entries(selectedExtras(extras, journey.guests))) {
    if (count) fragment.set(key, String(count));
  }
  url.hash = fragment.toString();
  return url.href;
}

export function readEntry(hash, journey) {
  const fields = new URLSearchParams(hash.slice(1));
  const step = fields.get('schritt');
  if (fields.has('apartment') || fields.has('providerId') || !journey || !['formular','auswahl'].includes(step)) return null;
  const extras = emptyExtras();
  for (const key of Object.keys(extras)) {
    const raw = fields.get(key);
    if (raw !== null && !/^[0-8]$/.test(raw)) return null;
    extras[key] = Number(raw);
  }
  return {step, extras: selectedExtras(extras, journey.guests)};
}
