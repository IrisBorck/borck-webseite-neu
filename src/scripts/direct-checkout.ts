import {renderCalendarPrice} from './calendar-price';
import {taxCategories} from '../data/visitor-tax.mjs';
import {protectedApartment,bookingApartment} from '../data/booking-policy.mjs';
import {bookingLineLabel} from '../lib/booking-line-label.mjs';
import {termsVersion} from '../data/legal-version.mjs';
import {euro} from '../data/booking-policy.mjs';
import {extraLines} from '../data/extras.mjs';
import {stayPriceLabel} from '../lib/saphir-travel.mjs';
import {house} from '../data/house.mjs';

const messages:Record<string,string>={
 request_origin:'Die Herkunft der Anfrage konnte nicht bestätigt werden. Bitte öffne die geschützte Vorschau direkt. (Prüfung: Ursprung)',
 request_content_type:'Das Anfrageformat wurde nicht erkannt. (Prüfung: Inhaltstyp)',
 request_marker:'Das Erkennungsmerkmal der geschützten Anfrage fehlt oder stimmt nicht überein. (Prüfung: Anfragekennung)',
 discount_not_applicable:'Dieser Aktionscode gilt für diese Auswahl nicht. Bitte ändere oder entferne ihn.',
 session_required:'Die Testsitzung ist abgelaufen. Bitte lade die geschützte Gastansicht neu.',
 authentication_required:'Bitte melde dich erneut an der geschützten Gastansicht an.',
 busy:'Zu viele gleichzeitige Anfragen. Bitte versuche es gleich erneut.',
 invalid_party:'Bitte prüfe Reisedaten und Altersgruppen.',
 invalid_extras:'Bitte prüfe die Mengen der Zusatzleistungen.',
 tax_review_required:'Bitte prüfe die Zuordnung im Kurabgabenrechner.',
 transport:'Der Testserver hat keine auswertbare Antwort geliefert. Bitte prüfe die private Vorschauverbindung.',
 quote_expired:'Dein Angebot ist abgelaufen. Bitte fordere ein neues Angebot an.',
 price_changed:'Der Preis hat sich geändert. Bitte prüfe das neue Angebot.',
 not_available:'Dieser Aufenthalt ist nicht mehr verfügbar.',
 personal_request_required:'Für die kurzfristige Anreise melde dich bitte persönlich.',
 party_changed:'Bitte prüfe die Geburtsdaten und die Reisegruppe.',
 pilot_already_used:'Der Zeitraum wird bereits bearbeitet.',
 invalid_guest:'Bitte prüfe die persönlichen Angaben.',
 discount_unverified:'Der Aktionscode konnte nicht verbindlich geprüft werden.'
};
async function post(prefix:string,path:string,body:unknown){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),15000);
 try{
  // WebKit can send Origin: null for a same-origin POST under no-referrer.
  // Allow the origin only, never the apartment path or query. Keep the server check strict.
  // Only release the old offer during navigation. A booking is never sent with keepalive.
  const response=await fetch(prefix+path,{method:'POST',keepalive:path==='invalidate',credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'origin',
   headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:JSON.stringify(body),signal:controller.signal});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'temporarily_unavailable');
  return data;
 }catch(error){
  if(error instanceof TypeError || error instanceof SyntaxError || controller.signal.aborted)throw Error('transport');
  throw error;
 }finally{clearTimeout(timeout);}
}
export function directCheckout(root:HTMLElement){
 const guest=root.dataset.guestApartment;
 const unit=guest?bookingApartment(guest):protectedApartment;
 const prefix=guest?'/buchung/':'/pilot/direct/';
 const request=(path:string,body:unknown)=>post(prefix,path,body);
 const offline=document.documentElement.hasAttribute('data-aq-offline');
 const errors:Record<string,string>=guest?{
   previous_booking_pending:'Eine frühere Buchung wird noch geprüft. Bitte wende dich an Iris, bevor du erneut buchst.',
   ...messages,transport:'Wir erreichen den Buchungsdienst gerade nicht. Bitte versuche es später erneut.',
   session_required:'Bitte lade diese Seite neu, um dein Angebot zu prüfen.',
   authentication_required:'Der Buchungsdienst steht gerade nicht zur Verfügung.',
   personal_request_required:'Bitte frage diesen Aufenthalt bei Iris persönlich an.',
   request_origin:'Die Anfrage konnte nicht geprüft werden.',
   request_marker:'Die Anfrage konnte nicht geprüft werden.',
   request_content_type:'Die Anfrage konnte nicht verarbeitet werden. Bitte lade die Seite neu.',
   tax_unavailable:'Für diese Reisedaten kann ich die Kurabgabe noch nicht sicher berechnen. Bitte melde dich bei Iris.',
   invalid_apartment:'Diese Wohnung kannst du zurzeit bei Iris persönlich anfragen.',
   direct_live_write_disabled:'Diese Wohnung kannst du zurzeit bei Iris persönlich anfragen.',
   price_elements_required:'Für dieses Angebot fehlen Preisdetails. Bitte frage bei Iris nach.'
 }:messages;
 if(!guest)document.querySelector('[data-provider-price-note]')!.textContent='Deine Auswahl einschließlich Kurabgabe wird in das Serverangebot übernommen. Diese Simulation ist keine Zahlungsaufforderung.';
 if(!guest)document.querySelector('[data-provider-extra-note]')!.textContent='Die gewählten Zusatzleistungen werden in dein Angebot übernommen.';
 const discountRow=document.createElement('div'),discountValue=document.createElement('dd'),discountLabel=document.createElement('dt');
 discountLabel.textContent='Aktionsrabatt';discountRow.append(discountLabel,discountValue);
 document.querySelector('[data-base-price]')!.parentElement!.after(discountRow);discountRow.hidden=true;
 if(root.hasAttribute('data-real-offers')){
  document.querySelector('.preview-banner')!.textContent='Geschützter Test · Kalender und Preise von Smoobu · Buchungen nur simuliert';
 }
 const form=root.querySelector('form')!;
 form.querySelector('[data-confirm]')!.textContent='Aktualisierte Reisegruppe bestätigen';
 const finish=form.querySelector('.finish')!;
 const button=form.querySelector<HTMLButtonElement>('[type=submit]')!;
 const review=document.createElement('section'),message=document.createElement('p'),accept=document.createElement('input'),label=document.createElement('label');
 message.setAttribute('role','status');message.tabIndex=-1;
 accept.type='checkbox';accept.required=true;label.className='offer-accept';label.append(accept,guest?' Ich bestätige das angezeigte Angebot, die Buchungs- und Stornierungsbedingungen und die Zahlungstermine.':' Ich bestätige das angezeigte Serverangebot, die Buchungs- und Stornierungsbedingungen und die Zahlungstermine für diese Simulation.');
 const sums=document.createElement('dl'),retry=document.createElement('button');
 retry.type='button';retry.textContent='Angebot erneut prüfen';
 review.className='notice';review.append(message,sums,label,retry);finish.insertBefore(review,button);
 if(!guest)form.querySelector('a[href$="/datenschutz/"]')?.setAttribute('href','/pilot/direct/datenschutz');
 const demo=form.querySelector<HTMLElement>('[data-code-demo],[data-guest-code]')!;
 const input=document.createElement('input'),codeLabel=document.createElement('label');
 input.maxLength=80;input.autocomplete='off';codeLabel.append(guest || root.hasAttribute('data-real-offers')?'Aktionscode (optional)':'Aktionscode (optional, Simulation: TEST-10)',input);
 const codeStatus=document.createElement('p');
 codeStatus.id='direct-code-status';codeStatus.setAttribute('role','status');
 input.setAttribute('aria-describedby',codeStatus.id);
 demo.replaceWith(codeLabel,codeStatus);
 input.addEventListener('input',()=>{
  if(payload && !pending){
   payload={...payload,discountCode:input.value.trim()};
   identity=JSON.stringify(payload);
   void offer(true);
  }
 });
 const card=form.querySelector<HTMLInputElement>('[value=card]')!;card.disabled=true;card.closest<HTMLElement>('.choice')!.hidden=true;
 if(!guest)form.querySelector<HTMLElement>('p.notice')!.textContent='Geschützte Serversimulation mit erfundenen Angaben. Deine Testdaten werden für die Prüfung auf dem Testserver gespeichert. Es entsteht keine echte Reservierung.';
 const result=document.createElement('section');result.hidden=true;result.tabIndex=-1;result.setAttribute('aria-live','polite');result.className='container flow-card';
 const flow=document.querySelector<HTMLElement>('[data-booking-flow]')!;
 flow.before(result);
 if(guest)result.classList.add('guest-result');
 let estimate:any=null;
 let generation=0,quote:any=null,payload:any=null,identity='',previous:number|null=null,busy=false;
 let simulation=false,sessionReady=false;
 const notice=form.querySelector<HTMLElement>('p.notice')!;
 if(guest)notice.tabIndex=-1;
 if(guest){
  form.querySelector<HTMLInputElement>('[value=transfer]')!.checked=true;
  const title=form.querySelector<HTMLElement>('.finish h3')!;
  title.textContent='Prüfe deine Buchung';
  form.addEventListener('input',event=>{if(event.target!==accept)accept.checked=false;});
 }
 async function ensureSession(){
  if(!guest || sessionReady)return;
  const response=await request('session',{});
  if(typeof response?.simulation!=='boolean'||(offline && !response.simulation))throw Error('transport');
  simulation=response.simulation;
  notice.textContent=simulation?'Simulation mit Beispieldaten. Bitte gib ausschließlich erfundene Daten ein. Es werden weder eine Reservierung noch ein Versand ausgelöst.':'Bitte gib alle Reisenden an. Prüfe unten deinen Reisepreis und deine Zahlungstermine.';
  label.lastChild!.textContent=simulation?' Ich bestätige das angezeigte Angebot, die Buchungs- und Stornierungsbedingungen und die Zahlungstermine für diese Simulation.':' Ich bestätige das angezeigte Angebot, die Buchungs- und Stornierungsbedingungen und die Zahlungstermine.';
  form.querySelector('.trust')!.textContent=simulation?'Simulation · keine Reservierung und keine Zahlung':'Du zahlst per Überweisung zu den vereinbarten Terminen.';
  button.lastChild!.textContent=simulation?' Buchung simulieren':' Zahlungspflichtig buchen';
  sessionReady=true;
 }
 const storage=guest?'aq-guest-pending-v1':'aq-direct-pending';
 if(!guest&&new URLSearchParams(location.search).get('neu')==='1' && sessionStorage.getItem('aq-direct-confirmed')===sessionStorage.getItem(storage)){
  sessionStorage.removeItem(storage);
  sessionStorage.removeItem('aq-direct-confirmed');
  history.replaceState(null,'','/pilot/direct/');
 }
 let pending:any=null,storageBlocked=false;
 try{pending=JSON.parse(sessionStorage.getItem(storage)||'null');}
 catch{storageBlocked=true;}
 function controls(){
  button.disabled=busy||!!pending||!quote||storageBlocked;label.hidden=!quote||!!pending;
  retry.hidden=busy||!!pending||!payload||!!quote; check.disabled=busy;
  if(guest)flow.toggleAttribute('data-pending',!!pending && !result.hidden);
  if(storageBlocked)notice.textContent='Bitte erlaube den Sitzungsspeicher in deinem Browser oder frage direkt bei Iris an. Ohne ihn können wir den Buchungsstatus bei einer Unterbrechung nicht sicher zuordnen.';
 }
 function amountRows(rows:{key?:string;quantity?:number;label:string;cents:number}[]){
  return rows.filter(row=>row.cents!==0 || row.key==='total').map(row=>{const dt=document.createElement('dt'),dd=document.createElement('dd'),group=document.createElement('div');if(row.key==='total')group.className='offer-total';dt.textContent=bookingLineLabel(row);dd.textContent=euro(row.cents);group.append(dt,dd);return group;});
 }
 let calendarPrice:unknown=null;
 function sync(){
  if(!payload||!estimate||pending)return;
  const price=quote?.price;
  const total=euro(price?.totalCents ?? estimate.totalCents);
  const title=price?'Gesamtpreis':'Vorläufiger Gesamtpreis';
  for(const el of form.querySelectorAll('[data-total]'))el.textContent=title+': '+total;
  const lines:{key:string;label:string;cents:number}[]=price?.lines ?? estimateLines();
  form.querySelector('[data-lines]')!.replaceChildren(...amountRows(lines));
  form.querySelector('[data-plan]')!.textContent=price?dates(price.payments).map(l=>l.label+' · '+euro(l.cents)).join(' / '):'';
  document.querySelector('[data-stay-price]')!.textContent=total;
  document.querySelector('[data-price-sum]')!.textContent=total;
  document.querySelector('[data-sum-label]')!.textContent=title;
  const amount=(key:string)=>lines.find(line=>line.key===key)?.cents ?? 0;
  document.querySelector('[data-base-price]')!.textContent=euro(amount('accommodation'));
  document.querySelector('[data-short-price]')!.textContent=euro(amount('shortStay'));
  document.querySelector('[data-tax-price]')!.textContent=euro(amount('visitorTax'));
  const extras=lines.filter(line=>Object.hasOwn(estimate.extras,line.key));
  const extrasTotal=extras.reduce((sum,line)=>sum+line.cents,0);
  document.querySelector('[data-extras-price]')!.textContent=euro(extrasTotal);
  const coupon=amount('coupon');
  discountRow.hidden=!coupon;discountValue.textContent=coupon?euro(coupon):'';
  const summary=stayPriceLabel(Boolean(price),amount('visitorTax'),extrasTotal);
  document.querySelector('[data-result-amount]')!.textContent=total;
  document.querySelector('[data-result-description]')!.textContent=summary+(coupon?' · Aktionsrabatt berücksichtigt':'');
  document.querySelector('[data-stay-status]')!.textContent=summary;
  // Keep the public calendar before a private code, with the confirmed
  // accommodation rate. Avoid rebuilding its DOM on each keystroke.
  const calendar=document.querySelector<HTMLElement>('[data-rate-calendar] [data-offer]');
  if(guest && calendar && calendarPrice!==(price??estimate)){
   const baseCents=amount('accommodation'),shortStayCents=amount('shortStay');
   renderCalendarPrice(calendar,estimate.travel,{nights:estimate.quote.nights,baseCents,shortStayCents,totalCents:baseCents+shortStayCents},amount('visitorTax'),'#optional-title','Kurabgabe',extrasTotal);
   calendarPrice=price??estimate;
  }
  const calendarLabel=document.querySelector('[data-rate-calendar] [data-offer] .sum dt');
  if(calendarLabel)calendarLabel.textContent=coupon?'Preis vor Aktionsrabatt':'Vorläufiger Gesamtpreis';
 }
 function estimateLines(){
  return [
   {key:'accommodation',label:'Unterkunftspreis',cents:estimate.quote.baseCents},
   {key:'shortStay',label:'Kurzreisezuschlag',cents:estimate.quote.shortStayCents},
   ...extraLines(estimate.extras),
   {key:'visitorTax',label:'Kurabgabe',cents:estimate.taxCents}
  ];
 }
 function dates(plan:any[]){return plan.map(p=>({label:({full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'} as Record<string,string>)[p.kind]+' bis '+p.due.split('-').reverse().join('.'),cents:p.cents}));}
 // The session keeps one current quote. Serialize requests so that a late response
 // cannot silently make a superseded selection current again on the server.
 let queue=Promise.resolve();
 let previousId:string|undefined;
 function offer(debounce=false){
  if(pending)return;
  if(quote)previousId=quote.id;
  const run=++generation;
  if(quote)previous=quote.price.totalCents;
  accept.checked=false;quote=null;sums.replaceChildren();controls();sync();
  codeStatus.textContent=payload?.discountCode?'Dein Aktionscode wird geprüft …':'';
  if(payload)message.textContent='Wir prüfen dein Angebot …';
  if(!guest)return loadOffer(run,debounce);
  queue=queue.then(()=>loadOffer(run,debounce));
  return queue;
 }
 async function loadOffer(run:number,debounce=false){
  try{
   if(run!==generation||pending)return;
   if(!payload){
    if(guest && previousId){
     const old=previousId;previousId=undefined;
     await request('invalidate',{quoteId:old});
    }
    return;
   }
   await ensureSession();
   if(run!==generation||pending)return;
   if(debounce){
    await new Promise(resolve=>setTimeout(resolve,300));
    if(run!==generation||pending)return;
   }
   const next=await request('quotes',payload);
   if(guest)previousId=next.id;
   if(run!==generation||pending)return;
   if(guest && (!next.id||!(Date.parse(next.expiresAt)>Date.now())||
      next.selection?.apartment!==unit.id||next.selection.arrival!==payload.arrival||
      next.selection.departure!==payload.departure||next.selection.totalPeople!==estimate.travel.totalPeople||
      !Number.isSafeInteger(next.price?.totalCents)||next.price.totalCents<=0||
      ![next.price.lines,next.price.payments].every(rows=>Array.isArray(rows) &&
       rows.every(row=>Number.isSafeInteger(row?.cents)) &&
       rows.reduce((sum,row)=>sum+row.cents,0)===next.price.totalCents)))throw Error('transport');
   quote=next;
   if(guest)previous ??= estimate.totalCents;
   if(payload.discountCode){
    const coupon=next.price.lines.find((line:{key:string})=>line.key==='coupon');
    if(!coupon || !(coupon.cents<0)){quote=null;throw Error('discount_unverified');}
    codeStatus.textContent='Ahoi, Sparfuchs! Dein Rabatt von '+euro(-coupon.cents)+' wurde verrechnet.';
   }
   message.textContent=(previous!=null&&previous!==next.price.totalCents?'Bisheriger Gesamtpreis '+euro(previous)+'. ':'')+(guest?'Aktuelles Angebot für '+unit.name+' · ':'Aktuelles Serverangebot für Saphir · ')+next.selection.arrival.split('-').reverse().join('.')+' bis '+next.selection.departure.split('-').reverse().join('.')+' · '+next.selection.totalPeople+(next.selection.totalPeople===1?' Person.':' Reisende.');
   sums.replaceChildren(...amountRows([...next.price.lines,{key:'total',label:'Gesamtpreis',cents:next.price.totalCents},...dates(next.price.payments)]));sync();
  }catch(e){
   if(run!==generation)return;
   quote=null;
   const reason=(e as Error).message;
   if(guest && !sessionReady)notice.textContent='Die Verbindung konnte nicht hergestellt werden. Bitte fordere unten ein neues Angebot an.';
   message.textContent=errors[reason]||'Dein Angebot konnte nicht erstellt werden. Bitte versuche es erneut.';
   if(payload?.discountCode)codeStatus.textContent=reason==='discount_not_applicable'
    ? 'Für diese Auswahl ist kein Rabatt verfügbar.'
    : 'Die Codeprüfung konnte nicht abgeschlossen werden.';
  }
  if(run===generation)controls();
 }
 accept.addEventListener('change',controls);retry.addEventListener('click',()=>void offer());
 const check=document.createElement('button');check.type='button';check.textContent='Vorhandenen Buchungsstatus prüfen';review.append(check);
 const phone=document.createElement('a');phone.href='tel:'+house.telephone;phone.textContent='Ruf Iris an';
 function uncertain(){
  message.textContent='Der Reservierungsstatus ist ungeklärt. Bitte buche nicht erneut. Du kannst den vorhandenen Vorgang prüfen oder Iris anrufen.';
  result.hidden=false;result.replaceChildren(message,phone,check);check.hidden=false;controls();
  if(guest){
   result.setAttribute('role','alert');
   result.focus({preventScroll:true});result.scrollIntoView({block:'center'});
  }
 }
 function display(b:any){
  if(b.state==='confirmed'){
   if(!/^B-[1-9]\d*$/.test(b.reference)){uncertain();return;}
   if(guest){
    sessionStorage.removeItem(storage);
    if(offline){
     if(!document.dispatchEvent(new CustomEvent('aquamarin-guest-confirmed',{cancelable:true,detail:{reference:b.reference}})))return;
     result.hidden=false;result.textContent='Simulation abgeschlossen. Es wurde nichts gebucht oder versendet.';result.focus();return;
    }
   }else sessionStorage.setItem('aq-direct-confirmed',JSON.stringify(pending));
   location.replace(prefix+'confirmed/'+b.reference);
  }else if(['cancelled','cancel_review'].includes(b.state)){
   message.textContent=b.state==='cancelled'?'Diese Buchung wurde storniert.':'Die Stornierung wird geprüft. Bitte nimm Kontakt mit uns auf.';
   if(guest){result.hidden=false;result.replaceChildren(message,phone,check);result.focus();}
   check.hidden=b.state==='cancelled';
  }else if(['rejected','price_changed'].includes(b.state)){
   result.hidden=true;review.prepend(message);review.append(check);sessionStorage.removeItem(storage);pending=null;previous=b.quote?.price?.totalCents??quote?.price.totalCents??previous;quote=null;accept.checked=false;check.hidden=true;sums.replaceChildren();
   sync();
   message.textContent=errors[b.reason]||errors[b.state]||'Die Buchung wurde nicht ausgeführt. Bitte prüfe das Angebot erneut.';controls();
  }else uncertain();
 }
 async function recover(){if(!pending||busy)return;busy=true;try{display(await request('status',{key:pending.key,quoteId:pending.quoteId}));}catch{uncertain();}finally{busy=false;controls();}}
 check.addEventListener('click',recover);check.hidden=!pending;if(pending)void recover();controls();
 return {
  update(selection:any){
   estimate=selection;
   if(!selection)discountRow.hidden=true;
   const t=selection?.travel;
   const tax=document.querySelector<HTMLInputElement>('#tax-special');
   const categories=t?(tax?.checked?Array.from(document.querySelectorAll<HTMLSelectElement>('[data-person-fields] select'),el=>el.value):Array(t.adults16).fill('regular')):[];
   if(guest)for(let i=0;i<categories.length;i++){
    categories[i]=taxCategories.find(c=>c.id===categories[i])?.tariff;
   }
   const next=t?{apartment:unit.id,discountCode:input.value.trim(),arrival:t.arrival,departure:t.departure,adults16:t.adults16,children3to15:t.children3to15,infants2:t.infants2,extras:selection.extras,categories}:null;
   const key=JSON.stringify(next);if(key===identity){sync();return;}
   identity=key;payload=next;if(!pending)void offer();
  },
  refresh:sync,
  async submit(draft:any){
   if(busy||pending||storageBlocked||!quote||!accept.checked)return;
   if(Date.now()>=Date.parse(quote.expiresAt)){void offer();return;}
   const {lead,travellers,dogNames,wishes,payment,guestCard,digitalConsent}=draft;
   pending={quoteId:quote.id,key:crypto.randomUUID()};
   try{sessionStorage.setItem(storage,JSON.stringify(guest?{...pending,apartment:unit.id}:pending));}
   catch{storageBlocked=true;pending=null;controls();notice.focus();return;}
   busy=true;controls();
   if(guest)message.textContent='Wir prüfen deine Buchung. Bitte warte auf die Rückmeldung.';
   try{display(await request('bookings',{...pending,accepted:true,guest:{lead,travellers,dogNames,wishes,payment,guestCard,digitalConsent,termsVersion}}));}
   catch(e){
    const reason=(e as Error).message;
    if(reason==='previous_booking_pending'){
     // No new submission was made. Keep the unresolved operation protected.
     sessionStorage.removeItem(storage);uncertain();check.hidden=true;
     message.textContent=errors[reason];
    }else if(['quote_expired','invalid_guest','invalid_email','invalid_birth_date','invalid_dogs','party_changed','confirmation_required','consent_required','pilot_already_used','personal_request_required'].includes(reason)){
     pending=null;sessionStorage.removeItem(storage);previous=quote.price.totalCents;quote=null;accept.checked=false;sums.replaceChildren();
     sync();
     message.textContent=errors[reason]||'Bitte prüfe deine Angaben und fordere ein neues Angebot an.';
    }else uncertain();
   }finally{busy=false;controls();}
  }
 };
}
