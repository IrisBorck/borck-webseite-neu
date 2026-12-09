import {addDays,arrivalStatus} from './booking-window.mjs';
import {stayNights} from './apartment-quotes.mjs';

// The departure night belongs to the next stay.
export function rangeIssue(arrival,departure,dayAt,now=new Date()) {
  if(arrivalStatus(arrival,now)!=='regular')return 'Für diese Anreise bitte persönlich anfragen.';
  if(departure<=arrival)return 'Die Abreise muss nach der Anreise liegen.';
  const first=dayAt(arrival);
  if(!Number.isSafeInteger(first?.minimumNights) || first.minimumNights<1)return 'Der Mindestaufenthalt ist noch unbekannt.';
  if(stayNights({arrival,departure})<first.minimumNights)return 'Mindestaufenthalt: '+first.minimumNights+' Nächte.';
  for(let date=arrival;date<departure;date=addDays(date,1)){
    const state=dayAt(date)?.availability;
    if(state==='unavailable')return 'In diesem Zeitraum ist mindestens eine Nacht belegt.';
    if(state!=='available')return 'Die Verfügbarkeit ist noch nicht für alle Nächte bestätigt.';
  }
  return '';
}
