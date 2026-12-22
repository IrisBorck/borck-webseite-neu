// One entry per visit. Keep state off the URL and out of shared/persistent storage.
// Only a one-use route hint crosses the document boundary. Never store form bodies,
// personal contact fields, booking data, prices or arbitrary return URLs.
import {apartmentBooking} from '../data/booking-policy.mjs';

const brand=document.querySelector<HTMLAnchorElement>('.site-header .brand')!;
const base=new URL(brand.href,location.href).pathname;
const key='aq.back.v1';
const pages=new Map<string,string>([
  ['', 'zur Startseite'],['apartments/', 'zum Apartmentvergleich'],['kontakt/', 'zum Kontakt'],
  ['langzeitaufenthalte/', 'zu den Langzeitaufenthalten'],['reisefuehrer/', 'zu den Tipps für Büsum'],
  ['agb/', 'zu den AGB'],['datenschutz/', 'zum Datenschutz'],['impressum/', 'zum Impressum']
]);
for(const [id,unit] of Object.entries(apartmentBooking))pages.set('apartments/'+id+'/','zum Apartment '+unit.name);
const sections=new Map([
  ['fragen','zu den häufig gestellten Fragen'],['langzeit','zu den Monatspreisen'],
  ['buesum','zu „Büsum erleben“'],['lage','zu Lage und Anfahrt'],['apartments','zur Apartmentübersicht'],
  ['auszeit','zur Auswahl deiner Auszeit'],['verfuegbarkeit','zur Reisesuche'],
  ['footer','zur Fußzeile'],['iris','zu Iris und Mia']
]);
const here=location.pathname.slice(base.length);
const back=document.querySelector<HTMLAnchorElement>('[data-origin-return]');
type Origin={from:string;to:string;section:string;at:number};
type Visit={origin?:Origin;depth:number;view?:ReturnType<typeof snapshot>};
const controls=()=>Array.from(document.querySelectorAll<HTMLElement>('a,button[type=submit]'));
const all=<T extends HTMLElement>(selector:string)=>Array.from(document.querySelectorAll<T>(selector));
const disclosures=()=>all<HTMLDetailsElement>('.faq-list details,#bewertungen details,[data-calendar-panel],#trip-comparison,.more-distances,[data-journey-editor]');
const searchFields=()=>all<HTMLInputElement>('#availability-form input').filter(el=>
 ['arrival','departure','adults16','children3to15','infants2'].includes(el.name));
const features=()=>all<HTMLButtonElement>('[data-feature]');
const pressed=(button:HTMLButtonElement)=>button.getAttribute('aria-pressed')==='true';
function snapshot(link:HTMLElement){
  const card=link.closest<HTMLElement>('[data-directory-apartment]');
  return {
    y:window.scrollY,top:link.getBoundingClientRect().top,
    card:card?.id,index:controls().filter(el=>!card||card.contains(el)).indexOf(link),
    fields:searchFields().map(el=>el.value),
    walk:link.dataset.guideLink,
    // Preserve the month the guest was looking at, never rates, occupancy or a pending selection.
    months:Object.fromEntries(all('[data-calendar-month]').map(({dataset:d})=>[d.calendarId||d.apartment,d.calendarMonth])),
    open:disclosures().map(d=>d.open),
    filter:all<HTMLButtonElement>('[data-filter]').findIndex(pressed),
    features:features().map(pressed),
    sort:document.querySelector<HTMLSelectElement>('#sort-apartments')?.value,
    left:document.querySelector('.table-wrap')?.scrollLeft
  };
}
function takeOrigin(){
  try{
    const value=sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if(!value)return;
    const hint:Origin=JSON.parse(value);
    if(hint.to===here && hint.from!==here && pages.has(hint.from) &&
       (!hint.section||sections.has(hint.section)) && Math.abs(Date.now()-hint.at)<60000 &&
       (!document.referrer||new URL(document.referrer).pathname===base+hint.from))return hint;
  }catch{ /* Direct navigation stays available when tab storage is blocked. */ }
}
const arrival=takeOrigin();
let visit:Visit=history.state?.aquamarinVisit??{origin:arrival,depth:0};
function save(){
  try{history.replaceState({...history.state,aquamarinVisit:visit},'');}catch{ /* Preserve ordinary links. */ }
}
if(visit.origin)save();

function leave(target:string,control:HTMLElement){
  const url=new URL(target,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith(base)||url.pathname===location.pathname)return;
  const to=url.pathname.slice(base.length);
  if(!pages.has(to)||!pages.has(here))return;
  visit.view=snapshot(control);
  save();
  if(!to)return;
  const section=here?'':[...sections.keys()].find(id=>document.getElementById(id)?.contains(control)) || '';
  try{sessionStorage.setItem(key,JSON.stringify({from:here,to,section,at:Date.now()}));}catch{}
}

// The breadcrumbs and both existing detail links also lead back to the
// comparison. If dates or party changed, let the updated search link win.
const originalSearch=location.search;
function directoryReturn(link:HTMLAnchorElement){
  return visit.origin?.from==='apartments/' && here.startsWith('apartments/') &&
    link.matches('[data-back-apartments], .crumbs a, .back-links a') &&
    link.pathname===base+'apartments/' && location.search===originalSearch;
}
function ordinary(e:MouseEvent){
  return !e.defaultPrevented&&e.button===0&&!e.altKey&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey;
}
document.addEventListener('click',event=>{
  if(!ordinary(event)||!(event.target instanceof Element))return;
  const link=event.target.closest('a');
  if(!link||link===back||link===brand||link.target||link.matches('[download],[data-open-inquiry],:not([href])'))return;
  if(directoryReturn(link)){
    event.preventDefault();
    history.go(-1-visit.depth);
    return;
  }
  if(link.getAttribute('href')?.startsWith('#'))return;
  leave(link.href,link);
},true);
document.querySelector<HTMLFormElement>('#availability-form')?.addEventListener('submit',event=>{
  if(event.submitter)leave((event.currentTarget as HTMLFormElement).action,event.submitter);
});
if(!here)brand.addEventListener('click',event=>{
  if(!ordinary(event))return;
  event.preventDefault();
  visit.view=undefined;
  history.replaceState({...history.state,aquamarinVisit:visit},'',brand.href);
  window.scrollTo({top:0,behavior:'instant'});
});
if(back&&visit.origin){
  const {from,section}=visit.origin;
  const label=sections.get(section)??pages.get(from);
  if(label){
    back.dataset.contextReturn='';
    back.textContent='← Zurück '+label;
    back.href=base+from+(section?'#'+section:'');
    back.addEventListener('click',e=>{
      if(!ordinary(e))return;
      e.preventDefault();
      history.go(-1-visit.depth);
    });
  }
}
// In-page jumps (e.g. the table of contents in the terms) create history entries
// of their own. Keep the contextual link pointing at the original document.
window.addEventListener('popstate',event=>{
  if(event.state?.aquamarinVisit)visit=event.state.aquamarinVisit;
  else if(visit.origin){
    visit={origin:visit.origin,depth:visit.depth+1};
    save();
  }
});

function restore(view:NonNullable<Visit['view']>){
  let changed:HTMLInputElement|undefined;
  searchFields().forEach((el,i)=>{
    if(view.fields[i]!==undefined&&view.fields[i]!==el.value){el.value=view.fields[i];changed=el;}
  });
  changed?.dispatchEvent(Object.assign(new Event('input',{bubbles:true}),{restoringTrip:true}));
  const filter=all<HTMLButtonElement>('[data-filter]')[view.filter];
  if(filter&&!pressed(filter))filter.click();
  features().forEach((b,i)=>{if(view.features[i]!==pressed(b))b.click();});
  const sort=document.querySelector<HTMLSelectElement>('#sort-apartments');
  if(sort&&view.sort&&sort.value!==view.sort){sort.value=view.sort;sort.dispatchEvent(new Event('change'));}
  disclosures().forEach((d,i)=>{if(view.open[i]!==undefined)d.open=view.open[i];});
  const table=document.querySelector('.table-wrap');
  if(table&&view.left!==undefined)table.scrollLeft=view.left;
  const card=view.card?document.getElementById(view.card):null;
  const walk=view.walk && all('[data-guide-link]').find(a=>a.dataset.guideLink===view.walk);
  const control=walk || controls().filter(el=>!card||card.contains(el))[view.index];
  const align=()=>{
    const rect=control?.getBoundingClientRect();
    const top=rect?.height&&!control.closest('.site-header')?window.scrollY+rect.top-view.top:view.y;
    window.scrollTo({top,behavior:'instant'});
  };
  align();
  // Native restoration, fonts and the refresh of the comparison can shift cards.
  const observer=new ResizeObserver(align);
  const stop=()=>{observer.disconnect();cancel.abort();};
  const cancel=new AbortController();
  for(const name of ['wheel','touchstart','pointerdown','keydown','pagehide']){
    window.addEventListener(name,stop,{once:true,signal:cancel.signal});
  }
  observer.observe(document.body);
  if(card)observer.observe(card);
  requestAnimationFrame(()=>{if(!cancel.signal.aborted)align();});
  setTimeout(stop,1800);
}
window.addEventListener('pageshow',()=>{
  if(visit.view)restore(visit.view);
});
