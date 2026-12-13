import {syncTravelNavigation} from './travel-navigation';
import { readParty, readSearchTravel, partySummary } from '../lib/search-party.mjs';
import { todayISO, validDate } from '../lib/travel-search.mjs';

const nav = document.querySelector<HTMLElement>('#navigation')!;
const menu = document.querySelector<HTMLButtonElement>('.menu-toggle')!;
function closeMenu() { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.setAttribute('aria-label', 'Menü öffnen'); }
menu.addEventListener('click', () => { const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); menu.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen'); });
nav.querySelectorAll('a, [data-open]').forEach(a => a.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menu.focus(); } });
window.matchMedia('(min-width: 1281px)').addEventListener('change', closeMenu);

const filterButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
const cards = [...document.querySelectorAll<HTMLElement>('[data-apartment]')];
const status = document.querySelector<HTMLElement>('#filter-status')!;
function filterApartments(filter: string) {
  let count = 0;
  cards.forEach(card => {
    const guests = Number(card.dataset.guests);
    const fits = filter === 'zwei' ? guests >= 2 : filter === 'vier' ? guests >= 4 : filter === 'fuenf' ? guests >= 5 : ['terrasse', 'balkon'].includes(filter) ? card.dataset.type === filter : true;
    card.hidden = !fits; if (fits) count++;
  });
  filterButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  status.textContent = `${count} ${count === 1 ? 'Apartment' : 'Apartments'} zur Auswahl`;
}
filterButtons.forEach(b => b.addEventListener('click', () => filterApartments(b.dataset.filter!)));
document.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach(b => b.addEventListener('click', () => {
  const theme = b.dataset.theme!; filterApartments(theme === 'hund' ? 'alle' : theme);
  if (theme === 'hund') status.textContent = '7 Apartments · Hunde willkommen';
  document.querySelector('#apartments')!.scrollIntoView();
}));

// Native GET keeps the full directory accessible independently of the inline comparison.
const form = document.querySelector<HTMLFormElement>('#availability-form')!;
const arrival = document.querySelector<HTMLInputElement>('#arrival')!;
const departure = document.querySelector<HTMLInputElement>('#departure')!;
const incomingTravel=readSearchTravel(new URLSearchParams(location.search));
if(incomingTravel){
  for(const key of ['arrival','departure','adults16','children3to15','infants2'] as const){
    (form.elements.namedItem(key) as HTMLInputElement).value=String(incomingTravel[key]);
  }
}
function syncDates() {
  syncTravelNavigation(readSearchTravel(new URLSearchParams(new FormData(form) as any)));
  const party = readParty(new URLSearchParams(new FormData(form) as any));
  const children = form.elements.namedItem('children3to15') as HTMLInputElement;
  children.setCustomValidity(party ? '' : 'Bitte gib ganze, nicht negative Zahlen und insgesamt eine bis fünf Personen ab 3 Jahren an.');
  form.querySelector<HTMLElement>('[data-party-note]')!.textContent = party ? partySummary(party) : 'Bitte vervollständige deine Reisegruppe. Kleinkinder bis 2 Jahre zählen nicht zur regulären Maximalbelegung.';
  arrival.min = todayISO();
  const minimum = validDate(arrival.value) ? arrival.value : arrival.min;
  departure.min = new Date(Date.parse(`${minimum}T12:00:00Z`) + 86400000).toISOString().slice(0,10);
  departure.setCustomValidity(arrival.value && departure.value && departure.value <= arrival.value ? 'Bitte wähle eine Abreise nach der Anreise.' : '');
}
form.addEventListener('input', syncDates);
form.addEventListener('change', syncDates);
syncDates();
// Reset native restored accordion state on initial load and back/forward navigation.
function closeFaqs() { document.querySelectorAll<HTMLDetailsElement>('.faq-list details').forEach(d => d.open = false); }
closeFaqs();
window.addEventListener('pageshow', () => { closeFaqs(); syncDates(); });
form.addEventListener('submit', e => {
  syncDates();
  if (!form.reportValidity() || !readSearchTravel(new URLSearchParams(new FormData(form) as any))) e.preventDefault();
  // Valid submissions use the native GET form action, preserving browser Back.
});

let previousFocus: HTMLElement | null = null;
document.querySelectorAll<HTMLButtonElement>('[data-open]').forEach(button => button.addEventListener('click', () => {
  const dialog = document.getElementById(button.dataset.open!) as HTMLDialogElement | null;
  if (!dialog) return;
  previousFocus = button; dialog.showModal(); document.body.style.overflow = 'hidden';
}));
document.querySelectorAll<HTMLDialogElement>('dialog:not(.inquiry)').forEach(dialog => {
  dialog.querySelector('.dialog-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
  dialog.addEventListener('close', () => { document.body.style.overflow = ''; previousFocus?.focus({ preventScroll: true }); });
  dialog.querySelector<HTMLAnchorElement>('.dialog-book')?.addEventListener('click', event => {
    dialog.close();
    // Nach dem nativen Fokus-Restore landet die Bedienung direkt im Datumsfeld.
    window.setTimeout(() => arrival.focus({ preventScroll: true }), 0);
  });
});

const bar = document.querySelector<HTMLElement>('.mobile-booking')!;
const hero = document.querySelector<HTMLElement>('.hero')!;
const booking = document.querySelector<HTMLElement>('#verfuegbarkeit')!;
const apartmentsSection=document.getElementById('apartments');
const ending = document.querySelector<HTMLElement>('#abschluss')!;
const mobile = window.matchMedia('(max-width: 700px)');
let scheduled = false;
function updateBar() {
  scheduled = false;
  if(!bar.isConnected)return;
  const b = booking.getBoundingClientRect();
  const bookingVisible = b.top < window.innerHeight && b.bottom > 68;
  const cards=apartmentsSection?.getBoundingClientRect();
  const comparison=document.querySelector('[data-central-comparison] details[open]:not([hidden])')?.getBoundingClientRect();
  const comparisonVisible=comparison && comparison.top<innerHeight && comparison.bottom>0;
  const calendarsVisible=cards && cards.top<window.innerHeight && cards.bottom>0;
  const endingVisible = ending.getBoundingClientRect().top < window.innerHeight;
  const hide = !mobile.matches || hero.getBoundingClientRect().bottom > 68 || bookingVisible || Boolean(calendarsVisible || comparisonVisible) || endingVisible || !!document.querySelector('dialog[open]');
  if(bar.hidden!==hide)bar.hidden=hide;
}
function queueBar() { if (bar.isConnected && !scheduled) { scheduled = true; requestAnimationFrame(updateBar); } }
window.addEventListener('scroll', queueBar, { passive: true });
window.addEventListener('resize', queueBar);
new MutationObserver(queueBar).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['open'] });
const comparison = document.getElementById('trip-comparison');
if(comparison)new MutationObserver(queueBar).observe(comparison,{attributes:true,attributeFilter:['hidden']});
updateBar();
