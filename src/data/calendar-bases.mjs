import {searchApartments} from './apartment-search.mjs';

// A search offer for two guests does not establish a nightly base occupancy.
const verified = new Map([
  ['saphir', {rateBase:{currency:'EUR', baseGuests:2}, fallbackPath:'/calendar/saphir.html'}]
]);

export const calendarProperties = new Map(searchApartments.map(({id, providerId, guests}) => {
  const settings = verified.get(id);
  return [id, {id, providerId, capacity:guests, rateBase:settings?.rateBase ?? null,
    fallbackPath:settings?.fallbackPath ?? null}];
}));
