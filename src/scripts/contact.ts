import {inquiryMessage} from '../lib/short-inquiry.mjs';
import {apartments} from '../data/home';
const general=location.hash.startsWith('#reiseanfrage=');
if(general || location.hash.startsWith('#kurzanfrage=')){
  const params=new URLSearchParams(location.hash.slice(location.hash.indexOf('=')+1));
  const data=Object.fromEntries(params);
  if(general)data.apartment=apartments.find(a=>a.id===data.apartment)?.name ?? '';
  else if(!apartments.some(a=>a.name===data.apartment))delete data.apartment;
  document.querySelector<HTMLTextAreaElement>('#contact-message')!.value=inquiryMessage(data,general);
  history.replaceState(history.state,'',location.pathname+location.search);
}
const form = document.querySelector<HTMLFormElement>('#contact-form')!;
const status = document.querySelector<HTMLElement>('#contact-status')!;
const success = document.querySelector<HTMLElement>('#contact-success')!;
const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
const endpoint = form.dataset.endpoint;
if (endpoint) submit.disabled = false;
let sending = false;
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!endpoint || sending || !form.reportValidity()) return;
  sending = true;
  submit.disabled = true;
  const payload = Object.fromEntries(new FormData(form));
  status.textContent = 'Deine Nachricht wird übermittelt …';
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: {'Content-Type':'application/json'},
      credentials: 'omit', cache:'no-store', redirect: 'error',
      body: JSON.stringify(payload), signal: AbortSignal.timeout(45000)
    });
    if (response.status === 200 && (await response.json()).accepted === true) {
      form.reset(); form.hidden = true; success.hidden = false; success.focus(); return;
    }
    status.textContent = response.status === 429
      ? 'Es waren zu viele Anfragen. Bitte warte 15 Minuten. Deine Eingaben bleiben erhalten.'
      : response.status === 422 || response.status === 413
        ? 'Bitte prüfe deine Angaben und die Länge der Nachricht. Deine Eingaben bleiben erhalten.'
        : 'Der Versand wurde nicht bestätigt. Deine Eingaben bleiben erhalten. Du kannst Iris auch direkt erreichen.';
  } catch {
    status.textContent = 'Es ist keine Versandbestätigung angekommen. Deine Eingaben bleiben erhalten. Bitte prüfe deine Verbindung oder melde dich direkt bei Iris.';
  } finally { sending = false; submit.disabled = false; }
});
