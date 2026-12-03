import {categories,ageCategory,avsXml} from './avs.js';
const el=id=>document.getElementById(id);
const money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
const p=text=>{const element=document.createElement('p');element.textContent=text;return element;};
const states={checking:'In Prüfung',submitting:'Anlage begonnen',uncertain:'Ergebnis ungeklärt',review:'Manuelle Klärung',confirmed:'Bestätigt',rejected:'Abgelehnt',price_changed:'Preis geändert'};
let current=null,offset=0,run=0,paymentKey=crypto.randomUUID();
async function api(path,data){
 const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:JSON.stringify(data),cache:'no-store'});
 if(!res.ok&&(await res.json()).error==='customer_already_exported')throw Error('Dieser Kontakt wurde bereits exportiert oder zugeordnet. Bitte in sevdesk prüfen und die vorhandene Kundennummer eintragen.');
 if(!res.ok)throw Error(res.status===409?'Zwischenzeitliche Änderung. Bitte erneut öffnen und prüfen.':'Vorgang fehlgeschlagen. Bitte Eingaben und Zugriff prüfen.');
 return res.json();
}
async function search(append=false){
 const seq=++run;if(!append){offset=0;current=null;el('detail').hidden=true;el('results').replaceChildren();}
 const rows=await api('search',{...Object.fromEntries(new FormData(el('filters'))),offset});
 if(seq!==run)return;
 for(const row of rows){
  const li=document.createElement('li'),button=document.createElement('button');
  button.textContent=row.name+' · '+row.arrival+' – '+row.departure+' · '+states[row.state]+' · '+row.id;
  button.onclick=()=>guard(()=>openBooking(row.id));li.append(button);el('results').append(li);
 }
 offset+=rows.length;el('more').hidden=rows.length<50;el('status').textContent=offset+' Buchungen angezeigt.';
}
async function openBooking(id){
 const seq=++run,b=await api('detail',{id});if(seq!==run)return;
 current=b;paymentKey=crypto.randomUUID();el('payment').reset();
 const {guest:g,quote:q,work:w}=b,s=q.selection,price=q.price,card=b.card;
 el('summary').replaceChildren(p('Buchung '+id+' · '+states[b.state]),p('Smoobu '+(b.reservationId??'offen')+' · '+(b.reason??'')),p('Saphir · '+s.arrival+' – '+s.departure),
  p((s.adults16??s.adults)+' Erwachsene · '+(s.children3to15??0)+' Kinder · '+(s.infants2??0)+' Kleinkinder'),
  p('Hunde: '+s.extras.dogs+' '+(g.dogNames||[]).join(', ')),p('Wünsche: '+(g.wishes||'–')),p('Letzte Bearbeitung: '+(w?.updated_at||'offen')));
 el('people').replaceChildren(p(g.firstName+' '+g.lastName+' · Gäste-ID '+(b.guestId||'historischer Pilot')),p([g.street,g.postalCode,g.city,g.country].join(' · ')),p(g.email+' · '+g.phone),
  ...b.travellers.map(t=>p(t.first_name+' '+t.last_name+' · '+t.birth_date)),p('Gästekarte: '+(card?.choice==='digital'?'Digital':card?.choice==='paper'?'Papier':'nicht erfasst')),p('Digitale Zustimmung: '+(card?.consented_at?card.consented_at+' · '+card.consent_version:'keine')),p('Bedingungen: '+(g.termsVersion||'historischer Pilot')));
 const paid=b.receipts.reduce((v,r)=>v+r.amount_cents,0);let remaining=paid;
 const plan=price.payments.map(line=>{const applied=Math.min(remaining,line.cents);remaining-=applied;return p(({full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'})[line.kind]+' bis '+line.due+' · '+money(line.cents)+' · offen '+money(line.cents-applied));});
 el('finance').replaceChildren(...price.lines.map(l=>p(l.label+' · '+l.quantity+' × · '+money(l.cents))),p('Gesamtpreis '+money(price.totalCents)),...plan,
  ...b.receipts.map(r=>p(r.paid_on+' · '+money(r.amount_cents)+' · '+r.reason+' · erfasst '+r.recorded_at)),p('Eingegangen '+money(paid)+' · offen '+money(price.totalCents-paid)));
 el('payment').hidden=b.state!=='confirmed';
 const fields=el('work').elements;
 prepareExports(b);fields.customer.value=w?.external_customer||'';fields.invoice.value=w?.invoice||'';fields.note.value=w?.note||'';
 fields.invoiceDone.checked=!!w?.invoice_done;fields.cardsDone.checked=!!w?.cards_done;fields.informationSent.checked=!!w?.information_sent;
 el('detail').hidden=false;el('detail').querySelector('h2').focus();
}
async function guard(fn){try{await fn();}catch(e){el('status').textContent=e.message;}}
el('filters').onsubmit=e=>{e.preventDefault();guard(()=>search());};
el('more').onclick=()=>guard(()=>search(true));
for(const type of ['payment','work'])el(type).onsubmit=e=>{
 e.preventDefault();const button=e.submitter,id=current.id,f=e.target.elements;
 const data=type==='payment'?{id,key:paymentKey,cents:Math.round(Number(f.amount.value.replace(',','.'))*100),date:f.date.value,reason:f.reason.value}:
 {id,revision:current.work?.revision||0,customer:f.customer.value,invoice:f.invoice.value,invoiceDone:f.invoiceDone.checked,cardsDone:f.cardsDone.checked,informationSent:f.informationSent.checked,note:f.note.value};
 button.disabled=true;guard(async()=>{await api(type,data);await openBooking(id);el('status').textContent='Gespeichert.';}).finally(()=>button.disabled=false);
};
guard(()=>search());

function download(content,type,file){
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');
 a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function prepareExports(b){
 el('exports').hidden=b.state!=='confirmed'||!b.travellers.length;
 el('csv').disabled=!!(b.work?.external_customer||b.work?.customer_export_at);
 el('avs').hidden=!b.allowTestXml;el('avs').reset();el('cards').replaceChildren();
 for(const [index,t] of b.travellers.entries()){
  const group=document.createElement('fieldset'),legend=document.createElement('legend');
  legend.textContent=t.first_name+' '+t.last_name;group.append(legend);
  function field(key,title,control){
   const label=document.createElement('label');label.textContent=title;control.name=key;label.append(control);group.append(label);return control;
  }
  const input=(key,title,value='')=>{const box=field(key,title,document.createElement('input'));box.value=value;return box;};
  const select=field('kategorie','Kategorie',document.createElement('select'));
  for(const [v,title] of Object.entries(categories))select.add(new Option(title,v));
  select.value=ageCategory(t.birth_date,b.quote.selection.arrival);
  if(!index){
   input('strasse','Straße (für XML prüfen)',b.guest.street);
   input('hausnummer','Hausnummer');input('land','Herkunftsland (AVS-Wert prüfen)',b.guest.country);
  }
  input('staatsang','Staatsangehörigkeit (falls bekannt)');
  const digital=field('digit_gastkart','Digitale Gästekarte',document.createElement('input'));
  digital.type='checkbox';digital.checked=!!b.card?.consented_at;digital.disabled=!b.card?.consented_at;
  const email=input('email','E-Mail für digitale Gästekarte',digital.checked&&!index?b.guest.email:'');
  email.type='email';function toggle(){email.required=digital.checked;email.disabled=!digital.checked;}digital.onchange=toggle;toggle();
  el('cards').append(group);
 }
}
el('csv').onclick=()=>guard(async()=>{
 const b=current;const result=await api('customer-export',{id:b.id});
 download(result.csv,'text/csv;charset=utf-8','sevdesk-kontakt.csv');await openBooking(b.id);
});
el('copy').onclick=()=>guard(async()=>{
 await navigator.clipboard.writeText(current.quote.price.lines.map(l=>l.label+' · '+l.quantity+' · '+money(l.cents)).concat('Gesamt '+money(current.quote.price.totalCents)).join('\n'));
 el('status').textContent='Rechnungspositionen kopiert.';
});
el('avs').onsubmit=e=>{e.preventDefault();guard(()=>{
 const b=current,s=b.quote.selection;
 if(!b.allowTestXml)throw Error('XML-Testexport nur in der Simulation.');
 const people=Array.from(el('cards').children,(group,i)=>{
  const t=b.travellers[i],get=k=>group.elements.namedItem(k)?.value||'';
  const digital=group.elements.namedItem('digit_gastkart').checked;
  return {hotelid:el('avs').elements.hotelid.value.trim(),vorname:t.first_name,name:t.last_name,gebdatum:t.birth_date,
   plz:b.guest.postalCode,ort:b.guest.city,strasse:get('strasse'),hausnummer:get('hausnummer'),land:get('land'),staatsang:get('staatsang'),
   anreise:s.arrival,abreise:s.departure,kategorie:get('kategorie'),email:digital?get('email'):'',digit_gastkart:String(digital)};
 });
 download(avsXml(people),'application/xml;charset=utf-8','TEST-einzelmeldeschein.xml');
});};
