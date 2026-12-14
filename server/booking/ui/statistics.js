// Shared visual key for apartment statistics in the Hafenmeisterei.
export const apartmentStyles=new Map(Object.entries({
 saphir:{name:'Saphir',color:'#245c99'},rubin:{name:'Rubin',color:'#a33650'},
 opal:{name:'Opal',color:'#d9cce9'},topas:{name:'Topas',color:'#e4bd49'},
 bernstein:{name:'Bernstein',color:'#cf8337'},smaragd:{name:'Smaragd',color:'#317e5d'},
 tuerkis:{name:'Türkis',color:'#43b5ae'}
}));
const metrics={page:'Seitenaufrufe',availability:'Preis- und Verfügbarkeitsabfragen',occupied:'Anfragen für belegte Zeiträume',form:'Geöffnete Buchungsformulare'};
const number=new Intl.NumberFormat('de-DE');
const share=new Intl.NumberFormat('de-DE',{style:'percent',maximumFractionDigits:1});
function element(tag,text){
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 return node;
}
function grouped(rows,key){
 const sums=new Map();
 for(const row of rows)sums.set(row[key],(sums.get(row[key])??0)+Number(row.hits));
 return sums;
}
function card(title){
 const card=element('section');
 card.append(element('h3',title));
 return card;
}
function svg(tag,attrs){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));
 return node;
}
function apartmentChart(pages){
 const panel=card('Apartmentaufrufe');
 const counts=grouped(pages,'page');
 const entries=[...apartmentStyles].filter(([key])=>counts.get(key)>0);
 const total=entries.reduce((sum,[key])=>sum+counts.get(key),0);
 if(!total){panel.append(element('p','Keine Apartmentaufrufe im Zeitraum.'));return panel;}
 const ring=svg('svg',{viewBox:'0 0 100 100','aria-hidden':'true',class:'stats-ring'});
 const legend=element('ul');
 let offset=0;
 for(const [key,{name,color}] of entries){
  const hits=counts.get(key),fraction=hits/total;
  ring.append(svg('circle',{cx:50,cy:50,r:38,fill:'none',stroke:color,'stroke-width':15,pathLength:100,
   'stroke-dasharray':(100*fraction)+' '+(100-100*fraction),'stroke-dashoffset':-offset,transform:'rotate(-90 50 50)'}));
  offset+=100*fraction;
  const item=element('li'),swatch=svg('svg',{viewBox:'0 0 10 10',width:12,height:12,'aria-hidden':'true'});
  swatch.append(svg('circle',{cx:5,cy:5,r:5,fill:color}));
  item.append(swatch,document.createTextNode(' '+name+' · '+number.format(hits)+' ('+share.format(fraction)+')'));
  legend.append(item);
 }
 const content=element('div');content.className='ring-layout';content.append(ring,legend);panel.append(content);
 return panel;
}
export function renderStatistics(target,data,money){
 const counts=grouped(data.totals,'event'),tiles=element('dl');tiles.className='stats-metrics';
 function metric(label,value){
  const tile=element('div');tile.append(element('dt',label),element('dd',value));tiles.append(tile);
 }
 for(const [event,label] of Object.entries(metrics))metric(label,number.format(counts.get(event)??0));
 metric('Bestätigte Direktbuchungen',number.format(data.bookings.count));
 metric('Gesamter Buchungswert',money(Number(data.bookings.cents)));
 if(data.reversals?.cancelled)metric('Bestätigte Stornos nach Prüftag',number.format(data.reversals.cancelled));
 if(data.reversals?.pending)metric('Offene Stornoprüfungen nach Prüftag',number.format(data.reversals.pending));
 const pages=data.totals.filter(row=>row.event==='page'),months=card('Belegte Reisezeiträume nach Anreisemonat');
 const demand=grouped(data.totals.filter(row=>row.event==='occupied'),'stay_month');
 const peak=Math.max(0,...demand.values());
 for(const key of [...demand.keys()].sort()){
  const hits=demand.get(key),row=element('p');
  row.append(document.createTextNode((key?key.split('-').reverse().join('.'):'Monat unbekannt')+' · '+number.format(hits)));
  const bar=element('progress');bar.max=peak;bar.value=hits;bar.setAttribute('aria-hidden','true');row.append(bar);months.append(row);
 }
 if(!demand.size)months.append(element('p','Keine Anfragen für belegte Zeiträume im Zeitraum.'));
 const sources=card('Herkunft der Seitenaufrufe'),sourceRows=grouped(pages,'source');
 const list=element('ul');
 for(const [name,hits] of [...sourceRows].sort((a,b)=>b[1]-a[1])){
  list.append(element('li',(name||'Unbekannt')+' · '+number.format(hits)+' ('+share.format(hits/counts.get('page'))+')'));
 }
 sources.append(list.children.length?list:element('p','Keine Seitenaufrufe im Zeitraum.'));
 const charts=element('div');charts.className='stats-charts';charts.append(apartmentChart(pages),months,sources);
 const details=element('details');details.append(element('summary','Ereignisse im Detail'));
 for(const [event,label] of Object.entries(metrics)){
  const group=element('details');group.append(element('summary',label+' · '+number.format(counts.get(event)??0)));
  for(const row of data.totals.filter(r=>r.event===event)){
   group.append(element('p',[apartmentStyles.get(row.page)?.name??row.page,row.source,row.stay_month?.split('-').reverse().join('.'),row.hits].filter(Boolean).join(' · ')));
  }
  details.append(group);
 }
 target.replaceChildren(tiles,charts,details);
}
