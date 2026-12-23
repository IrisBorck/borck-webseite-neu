const el=id=>document.getElementById(id);
const buttons=document.querySelectorAll('button');
const fields=['holder','iban','bic'];
let token,review,timer,generation=0;
function clearReview(){
 review=null;
 el('review').reset();
 for(const key of fields)el('check-'+key).textContent='';
}
function show(id){
 for(const form of document.forms)form.hidden=form.id!==id;
 el(id).querySelector('h2').focus();
}
function reset(message=''){
 generation++;
 clearTimeout(timer);
 token=null;
 clearReview();
 el('login').reset();
 el('edit').reset();
 el('current').textContent='';
 el('current').hidden=true;
 el('error').textContent='';
 el('status').textContent=message;
 show('login');
 if(message)el('status').focus();
}
async function request(action,data,keepalive=false){
 const response=await fetch('bankverbindung/'+action,{
  method:'POST',mode:'same-origin',referrerPolicy:'origin',cache:'no-store',redirect:'error',keepalive,
  headers:{'Content-Type':'application/json','X-Aquamarin-Request':'booking'},
  body:JSON.stringify(data)
 });
 const result=await response.json();
 if(!response.ok)throw Error(result.error);
 return result;
}
function cancel(message){
 if(token)void request('lock',{token},true).catch(()=>{});
 reset(message);
}
const errors={
 owner_required:'Bitte melde dich erneut mit dem persönlichen Passwort der Inhaberin an.',
 owner_busy:'Die Anmeldung ist vorübergehend gesperrt. Versuche es in 15 Minuten erneut.',
 session_required:'Die Sitzung ist abgelaufen. Bitte lade die Seite neu.',
 invalid_holder:'Bitte gib den Kontoinhaber in lateinischer Schrift mit 2 bis 100 Zeichen ein.',
 invalid_iban:'Bitte prüfe die IBAN einschließlich Länderkennung, Länge und Prüfziffern.',
 invalid_bic:'Bitte prüfe den BIC mit 8 oder 11 Zeichen oder lasse das Feld leer.',
 bank_changed:'Die Bankverbindung wurde zwischenzeitlich geändert. Melde dich erneut an und prüfe den aktuellen Stand.'
};
async function run(action,data,done){
 const sequence=generation;
 el('status').textContent=el('error').textContent='';
 for(const button of buttons)button.disabled=true;
 try{
  const result=await request(action,data);
  if(generation===sequence)done(result);
 }catch(error){
  if(generation!==sequence)return;
  const field=['invalid_iban','invalid_bic','invalid_holder'].includes(error.message)&&action==='review';
  if(!field)cancel();
  const fallback=action==='save'?'Der Speicherstand ist unklar. Bitte melde dich erneut an und prüfe die angezeigten Endziffern vor einer weiteren Änderung.':
   'Die Bankverwaltung ist momentan nicht erreichbar. Bitte lade die Seite neu.';
  el('error').textContent=Object.hasOwn(errors,error.message)?errors[error.message]:fallback;
  if(field)el(error.message.slice(8)).focus();
  else el('error').focus();
 }finally{for(const button of buttons)button.disabled=false;}
}
el('login').onsubmit=event=>{
 event.preventDefault();
 const password=el('password').value;
 el('password').value='';
 void run('unlock',{password},result=>{
  token=result.token;
  timer=setTimeout(()=>cancel('Die fünf Minuten sind abgelaufen. Bitte melde dich erneut an.'),result.expiresIn);
  el('current').textContent=result.masked?'Aktuelle IBAN endet auf '+result.masked+'.':'Noch keine Bankverbindung hinterlegt.';
  el('current').hidden=false;
  show('edit');
 });
};
el('edit').onsubmit=event=>{
 event.preventDefault();
 const bank=Object.fromEntries(fields.map(key=>[key,el(key).value]));
 void run('review',{token,bank},result=>{
  review=result;
  el('edit').reset();
  el('check-holder').textContent=result.bank.holder;
  el('check-iban').textContent=result.bank.iban.match(/.{1,4}/g).join(' ');
  el('check-bic').textContent=result.bank.bic||'Ohne BIC';
  show('review');
 });
};
el('correct').onclick=()=>run('correct',{token},()=>{
 for(const key of fields)el(key).value=review.bank[key];
 clearReview();
 show('edit');
});
el('review').onsubmit=event=>{
 event.preventDefault();
 void run('save',{token,...review,confirmed:el('confirmed').checked},result=>{
  reset('Bankverbindung für alle sieben Apartments gespeichert. IBAN '+result.masked+'. Die Bearbeitung ist wieder gesperrt.');
 });
};
for(const button of document.querySelectorAll('[data-cancel]'))button.onclick=()=>cancel('Bearbeitung abgebrochen.');
window.addEventListener('pagehide',()=>cancel());
el('login').querySelector('button').disabled=false;
