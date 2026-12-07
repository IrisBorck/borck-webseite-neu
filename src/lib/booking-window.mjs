// Berlin calendar days stay consecutive even when a day has 23 or 25 hours.
import {bookingPolicy} from '../data/booking-policy.mjs';
const berlin = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
});
export function addDays(day, count) {
  return new Date(Date.parse(day+'T12:00:00Z')+count*86400000).toISOString().slice(0,10);
}
export function bookingWindow(now=new Date()) {
  const p=Object.fromEntries(berlin.formatToParts(now).map(v=>[v.type,v.value]));
  const today=p.year+'-'+p.month+'-'+p.day;
  const tomorrow=addDays(today,1);
  const millis=((Number(p.hour)*60+Number(p.minute))*60+Number(p.second))*1000+now.getUTCMilliseconds();
  const first=millis>bookingPolicy.cutoffHour*3600000 ? addDays(today,2) : tomorrow;
  return {today,tomorrow,first};
}
export function arrivalStatus(day, now=new Date()) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day+'T12:00:00Z')) || addDays(day,0)!==day) return 'invalid';
  const {today,first}=bookingWindow(now);
  if(day<today)return 'past';
  return day<first?'request':'regular';
}

// The Berlin UTC offset at the local cutoff is determined for that specific date.
export function bookingDeadline(arrival){
  const day=addDays(arrival,-1);
  const guess=new Date(day+'T'+String(bookingPolicy.cutoffHour).padStart(2,'0')+':00:00Z');
  const hour=Number(berlin.formatToParts(guess).find(p=>p.type==='hour').value);
  return guess.getTime()-((hour-bookingPolicy.cutoffHour+24)%24)*3600000;
}
