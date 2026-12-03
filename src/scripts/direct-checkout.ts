import {euro} from '../data/booking-policy.mjs';
import {house} from '../data/house.mjs';

const messages:Record<string,string>={
 quote_expired:'Dein Angebot ist abgelaufen. Bitte fordere ein neues Angebot an.',
 price_changed:'Der Preis hat sich geändert. Bitte prüfe das neue Angebot.',
 not_available:'Dieser Aufenthalt ist nicht mehr verfügbar.',
 personal_request_required:'Für die kurzfristige Anreise melde dich bitte persönlich.',
 party_changed:'Bitte prüfe die Geburtsdaten und die Reisegruppe.',
 pilot_already_used:'Der Zeitraum wird bereits bearbeitet.',
 invalid_guest:'Bitte prüfe die persönlichen Angaben.',
 discount_unverified:'Der Aktionscode konnte nicht verbindlich geprüft werden.'
};
async function request(path:string,body:unknown){
 const res=await fetch('/pilot/direct/'+path,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
  headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'temporarily_unavailable');
 return data;
}
export function directCheckout(root:HTMLElement){
 const form=root.querySelector('form')!;
 const finish=form.querySelector('.finish')!;
 const button=form.querySelector<HTMLButtonElement>('[type=submit]')!;
 const review=document.createElement('section'),message=document.createElement('p'),accept=document.createElement('input'),label=document.createElement('label');
 message.setAttribute('role','status');message.tabIndex=-1;
 accept.type='checkbox';label.append(accept,' Ich bestätige das angezeigte Serverangebot, die Buchungs- und Stornierungsbedingungen und die Zahlungstermine für diese Simulation.');
 const sums=document.createElement('dl'),retry=document.createElement('button');
 retry.type='button';retry.textContent='Angebot erneut prüfen';
 review.className='notice';review.append(message,sums,label,retry);finish.insertBefore(review,button);
 form.querySelector('a[href$="/datenschutz/"]')?.setAttribute('href','/pilot/direct/datenschutz');
 const demo=form.querySelector<HTMLElement>('[data-code-demo]')!;
 const input=document.createElement('input'),codeLabel=document.createElement('label');
 input.maxLength=80;input.autocomplete='off';codeLabel.append('Aktionscode (optional, Simulation: TEST-10)',input);
 demo.replaceWith(codeLabel);
 input.addEventListener('input',()=>{if(payload){payload={...payload,discountCode:input.value.trim()};void offer();}});
 const card=form.querySelector<HTMLInputElement>('[value=card]')!;card.disabled=true;card.closest<HTMLElement>('.choice')!.hidden=true;
 form.querySelector<HTMLElement>('p.notice')!.textContent='Geschützte Serversimulation mit erfundenen Angaben. Deine Testdaten werden für die Prüfung auf dem Testserver gespeichert. Es entsteht keine echte Reservierung.';
 const result=document.createElement('section');result.hidden=true;result.tabIndex=-1;result.setAttribute('aria-live','polite');result.className='container flow-card';
 document.querySelector('[data-booking-flow]')!.before(result);
 let generation=0,quote:any=null,payload:any=null,identity='',previous:number|null=null,busy=false;
 const storage='aq-direct-pending';
 let pending=JSON.parse(sessionStorage.getItem(storage)||'null');
 function controls(){button.disabled=busy||!!pending||!quote||!accept.checked;label.hidden=!quote||!!pending;retry.hidden=busy||!!pending||!payload||!!quote;}
 function amountRows(rows:{label:string;cents:number}[]){
  return rows.map(row=>{const dt=document.createElement('dt'),dd=document.createElement('dd'),group=document.createElement('div');dt.textContent=row.label;dd.textContent=euro(row.cents);group.append(dt,dd);return group;});
 }
 function sync(){
  if(!payload||pending)return;
  const price=quote?.price,text=price?euro(price.totalCents):'Angebot offen';
  for(const el of form.querySelectorAll('[data-total]'))el.textContent='Gesamtpreis: '+text;
  form.querySelector('[data-lines]')!.replaceChildren(...amountRows(price?.lines||[]));
  form.querySelector('[data-plan]')!.textContent=price?dates(price.payments).map(l=>l.label+' · '+euro(l.cents)).join(' / '):'';
  document.querySelector('[data-stay-price]')!.textContent=text;
  document.querySelector('[data-price-sum]')!.textContent=text;
  document.querySelector('[data-base-price]')!.textContent=price?euro(price.baseCents):'offen';
  document.querySelector('[data-stay-status]')!.textContent=price?'Serverangebot':'Serverangebot ausstehend';
 }
 function dates(plan:any[]){return plan.map(p=>({label:({full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'} as Record<string,string>)[p.kind]+' bis '+p.due.split('-').reverse().join('.'),cents:p.cents}));}
 async function offer(){
  const run=++generation;
  if(quote)previous=quote.price.totalCents;
  accept.checked=false;quote=null;sums.replaceChildren();controls();sync();
  if(!payload||pending)return;
  message.textContent='Das Serverangebot wird geprüft …';
  try{
   const next=await request('quotes',payload);
   if(run!==generation||pending)return;
   quote=next;
   message.textContent=(previous!=null&&previous!==next.price.totalCents?'Bisheriger Gesamtpreis '+euro(previous)+'. ':'')+'Aktuelles Serverangebot für Saphir · '+next.selection.arrival+' bis '+next.selection.departure+' · '+next.selection.totalPeople+' Reisende.';
   sums.replaceChildren(...amountRows([...next.price.lines,{label:'Gesamtpreis',cents:next.price.totalCents},...dates(next.price.payments)]));sync();
  }catch(e){if(run===generation)message.textContent=messages[(e as Error).message]||'Das Angebot ist derzeit nicht berechenbar.';}
  if(run===generation)controls();
 }
 accept.addEventListener('change',controls);retry.addEventListener('click',offer);
 const check=document.createElement('button');check.type='button';check.textContent='Vorhandenen Buchungsstatus prüfen';review.append(check);
 const phone=document.createElement('a');phone.href='tel:'+house.telephone;phone.textContent='Ruf Iris an';
 function uncertain(){
  message.textContent='Der Reservierungsstatus ist ungeklärt. Bitte buche nicht erneut. Du kannst den vorhandenen Vorgang prüfen oder Iris anrufen.';
  result.hidden=false;result.replaceChildren(message,phone,check);check.hidden=false;controls();
 }
 function display(b:any){
  if(b.state==='confirmed'){
   const heading=document.createElement('h2');heading.textContent='Moin, deine Nordsee-Auszeit ist gebucht!';
   const p=(s:string)=>{const el=document.createElement('p');el.textContent=s;return el;};
   const s=b.quote.selection,price=b.quote.price;
   result.replaceChildren(heading,p('Geschützte Testbuchung · Simulation'),p('Wie schön, dass du deinen Urlaub bei uns verbringst. Ich freue mich schon darauf, dich im Haus Aquamarin begrüßen zu dürfen.'),
    p('Buchungsnummer '+b.id),p('Apartment Saphir · '+s.arrival+' bis '+s.departure+' · '+(price.taxDays-1)+' Nächte'),
    p(s.adults16+' Erwachsene · '+s.children3to15+' Kinder · '+s.infants2+' Kleinkinder'),
    ...price.lines.map((l:any)=>p(l.label+' · '+l.quantity+' × · '+euro(l.cents))),p('Gesamtpreis '+euro(price.totalCents)+' · Überweisung'),
    ...dates(price.payments).map(l=>p(l.label+' · '+euro(l.cents))),p('Liebe Grüße von der Nordsee'),p('Deine Gastgeberin Iris'));
   form.hidden=true;result.hidden=false;result.focus();check.hidden=true;
  }else if(['rejected','price_changed'].includes(b.state)){
   result.hidden=true;review.prepend(message);review.append(check);sessionStorage.removeItem(storage);pending=null;previous=b.quote.price.totalCents;quote=null;accept.checked=false;check.hidden=true;
   message.textContent=messages[b.reason]||messages[b.state]||'Die Buchung wurde nicht ausgeführt. Bitte prüfe das Angebot erneut.';controls();
  }else uncertain();
 }
 async function recover(){if(!pending||busy)return;busy=true;try{display(await request('status',pending));}catch{uncertain();}finally{busy=false;controls();}}
 check.addEventListener('click',recover);check.hidden=!pending;if(pending)void recover();controls();
 return {
  update(selection:any){
   const t=selection?.travel;
   const tax=document.querySelector<HTMLInputElement>('#tax-special');
   const categories=t?(tax?.checked?Array.from(document.querySelectorAll<HTMLSelectElement>('[data-person-fields] select'),el=>el.value):Array(t.adults16).fill('regular')):[];
   const next=t?{apartment:'saphir',discountCode:input.value.trim(),arrival:t.arrival,departure:t.departure,adults16:t.adults16,children3to15:t.children3to15,infants2:t.infants2,extras:selection.extras,categories}:null;
   const key=JSON.stringify(next);if(key===identity){queueMicrotask(sync);return;}
   identity=key;payload=next;if(!pending)void offer();
  },
  refresh:sync,
  async submit(draft:any){
   if(busy||pending||!quote||!accept.checked)return;
   if(Date.now()>=Date.parse(quote.expiresAt)){void offer();return;}
   const {lead,travellers,dogNames,wishes,payment,guestCard,digitalConsent}=draft;
   pending={quoteId:quote.id,key:crypto.randomUUID()};
   sessionStorage.setItem(storage,JSON.stringify(pending));busy=true;controls();
   try{display(await request('bookings',{...pending,accepted:true,guest:{lead,travellers,dogNames,wishes,payment,guestCard,digitalConsent,termsVersion:'vorschau-2026-12-02'}}));}
   catch(e){
    const reason=(e as Error).message;
    if(['quote_expired','invalid_guest','invalid_email','invalid_birth_date','invalid_dogs','party_changed','confirmation_required','consent_required','pilot_already_used','personal_request_required'].includes(reason)){
     pending=null;sessionStorage.removeItem(storage);previous=quote.price.totalCents;quote=null;accept.checked=false;
     message.textContent=messages[reason]||'Bitte prüfe deine Angaben und fordere ein neues Angebot an.';
    }else uncertain();
   }finally{busy=false;controls();}
  }
 };
}
