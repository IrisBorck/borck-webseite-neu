import {searchApartments} from '../data/apartment-search.mjs';
const apartments=new Set(searchApartments.map(a=>a.id));
const sections=new Set(['apartments','reisefuehrer','langzeitaufenthalte','kontakt','impressum','agb','datenschutz']);
export function pageKey(path){
 if(typeof path!=='string'||!path.startsWith('/'))return null;
 const parts=path.replace(/\/$/,'').split('/');
 if(path==='/')return 'start';
 if(parts.length===2&&sections.has(parts[1]))return parts[1];
 if(parts.length===3&&parts[1]==='apartments'&&apartments.has(parts[2]))return parts[2];
 return null;
}
export function sourceGroup(referrer,origin){
 if(!referrer)return 'direkt/unbekannt';
 try{
  const url=new URL(referrer);
  if(!['https:','http:'].includes(url.protocol))return 'direkt/unbekannt';
  if(url.origin===origin)return 'intern';
  const host=url.hostname.replace(/^www\./,'');
  if(['google.de','google.com','bing.com','duckduckgo.com','ecosia.org'].includes(host))return 'Suchmaschine';
  if(['facebook.com','instagram.com','m.facebook.com','l.facebook.com'].includes(host))return 'Social Media';
  return 'andere Website';
 }catch{return 'direkt/unbekannt';}
}
export const sources=['direkt/unbekannt','intern','Suchmaschine','Social Media','andere Website'];
