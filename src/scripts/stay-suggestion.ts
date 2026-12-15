import {addDays,arrivalStatus} from '../lib/booking-window.mjs';
import {stayNights} from '../lib/apartment-quotes.mjs';
import type {Travel} from './calendar-offer';

// A suggested departure never reserves nights. Only an explicit click starts a new check.
export function departureOption(button:HTMLButtonElement,arrival:string,minimum:number|undefined,apply:(date:string)=>void){
  button.hidden=true;
  button.onclick=null;
  if(!arrival || !minimum || !Number.isSafeInteger(minimum) || minimum<1 || minimum>366)return;
  const date=addDays(arrival,minimum);
  button.textContent='Abreise am '+date.split('-').reverse().join('.')+' prüfen';
  button.hidden=false;
  button.onclick=()=>apply(date);
}

// Dates from a confirmed minimum are candidates only. Never scan other stays in the background.
export function suggestDeparture(box:HTMLElement,form:HTMLFormElement,travel:Travel,minimum:number,valid:()=>boolean) {
  if(minimum<=stayNights(travel))return;
  const input=form.elements.namedItem('departure') as HTMLInputElement;
  const choice=document.createElement('button');
  choice.type='button';
  choice.className='check-longer-stay';
  departureOption(choice,travel.arrival,minimum,next=>{
    if(!valid() || arrivalStatus(travel.arrival)!=='regular' || input.value!==travel.departure || (input.max && next>input.max))return;
    input.value=next;
    input.dispatchEvent(new Event('input',{bubbles:true}));
    input.dispatchEvent(new Event('change',{bubbles:true}));
    input.focus({preventScroll:true});
    input.scrollIntoView({block:'center'});
  });
  if(choice.hidden || (input.max && addDays(travel.arrival,minimum)>input.max))return;
  box.append(choice);
}
