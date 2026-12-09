import {searchTravelURL} from '../lib/search-party.mjs';

// Only local links back into the apartment search carry its public fields.
export function syncTravelNavigation(travel:ReturnType<typeof import('../lib/search-party.mjs').readSearchTravel>) {
  const brand=document.querySelector<HTMLAnchorElement>('.site-header .brand');
  if(!brand)return;
  const home=new URL(brand.href);
  for(const link of document.querySelectorAll<HTMLAnchorElement>('a[href]')){
    const url=new URL(link.href,location.href);
    if(url.origin!==location.origin || link.getAttribute('href')?.startsWith('#'))continue;
    if(url.pathname===home.pathname || url.pathname.startsWith(home.pathname+'apartments/')){
      link.href=searchTravelURL(url.href,travel,location.origin).href;
    }
  }
}
