import {setupMap} from './guide-map';

function mount(section:HTMLElement){
  const one=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
  const all=<T extends HTMLElement=HTMLElement>(s:string)=>[...document.querySelectorAll<T>(s)];
  const theme=one<HTMLSelectElement>('#theme'), area=one<HTMLSelectElement>('#area');
  const food=one<HTMLSelectElement>('#gastronomy'), sort=one<HTMLSelectElement>('#sort');
  const list=one('#results'), layout=one('.guide-layout'), more=one<HTMLButtonElement>('#more-places');
  const pins=all<HTMLButtonElement>('.guide-pin[data-place]');
  const extra=one('#map-extra'), other=one<HTMLDetailsElement>('#more-map');
  const controls=all<HTMLButtonElement>('.guide-switch button');
  const suggestion=document.querySelector<HTMLElement>('[data-guide-suggestion]');
  const modal=one<HTMLDialogElement>('#visit-data'), body=one('#visit-body');
  const entries=all<HTMLDetailsElement>('.guide-entry').map((row,position)=>({
    row,position,id:row.dataset.id!,name:row.querySelector('strong')!.textContent!,
    food:row.dataset.food?.split(' ')??[],tags:row.dataset.topics!.split(' '),
    area:row.dataset.area,km:Number(row.dataset.km??Infinity),mapped:row.dataset.mapped==='yes'
  }));
  const places=new Map(entries.map(entry=>[entry.id,entry]));
  const limit=Number(section.dataset.limit)||entries.length;
  const compact=matchMedia('(max-width:760px)');
  let expanded=false;
  let previousTop:number|undefined;
  let trigger:HTMLElement|undefined;
  const show=(opener:HTMLElement,id?:string)=>{
    const place=id && places.get(id);
    if(id&&!place)return;
    trigger=opener;
    for(const entry of entries)entry.row.classList.toggle('chosen',entry.id===id);
    for(const marker of [...pins,...all('#map-extra button')])marker.classList.toggle('chosen',marker.dataset.place===id);
    one('#visit-title').textContent=place?place.name:'Haus Aquamarin';
    body.replaceChildren(...(place?
      [...place.row.querySelector('.guide-copy')!.children].map(el=>el.cloneNode(true)):
      [one<HTMLTemplateElement>('#guide-house').content.cloneNode(true)]));
    modal.showModal();
    modal.scrollTop=0;
    document.body.style.overflow='hidden';
  };
  modal.addEventListener('close',()=>{
    trigger?.focus({preventScroll:true});
    trigger=undefined;
    body.replaceChildren();
  });
  for(const entry of entries){
    const summary=entry.row.querySelector('summary')!;
    summary.setAttribute('aria-haspopup','dialog');
    summary.addEventListener('click',e=>{e.preventDefault();show(summary,entry.id);});
  }
  for(const button of all('[data-place],[data-house]')){
    button.setAttribute('aria-haspopup','dialog');
    button.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
      e.preventDefault();
      show(button,button.dataset.place);
    });
  }
  const positionPins=setupMap(one('#guide-map'));
  const picture=one<HTMLImageElement>('.map-image');
  function withoutMap(){
    layout.classList.remove('enhanced');
    one('#guide-map').hidden=one('.guide-switch').hidden=true;
    mode('list');
  }
  function mode(view:string){
    layout.dataset.view=view;
    for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.view===view));
    if(view==='map')positionPins();
  }
  let matches=entries;
  function rows(){
    matches.forEach(({row},i)=>row.hidden=compact.matches&&!expanded&&i>=limit);
    more.hidden=!compact.matches||matches.length<=limit;
    more.setAttribute('aria-expanded',String(expanded));
    more.textContent=expanded?'Weniger anzeigen':'Alle '+matches.length+' anzeigen';
  }
  function draw(){
    const gastro=theme.value==='essen';
    one('#gastro-controls').hidden=!gastro;
    one('#results-title').textContent=gastro?'Essen & Trinken':'Ausflugsziele';
    if(suggestion)suggestion.hidden=theme.value!==suggestion.dataset.guideSuggestion;
    matches=entries.filter(item=>
      (theme.value==='alle'||item.tags.includes(theme.value))&&
      (!gastro||food.value==='alle'||item.food.includes(food.value))&&
      (area.value==='alle'||item.area===area.value||(area.value==='50'&&item.km<=50))
    ).sort((a,b)=>sort.value==='az'?a.name.localeCompare(b.name,'de'):a.position-b.position);
    const active=new Set(matches.map(item=>item.id));
    entries.forEach(({row})=>row.hidden=true);
    extra.replaceChildren();
    for(const {row,mapped,id} of matches){
      list.append(row);
      if(!mapped){
        const button=document.createElement('button');
        button.type='button';button.className='guide-row';button.dataset.place=id;
        button.classList.toggle('chosen',row.classList.contains('chosen'));
        button.setAttribute('aria-haspopup','dialog');
        button.append(row.querySelector('summary strong')!.cloneNode(true));
        button.addEventListener('click',()=>show(button,id));
        extra.append(button);
      }
    }
    rows();
    for(const pin of pins)pin.hidden=!active.has(pin.dataset.place!);
    const mapped=pins.filter(p=>!p.hidden).length;
    const count=matches.length, rest=count-mapped;
    one('.guide-count').textContent=count+' Treffer';
    one('#no-tips').hidden=!!count;
    one('#mapnote').textContent=mapped+' Treffer auf dem Büsum-Ausschnitt.'+
      (rest?' '+rest+' weitere '+(rest===1?'steht':'stehen')+' nur in der Liste.':'')+
      ' Die Karte ist schematisch und dient der Orientierung.';
    other.hidden=!rest;other.open=!mapped&&!!rest;
    positionPins();
  }
  for(const el of [theme,food,area,sort])el.addEventListener('change',()=>{
    if(el===theme)food.value='alle';
    expanded=false; draw();
  });
  more.addEventListener('click',()=>{
    if(!expanded){
      // Remember the button's place in the viewport, including after a map visit.
      previousTop=more.getBoundingClientRect().top;
      expanded=true;rows();
      const next=matches[limit]?.row.querySelector('summary');
      next?.focus({preventScroll:true});
      next?.scrollIntoView({block:'center',behavior:'instant'});
    }else{
      expanded=false;rows();
      more.focus({preventScroll:true});
      if(previousTop===undefined)more.scrollIntoView({block:'center',behavior:'instant'});
      else window.scrollBy({top:more.getBoundingClientRect().top-previousTop,behavior:'instant'});
    }
  });
  controls.forEach(b=>b.addEventListener('click',()=>{
    mode(b.dataset.view!);
    const chosen=matches.find(item=>item.row.classList.contains('chosen'));
    if(!chosen)return;
    if(b.dataset.view==='list'){
      // A selected pin may be outside the first six. Reveal it in its sort position.
      if(chosen.row.hidden){
        previousTop=undefined;
        expanded=true;rows();
      }
      const target=chosen.row.querySelector('summary')!;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',behavior:'instant'});
    }else if(chosen.mapped){
      const target=pins.find(pin=>pin.dataset.place===chosen.id)!;
      target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    }else{
      other.open=true;
      const target=extra.querySelector<HTMLElement>('[data-place="'+chosen.id+'"]')!;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }));
  for(const b of all('[data-filter-jump]'))b.addEventListener('click',e=>{
    if(e.ctrlKey||e.altKey||e.shiftKey||e.metaKey)return;
    e.preventDefault();
    theme.value=b.dataset.filterJump!;area.value=food.value='alle';expanded=false;
    mode('list');draw();theme.focus({preventScroll:true});
    section.scrollIntoView({block:'start'});
  });
  function keep(){
    const values=[theme.value,area.value,food.value,sort.value];
    try{history.replaceState({...history.state,guideView:{values,expanded,mode:layout.dataset.view,other:other.open}},'');}
    catch{/* Nothing needs to be stored permanently. */}
  }
  document.addEventListener('click',e=>{
    if((e.target as Element).closest('a[href]'))keep();
  },true);
  const previous=history.state?.guideView;
  if(previous){
    [theme,area,food,sort].forEach((el,i)=>{
      const value=previous.values?.[i];
      if([...el.options].some(o=>o.value===value))el.value=value;
    });
    expanded=previous.expanded===true;
  }
  layout.classList.add('enhanced');
  for(const el of all('.guide-filters,.guide-switch,#guide-map,#praktisch button'))el.hidden=false;
  mode(previous?.mode==='map'?'map':'list');
  draw();
  if(previous?.other)other.open=true;
  compact.addEventListener('change',()=>{rows();positionPins();});
  picture.addEventListener('error',withoutMap);
  if(picture.complete&&!picture.naturalWidth)withoutMap();
  const linked=location.hash.slice(1).split('?')[0];
  if(linked.startsWith('tipp-')){
    const id=linked.slice(5);
    const link=all('#praktisch a[data-place]').find(a=>a.dataset.place===id);
    if(link){link.scrollIntoView({block:'center'});show(link,id);}
  }
}
const section=document.getElementById('tipps');
if(section?.querySelector('#guide-map'))mount(section);
