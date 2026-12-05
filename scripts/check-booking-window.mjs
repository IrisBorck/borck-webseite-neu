import assert from 'node:assert/strict';
import {arrivalStatus,bookingDeadline,bookingWindow} from '../src/lib/booking-window.mjs';
import {inquiryMessage,inquiryLinks,inquirySubject} from '../src/lib/short-inquiry.mjs';
for(const [day,instant] of [
 ['2026-11-30','2026-11-29T15:00:00Z'],['2026-07-02','2026-07-01T14:00:00Z'],
 ['2026-03-30','2026-03-29T14:00:00Z'],['2026-10-26','2026-10-25T15:00:00Z']
]){
 const deadline=Date.parse(instant);
 assert.equal(bookingDeadline(day),deadline);
 for(const ms of [-1,0,1])assert.equal(arrivalStatus(day,new Date(deadline+ms)),ms>0?'request':'regular');
}
for(const [now,today,first] of [
 ['2026-12-31T22:59:59Z','2026-12-31','2027-01-02'],
 ['2026-12-31T23:00:00Z','2027-01-01','2027-01-02'],
 ['2026-06-30T22:00:00Z','2026-07-01','2026-07-02']
]){
 assert.equal(bookingWindow(new Date(now)).today,today);
 assert.equal(bookingWindow(new Date(now)).first,first);
 assert.equal(arrivalStatus(today,new Date(now)),'request');
 assert.equal(arrivalStatus('2026-01-01',new Date(now)),'past');
}
const partial=inquiryMessage({arrival:'2026-11-30'});
assert.match(partial,/30\.11\.2026/);assert.doesNotMatch(partial,/Abreise:|Erwachsene|Kinder|Hunde|Apartment:/);
const data={arrival:'2026-11-30',departure:'2026-12-04',adults16:2,children3to15:1,infants2:0,dogs:1,apartment:'Türkis'};
const links=inquiryLinks(data);
assert.equal(new URL(links.whatsapp).searchParams.get('text'),inquiryMessage(data));
assert.equal(new URL(links.email).searchParams.get('subject'),inquirySubject);
assert.equal(new URL(links.email).searchParams.get('body'),inquiryMessage(data));
console.log('Berlin-Frist, Zeitumstellungen, Jahreswechsel, Teilangaben und Kontaktlinks geprüft.');
