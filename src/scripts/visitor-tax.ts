import { calculateVisitorTax } from '../lib/visitor-tax.mjs';
import { readApartmentJourney } from '../lib/saphir-travel.mjs';
import { bookingApartment, euro } from '../data/booking-policy.mjs';

for (const root of document.querySelectorAll<HTMLElement>('[data-tax-calculator]')) {
  const form = root.querySelector('form')!;
  const special = root.querySelector<HTMLInputElement>('#tax-special')!;
  const personArea = root.querySelector<HTMLElement>('#tax-people')!;
  const fields = root.querySelector<HTMLElement>('[data-person-fields]')!;
  const template = root.querySelector<HTMLTemplateElement>('#tax-person-template')!;
  const feedback = root.querySelector<HTMLElement>('#tax-feedback')!;
  const result = root.querySelector<HTMLElement>('[data-tax-result]')!;
  const note = root.querySelector<HTMLElement>('[data-tax-travel-note]')!;
  const amount = root.querySelector<HTMLElement>('[data-tax-amount]')!;
  const details = root.querySelector<HTMLDetailsElement>('[data-tax-details]')!;
  const unit=bookingApartment(document.querySelector<HTMLElement>('[data-detail-offer]')?.dataset.detailOffer ?? 'saphir');
  let journey = readApartmentJourney(new URLSearchParams(location.search),undefined,unit);
  function clearResult() {
    result.hidden = true; result.replaceChildren(); feedback.textContent = '';
    amount.textContent = 'Noch nicht berechenbar'; details.hidden = true;
    document.dispatchEvent(new CustomEvent('saphir-tax-result', {detail:null}));
  }
  function syncPeople() {
    personArea.hidden = !special.checked;
    special.setAttribute('aria-expanded', String(special.checked));
    const count = journey?.adults16 || 0;
    if (!special.checked || !journey) { fields.replaceChildren(); return; }
    while (fields.children.length > count) fields.lastElementChild!.remove();
    while (fields.children.length < count) {
      const row = template.content.cloneNode(true) as DocumentFragment;
      row.querySelector('[data-person-number]')!.textContent = String(fields.children.length + 1);
      fields.append(row);
    }
  }
  function calculate() {
    clearResult(); syncPeople();
    if (!journey) { note.textContent = 'Bitte vervollständige oben Reisedaten und Reisegruppe. Es wird noch keine Kurabgabe eingerechnet.'; return; }
    note.textContent = `${journey.adults16} ${journey.adults16===1?'Erwachsener':'Erwachsene'} ab 16 Jahren · ${journey.children15} ${journey.children15===1?'Kind':'Kinder'} bis 15 Jahre`;
    const categories = special.checked ? [...fields.querySelectorAll('select')].map(el=>el.value) : Array(journey.adults16).fill('regular');
    const calculation = calculateVisitorTax({arrival:journey.arrival,departure:journey.departure,categories,children:journey.children15});
    if (calculation.error || calculation.unavailable) { feedback.textContent = calculation.error || calculation.unavailable; return; }
    const element = (tag: string, text: string, className?: string) => { const el = document.createElement(tag); el.textContent = text; if (className) el.className = className; return el; };
    const date = (s: string) => new Date(`${s}T00:00:00Z`).toLocaleDateString('de-DE', { timeZone: 'UTC' });
    const title = element('h3', `Voraussichtliche Kurabgabe: ${euro(calculation.cents)}`); title.id = 'tax-result-title';
    result.append(title, element('p', `${date(calculation.arrival)} – ${date(calculation.departure)} · ${calculation.nights} Übernachtungen · ${calculation.days} Kurabgabe-Tage`));
    for (const person of calculation.people.slice(0, journey.adults16)) {
      result.append(element('h4', `${person.label}: ${euro(person.cents)}`));
      const list = document.createElement('ul');
      for (const line of person.lines) list.append(element('li', `${line.days} Kurabgabe-Tage ${line.season === 'high' ? 'Hauptsaison' : 'Nebensaison'} ${line.year} × ${euro(line.rate)} = ${euro(line.cents)}`));
      for (const cap of person.caps) list.append(element('li', `Begrenzung auf die Jahreskurabgabe ${cap.year} (${euro(cap.cap)}): ${euro(cap.cents)}`));
      if (list.children.length) result.append(list);
    }
    const children = calculation.people.slice(journey.adults16);
    if (children.length) {
      const cents = children.reduce((sum, child) => sum + child.cents, 0);
      result.append(element('h4', `${children.length} ${children.length === 1 ? 'Kind' : 'Kinder'} bis 15 Jahre · befreit: ${euro(cents)}`));
    }
    result.append(element('p', `Gesamt: ${euro(calculation.cents)}`, 'total'), element('p', 'Berechnung für diesen Aufenthalt. Bereits gezahlte Kurabgaben im selben Kalenderjahr oder weitere besondere Befreiungen bitte mit Iris klären.'));
    result.hidden = false; details.hidden = false; amount.textContent = euro(calculation.cents);
    // No eligibility or medical categories leave the calculator.
    document.dispatchEvent(new CustomEvent('saphir-tax-result', {detail:{arrival:journey.arrival,departure:journey.departure,people:journey.totalPeople,adults16:journey.adults16,children15:journey.children15,cents:calculation.cents}}));

  }
  document.addEventListener('saphir-travel-change',event=>{
    const next = (event as CustomEvent).detail;
    if (!next?.preserveTax && (next?.adults16 !== journey?.adults16 || next?.children15 !== journey?.children15)) { special.checked = false; fields.replaceChildren(); }
    journey = next; calculate();
  });
  form.addEventListener('change',calculate);
  form.addEventListener('submit',event=>{event.preventDefault();calculate();});
  form.addEventListener('reset',()=>queueMicrotask(()=>{special.checked=false;fields.replaceChildren();calculate();}));
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    // The guest form and these controls share the same live document on a
    // back/forward-cache restore. No special category goes into history.
    if(!document.querySelector('[data-guest-apartment]')){special.checked=false;fields.replaceChildren();}
    calculate();
  });
  calculate();
  document.dispatchEvent(new CustomEvent('saphir-journey-request'));
}
