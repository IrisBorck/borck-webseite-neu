import {apartmentBooking,protectedApartment as unit} from '../../src/data/booking-policy.mjs';
import { extraLines } from '../../src/data/extras.mjs';
import { paymentPlan } from '../../src/lib/payment-plan.mjs';
export { paymentPlan };
import {randomUUID} from 'node:crypto';
import {accommodationQuote} from '../../src/lib/apartment-quotes.mjs';
import {calculateVisitorTax} from '../../src/lib/visitor-tax.mjs';
export const SCOPE=Object.freeze({id:'saphir-2026-11-09',apartmentId:unit.providerId,arrival:'2026-11-09',departure:'2026-11-14',adults:2,children:0});
import {taxCategories} from '../../src/data/visitor-tax.mjs';
export const GUEST_RULE_VERSION='aquamarin-direct-7.14-g-v1';
export function priceRule(selection){
 return selection.guestMode?GUEST_RULE_VERSION:selection.apartment?DIRECT_RULE_VERSION:RULE_VERSION;
}
export const DIRECT_RULE_VERSION='saphir-7.2-v1';
export const RULE_VERSION='aquamarin-pilot-2026-10-02-v1';
export class BookingError extends Error {constructor(code,status=400){super(code);this.code=code;this.status=status;}}
export function requireThat(condition,code,status=400){if(!condition)throw new BookingError(code,status);}
export function exactKeys(o,keys){requireThat(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k)),'invalid_input');}
export function validateSelection(input){
 exactKeys(input,['arrival','departure','adults','children','extras','regularTax']);
 requireThat(input.arrival===SCOPE.arrival&&input.departure===SCOPE.departure&&input.adults===2&&input.children===0,'outside_test_scope');
 requireThat(input.regularTax===true,'tax_review_required');
 exactKeys(input.extras,['linen','towels','cot','chair','dogs']);
 const limits={linen:2,towels:8,cot:1,chair:1,dogs:2};
 for(const [key,max] of Object.entries(limits))requireThat(Number.isInteger(input.extras[key])&&input.extras[key]>=0&&input.extras[key]<=max,'invalid_extras');
 return {arrival:input.arrival,departure:input.departure,adults:2,children:0,regularTax:true,extras:Object.fromEntries(Object.keys(limits).map(k=>[k,input.extras[k]]))};
}
export function validateGuest(input){
 exactKeys(input,['firstName','lastName','email','phone','street','postalCode','city','country']);
 const guest={};
 for(const [key,max] of Object.entries({firstName:80,lastName:80,email:254,phone:40,street:160,postalCode:20,city:100,country:2})){
  requireThat(typeof input[key]==='string','invalid_guest');guest[key]=input[key].trim();
  requireThat(guest[key].length>0&&guest[key].length<=max&&!/[\x00-\x1f\x7f<>]/.test(guest[key]),'invalid_guest');
 }
 requireThat(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guest.email),'invalid_email');
 requireThat(/^[+\d ()/.-]{5,40}$/.test(guest.phone),'invalid_phone');
 // First pilot restricted to a German billing address; no unverified country mapping.
 requireThat(guest.country==='DE','unsupported_country');return guest;
}
export function priceSnapshot(selection,baseCents,now=new Date(),provider={}){
 requireThat(Number.isSafeInteger(baseCents)&&(baseCents>0||(baseCents===0&&selection.discountCode&&provider.discountCents>0)),'invalid_provider_price',502);
 const accommodation=accommodationQuote(baseCents,selection);
 const categories=selection.apartment ? selection.categories.map(rate=>taxCategories.find(c=>c.tariff===rate)?.id) : ['regular','regular'];
 const tax=calculateVisitorTax({arrival:selection.arrival,departure:selection.departure,categories,children:selection.children15??0});
 requireThat(Number.isSafeInteger(tax.cents),'tax_unavailable');
 const lines=[{key:'accommodation',label:'Übernachtungspreis',quantity:1,cents:baseCents},{key:'shortStay',label:'Kurzreisezuschlag',quantity:1,cents:accommodation.shortStayCents}];
 lines.push(...extraLines(selection.extras));
 lines.push({key:'visitorTax',label:`Kurabgabe · ${categories.length} Erwachsene / ${tax.days} Tage`,quantity:categories.length,cents:tax.cents});
 if(selection.discountCode){
  requireThat(Number.isSafeInteger(provider.discountCents)&&provider.discountCents>0,'discount_unverified',409);
  lines[0].cents+=provider.discountCents;
  lines.splice(1,0,{key:'coupon',label:'Aktionsrabatt',quantity:1,cents:-provider.discountCents});
 }
 const totalCents=lines.reduce((sum,x)=>sum+x.cents,0);
 requireThat(Number.isSafeInteger(totalCents),'invalid_total');
 return {...(provider.priceElements?{priceElements:provider.priceElements}:{}),ruleVersion:priceRule(selection),currency:'EUR',baseCents,totalCents,lines,payments:paymentPlan(totalCents,selection.arrival,now),taxDays:tax.days,
  ...(selection.guestMode ? {taxTariffIds:[...new Set(tax.seasons.map(s=>s.tariffId))]} : {}),
  taxCollection:'included_in_transfer',calculatedAt:now.toISOString()};
}
export function newQuote(selection,baseCents,now=new Date(),provider={}){
 return {id:randomUUID(),selection,price:priceSnapshot(selection,baseCents,now,provider),createdAt:now.toISOString(),expiresAt:new Date(now.getTime()+10*60000).toISOString()};
}
// Only the November pilot predates the explicit apartment field.
export function assignedUnit(s) {
 if (s===SCOPE) return unit;
 if (!Object.hasOwn(s,'apartment')) {
  validateSelection(s);
  return unit;
 }
 const apt=typeof s.apartment==='string' && apartmentBooking[s.apartment];
 requireThat(apt && (s.providerId===apt.providerId ||
  (apt===unit && !Object.hasOwn(s,'providerId'))),'invalid_apartment');
 requireThat(!Object.hasOwn(s,'apartmentId'),'invalid_apartment');
 return apt;
}
export function reservationMarker(booking){
 return `Aquamarin booking ${booking.id}${booking.pilot_marker?' AQUAMARIN-TEST-'+booking.pilot_marker:''}`;
}
export function reservationPayload(booking){
 const {selection:s,price:p}=booking.quote;const g=booking.guest;
 const local=p.lines.filter(l=>!['accommodation','coupon'].includes(l.key)&&l.cents!==0);
 const priceElements=p.priceElements&&[...p.priceElements,...local.map(l=>({type:'addon',name:l.label,quantity:1,amount:l.cents/100,currencyCode:'EUR'}))];
 return {...(s.discountCode?{couponCode:s.discountCode}:{}),...(priceElements?{priceElements}:{}),arrivalDate:s.arrival,departureDate:s.departure,apartmentId:assignedUnit(s).providerId,channelId:70,firstName:g.firstName,lastName:g.lastName,email:g.email,phone:g.phone,address:{street:[g.street,g.houseNumber].filter(Boolean).join(' '),postalCode:g.postalCode,location:g.city},country:g.country,adults:s.adults16??2,children:s.children15??0,language:'de',arrivalTime:'15:00',departureTime:'10:00',price:p.totalCents/100,priceStatus:0,prepayment:(p.payments[0]?.cents??0)/100,prepaymentStatus:0,notice:`${reservationMarker(booking)}\nGesamtbetrag inkl. Extras und Kurabgabe; eigene Preisaufstellung maßgeblich. ${p.payments.map(x=>`${x.cents/100} EUR bis ${x.due}`).join('; ')}`};
}
function presentNumber(value,expected){
 return (Number.isSafeInteger(value)||(typeof value==='string'&&/^(0|[1-9]\d*)$/.test(value)))&&Number(value)===expected;
}
export function positiveId(value){
 return (Number.isSafeInteger(value)&&value>0) ||
  (typeof value==='string'&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value)));
}
import {comparePrices} from './price-readback.mjs';
export function activeReservation(raw){
 return raw?.type==='reservation'&&[raw.cancelled,raw.canceled].every(v=>v===undefined||v===false)&&
  [undefined,'confirmed','booked'].includes(raw.status)&&
  (raw['is-blocked-booking']===undefined||raw['is-blocked-booking']===false);
}
export function matchesReservation(raw,booking,expectedChannelId,{requireElements=false}={}){
 if(!activeReservation(raw)||!matchesIdentity(raw,booking,expectedChannelId))return false;
 if(booking.quote.selection.guestMode){
  const g=booking.guest;
  if(raw.firstname!==g.firstName||raw.lastname!==g.lastName||
     typeof raw.phone!=='string'||!/^\+?[0-9 ()/.-]+$/.test(raw.phone)||
     raw.phone.replace(/\D/g,'')!==g.phone.replace(/\D/g,''))return false;
 }
 if(/Aquamarin booking |AQUAMARIN-TEST-/i.test(raw.notice.slice(reservationMarker(booking).length)))return false;
 const result=comparePrices(raw,reservationPayload(booking));
 return result==='complete'||(result==='totals_only'&&!booking.pilot_marker&&!requireElements);
}
export function matchesIdentity(raw,booking,expectedChannelId){
 const p=reservationPayload(booking);
 return Number.isSafeInteger(expectedChannelId)&&expectedChannelId>0&&raw&&positiveId(raw.id)&&positiveId(raw.apartment?.id)&&positiveId(raw.channel?.id)&&(!booking.reservation_id||Number(raw.id)===booking.reservation_id)&&raw['is-blocked-booking']===false&&Number(raw.apartment?.id)===p.apartmentId&&Number(raw.channel?.id)===expectedChannelId&&raw.arrival===p.arrivalDate&&raw.departure===p.departureDate&&presentNumber(raw.adults,p.adults)&&presentNumber(raw.children,p.children)&&raw.email?.trim().toLowerCase()===p.email.toLowerCase()&&raw.notice?.split('\n')[0]===p.notice.split('\n')[0];
}
