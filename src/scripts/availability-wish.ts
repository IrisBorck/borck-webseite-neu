import {protectedApartment} from '../data/booking-policy.mjs';
import {publicOrigin} from '../data/site.mjs';
export function setupWish(simulation:boolean){
 const form=document.querySelector<HTMLFormElement>('[data-wish]');
 const live=!simulation && form?.hasAttribute('data-live-wishes') && location.origin===publicOrigin;
 if(!form || (!simulation && !live))return ()=>{};
 const mailbox=document.querySelector<HTMLDetailsElement>('[data-test-inbox]');
 if(mailbox)mailbox.hidden=!simulation;
 const notice=form.querySelector('output')!;
 let journey:Record<string,unknown>|null=null;
 async function call(path:string,data:unknown){
  const res=await fetch((live?'/reisewunsch/':'/pilot/direct/wishes/')+path,{method:'POST',credentials:live?'omit':'same-origin',referrerPolicy:'origin',cache:'no-store',
   headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},body:JSON.stringify(data)});
  if(!res.ok)throw Error('wish_request');
  return res.json();
 }
 async function messages(){
  const list=mailbox?.querySelector('div');
  if(!simulation || !list)return;
  try{
   const rows=await call('inbox',{});
   list.replaceChildren();
   if(!rows.length)list.textContent='Keine Testnachricht vorhanden.';
   for(const {kind,message} of rows){
    const row=document.createElement('p');
    row.textContent=kind==='available'?'Der gewünschte Zeitraum ist wieder buchbar. Verfügbarkeit und Preis bitte erneut prüfen. ':'Testnachricht zu deinem Reisewunsch. ';
    for(const [key,label] of [['confirm','E-Mail-Adresse bestätigen'],['cancel','Reisewunsch abmelden']]){
     if(!message[key])continue;
     const button=document.createElement('button');button.type='button';button.textContent=label;
     button.onclick=async()=>{try{await call(key,{token:message[key]});await messages();list.prepend(document.createTextNode(key==='confirm'?'Testadresse bestätigt. ':'Reisewunsch gelöscht. '));}
      catch{list.textContent='Dieser Vorgang konnte nicht abgeschlossen werden. Bitte aktualisieren.';}};
     row.append(button);
    }
    if(message.link){const a=document.createElement('a');a.href=message.link;a.textContent='Zeitraum prüfen';row.append(a);}
    list.append(row);
   }
  }catch{list.textContent='Testpostfach derzeit nicht erreichbar.';}
 }
 if(mailbox){
  mailbox.querySelector('button')!.onclick=()=>void messages();
  mailbox.ontoggle=()=>{if(mailbox.open)void messages();};
 }
 const required=Array.from(form.querySelectorAll<HTMLInputElement>('input[required]'));
 form.noValidate=true;
 let attempted=false;
 function validate(){
  for(const field of required){
   const note=document.getElementById(field.getAttribute('aria-describedby')!)!;
   const invalid=attempted && !field.validity.valid;
   note.hidden=!invalid;
   note.textContent=invalid?(field.type==='checkbox'?'Bitte bestätige die Benachrichtigung für diesen Reisewunsch.':'Bitte gib eine gültige E-Mail-Adresse ein.'):'';
   if(invalid)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
  }
 }
 form.addEventListener('input',validate);
 form.addEventListener('reset',()=>{attempted=false;validate();});
 form.onsubmit=async e=>{
  e.preventDefault();if(!journey)return;
  attempted=true;validate();
  const invalid=required.find(field=>!field.validity.valid);
  if(invalid){invalid.focus();return;}
  const data=new FormData(form);
  try{await call('request',{apartment:protectedApartment.id,journey,email:data.get('email'),consent:data.has('consent')});
   notice.textContent=live?'Bitte prüfe dein E-Mail-Postfach.':'Bitte öffne das Testpostfach, um deinen Reisewunsch zu bestätigen.';form.reset();if(simulation)await messages();}
  catch{notice.textContent='Der Reisewunsch konnte nicht erfasst werden. Bitte prüfe die E-Mail-Adresse und den Zeitraum.';}
 };
 return (next:Record<string,unknown>|null)=>{journey=next;form.hidden=!next;form.reset();notice.textContent='';};
}
