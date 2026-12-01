import {addDays} from './booking-window.mjs';

export const calendarMonths = 18;

export function shiftMonth(month, offset) {
  const d = new Date(month + '-01T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}

export function monthDates(month) {
  const end = shiftMonth(month, 1) + '-01';
  const days = [];
  for (let date = month + '-01'; date < end; date = addDays(date, 1)) days.push(date);
  return days;
}
