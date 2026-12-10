import {searchApartments} from './apartment-search.mjs';

// Direct Smoobu comparison on 2026-12-10. An unreviewed provider ID stays gated.
const verifiedEuroRates = new Set([133655, 133683, 133658, 133657, 133660, 133659, 133656]);

export const calendarProperties = new Map(searchApartments.map(({id, providerId, guests}) => {
  return [id, {id, providerId, capacity:guests,
    rateBase:verifiedEuroRates.has(providerId) ? {currency:'EUR'} : null,
    fallbackPath:id === 'saphir' ? '/calendar/saphir.html' : null}];
}));
