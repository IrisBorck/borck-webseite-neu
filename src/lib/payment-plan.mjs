import { bookingPolicy } from '../data/booking-policy.mjs';
import { addDays, bookingWindow } from './booking-window.mjs';

export function paymentPlan(total, arrival, now = new Date()) {
  const { today } = bookingWindow(now);
  const balance = addDays(arrival, -bookingPolicy.balanceDays);
  if (today >= balance) return [{kind: 'full', cents: total, due: today}];
  const deposit = Math.min(bookingPolicy.depositCents, total);
  const usual = addDays(today, bookingPolicy.depositDays);
  return [
    {kind: 'deposit', cents: deposit, due: usual < balance ? usual : balance},
    {kind: 'balance', cents: total - deposit, due: balance}
  ].filter(line => line.cents > 0);
}
