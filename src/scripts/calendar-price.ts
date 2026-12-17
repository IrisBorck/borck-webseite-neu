import {euro} from '../data/booking-policy.mjs';

type Trip = {arrival:string;departure:string;adults16:number;children3to15:number;infants2:number};
type Quote = {baseCents:number;shortStayCents:number;totalCents:number;nights:number};

export function renderCalendarPrice(box:HTMLElement,trip:Trip,quote:Quote,tax:number|null,
  next:string,taxLabel='Reguläre Kurabgabe',extraCents=0){
  const date=(iso:string)=>iso.split('-').reverse().join('.');
  const count=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
  const group=[count(trip.adults16,'Erwachsener','Erwachsene')];
  if(trip.children3to15)group.push(count(trip.children3to15,'Kind','Kinder'));
  if(trip.infants2)group.push(count(trip.infants2,'Kleinkind','Kleinkinder'));
  const period=document.createElement('strong');
  period.textContent=date(trip.arrival)+' – '+date(trip.departure);
  const party=document.createElement('p');
  party.textContent=count(quote.nights,'Nacht','Nächte')+' · '+group.join(', ');
  const list=document.createElement('dl');
  function row(label:string,amount:string,total=false){
    const line=document.createElement('div'), term=document.createElement('dt'), value=document.createElement('dd');
    term.textContent=label;value.textContent=amount;
    if(total)line.className='sum';
    line.append(term,value);list.append(line);
  }
  row('Unterkunftspreis',euro(quote.baseCents));
  if(quote.shortStayCents)row('Kurzreisezuschlag',euro(quote.shortStayCents));
  if(extraCents)row('Optionale Leistungen',euro(extraCents));
  if(tax==null)row(taxLabel,'noch offen');
  else if(tax>0)row(taxLabel,euro(tax));
  row(tax==null?'Zwischensumme ohne Kurabgabe':'Vorläufiger Gesamtpreis',euro(quote.totalCents+extraCents+(tax??0)),true);
  const note=document.createElement('p');
  note.textContent=extraCents?'Deine ausgewählten Extras sind enthalten.':'Optionale Zusatzleistungen sind noch nicht enthalten.';
  box.replaceChildren(period,party,list,note);
  if(tax!=null){
    const link=document.createElement('a');
    link.className='button';link.href=next;link.textContent=box.dataset.nextLabel!;
    box.append(link);
  }
}
