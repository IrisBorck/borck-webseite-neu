import {comparison,filters} from '../data/apartment-comparison';
import {euro} from '../data/booking-policy.mjs';
import type {Travel} from './calendar-offer';

type Feature=keyof typeof filters;
type Outcome={rank:number;total:number|null};
export function setupComparison(cards:HTMLElement[],grid:HTMLElement){
  const el=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
  const panel=el('#comparison-panel');
  const wrap=el('.table-wrap');
  const sort=el<HTMLSelectElement>('#sort-apartments');
  const differences=el<HTMLInputElement>('#differences');
  const openButton=el<HTMLButtonElement>('#show-matrix');
  const active=new Set<Feature>();
  const picked=new Set<string>();
  const entries=comparison.map(a=>({...a,card:cards.find(c=>c.id===a.id)!,
    toggle:el<HTMLButtonElement>('[data-toggle="'+a.id+'"]'),answer:el('#aq-match-'+a.id)}));
  const featureButtons=document.querySelectorAll<HTMLButtonElement>('[data-feature]');
  const caption=el('#aq-feature');
  const matrixNote=el('#matrix-note');
  const dishwasherRow=el('tr[data-row=dishwasher]');
  const outcomes=new Map<string,Outcome>();
  let travel:Travel|null=null;
  let opener:HTMLElement=openButton;
  const priceOption=sort.querySelector<HTMLOptionElement>('[value=price]')!;
  const rows=[...wrap.querySelectorAll<HTMLTableRowElement>('tr')];
  const columns=rows.map(row=>new Map([...row.querySelectorAll<HTMLElement>('[data-column]')].map(cell=>[cell.dataset.column!,cell])));
  // The explicitly selected apartments follow the guest in this tab only.
  // Never save rates, party details, accessibility preferences or personal data.
  const key='aquamarin.comparison.v1';
  const viewKey=key+'.view';
  try {
    const ids=sessionStorage.getItem(key)?.split(',') ?? [];
    for(const entry of entries)if(ids.includes(entry.id))picked.add(entry.id);
    if(picked.size){
      const mode=sessionStorage.getItem(viewKey)?.split(',');
      panel.hidden=mode?.[0]!=='open';
      differences.checked=mode?.[1]==='diff';
    }
  } catch { /* A comparison also works when the browser blocks storage. */ }
  function keepSelection(){
    try{
      if(picked.size){
        sessionStorage.setItem(key,[...picked].join(','));
        sessionStorage.setItem(viewKey,[panel.hidden?'closed':'open',differences.checked?'diff':'all'].join(','));
      }else{
        sessionStorage.removeItem(key);
        sessionStorage.removeItem(viewKey);
      }
    } catch { /* Keep the page-local selection. */ }
  }
  function filterResult(a:typeof entries[number],dishwasherOnly:boolean){
    const missing:string[]=[],unknown:string[]=[];
    for(const key of active){
      if(a.matches[key]===null)unknown.push(filters[key]);
      else if(!a.matches[key])missing.push(filters[key]);
    }
    const reason=dishwasherOnly && missing.length?'Kein Geschirrspüler':
      [missing.length?'Passt nicht zu „'+missing.join('“, „')+'“':'',
      unknown.length?'Nicht bestätigt – '+unknown.join(', '):''].filter(Boolean).join(' · ');
    return {reason,match:missing.length?'no':unknown.length?'unknown':'yes'};
  }
  function updateScrollNote(){
    if(panel.hidden||picked.size<2)return;
    const text=wrap.scrollWidth>wrap.clientWidth+1?'Du kannst die Tabelle seitlich verschieben.':'';
    if(matrixNote.textContent!==text)matrixNote.textContent=text;
  }
  if(window.ResizeObserver)new ResizeObserver(updateScrollNote).observe(wrap);
  function draw(){
    const dishwasherOnly=active.size===1&&active.has('dishwasher');
    const label=active.size===1?filters[[...active][0]]:'Alle Filter erfüllt';
    const items=entries.map(a=>({...a,...filterResult(a,dishwasherOnly),...(outcomes.get(a.id)??{rank:0,total:null})}));
    priceOption.disabled=!items.some(a=>a.total!==null);
    const order=sort.value;
    items.sort((a,b)=>{
      const priority=Number(!!a.reason)-Number(!!b.reason)||a.rank-b.rank;
      if(priority)return priority;
      if(order==='name')return a.name.localeCompare(b.name,'de');
      if(order==='area')return b.area-a.area;
      if(order==='guests')return b.guests-a.guests;
      if(order==='price')return (a.total??Infinity)-(b.total??Infinity);
      return 0;
    });
    const fitting=items.filter(a=>a.match==='yes').length;
    const countLabel=fitting+' von '+items.length;
    caption.hidden=!active.size;
    caption.textContent=active.size?label+' · '+countLabel:'';
    el('#feature-count').textContent=active.size
      ?countLabel+(dishwasherOnly?' mit Geschirrspüler':' erfüllen alle Filter')+
        (!fitting?' · Ändere einen Filter.':fitting<items.length?' · Passende Apartments zuerst':'')
      :'Wähle mindestens zwei Apartments oder vergleiche alle sieben.';
    el('#reset-features').hidden=!active.size;
    for(const b of featureButtons)b.setAttribute('aria-pressed',String(active.has(b.dataset.feature as Feature)));
    openButton.textContent=!panel.hidden?'Vergleich schließen':picked.size?'Auswahl vergleichen ('+picked.size+')':'Alle vergleichen';
    openButton.setAttribute('aria-expanded',String(!panel.hidden));
    items.forEach(({id,name,card,toggle,answer,reason,match,dishwasherLabel,facts},i)=>{
      // Only the guest controls the columns. The filter describes every apartment independently.
      const selected=picked.has(id);
      toggle.setAttribute('aria-pressed',String(selected));
      answer.hidden=!active.size;
      if(active.size){
        answer.dataset.ok=match;
        answer.querySelector('.aq-symbol')!.textContent=match==='unknown'?'?':match==='yes'?'✓':'✕';
        answer.querySelector('[data-answer]')!.textContent=match==='unknown'?'Offen':match==='no'?'Nein':
          dishwasherOnly&&facts.dishwasher==='Mini'?'Mini':'Ja';
        toggle.setAttribute('aria-describedby',caption.id+' '+answer.id);
        toggle.title=name+' · '+(dishwasherOnly?dishwasherLabel||'Ausstattung offen':reason||label);
      }else{
        toggle.removeAttribute('aria-describedby');
        toggle.removeAttribute('title');
      }
      const note=card.querySelector<HTMLElement>('.feature-reason')!;
      note.textContent=reason;note.hidden=!reason;
      card.classList.toggle('mismatch',!!reason);
      card.classList.toggle('picked',selected);
      card.querySelector<HTMLInputElement>('[data-pick]')!.checked=selected;
      const jump=card.querySelector<HTMLButtonElement>('[data-open-picked]')!;
      jump.hidden=!selected;
      jump.textContent='Auswahl ansehen ('+picked.size+')';
      if(grid.children[i]!==card)grid.insertBefore(card,grid.children[i]??null);
    });
    if(panel.hidden)return;
    const count=picked.size;
    differences.disabled=count<2;
    wrap.hidden=count<2;
    wrap.dataset.count=String(count);
    if(count<2)matrixNote.textContent='Wähle oben noch '+(2-count)+' '+(count?'Apartment.':'Apartments.');
    const date=(iso:string)=>iso.split('-').reverse().join('.');
    el('#matrix-trip').textContent=travel && count>=2?
      date(travel.arrival)+' – '+date(travel.departure)+' · '+travel.totalPeople+' '+(travel.totalPeople===1?'Person':'Personen')+
      ' · Gesamtpreise mit regulärer Kurabgabe und anfallendem Kurzreisezuschlag, ohne Extras.':'';
    if(count<2)return;
    const before=el(active.has('dishwasher')?'tr[data-row=size]':'tr[data-row=access]');
    if(dishwasherRow.nextElementSibling!==before)before.before(dishwasherRow);
    rows.forEach((row,index)=>{
      const key=row.dataset.row;
      const values=new Set<string>();
      for(const {card,id,reason,total,rank} of items){
        const cell=columns[index].get(id)!;
        cell.hidden=!picked.has(id);
        if(cell.hidden)continue;
        if(key==='offer'){
          const status=card.querySelector<HTMLElement>('[data-card-status]')!;
          cell.textContent=total!==null?euro(total):status.hidden?'Gesamtpreis noch offen':status.textContent;
          cell.classList.toggle('confirmed',total!==null);
        }
        if(key==='fit')cell.textContent=reason||'Passt';
        cell.classList.toggle('secondary',Boolean(reason||rank));
        values.add(cell.textContent!);
        row.append(cell);
      }
      // Prices and availability remain visible even if identical.
      row.hidden=key==='offer'?!travel:key==='fit'&&(!active.size||dishwasherOnly)?true:
        !!key && differences.checked && values.size===1;
    });
    updateScrollNote();
  }
  function select(id:string,on:boolean){
    if(on)picked.add(id);else picked.delete(id);
    keepSelection();
    draw();
  }
  function open(source:HTMLElement){
    opener=source;
    if(!picked.size)entries.forEach(a=>picked.add(a.id));
    panel.hidden=false;keepSelection();draw();
    wrap.scrollLeft=0;
    el('#compare-title').focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  }
  function close(){
    panel.hidden=true;keepSelection();draw();
    (opener.hidden?openButton:opener).focus();
  }
  for(const button of featureButtons)button.onclick=()=>{
    const key=button.dataset.feature as Feature;
    if(active.has(key))active.delete(key);else active.add(key);
    draw();
  };
  el('#reset-features').onclick=()=>{active.clear();draw();featureButtons[0].focus();};
  sort.onchange=draw;
  differences.onchange=()=>{keepSelection();draw();};
  for(const {card,id,toggle} of entries){
    toggle.onclick=()=>select(id,!picked.has(id));
    const checkbox=card.querySelector<HTMLInputElement>('[data-pick]')!;
    checkbox.onchange=()=>select(id,checkbox.checked);
    const jump=card.querySelector<HTMLButtonElement>('[data-open-picked]')!;
    jump.onclick=()=>open(jump);
    card.querySelector<HTMLElement>('.pick-line')!.hidden=false;
  }
  openButton.onclick=()=>panel.hidden?open(openButton):close();
  el('#close-matrix').onclick=close;
  el('#clear-comparison').onclick=()=>{picked.clear();differences.checked=false;close();};
  el('[data-tools]').hidden=false;
  return {
    clear(next:Travel|null){
      outcomes.clear();travel=next;
      if(!travel && sort.value==='price')sort.value='match';
      draw();
    },
    show(next:Travel,offers:Map<string,Outcome>){
      travel=next;outcomes.clear();
      for(const [id,value] of offers)outcomes.set(id,value);
      draw();
    }
  };
}
