import {postalCodeError} from '../lib/postal-code.mjs';
import {directCheckout} from './direct-checkout';
import {euro} from '../data/booking-policy.mjs';
import {extraLines} from '../data/extras.mjs';
import {paymentPlan} from '../lib/payment-plan.mjs';
import {bookingWindow} from '../lib/booking-window.mjs';
import {birthDate, expandYear} from '../lib/birth-date.mjs';

type Party = {arrival:string;departure:string;totalPeople:number;adults16:number;children3to15:number;infants2:number};
type Selection = {travel:Party;quote:{baseCents:number;shortStayCents:number;nights:number};extras:Record<string,number>;taxCents:number|null;totalCents:number|null};
const deDate = (iso:string) => iso.split('-').reverse().join('.');
const bands = ['adults16','children3to15','infants2'] as const;

type Counts = Pick<Party,typeof bands[number]>;
function partyLabel(p:Counts) {
  return [p.adults16 && p.adults16+' '+(p.adults16===1?'Erwachsener':'Erwachsene'),
    p.children3to15 && p.children3to15+' '+(p.children3to15===1?'Kind':'Kinder'),
    p.infants2 && p.infants2+' '+(p.infants2===1?'Kleinkind':'Kleinkinder')].filter(Boolean).join(' · ');
}

export function initBookingPreview(root:HTMLElement, applyParty:(counts:Counts)=>boolean, retry:()=>void) {
  for(const link of document.querySelectorAll<HTMLAnchorElement>('a[href]')){
    if(link.origin!==location.origin || !/\/(agb|datenschutz|impressum)\/?$/.test(link.pathname))continue;
    link.target='_blank';link.relList.add('noopener');
    link.setAttribute('aria-description','Öffnet in einem neuen Tab');
  }
  const form = root.querySelector('form')!;
  const get = <T extends HTMLElement = HTMLElement>(selector:string) => form.querySelector<T>(selector)!;
  const list = get('[data-list]');
  const dogs = get('[data-dog-fields]');
  const people = () => Array.from(form.querySelectorAll<HTMLElement>('[data-person]'));
  const input = (el:HTMLElement, selector:string) => el.querySelector<HTMLInputElement>(selector)!;
  const checked = (name:string) => form.querySelector<HTMLInputElement>('input[name="'+name+'"]:checked')?.value;
  let selection:Selection|null = null;
  let currentParty:Party|null=null;
  let inferred:Counts|null = null;
  let previousTotal:number|null = null;
  let acceptedOffer = '';
  const signature = () => selection ? JSON.stringify(selection) : '';
  let attempted = false;
  let errorId = 0;
  const leftBirth = new WeakSet<HTMLElement>();
  function setText(el:HTMLElement, value:string) {
    if (el.textContent !== value) el.textContent = value;
  }

  const guest=Boolean(root.dataset.guestApartment);
  const server=(guest||root.hasAttribute('data-server-simulation'))?directCheckout(root):null;

  // Construct contact details only for the explicit submit. Never persist them in browser storage.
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
      digitalConsent: checked('guestCard') === 'digital',
      wishes: get<HTMLTextAreaElement>('textarea').value.trim(),
      payment: checked('payment')
    };
  }

  function fieldError(el:HTMLInputElement, message:string) {
    const container = el.type==='radio' ? el.closest('fieldset')! : el.parentElement!;
    let note = container.querySelector<HTMLElement>('.field-error');
    if (!message && !note) return;
    if (!note) {
      note = document.createElement('span');
      note.className = 'field-error';
      note.id = 'preview-error-'+(++errorId);
      container.append(note);
    }
    el.setAttribute('aria-describedby',note.id);
    setText(note,message);
    if (message) el.setAttribute('aria-invalid','true');
    else el.removeAttribute('aria-invalid');
  }

  function payment() {
    if(server){server.refresh();return;}
    const total = selection?.totalCents;
    const plan = get('[data-plan]');
    if (checked('payment') === 'card') {
      plan.textContent = 'Später gibst du deine Kartendaten in der sicheren Stripe-Zahlungsmaske ein.';
    } else if (checked('payment') === 'transfer' && total != null) {
      const labels = {full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'};
      const rows = paymentPlan(total,selection!.travel.arrival).map(row=>{
        const line=document.createElement('p');
        const label=document.createElement('strong');
        label.textContent=labels[row.kind as keyof typeof labels]+': '+euro(row.cents);
        line.append(label,' bis '+deDate(row.due));return line;
      });
      if (plan.textContent !== 'Voraussichtlicher Zahlungsplan'+rows.map(row=>row.textContent).join('')) {
        plan.replaceChildren('Voraussichtlicher Zahlungsplan',...rows);
      }
    } else plan.textContent = '';
  }

  function readBirth(person:HTMLElement) {
    const parts = Array.from(person.querySelectorAll<HTMLInputElement>('[data-part]')).map(el=>el.value);
    return birthDate(parts[0],parts[1],parts[2],bookingWindow().today,currentParty!.arrival);
  }

  function refresh() {
    if (!selection) return false;
    const persons = people();
    const counts = {adults16:0,children3to15:0,infants2:0};
    let complete = 0;


    for (const el of form.querySelectorAll<HTMLInputElement>('input[data-field][required]')) {
      const value=el.value.trim();
      const emailInvalid=el.type==='email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      const postalHint=el.dataset.field==='postalCode' ? postalCodeError(input(form,'[data-field=country]').value,value) : '';
      const missingPhone=guest && el.type==='tel' && ((!/^\+?[0-9 ()/.\-]+$/.test(value) || value.length>40) || value.replace(/\D/g,'').length<5);
      el.setCustomValidity(postalHint || (missingPhone?'Bitte gib eine Telefonnummer mit mindestens fünf Ziffern ein.':'') || (!value?'Bitte fülle dieses Feld aus.':emailInvalid?'Bitte gib eine gültige E-Mail-Adresse ein.':''));
    }
    for (const [i,person] of persons.entries()) {
      const date = readBirth(person);
      const parts = Array.from(person.querySelectorAll<HTMLInputElement>('[data-part]'));
      const band = date?.band as keyof Counts;
      if (date) counts[band]++;
      const excess = date && counts[band]>selection.travel[band];
      const message = person.querySelector<HTMLElement>('[data-birth-status]')!;
      const invalid = !date && (leftBirth.has(person) || attempted);
      setText(message, excess ? 'Dieses Geburtsdatum passt nicht zur gewählten Reisegruppe. Bitte prüfe die Altersgruppen.' : date ? '✓ Gültiges Geburtsdatum: '+deDate(date.iso)
        : invalid ? 'Bitte gib ein vollständiges und gültiges Geburtsdatum ein.' : '');
      message.classList.toggle('field-error',invalid || Boolean(excess));
      if (!message.id) message.id = 'preview-birth-'+(++errorId);
      for (const el of parts) {
        el.setAttribute('aria-describedby',message.id);
        el.setCustomValidity(!date ? 'Bitte prüfe das Geburtsdatum.' : '');
        if (invalid || excess) el.setAttribute('aria-invalid','true'); else el.removeAttribute('aria-invalid');
      }

      const fields = i===0 ? form.querySelectorAll<HTMLInputElement>('[data-main-person] [data-field]') : person.querySelectorAll<HTMLInputElement>('[data-field]');
      const filled = Boolean(date) && !excess && Array.from(fields).every(el=>(!el.required || el.value.trim()) && el.validity.valid);
      if (filled) complete++;
      if (i) {
        const names = Array.from(fields,el=>el.value.trim());
        setText(person.parentElement!.querySelector('[data-person-name]')!, names.every(Boolean)?names.join(' '):'Mitreisender '+i);
        setText(person.parentElement!.querySelector('[data-complete]')!,filled?'✓ Vollständig':'');
      }
    }
    const progress=''+complete+' von '+persons.length+' Reisenden vollständig erfasst';
    if (get('[data-progress]').textContent!==progress) get('[data-progress]').textContent=progress;
    const mismatch = bands.some(key=>counts[key]>selection!.travel[key]);
    inferred = persons.every(person=>readBirth(person)) && mismatch ? counts : null;
    get('[data-mismatch]').hidden = !inferred;
    if (inferred) {
      setText(get('[data-original]'),partyLabel(selection.travel));
      setText(get('[data-inferred]'),partyLabel(inferred));
      acceptedOffer='';
    }
    const reviewing = previousTotal!=null && !inferred && acceptedOffer!==signature();
    get('[data-review]').hidden=!reviewing;
    get('[data-confirm]').hidden=!reviewing || !persons.every(person=>readBirth(person));
    get('[data-retry]').hidden=true;
    if(reviewing){
      setText(get('[data-review-status]'),server
        ? 'Aktualisierte Reisegruppe: '+partyLabel(selection.travel)+'. Den Gesamtpreis bestätigst du im Serverangebot.'
        : 'Aktualisierte Reisegruppe: '+partyLabel(selection.travel)+
        '. Bisheriger Gesamtpreis: '+euro(previousTotal)+'. Neuer Gesamtpreis: '+euro(selection.totalCents)+'.');
    }
    for (const el of form.querySelectorAll<HTMLInputElement>('input:not([data-part])')) {
      if (attempted && !el.disabled) fieldError(el,el.validity.valid?'':el.validity.customError?el.validationMessage:el.type==='email'?'Bitte gib eine gültige E-Mail-Adresse ein.':el.type==='radio'?'Bitte wähle eine Option.':el.type==='checkbox'?'Bitte bestätige das angezeigte Angebot und die Buchungsbedingungen.':'Bitte fülle dieses Feld aus.');
    }
    payment();
    return !reviewing && !mismatch && selection.totalCents!=null;
  }

  get('[data-edit-birth]').addEventListener('click',()=>{
    if(!inferred || !selection)return;
    const person=people().find(person=>{
      const band=readBirth(person)?.band as keyof Counts;
      return inferred![band]>selection!.travel[band];
    });
    if(!person)return;
    const panel=person.closest('details');if(panel)panel.open=true;
    input(person,'[data-part=day]').focus();
  });
  get('[data-apply]').addEventListener('click',()=>{
    if(!selection || !inferred)return;
    const oldTotal=previousTotal;
    previousTotal=selection.totalCents;
    acceptedOffer='';
    get('[data-review-tax]').hidden=!document.querySelector<HTMLInputElement>('#tax-special')?.checked;
    if(!applyParty(inferred)){
      previousTotal=oldTotal;
      get('[data-outcome]').textContent='Die Änderung wurde nicht übernommen. Bitte prüfe die Belegungsgrenzen und deine Reisegruppe.';
      get('[data-outcome]').setAttribute('tabindex','-1');get('[data-outcome]').focus();
    }else get('[data-review-status]').focus();
  });
  get('[data-retry]').addEventListener('click',retry);
  get('[data-confirm]').addEventListener('click',()=>{
    if(!selection || inferred || !people().every(person=>readBirth(person)))return;
    acceptedOffer=signature();refresh();
    get('[data-outcome]').textContent=server?'Aktualisierte Reisegruppe bestätigt.':'Aktualisierte Reisegruppe und Gesamtpreis bestätigt.';
    get<HTMLButtonElement>('[type=submit]').focus();
  });
  let freshPart:HTMLInputElement|null=null;
  form.addEventListener('focusin',event=>{
    const field=event.target as HTMLInputElement;
    freshPart=field.dataset.part && !field.value ? field : null;
  });
  form.addEventListener('input',event=>{
    const field=event.target as HTMLInputElement, edit=event as InputEvent;
    if(field!==freshPart || edit.isComposing || edit.inputType!=='insertText' || field.dataset.part==='year')return;
    if(!/^\d{2}$/.test(field.value))return;
    freshPart=null;
    const max=field.dataset.part==='day'?31:12;
    if(Number(field.value)<1 || Number(field.value)>max)return;
    const next=field.dataset.part==='day'?'month':'year';
    input(field.closest('[data-person]')!,'[data-part='+next+']').focus();
  });
  form.addEventListener('keydown',event=>{
    const field=event.target as HTMLInputElement;
    if(!field.dataset.part || event.isComposing || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey ||
       field.selectionStart!==field.selectionEnd)return;
    const step=event.key==='ArrowRight' && field.selectionEnd===field.value.length ? 1 :
      event.key==='ArrowLeft' && field.selectionStart===0 ? -1 : 0;
    if(!step)return;
    const parts=Array.from(field.closest('[data-person]')!.querySelectorAll<HTMLInputElement>('[data-part]'));
    const target=parts[parts.indexOf(field)+step];
    if(target){event.preventDefault();target.focus();const pos=step===1?0:target.value.length;target.setSelectionRange(pos,pos);}
  });
  form.addEventListener('focusout',event=>{
    const el = event.target as HTMLInputElement;
    if (!currentParty || !el.dataset.part) return;
    const person = el.closest<HTMLElement>('[data-person]')!;
    if (!person.querySelector('[data-birth]')!.contains(event.relatedTarget as Node|null)) leftBirth.add(person);
    if (el.dataset.part!=='year' && /^\d$/.test(el.value)) el.value=el.value.padStart(2,'0');
    const year=input(person,'[data-part=year]');
    if (/^\d{2}$/.test(year.value)) {
      const remaining = {...currentParty};
      for (const other of people().filter(item=>item!==person)) {
        const date = readBirth(other);
        if (date) remaining[date.band as typeof bands[number]]--;
      }
      year.value=expandYear(input(person,'[data-part=day]').value,input(person,'[data-part=month]').value,year.value,bookingWindow().today,currentParty.arrival,remaining);
    }
    refresh();
  });
  form.addEventListener('input',()=>{get('[data-outcome]').textContent='';refresh();});
  form.addEventListener('submit',event=>{
    event.preventDefault();
    attempted=true;
    const consistent=refresh();
    const first=form.querySelector<HTMLInputElement>('input:invalid');
    const invalid=first?.dataset.part ? (first.closest('[data-birth]')!.querySelector<HTMLInputElement>('input:placeholder-shown') || first) : first;
    if (invalid) {
      const panel=invalid.closest('details');
      if (panel) panel.open=true;
      invalid.focus({preventScroll:true});
      invalid.scrollIntoView({block:'center'});
      const name=invalid.closest('fieldset')?.querySelector('legend')?.textContent || invalid.labels?.[0]?.firstChild?.textContent || 'Persönliche Angaben';
      const hint='Fast auf Kurs! Es fehlen noch ein paar Angaben. '+name+': '+invalid.validationMessage;
      get('[data-outcome]').textContent=hint;
    } else if (consistent) {
      const draft = readDraft();
      if(server){void server.submit(draft);return;}
      get('[data-outcome]').textContent='Simulation abgeschlossen für Apartment '+draft.apartment+
        ' · Anzahl Reisende: '+draft.travellers.length+'. Deine Angaben wurden lokal geprüft. Es wurde weder gebucht noch bezahlt.';
    } else {
      get('[data-outcome]').textContent=guest?'Bitte prüfe deine Reisegruppe und den aktualisierten Gesamtpreis.':'Simulation noch nicht möglich. Bitte prüfe die Reisegruppe und den Gesamtpreis.';
      if(inferred)get('[data-edit-birth]').focus();
    }
  });

  return (next:Selection|null, pendingParty?:Party|null, stateMessage?:string)=>{
    if (pendingParty) while (list.children.length > pendingParty.totalPeople - 1) list.lastElementChild!.remove();
    selection=next;server?.update(next);
    currentParty=next?.travel ?? pendingParty ?? null;
    get('[data-outcome]').textContent='';
    if (!next) {
      acceptedOffer='';
      if(previousTotal!=null){
        get('[data-mismatch]').hidden=true;
        get('[data-review]').hidden=false;
        get('[data-confirm]').hidden=true;
        get('[data-retry]').hidden=!stateMessage;
        setText(get('[data-review-status]'),stateMessage || 'Reisegruppe übernommen. Preis und Verfügbarkeit werden geprüft …');
        for(const el of form.querySelectorAll('[data-total]'))el.textContent='Gesamtpreis noch offen';
        get('[data-lines]').replaceChildren();get('[data-plan]').replaceChildren();
      }
      return;
    }
    const {travel,quote,extras,totalCents,taxCents}=next;
    while (list.children.length>travel.totalPeople-1) list.lastElementChild!.remove();
    while (list.children.length<travel.totalPeople-1) list.append(get<HTMLTemplateElement>('template').content.cloneNode(true));
    get('[data-companions]').hidden=travel.totalPeople===1;
    while (dogs.children.length>extras.dogs) dogs.lastElementChild!.remove();
    while (dogs.children.length<extras.dogs) {
      const label=document.createElement('label');
      label.textContent=dogs.children.length?'Name des zweiten Hundes (freiwillig)':'Name des ersten Hundes (freiwillig)';
      const field=document.createElement('input');field.autocomplete='off';if(guest)field.maxLength=80;label.append(field);dogs.append(label);
    }
    get('[data-dogs]').hidden=!extras.dogs;
    const one=extras.dogs===1;
    get('[data-dog-title]').textContent=one?'Deine vierbeinige Reisebegleitung':'Deine vierbeinigen Reisebegleiter';
    get('[data-welcome]').textContent=one?'Auch deine Fellnase ist bei uns herzlich willkommen!':'Auch deine Fellnasen sind bei uns herzlich willkommen!';
    get('[data-question]').textContent=one?'Wie heißt deine Fellnase?':'Wie heißen deine Fellnasen?';
    get('[data-trip]').textContent=deDate(travel.arrival)+' – '+deDate(travel.departure)+' · '+quote.nights+' Nächte';
    get('[data-party]').textContent='Erwachsene: '+travel.adults16+' · Kinder (3–15): '+travel.children3to15+' · Kleinkinder (bis 2): '+travel.infants2+' · Hunde: '+extras.dogs;
    const lines=[['Unterkunftspreis',euro(quote.baseCents)]];
    if(quote.shortStayCents) lines.push(['Kurzreisezuschlag',euro(quote.shortStayCents)]);
    for (const item of extraLines(extras)) lines.push([item.quantity+' × '+item.label,euro(item.cents)]);
    if(taxCents!==0)lines.push(['Kurabgabe',taxCents==null?'noch offen':euro(taxCents)]);
    get('[data-lines]').replaceChildren(...lines.map(([label,amount])=>{
      const row=document.createElement('div'), term=document.createElement('dt'), value=document.createElement('dd');
      term.textContent=label;value.textContent=amount;row.append(term,value);return row;
    }));
    for(const el of form.querySelectorAll('[data-total]')){
      const amount=document.createElement('strong');
      amount.textContent=totalCents==null?'noch offen':euro(totalCents);
      el.replaceChildren('Voraussichtlicher Gesamtpreis: ',amount);
    }
    refresh();
  };
}
