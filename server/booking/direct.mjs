import {apartmentBooking,protectedApartment as unit} from '../../src/data/booking-policy.mjs';
import {postalCodeError} from '../../src/lib/postal-code.mjs';
import {readApartmentJourney,selectedExtras} from '../../src/lib/saphir-travel.mjs';
import {bookingWindow} from '../../src/lib/booking-window.mjs';
import {stayNights} from '../../src/lib/apartment-quotes.mjs';
import {birthDate} from '../../src/lib/birth-date.mjs';
import {taxCategories} from '../../src/data/visitor-tax.mjs';
import {exactKeys,requireThat} from './domain.mjs';

import {termsVersion} from '../../src/data/legal-version.mjs';
export {termsVersion};
export const consentVersion='digitale-gaestekarte-7.3';
// The previous isolated pilot and the public checkout have different entry
// permissions. Only the server attaches a mode to a public quotation.
export function directSelection(input,now,simulateRubin=false){
 const apt=typeof input?.apartment==='string' && apartmentBooking[input.apartment];
 requireThat(apt===unit || (simulateRubin && apt===apartmentBooking.rubin),'invalid_apartment');
 const selection=parseSelection(input,now,apt,false);
 if(apt!==unit)requireThat(Object.values(selection.extras).every(n=>n===0),'invalid_extras');
 return selection;
}
export function guestSelection(input,now,mode){
 const apt=typeof input?.apartment==='string' && apartmentBooking[input.apartment];
 requireThat(apt&&['simulation','live'].includes(mode),'invalid_apartment');
 const selection=parseSelection(input,now,apt,true);
 // The site can price these requests, but neither item has a stock feed.
 requireThat(!selection.extras.cot&&!selection.extras.chair,'personal_request_required',409);
 return {...selection,guestMode:mode,termsVersion};
}
function parseSelection(input,now,apt,publicBooking){
 exactKeys(input,['apartment','arrival','departure','adults16','children3to15','infants2','extras','categories','discountCode']);
 const discountCode=textField(input.discountCode??'',80,true);
 const {arrival,departure,adults16,children3to15,infants2}=input;
 requireThat(typeof arrival==='string'&&typeof departure==='string'&&[adults16,children3to15,infants2].every(Number.isSafeInteger),'invalid_party');
 const travel=readApartmentJourney(new URLSearchParams({arrival,departure,adults16,children3to15,infants2}),bookingWindow(now).today,apt);
 requireThat(travel&&travel.children15<=100&&stayNights(travel)<=366,'invalid_party');
 exactKeys(input.extras,['linen','towels','cot','chair','dogs']);
 const extras=selectedExtras(input.extras,travel.guests,apt);
 requireThat(Object.entries(extras).every(([k,n])=>n===input.extras[k]),'invalid_extras');
 requireThat(Array.isArray(input.categories)&&input.categories.length===adults16,'tax_review_required');
 // Public guests send only tariff classes. A medical reason never crosses the
 // guest endpoint. The historic pilot still supplies category IDs internally.
 const categories=input.categories.map(id=>{
  const rate=taxCategories.find(c=>(publicBooking?c.tariff:c.id)===id)?.tariff;
  requireThat(rate,'invalid_tax_category');
  return rate;
 });
 return {apartment:apt.id,providerId:apt.providerId,...travel,extras,categories,...(discountCode?{discountCode}:{})};
}
export function textField(value,max,optional=false){
 requireThat(typeof value==='string','invalid_guest');
 const text=value.trim();
 requireThat((text||optional)&&text.length<=max&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(text),'invalid_guest');
 return text;
}
// Keep in sync with mailbox() in send-confirmation.py. A single address only.
export function validMailbox(value){
 if(typeof value!=='string'||value.length>254)return false;
 const [name,domain,...rest]=value.split('@');
 if(rest.length||name.length>64||!domain?.includes('.'))return false;
 return name.split('.').every(part=>/^[A-Za-z0-9!#$%&'*+/=?^_\x60{|}~-]+$/.test(part))&&
  domain.split('.').every(label=>/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}
export function directGuest(input,s,now){
 exactKeys(input,['lead','travellers','dogNames','wishes','payment','guestCard','digitalConsent','termsVersion']);
 requireThat(input.payment==='transfer'&&input.termsVersion===termsVersion,'confirmation_required');
 requireThat(['digital','paper'].includes(input.guestCard)&&input.digitalConsent===(input.guestCard==='digital'),'consent_required');
 const limits={firstName:80,lastName:80,email:254,phone:40,street:160,houseNumber:32,postalCode:20,city:100,country:100};
 exactKeys(input.lead,Object.keys(limits));
 const lead=Object.fromEntries(Object.entries(limits).map(([k,max])=>[k,textField(input.lead[k] ?? '',max,k==='phone'||k==='houseNumber')]));
 requireThat(!postalCodeError(lead.country,lead.postalCode),'invalid_guest');
 requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)&&(!lead.phone||/^[+\d ()/.-]{5,40}$/.test(lead.phone)),'invalid_guest');
 if(s.guestMode){
  // Use one mailbox and single-line contact fields. Phone is required by the
  // public flow until the specific account's form settings have been verified.
  requireThat(!Object.values(input.lead).some(v=>/[\r\n]/.test(v))&&
   validMailbox(lead.email)&&/^\+?[0-9 ()/.-]+$/.test(lead.phone)&&
   lead.phone.replace(/\D/g,'').length>=5,'invalid_guest');
 }
 requireThat(Array.isArray(input.travellers)&&input.travellers.length===s.totalPeople,'invalid_party');
 const counts={adults16:0,children3to15:0,infants2:0};
 const travellers=input.travellers.map(person=>{
  exactKeys(person,['firstName','lastName','birthDate']);
  const [year,month,day]=textField(person.birthDate,10).split('-');
  const date=birthDate(day,month,year,bookingWindow(now).today,s.arrival);
  requireThat(date&&date.iso===person.birthDate,'invalid_birth_date');
  counts[date.band]++;
  return {firstName:textField(person.firstName,80),lastName:textField(person.lastName,80),birthDate:date.iso};
 });
 requireThat(travellers[0].firstName===lead.firstName&&travellers[0].lastName===lead.lastName,'invalid_lead');
 requireThat(Object.entries(counts).every(([k,n])=>s[k]===n),'party_changed',409);
 requireThat(Array.isArray(input.dogNames)&&input.dogNames.length===s.extras.dogs,'invalid_dogs');
 if (!lead.houseNumber) delete lead.houseNumber;
 return {...lead,travellers,dogNames:input.dogNames.map(n=>textField(n,80,true)),wishes:textField(input.wishes,2000,true),payment:'transfer',guestCard:input.guestCard,digitalConsent:input.digitalConsent,termsVersion};
}
