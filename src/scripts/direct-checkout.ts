import {protectedApartment} from '../data/booking-policy.mjs';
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
async function request(path:string,body:unknown){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch('/pilot/direct/'+path,{method:'POST',credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'same-origin',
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
 document.querySelector('[data-provider-price-note]')!.textContent='Deine Auswahl einschließlich Kurabgabe wird in das Serverangebot übernommen. Diese Simulation ist keine Zahlungsaufforderung.';
 document.querySelector('[data-provider-extra-note]')!.textContent='Die gewählten Zusatzleistungen werden in dein Angebot übernommen.';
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
 accept.type='checkbox';accept.required=true;label.className='offer-accept';label.append(accept,' Ich bestätige das angezeigte Serverangebot, die Buchungs- und Stornierungsbedingungen und die Zahlungstermine für diese Simulation.');
 const sums=document.createElement('dl'),retry=document.createElement('button');
 retry.type='button';retry.textContent='Angebot erneut prüfen';
 review.className='notice';review.append(message,sums,label,retry);finish.insertBefore(review,button);
 form.querySelector('a[href$="/datenschutz/"]')?.setAttribute('href','/pilot/direct/datenschutz');
 const demo=form.querySelector<HTMLElement>('[data-code-demo]')!;
 const input=document.createElement('input'),codeLabel=document.createElement('label');
 input.maxLength=80;input.autocomplete='off';codeLabel.append(root.hasAttribute('data-real-offers')?'Aktionscode (optional)':'Aktionscode (optional, Simulation: TEST-10)',input);
 const codeStatus=document.createElement('p');
 codeStatus.id='direct-code-status';codeStatus.setAttribute('role','status');
 input.setAttribute('aria-describedby',codeStatus.id);
 demo.replaceWith(codeLabel,codeStatus);
 input.addEventListener('input',()=>{
  if(payload){
   payload={...payload,discountCode:input.value.trim()};
   identity=JSON.stringify(payload);
   void offer(true);
  }
 });
 const card=form.querySelector<HTMLInputElement>('[value=card]')!;card.disabled=true;card.closest<HTMLElement>('.choice')!.hidden=true;
 form.querySelector<HTMLElement>('p.notice')!.textContent='Geschützte Serversimulation mit erfundenen Angaben. Deine Testdaten werden für die Prüfung auf dem Testserver gespeichert. Es entsteht keine echte Reservierung.';
 const result=document.createElement('section');result.hidden=true;result.tabIndex=-1;result.setAttribute('aria-live','polite');result.className='container flow-card';
 document.querySelector('[data-booking-flow]')!.before(result);
 let estimate:any=null;
 let generation=0,quote:any=null,payload:any=null,identity='',previous:number|null=null,busy=false;
 const storage='aq-direct-pending';
 if(new URLSearchParams(location.search).get('neu')==='1' && sessionStorage.getItem('aq-direct-confirmed')===sessionStorage.getItem(storage)){
  sessionStorage.removeItem(storage);
  sessionStorage.removeItem('aq-direct-confirmed');
  history.replaceState(null,'','/pilot/direct/');
 }
 let pending=JSON.parse(sessionStorage.getItem(storage)||'null');
 function controls(){button.disabled=busy||!!pending||!quote;label.hidden=!quote||!!pending;retry.hidden=busy||!!pending||!payload||!!quote;}
 function amountRows(rows:{key?:string;quantity?:number;label:string;cents:number}[]){
  return rows.filter(row=>row.cents!==0 || row.key==='total').map(row=>{const dt=document.createElement('dt'),dd=document.createElement('dd'),group=document.createElement('div');if(row.key==='total')group.className='offer-total';dt.textContent=bookingLineLabel(row);dd.textContent=euro(row.cents);group.append(dt,dd);return group;});
 }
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
  // The calendar still represents the public selection, before a private code.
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
 async function offer(debounce=false){
  const run=++generation;
  if(quote)previous=quote.price.totalCents;
  accept.checked=false;quote=null;sums.replaceChildren();controls();sync();
  codeStatus.textContent=payload?.discountCode && !pending?'Dein Aktionscode wird geprüft …':'';
  if(!payload||pending)return;
  message.textContent='Das Serverangebot wird geprüft …';
  try{
   if(debounce){
    await new Promise(resolve=>setTimeout(resolve,300));
    if(run!==generation||pending)return;
   }
   const next=await request('quotes',payload);
   if(run!==generation||pending)return;
   quote=next;
   if(payload.discountCode){
    const coupon=next.price.lines.find((line:{key:string})=>line.key==='coupon');
    if(!coupon || !(coupon.cents<0)){quote=null;throw Error('discount_unverified');}
    codeStatus.textContent='Ahoi, Sparfuchs! Dein Rabatt von '+euro(-coupon.cents)+' wurde verrechnet.';
   }
   message.textContent=(previous!=null&&previous!==next.price.totalCents?'Bisheriger Gesamtpreis '+euro(previous)+'. ':'')+'Aktuelles Serverangebot für Saphir · '+next.selection.arrival.split('-').reverse().join('.')+' bis '+next.selection.departure.split('-').reverse().join('.')+' · '+next.selection.totalPeople+(next.selection.totalPeople===1?' Person.':' Reisende.');
   sums.replaceChildren(...amountRows([...next.price.lines,{key:'total',label:'Gesamtpreis',cents:next.price.totalCents},...dates(next.price.payments)]));sync();
  }catch(e){
   if(run!==generation)return;
   const reason=(e as Error).message;
   message.textContent=messages[reason]||'Dein Angebot konnte nicht erstellt werden. Bitte versuche es erneut.';
   if(payload.discountCode)codeStatus.textContent=reason==='discount_not_applicable'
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
 }
 function display(b:any){
  if(b.state==='confirmed'){
   if(!/^B-[1-9]\d*$/.test(b.reference)){uncertain();return;}
   sessionStorage.setItem('aq-direct-confirmed',JSON.stringify(pending));
   location.replace('/pilot/direct/confirmed/'+b.reference);
  }else if(['cancelled','cancel_review'].includes(b.state)){
   message.textContent=b.state==='cancelled'?'Diese Buchung wurde storniert.':'Die Stornierung wird geprüft. Bitte nimm Kontakt mit uns auf.';
   check.hidden=b.state==='cancelled';
  }else if(['rejected','price_changed'].includes(b.state)){
   result.hidden=true;review.prepend(message);review.append(check);sessionStorage.removeItem(storage);pending=null;previous=b.quote.price.totalCents;quote=null;accept.checked=false;check.hidden=true;
   sync();
   message.textContent=messages[b.reason]||messages[b.state]||'Die Buchung wurde nicht ausgeführt. Bitte prüfe das Angebot erneut.';controls();
  }else uncertain();
 }
 async function recover(){if(!pending||busy)return;busy=true;try{display(await request('status',pending));}catch{uncertain();}finally{busy=false;controls();}}
 check.addEventListener('click',recover);check.hidden=!pending;if(pending)void recover();controls();
 return {
  update(selection:any){
   estimate=selection;
   if(!selection)discountRow.hidden=true;
   const t=selection?.travel;
   const tax=document.querySelector<HTMLInputElement>('#tax-special');
   const categories=t?(tax?.checked?Array.from(document.querySelectorAll<HTMLSelectElement>('[data-person-fields] select'),el=>el.value):Array(t.adults16).fill('regular')):[];
   const next=t?{apartment:protectedApartment.id,discountCode:input.value.trim(),arrival:t.arrival,departure:t.departure,adults16:t.adults16,children3to15:t.children3to15,infants2:t.infants2,extras:selection.extras,categories}:null;
   const key=JSON.stringify(next);if(key===identity){sync();return;}
   identity=key;payload=next;if(!pending)void offer();
  },
  refresh:sync,
  async submit(draft:any){
   if(busy||pending||!quote||!accept.checked)return;
   if(Date.now()>=Date.parse(quote.expiresAt)){void offer();return;}
   const {lead,travellers,dogNames,wishes,payment,guestCard,digitalConsent}=draft;
   pending={quoteId:quote.id,key:crypto.randomUUID()};
   sessionStorage.setItem(storage,JSON.stringify(pending));busy=true;controls();
   try{display(await request('bookings',{...pending,accepted:true,guest:{lead,travellers,dogNames,wishes,payment,guestCard,digitalConsent,termsVersion}}));}
   catch(e){
    const reason=(e as Error).message;
    if(['quote_expired','invalid_guest','invalid_email','invalid_birth_date','invalid_dogs','party_changed','confirmation_required','consent_required','pilot_already_used','personal_request_required'].includes(reason)){
     pending=null;sessionStorage.removeItem(storage);previous=quote.price.totalCents;quote=null;accept.checked=false;
     sync();
     message.textContent=messages[reason]||'Bitte prüfe deine Angaben und fordere ein neues Angebot an.';
    }else uncertain();
   }finally{busy=false;controls();}
  }
 };
}
