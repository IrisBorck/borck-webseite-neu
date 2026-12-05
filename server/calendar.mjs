// Public read-only projection. Price bases must be verified apartment by apartment.
import {signedHeaders} from './availability.mjs';
import {searchApartments} from '../src/data/apartment-search.mjs';
import {addDays, bookingWindow} from '../src/lib/booking-window.mjs';
import {calendarMonths, monthDates, shiftMonth} from '../src/lib/calendar-month.mjs';

import {calendarBases as bases} from '../src/data/calendar-bases.mjs';
const ttl = 300_000;

function availability(row) {
  if (!Number.isSafeInteger(row?.available) || row.available < 0) return 'unknown';
  return row.available === 0 ? 'unavailable' : 'available';
}

export function createCalendarReader(env, fetchImpl = fetch, now = Date.now) {
  const cache = new Map();
  const pending = new Map();
  async function load(apartment, month) {
    const dates = monthDates(month);
    const previousDate = addDays(dates[0], -1);
    const url = new URL('https://login.smoobu.com/api/rates');
    url.searchParams.set('apartments[]', String(apartment.providerId));
    url.searchParams.set('end_date', dates.at(-1));
    url.searchParams.set('start_date', previousDate);
    const headers = signedHeaders('', env.SMOOBU_API_KEY, env.SMOOBU_API_SECRET, 'GET', url);
    const response = await fetchImpl(url, {headers, redirect:'error', signal:AbortSignal.timeout(10000)});
    if (!response.ok) throw Error('rates unavailable');
    const rows = (await response.json())?.data?.[apartment.providerId];
    if (!rows || typeof rows !== 'object' || Array.isArray(rows)) throw Error('missing apartment');
    let previous = availability(rows[previousDate]);
    const days = dates.map(date => {
      const row = rows[date];
      const status = availability(row);
      const raw = row?.price;
      const cents = Math.round(raw * 100);
      const currency = row?.currencyCode ?? row?.currency;
      const valid = (currency == null || currency === 'EUR' || currency === '€') && Number.isFinite(raw) && raw >= 0 && Number.isSafeInteger(cents) &&
        Math.abs(raw * 100 - cents) < 0.00001;
      const boundary = previous !== 'unknown' && status !== 'unknown' && previous !== status
        ? (status === 'available' ? 'end' : 'start') : null;
      previous = status;
      return {date, availability:status, boundary, priceCents:valid ? cents : null,
        priceStatus:valid ? 'known' : 'unknown',
        minimumNights:Number.isSafeInteger(row?.min_length_of_stay) && row.min_length_of_stay > 0 ? row.min_length_of_stay : null};
    });
    const updatedAt = now();
    return {apartment:apartment.id, month, ...bases.get(apartment.id), days,
      updatedAt:new Date(updatedAt).toISOString(), expiresAt:new Date(updatedAt + ttl).toISOString()};
  }
  return async function read(params) {
    const month = params.get('month');
    const id = params.get('apartment');
    const current = bookingWindow(new Date(now())).today.slice(0,7);
    if (params.size !== 2 || !bases.has(id) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
        month < current || month >= shiftMonth(current, calendarMonths)) return [400,{error:'invalid_request'}];
    const key = id + '/' + month;
    const cached = cache.get(key);
    if (cached && Date.parse(cached.expiresAt) > now()) return [200,cached];
    for (const [k,v] of cache) if (k !== key && Date.parse(v.expiresAt) <= now()) cache.delete(k);
    if (!pending.has(key)) {
      const apartment = searchApartments.find(item => item.id === id);
      pending.set(key, load(apartment, month).then(data => {
        cache.set(key,data);
        return data;
      }).finally(() => pending.delete(key)));
    }
    try { return [200,await pending.get(key)]; }
    catch { return [503,{error:cached ? 'calendar_stale' : 'calendar_unavailable'}]; }
  };
}
