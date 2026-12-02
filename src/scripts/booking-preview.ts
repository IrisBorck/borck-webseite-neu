import {euro} from '../data/booking-policy.mjs';
import {extraLines} from '../data/extras.mjs';
import {paymentPlan} from '../lib/payment-plan.mjs';
import {bookingWindow} from '../lib/booking-window.mjs';
import {birthDate, expandYear} from '../lib/birth-date.mjs';

type Party = {arrival:string;departure:string;totalPeople:number;adults16:number;children3to15:number;infants2:number};
type Selection = {travel:Party;quote:{baseCents:number;shortStayCents:number;nights:number};extras:Record<string,number>;taxCents:number|null;totalCents:number|null};
const deDate = (iso:string) => iso.split('-').reverse().join('.');
const bands = ['adults16','children3to15','infants2'] as const;

export function initBookingPreview(root:HTMLElement) {
  const form = root.querySelector('form')!;
  const get = <T extends HTMLElement = HTMLElement>(selector:string) => form.querySelector<T>(selector)!;
  const list = get('[data-list]');
  const dogs = get('[data-dog-fields]');
  const people = () => Array.from(form.querySelectorAll<HTMLElement>('[data-person]'));
  const input = (el:HTMLElement, selector:string) => el.querySelector<HTMLInputElement>(selector)!;
  const checked = (name:string) => form.querySelector<HTMLInputElement>('input[name="'+name+'"]:checked')?.value;
  let selection:Selection|null = null;
  let attempted = false;
  let errorId = 0;
  function setText(el:HTMLElement, value:string) {
    if (el.textContent !== value) el.textContent = value;
  }

  // Ephemeral handoff model for the local simulation. Guest data never leaves this form.
  function readDraft() {
    const fields = (el:HTMLElement) => Object.fromEntries(Array.from(el.querySelectorAll<HTMLInputElement>('[data-field]'),
      field => [field.dataset.field!, field.value.trim()]));
    return {
      apartment: root.dataset.apartment,
      selection,
      lead: fields(get('[data-main-person]')),
      travellers: people().map(person => ({...fields(person), birthDate: readBirth(person)!.iso})),
      dogNames: Array.from(dogs.querySelectorAll('input'), field => field.value.trim()),
      guestCard: checked('guestCard'),
      digitalConsent: input(get('[data-consent]'),'input').checked,
      wishes: get<HTMLTextAreaElement>('textarea').value.trim(),
      payment: checked('payment')
    };
  }

  function fieldError(el:HTMLInputElement, message:string) {
    let note = el.parentElement!.querySelector<HTMLElement>('.field-error');
    if (!message && !note) return;
    if (!note) {
      note = document.createElement('span');
      note.className = 'field-error';
      note.id = 'preview-error-'+(++errorId);
      el.parentElement!.append(note);
      el.setAttribute('aria-describedby',note.id);
    }
    note.textContent = message;
    if (message) el.setAttribute('aria-invalid','true');
    else el.removeAttribute('aria-invalid');
  }

  function payment() {
    const total = selection?.totalCents;
    const plan = get('[data-plan]');
    if (checked('payment') === 'card') {
      plan.textContent = 'Später gibst du deine Kartendaten in der sicheren Stripe-Zahlungsmaske ein.';
    } else if (checked('payment') === 'transfer' && total != null) {
      const labels = {full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'};
      plan.textContent = 'Voraussichtlicher Zahlungsplan: '+paymentPlan(total,selection!.travel.arrival)
        .map(row => labels[row.kind as keyof typeof labels]+': '+euro(row.cents)+' bis '+deDate(row.due)).join(' · ');
    } else plan.textContent = '';
  }

  function readBirth(person:HTMLElement) {
    const parts = Array.from(person.querySelectorAll<HTMLInputElement>('[data-part]')).map(el=>el.value);
    return birthDate(parts[0],parts[1],parts[2],bookingWindow().today,selection!.travel.arrival);
  }

  function refresh() {
    if (!selection) return false;
    const persons = people();
    const counts = {adults16:0,children3to15:0,infants2:0};
    let complete = 0;
    const digital = checked('guestCard') === 'digital';
    const consent = get('[data-consent]');
    consent.hidden = !digital;
    const checkbox = input(consent,'input');
    checkbox.required = digital;
    if (!digital) checkbox.checked = false;

    for (const el of form.querySelectorAll<HTMLInputElement>('input[data-field][required]')) {
      el.setCustomValidity(el.value.trim() ? '' : 'Bitte fülle dieses Feld aus.');
    }
    for (const [i,person] of persons.entries()) {
      const date = readBirth(person);
      const parts = Array.from(person.querySelectorAll<HTMLInputElement>('[data-part]'));
      const datesFilled = parts.every(el=>el.value);
      const message = person.querySelector<HTMLElement>('[data-birth-status]')!;
      const invalid = !date && (datesFilled || attempted);
      setText(message, date ? '✓ Gültiges Geburtsdatum: '+deDate(date.iso)
        : invalid ? 'Bitte gib ein gültiges Geburtsdatum mit vierstelligem Jahr ein.' : '');
      message.classList.toggle('field-error',invalid);
      if (!message.id) message.id = 'preview-birth-'+(++errorId);
      for (const el of parts) {
        el.setAttribute('aria-describedby',message.id);
        el.setCustomValidity(!date ? 'Bitte prüfe das Geburtsdatum.' : '');
        if (invalid) el.setAttribute('aria-invalid','true'); else el.removeAttribute('aria-invalid');
      }
      if (date) counts[date.band as keyof typeof counts]++;
      const fields = i===0 ? form.querySelectorAll<HTMLInputElement>('[data-main-person] [data-field]') : person.querySelectorAll<HTMLInputElement>('[data-field]');
      const filled = Boolean(date) && Array.from(fields).every(el=>el.value.trim() && el.validity.valid);
      if (filled) complete++;
      if (i) {
        const name = Array.from(person.querySelectorAll<HTMLInputElement>('[data-field]')).map(el=>el.value.trim()).filter(Boolean).join(' ');
        person.parentElement!.querySelector('summary')!.textContent = 'Mitreisender '+i+(name?' · '+name:'')+(filled?' · ✓ Vollständig':'');
      }
    }
    const progress=''+complete+' von '+persons.length+' Reisenden vollständig erfasst';
    if (get('[data-progress]').textContent!==progress) get('[data-progress]').textContent=progress;
    const mismatch = bands.some(key=>counts[key]>selection!.travel[key]);
    setText(get('[data-mismatch]'), mismatch ? 'Die Geburtsdaten passen am Anreisetag nicht zur gewählten Reisegruppe. Bitte korrigiere ein Geburtsdatum oder ändere die Reisegruppe oben unter „Preis & Verfügbarkeit“. Prüfe danach den neuen Preis und bestätige deine Auswahl erneut.' : '');
    for (const el of form.querySelectorAll<HTMLInputElement>('input:not([data-part])')) {
      if (attempted) fieldError(el,el.validity.valid?'':el.validity.typeMismatch?'Bitte gib eine gültige E-Mail-Adresse ein.':el.type==='radio'?'Bitte wähle eine Option.':el.type==='checkbox'?'Bitte bestätige die digitale Zusendung oder wähle Papier.':'Bitte fülle dieses Feld aus.');
    }
    payment();
    return !mismatch && selection.totalCents!=null;
  }

  form.addEventListener('focusout',event=>{
    const el = event.target as HTMLInputElement;
    if (!selection || !el.dataset.part) return;
    const person = el.closest<HTMLElement>('[data-person]')!;
    if (el.dataset.part!=='year' && /^\d$/.test(el.value)) el.value=el.value.padStart(2,'0');
    if (el.dataset.part==='year') {
      const remaining = {...selection.travel};
      for (const other of people().filter(item=>item!==person)) {
        const date = readBirth(other);
        if (date) remaining[date.band as typeof bands[number]]--;
      }
      el.value=expandYear(input(person,'[data-part=day]').value,input(person,'[data-part=month]').value,el.value,bookingWindow().today,selection.travel.arrival,remaining);
    }
    refresh();
  });
  form.addEventListener('input',()=>{get('[data-outcome]').textContent='';refresh();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    attempted=true;
    const consistent=refresh();
    const invalid=form.querySelector<HTMLInputElement>('input:invalid');
    if (invalid) {
      const panel=invalid.closest('details');
      if (panel) panel.open=true;
      invalid.focus();
      get('[data-outcome]').textContent='Bitte prüfe die markierten Angaben.';
    } else if (consistent) {
      const draft = readDraft();
      get('[data-outcome]').textContent='Simulation abgeschlossen für Apartment '+draft.apartment+
        ' · Anzahl Reisende: '+draft.travellers.length+'. Deine Angaben wurden lokal geprüft. Es wurde weder gebucht noch bezahlt.';
    } else get('[data-outcome]').textContent='Simulation noch nicht möglich. Bitte prüfe die Reisegruppe und den Gesamtpreis.';
  });

  return (next:Selection|null, pendingParty?:Party|null)=>{
    if (pendingParty) while (list.children.length > pendingParty.totalPeople - 1) list.lastElementChild!.remove();
    selection=next;
    get('[data-outcome]').textContent='';
    if (!next) return;
    const {travel,quote,extras,totalCents,taxCents}=next;
    while (list.children.length>travel.totalPeople-1) list.lastElementChild!.remove();
    while (list.children.length<travel.totalPeople-1) list.append(get<HTMLTemplateElement>('template').content.cloneNode(true));
    get('[data-companions]').hidden=travel.totalPeople===1;
    while (dogs.children.length>extras.dogs) dogs.lastElementChild!.remove();
    while (dogs.children.length<extras.dogs) {
      const label=document.createElement('label');
      label.textContent=dogs.children.length?'Name des zweiten Hundes (freiwillig)':'Name des ersten Hundes (freiwillig)';
      const field=document.createElement('input');field.autocomplete='off';label.append(field);dogs.append(label);
    }
    get('[data-dogs]').hidden=!extras.dogs;
    const one=extras.dogs===1;
    get('[data-dog-title]').textContent=one?'Deine vierbeinige Reisebegleitung':'Deine vierbeinigen Reisebegleiter';
    get('[data-welcome]').textContent=one?'Auch deine Fellnase ist bei uns herzlich willkommen!':'Auch deine Fellnasen sind bei uns herzlich willkommen!';
    get('[data-question]').textContent=one?'Wie heißt deine Fellnase?':'Wie heißen deine Fellnasen?';
    get('[data-trip]').textContent=deDate(travel.arrival)+' – '+deDate(travel.departure)+' · '+quote.nights+' Nächte';
    get('[data-party]').textContent='Erwachsene: '+travel.adults16+' · Kinder (3–15): '+travel.children3to15+' · Kleinkinder (bis 2): '+travel.infants2+' · Hunde: '+extras.dogs;
    const lines=['Unterkunftspreis: '+euro(quote.baseCents)];
    if(quote.shortStayCents) lines.push('Kurzreisezuschlag: '+euro(quote.shortStayCents));
    for (const item of extraLines(extras)) lines.push(item.quantity+' × '+item.label+': '+euro(item.cents));
    lines.push('Kurabgabe: '+(taxCents==null?'noch offen':euro(taxCents)));
    get('[data-lines]').replaceChildren(...lines.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
    for(const el of form.querySelectorAll('[data-total]')) el.textContent='Voraussichtlicher Gesamtpreis: '+(totalCents==null?'noch offen':euro(totalCents));
    refresh();
  };
}
