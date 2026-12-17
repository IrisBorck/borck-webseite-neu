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
  const entries=comparison.map(a=>({...a,card:cards.find(c=>c.id===a.id)!}));
  const featureButtons=document.querySelectorAll<HTMLButtonElement>('[data-feature]');
  const toggles=document.querySelectorAll<HTMLButtonElement>('[data-toggle]');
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
  function matches(a:typeof entries[number]){
    const missing:string[]=[],unknown:string[]=[];
    for(const key of active){
      if(a.matches[key]===null)unknown.push(filters[key]);
      else if(!a.matches[key])missing.push(filters[key]);
    }
    return [missing.length?'Passt nicht zu „'+missing.join('“, „')+'“':'',
      unknown.length?'Nicht bestätigt – '+unknown.join(', '):''].filter(Boolean).join(' · ');
  }
  function draw(){
    const items=entries.map(a=>({...a,reason:matches(a),...(outcomes.get(a.id)??{rank:0,total:null})}));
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
    const fitting=items.filter(a=>!a.reason).length;
    el('#feature-count').textContent=active.size
      ?fitting+' von 7 erfüllen alle Filter'+(fitting?'':' – lockere deine Auswahl.')
      :'Wähle mindestens zwei Apartments oder vergleiche alle sieben.';
    el('#reset-features').hidden=!active.size;
    for(const b of featureButtons)b.setAttribute('aria-pressed',String(active.has(b.dataset.feature as Feature)));
    for(const b of toggles)b.setAttribute('aria-pressed',String(picked.has(b.dataset.toggle!)));
    openButton.textContent=picked.size?'Auswahl vergleichen ('+picked.size+')':'Alle vergleichen';
    openButton.setAttribute('aria-expanded',String(!panel.hidden));
    items.forEach(({id,card,reason},i)=>{
      const selected=picked.has(id);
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
    el('#matrix-note').textContent=count<2?'Wähle oben noch '+(2-count)+' '+(count?'Apartment.':'Apartments.'):
      (count>2?'Bei wenig Platz kannst du die Tabelle seitlich verschieben.':'');
    const date=(iso:string)=>iso.split('-').reverse().join('.');
    el('#matrix-trip').textContent=travel && count>=2?
      date(travel.arrival)+' – '+date(travel.departure)+' · '+travel.totalPeople+' '+(travel.totalPeople===1?'Person':'Personen')+
      ' · Gesamtpreise mit regulärer Kurabgabe und anfallendem Kurzreisezuschlag, ohne Extras.':'';
    if(count<2)return;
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
      row.hidden=key==='offer'?!travel:key==='fit'&&!active.size?true:
        !!key && differences.checked && values.size===1;
    });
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
    panel.hidden=true;keepSelection();
    openButton.setAttribute('aria-expanded','false');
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
  for(const {card,id} of entries){
    const checkbox=card.querySelector<HTMLInputElement>('[data-pick]')!;
    checkbox.onchange=()=>select(id,checkbox.checked);
    const jump=card.querySelector<HTMLButtonElement>('[data-open-picked]')!;
    jump.onclick=()=>open(jump);
    card.querySelector<HTMLElement>('.pick-line')!.hidden=false;
  }
  for(const button of toggles)button.onclick=()=>select(button.dataset.toggle!,!picked.has(button.dataset.toggle!));
  openButton.onclick=()=>panel.hidden?open(openButton):close();
  el('#close-matrix').onclick=close;
  el('#clear-comparison').onclick=()=>{picked.clear();keepSelection();differences.checked=false;draw();close();};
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
