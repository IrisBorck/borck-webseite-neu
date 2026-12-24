// Local migration model only. Nothing here installs redirects or handles requests.
// Keep the browser's fragment (e.g. an old legal link) out of Location.
import {publicOrigin} from '../data/site.mjs';
import {searchApartments} from '../data/apartment-search.mjs';

const hosts=new Set([new URL(publicOrigin).host,new URL(publicOrigin).host.replace(/^www\./,'')]);
const targets=new Map([
  ['/','/'],['/apartments','/apartments/'],['/ueber-mich','/'],
  ...searchApartments.map(({id})=>['/'+id,'/apartments/'+id+'/']),
]);
// Resolve known public paths in a single hop, also on the old bare host.
// Never canonicalise arbitrary URLs or carry query data into Location.
const current=new Set([...targets.values(),'/kontakt/','/agb/','/datenschutz/',
  '/impressum/','/langzeitaufenthalte/','/reisefuehrer/']);

export function legacyRedirect(url) {
  const {origin,protocol,host,pathname}=new URL(url);
  if (!['http:','https:'].includes(protocol)||!hosts.has(host)) return null;
  const short=pathname.replace(/\/$/,'');
  const path=targets.get(pathname)??targets.get(short)??short+'/';
  if (!current.has(path) || (origin===publicOrigin && pathname===path)) return null;
  return {status:301,location:publicOrigin+path};
}
