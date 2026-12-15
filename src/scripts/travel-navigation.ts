import {searchTravelURL} from '../lib/search-party.mjs';

// Only local links back into the apartment search carry its public fields.
export function syncTravelNavigation(travel:ReturnType<typeof import('../lib/search-party.mjs').readSearchTravel>) {
  const brand=document.querySelector<HTMLAnchorElement>('.site-header .brand');
  if(!brand)return;
  const home=new URL(brand.href);
  const own=location.pathname.slice(home.pathname.length).match(/^apartments\/([a-z]+)\/$/);
  const local=new URL(location.href);
  const source=own?.[1] || (local.pathname===home.pathname+'reisefuehrer/' && local.searchParams.get('von'));
  // Keep the guide's return state in the browser fragment. No storage, prices or personal form data.
  const trip=travel ? searchTravelURL(home.pathname,travel,location.origin).search : '';

  for(const link of document.querySelectorAll<HTMLAnchorElement>('a[href]')){
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin || link.getAttribute('href')?.startsWith('#'))continue;
    if(url.pathname===home.pathname+'reisefuehrer/'){
      if(source && /^[a-z]+$/.test(source))url.searchParams.set('von',source);
      const target=url.hash.slice(1).split('?')[0];
      url.hash=(target || (trip?'inhalt':''))+trip;
      link.href=url.href;
    } else if(url.pathname===home.pathname || url.pathname.startsWith(home.pathname+'apartments/')){
      link.href=searchTravelURL(url.href,travel,location.origin).href;
    }
  }
}
