import {partyKeys,readParty,searchTravelURL} from '../lib/search-party.mjs';

type Trip=ReturnType<typeof import('../lib/search-party.mjs').readSearchTravel>;
type Party=ReturnType<typeof readParty>;

// A group alone may populate the search fields. It never constitutes an offer
// request, never invents age bands and cannot override a malformed full trip.
export function readPartyOnly(params:URLSearchParams){
  if(['arrival','departure','guests','children15'].some(k=>params.has(k)))return null;
  return readParty(params);
}

export function navigationURL(href:string,travel:Trip,party?:Party){
  const url=searchTravelURL(href,travel,location.origin);
  if(!travel && party && url.origin===location.origin){
    for(const key of partyKeys)url.searchParams.set(key,String(party[key]));
  }
  return url;
}

// Only local links back into the apartment search carry its public fields.
export function syncTravelNavigation(travel:Trip,party?:Party) {
  const brand=document.querySelector<HTMLAnchorElement>('.site-header .brand');
  if(!brand)return;
  const home=new URL(brand.href);
  const own=location.pathname.slice(home.pathname.length).match(/^apartments\/([a-z]+)\/$/);
  const local=new URL(location.href);
  const source=own?.[1] || (local.pathname===home.pathname+'reisefuehrer/' && local.searchParams.get('von'));
  // Keep the guide's return state in the browser fragment. No storage, prices or personal form data.
  const trip=navigationURL(home.pathname,travel,party).search;

  for(const link of document.querySelectorAll<HTMLAnchorElement>('a[href]')){
    if(link.hasAttribute('data-origin-return'))continue;
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin || link.getAttribute('href')?.startsWith('#'))continue;
    if(url.pathname===home.pathname+'reisefuehrer/'){
      if(source && /^[a-z]+$/.test(source))url.searchParams.set('von',source);
      const target=url.hash.slice(1).split('?')[0];
      url.hash=(target || (trip?'inhalt':''))+trip;
      link.href=url.href;
    } else if(url.pathname===home.pathname || url.pathname.startsWith(home.pathname+'apartments/')){
      link.href=navigationURL(url.href,travel,party).href;
    }
  }
}
