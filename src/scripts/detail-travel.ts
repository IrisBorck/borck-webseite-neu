export {departureOption} from './stay-suggestion';
import {arrivalStatus} from '../lib/booking-window.mjs';
import type {Result,Travel} from './calendar-offer';
import {searchTravelURL} from '../lib/search-party.mjs';
import {apartmentBooking,euro} from '../data/booking-policy.mjs';
import {compatibleTax,extrasCents,stayPriceLabel} from '../lib/saphir-travel.mjs';

export const displayDate=(value:string)=>value.split('-').reverse().join('.');
type Journey={arrival:string;departure:string;guests:number;totalPeople:number;adults16:number;children15:number};
type Tax={arrival:string;departure:string;people:number;adults16:number;children15:number;cents:number};
type Quote={baseCents:number;shortStayCents:number;totalCents:number};
export function showBreakdown(breakdown:HTMLElement,price:HTMLElement,status:HTMLElement,
  quote:Quote,extras:Record<string,number>,tax:Tax|null,travel:Journey) {
  const write = (selector:string,value:string) => { breakdown.querySelector<HTMLElement>(selector)!.textContent=value; };
  const extraCents = extrasCents(extras);
  const validTax = tax !== null && compatibleTax(tax,travel) && tax.adults16===travel?.adults16 && tax.children15===travel?.children15;
  write('[data-base-price]',euro(quote.baseCents)); write('[data-short-price]',euro(quote.shortStayCents));
  write('[data-extras-price]',euro(extraCents));
  const names:Record<string,string>={linen:'Bettwäsche',towels:'Handtuchpaket',cot:'Babybett',chair:'Hochstuhl',dogs:'Hund'};
  write('[data-extras-description]',Object.entries(extras).filter(([,n])=>n>0).map(([key,n])=>`${n} × ${names[key]}`).join(' · ') || 'Keine ausgewählt');
  write('[data-tax-price]',validTax?euro(tax.cents):'Noch nicht berechenbar');
  write('[data-sum-label]',validTax?'Voraussichtliche Aufenthaltsgesamtkosten':'Zwischensumme ohne Kurabgabe');
  const amount = quote.totalCents + extraCents + (validTax ? tax.cents : 0);
  if (!Number.isSafeInteger(amount)) throw Error('Invalid total');
  const total = euro(amount);
  for(const [selector,hide] of [['[data-short-price]',!quote.shortStayCents],['[data-extras-price]',!extraCents],['[data-tax-price]',validTax && tax.cents===0]] as const){
    breakdown.querySelector(selector)!.parentElement!.hidden=Boolean(hide);
  }
  write('[data-price-sum]',total);
  price.textContent = total;
  status.textContent = stayPriceLabel(false,validTax?tax.cents:null,extraCents);
  return {validTax,amount,extraCents};
}

// The other units come from the same validated search. Do not query or link private endpoints.
export function setupAlternatives(id:string,overview:string){
  const options=document.querySelector<HTMLElement>('[data-other-offers]')!;
  const panel=options.querySelector('div')!;
  return (trip?:Travel,items:Result[]=[])=>{
    panel.replaceChildren();
    if(trip){
      const picks=items.filter(item=>item.id!==id && item.status==='available' && trip.guests<=apartmentBooking[item.id].guests);
      for(const item of picks.slice(0,3)){
        const a=document.createElement('a');
        a.className='text-link';a.href=searchTravelURL(new URL(item.id+'/',overview),trip,location.origin).href;
        a.textContent=apartmentBooking[item.id].name+' ansehen';
        panel.append(a);
      }
    }
    options.hidden=!panel.children.length;
  };
}

export function linkDateFields(arrival:HTMLInputElement,departure:HTMLInputElement){
  // Segment editing can emit change while the year is still being typed.
  let typingArrival=false;
  function advanceToDeparture(){
    if(document.activeElement!==arrival || arrivalStatus(arrival.value)!=='regular' || !arrival.validity.valid)return;
    departure.focus();
    try { departure.showPicker?.(); } catch { /* Focus still permits manual date entry. */ }
  }
  arrival.addEventListener('pointerdown',()=>{typingArrival=false;});
  arrival.addEventListener('focus',()=>{typingArrival=false;});
  arrival.addEventListener('keydown',event=>{
    if(event.key==='Enter' && typingArrival && arrivalStatus(arrival.value)==='regular'){
      event.preventDefault();advanceToDeparture();
    } else if(/^\d$/.test(event.key) || ['ArrowUp','ArrowDown','Backspace','Delete'].includes(event.key)){
      typingArrival=true;
    }
  });
  arrival.addEventListener('change',()=>{if(!typingArrival)advanceToDeparture();});
}

export function setupTravelBar(bar:HTMLElement,visibilityChanged:(visible:boolean)=>void){
  // Shared anchor and keyboard-focus clearance; no additional journey selector.
  document.documentElement.classList.add('saphir-page');
  const header=document.querySelector<HTMLElement>('.site-header')!;
  const box=document.querySelector<HTMLElement>('.travel-box')!;
  let observer:IntersectionObserver|undefined;
  let observedHeaderHeight=-1;
  const measure=()=>{
    const h=Math.ceil(header.getBoundingClientRect().height),b=getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().height:0;
    if('IntersectionObserver' in window && observedHeaderHeight!==h){
      observedHeaderHeight=h;
      observer?.disconnect();
      observer=new IntersectionObserver(([entry])=>{
        visibilityChanged(entry.isIntersecting);
      },{rootMargin:`-${h}px 0px 0px 0px`});
      observer.observe(box);
    }
    document.documentElement.style.setProperty('--saphir-header-height',`${h}px`);
    document.documentElement.style.setProperty('--saphir-scroll-offset',`${Math.ceil(h+b+18)}px`);
  };
  new ResizeObserver(measure).observe(header);new ResizeObserver(measure).observe(bar);window.addEventListener('resize',measure);measure();
  document.addEventListener('focusin',event=>{
    const element=event.target as HTMLElement;if(!element.matches(':focus-visible') || element.closest('dialog,.site-header,.saphir-booking-bar'))return;
    const limit=header.getBoundingClientRect().bottom+(getComputedStyle(bar).visibility==='visible' && getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().height:0);
    const rect=element.getBoundingClientRect();if(rect.top<limit && rect.bottom>0)element.scrollIntoView({block:'center'});
  });
}

// Conservative five-minute lifetime, charged from the start of the request.
// No background renewals. Clients must clear the result before offering a fresh check.
export function offerClock(onExpire:()=>void){
  let timer:ReturnType<typeof setTimeout>|undefined, wall=0,monotonic=0;
  function clear(){
    clearTimeout(timer);
    wall=monotonic=0;
  }
  function check(){
    if(!wall)return false;
    const remaining=Math.min(wall-Date.now(),monotonic-performance.now());
    if(remaining>0){
      clearTimeout(timer);
      timer=setTimeout(check,Math.ceil(remaining)+1);
      return false;
    }
    clear();onExpire();
    return true;
  }
  function watch(start:number,tick:number){
    wall=start+300_000;monotonic=tick+300_000;
    check();
  }
  document.addEventListener('visibilitychange',check);
  window.addEventListener('focus',check);
  window.addEventListener('pagehide',clear);
  return {watch,check,clear};
}
