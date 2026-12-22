// Build-only: no catalogue, local paths or remote access in regular builds.
// Provide the short list of guest fields explicitly to the markup, never a raw dataset to the browser.
import {readFileSync, realpathSync} from 'node:fs';
import {join} from 'node:path';
import {validDate} from '../lib/travel-search.mjs';
declare const __LOCAL_GUIDE_SOURCE__:string;
export type XY=[number,number];
export type Place={
  id:string;name:string;area:string;tags:string[];tip:string;lines:string[];
  target?:string;route?:boolean;links:[string,string][];mapXY:XY|null;airKm:number|null;
  gastro?:{categories:string[]};
};
interface Catalogue {
  categories:Record<string,string>;gastroCategories:Record<string,string>;places:Place[];
  mapCredit:string;mapCreditUrl:string;homeXY:XY;
}
type Edition={
  intro:string; practicalIntro:string; listLimit:number; eventLimit:number;
  practical:{label:string;title:string;copy:string;action?:string;target?:string;theme?:string}[];
  suggestion?:{theme:string;apartment:string;copy:string};
};
export function localGuide(){
  if(typeof __LOCAL_GUIDE_SOURCE__==='undefined')return null;
  const read=(name:string)=>{
    const file=join(__LOCAL_GUIDE_SOURCE__,name);
    if(realpathSync(file)!==file)throw Error('Kein Verweis auf eine andere Datei erlaubt.');
    return readFileSync(file);
  };
  const json=(name:string)=>JSON.parse(read(name+'.json').toString('utf8'));
  const catalog:Catalogue=json('places');
  const events=json('events');
  const edition:Edition=json('edition');
  const ids=new Set<string>();
  for(const item of [...catalog.places,...events]){
    if(typeof item.id!=='string'||!/^[a-z0-9][a-z0-9-]*$/.test(item.id)||ids.has(item.id))throw Error('Ungültige oder doppelte Kennung.');
    ids.add(item.id);
  }
  const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  for(const e of events){
    if(!e.title||!e.category||!e.town||!e.description||!validDate(e.firstDate)||
       !validDate(e.lastDate)||e.firstDate>e.lastDate||
       (e.startTime!=null&&!time.test(e.startTime))||
       (e.endTime!=null&&(!e.startTime||!time.test(e.endTime)||
         (e.firstDate===e.lastDate&&e.endTime<=e.startTime)))||
       !guestLink(e.organizerUrl)?.startsWith('https:')||
       (e.statusUrl&&!guestLink(e.statusUrl)?.startsWith('https:')))
      throw Error('Zeitraum oder Veranstalterangaben prüfen.');
  }
  if(![edition.listLimit,edition.eventLimit].every(n=>Number.isSafeInteger(n)&&n>=0))
    throw Error('Anzahl der sichtbaren Treffer prüfen.');
  for(const p of catalog.places){
    if(!p.name||!p.tip||!p.tags.length||p.links.some(([label,href])=>!label||!guestLink(href))||
       p.tags.some(t=>!Object.hasOwn(catalog.categories,t))||
       p.gastro?.categories.some(t=>!Object.hasOwn(catalog.gastroCategories,t))||
       (p.mapXY && (p.mapXY.length!==2||!p.mapXY.every(x=>Number.isFinite(x)&&x>=0&&x<=100)))||
       (p.airKm!=null&&(!Number.isFinite(p.airKm)||p.airKm<0)))throw Error('Ortsangaben unvollständig.');
  }
  for(const card of edition.practical){
    if(card.target&&!catalog.places.some(p=>p.id===card.target))throw Error('Tipp ohne Ziel.');
  }
  return {catalog,events,edition,map:'data:image/png;base64,'+read('map.png').toString('base64')};
}
export function guestLink(raw:string){
  if(typeof raw!=='string')return null;
  if(/^tel:\+\d{8,15}$/.test(raw))return raw;
  if(!URL.canParse(raw))return null;
  const url=new URL(raw);
  if(url.protocol!=='https:'||url.username||url.password||
    /(^|\.)(booking\.com|fewo-direkt\.de|airbnb\.(com|de)|hometogo\.(com|de)|vrbo\.com|tripadvisor\.(com|de)|holidaycheck\.de|yelp\.de|beachnow\.de|gastronovi\.com|buesum\.de)$/.test(url.hostname))return null;
  return url.href;
}
