import {addDays, arrivalStatus, bookingWindow} from '../lib/booking-window.mjs';
import {inquiryLinks} from '../lib/short-inquiry.mjs';

const entry=document.querySelector<HTMLElement>('[data-inquiry]')!;
const form=document.getElementById(entry.dataset.form!) as HTMLFormElement;
const arrival=form.elements.namedItem('arrival') as HTMLInputElement;
const departure=form.elements.namedItem('departure') as HTMLInputElement;
const dialog=entry.querySelector('dialog')!;
const status=entry.querySelector<HTMLElement>('[data-window-status]')!;
const fields=[...dialog.querySelectorAll<HTMLInputElement|HTMLSelectElement>('[data-value]')];
const contact=dialog.querySelector<HTMLAnchorElement>('[data-contact]')!;
const contactPage=contact.href;
const actions=[dialog.querySelector<HTMLAnchorElement>('[data-wa]')!,dialog.querySelector<HTMLAnchorElement>('[data-mail]')!,contact];
let opener:HTMLElement|null=null;
let suggested='';
let previousArrival=arrival.value;
let timer:ReturnType<typeof setTimeout>;
function field(key:string){return fields.find(f=>f.dataset.value===key)!;}
function refreshLinks(){
  const data=Object.fromEntries(fields.filter(f=>f.value!=='').map(f=>[f.dataset.value!,f.value]));
  (field('departure') as HTMLInputElement).min=addDays(arrival.value,1);
  const valid=fields.every(f=>f.validity.valid) && arrivalStatus(arrival.value)==='request';
  const links=inquiryLinks(data);
  const invalid=fields.find(f=>!f.validity.valid);
  dialog.querySelector('[data-input-error]')!.textContent=invalid ? invalid.validationMessage : '';
  const urls=[links.whatsapp,links.email,contactPage+'#kurzanfrage='+new URLSearchParams(data).toString()];
  actions.forEach((link,i)=>{
    if(valid){link.href=urls[i];link.removeAttribute('aria-disabled');}
    else {link.removeAttribute('href');link.setAttribute('aria-disabled','true');}
  });
}
function openInquiry(trigger:HTMLElement){
  if(dialog.open)return;
  opener=trigger;
  const cardName=trigger.closest('[data-directory-apartment]')?.querySelector('h3')?.textContent?.trim();
  for(const input of fields){
    const key=input.dataset.value!;
    const source=form.elements.namedItem(key) as HTMLInputElement|null;
    input.value=key==='apartment'?(cardName||entry.dataset.apartmentName||''):
      key==='dogs'?(document.querySelector<HTMLSelectElement>('[data-extra=dogs]:not(:disabled)')?.value??''):
      source?.value??'';
  }
  dialog.querySelector('details')!.open=false;
  refreshLinks();dialog.showModal();dialog.querySelector<HTMLElement>('h2')!.focus();
}
function focusArrival(){
  const editor=arrival.closest('details');if(editor)editor.open=true;
  arrival.focus();
}
dialog.addEventListener('input',refreshLinks);
dialog.addEventListener('close',()=>{if(opener?.isConnected && !opener.hidden)opener.focus();else focusArrival();});
dialog.querySelector('[data-dismiss]')!.addEventListener('click',()=>dialog.close());
dialog.querySelector('[data-change]')!.addEventListener('click',()=>{opener=arrival;dialog.close();focusArrival();});
function setDay(day:string){
  const nights=previousArrival && departure.value?(Date.parse(departure.value)-Date.parse(previousArrival))/86400000:0;
  arrival.value=day;
  if(nights>0)departure.value=addDays(day,nights);
  previousArrival=day;
  arrival.dispatchEvent(new Event('input',{bubbles:true}));
}
entry.querySelectorAll<HTMLButtonElement>('[data-offset]').forEach(button=>button.addEventListener('click',()=>{
  const day=addDays(bookingWindow().today,Number(button.dataset.offset));
  if(arrivalStatus(day)!=='request'){refresh();return;}
  suggested='';setDay(day);refresh();openInquiry(button);
}));
form.addEventListener('input',event=>{if(event.isTrusted)suggested='';});
arrival.addEventListener('change',()=>{
  suggested='';
  if(previousArrival && previousArrival!==arrival.value && departure.value>previousArrival)setDay(arrival.value);
  previousArrival=arrival.value;refresh();
  if(arrivalStatus(arrival.value)==='request')openInquiry(arrival);
});
function guard(event:Event,trigger:HTMLElement){
  const state=arrivalStatus(arrival.value);
  if(state!=='request' && state!=='past')return;
  event.preventDefault();event.stopImmediatePropagation();
  if(state==='request')openInquiry(trigger);else{refresh();focusArrival();arrival.reportValidity();}
}
form.addEventListener('submit',event=>guard(event,(event.submitter as HTMLElement)||arrival),true);
document.addEventListener('click',event=>{
  const target=(event.target as Element).closest<HTMLElement>('[data-existing-booking],[data-travel-link],[data-book-saphir],[data-booking] summary,[data-booking-window]');
  if(target)guard(event,target);
},true);
function refresh(){
  const windowNow=bookingWindow();
  arrival.min=windowNow.today;
  if(departure && form.id==='detail-travel')departure.min=addDays(arrival.value||windowNow.first,1);
  const untouched=suggested && arrival.value===suggested && !departure.value && !new URLSearchParams(location.search).has('arrival');
  if(!arrival.value || (untouched && suggested!==windowNow.first)){
    suggested=windowNow.first;setDay(suggested);
  }
  const state=arrivalStatus(arrival.value);
  status.textContent=state==='request'?'Gewählte Anreise: Auf Anfrage.':state==='past'?'Dieser Anreisetag ist vergangen. Bitte wähle einen neuen Zeitraum.':'';
  entry.querySelectorAll<HTMLButtonElement>('[data-offset]').forEach(b=>b.hidden=arrivalStatus(addDays(windowNow.today,Number(b.dataset.offset)))!=='request');
  if(state==='request'||state==='past'){
    const booking=document.querySelector<HTMLDetailsElement>('[data-booking]');
    if(booking)booking.open=false;
    document.dispatchEvent(new Event('booking-window-closed'));
  }
  if(dialog.open)refreshLinks();
  clearTimeout(timer);
  // Berlin midnight and the configured full hour both fall on UTC hour boundaries.
  const elapsedInHour=Date.now()%3600000;
  timer=setTimeout(refresh,elapsedInHour===0?1:3600001-elapsedInHour);
}
window.addEventListener('pageshow',refresh);
window.addEventListener('focus',refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});
else if(document.readyState==='complete')refresh();
// Deferred Astro modules can still be restoring the selected journey at 'interactive'.
// pageshow runs after them, before the guest starts using the page.
