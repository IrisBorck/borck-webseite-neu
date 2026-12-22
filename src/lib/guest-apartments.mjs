// Build selection is presentation only. The booking service independently
// checks each unit, its permissions and the effective mode on every request.
import {apartmentBooking} from '../data/booking-policy.mjs';
export function guestApartments(raw='') {
  if (!raw.trim()) return [];
  const units=raw.split(',').map(id=>id.trim());
  if(new Set(units).size!==units.length || units.some(id=>!Object.hasOwn(apartmentBooking,id)))
    throw Error('AQUAMARIN_GUEST_APARTMENTS enthält eine unbekannte oder doppelte Wohnung.');
  return units;
}
