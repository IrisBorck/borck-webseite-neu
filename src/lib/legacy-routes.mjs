// Local migration model only. Nothing here installs redirects or handles requests.
// Keep the browser's fragment (e.g. an old legal link) out of Location.
import {publicOrigin} from '../data/site.mjs';
import {searchApartments} from '../data/apartment-search.mjs';

const bareOrigin=publicOrigin.replace('://www.', '://');
const targets=new Map([
  ['/','/'],['/apartments','/apartments/'],['/ueber-mich','/'],
  ...searchApartments.map(({id})=>['/'+id,'/apartments/'+id+'/']),
]);

export function legacyRedirect(url) {
  const {origin,pathname}=new URL(url);
  if (origin!==publicOrigin && origin!==bareOrigin) return null;
  const path=targets.get(pathname);
  if (!path || (origin===publicOrigin && pathname===path)) return null;
  return {status:301,location:publicOrigin+path};
}
