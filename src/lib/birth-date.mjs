import {taxRules} from '../data/visitor-tax.mjs';

export function birthDate(day, month, year, today, arrival) {
  if (!/^\d{1,2}$/.test(day) || !/^\d{1,2}$/.test(month) || !/^\d{4}$/.test(year) || Number(year) < 1) return null;
  const iso = [year, month.padStart(2,'0'), day.padStart(2,'0')].join('-');
  const timestamp = Date.parse(iso+'T12:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0,10) !== iso || iso > today) return null;
  const age = Number(arrival.slice(0,4)) - Number(year) - Number(arrival.slice(5) < iso.slice(5));
  return {iso, band: age < 3 ? 'infants2' : age < taxRules.adultAge ? 'children3to15' : 'adults16'};
}

// Prefer the most recent matching century. Four-digit entries always take precedence.
export function expandYear(day, month, shortYear, today, arrival, remaining) {
  if (!/^\d{2}$/.test(shortYear)) return shortYear;
  const century = Math.floor(Number(today.slice(0,4)) / 100) * 100;
  for (const base of [century, century - 100]) {
    const year = String(base + Number(shortYear));
    const date = birthDate(day, month, year, today, arrival);
    if (date && remaining[date.band] > 0) return year;
  }
  return shortYear;
}
