import { readdirSync } from 'node:fs';
import { apartments } from '../data/home';
import { publicOrigin } from '../data/site.mjs';
// Static public routes only. Never advertise preview, calendar helper, 404 or booking URLs.
export function getStaticPaths() {
  if (process.env.AQUAMARIN_SITE_TARGET !== 'production') return [];
  const routes = readdirSync('src/pages').filter(p=>p.endsWith('.astro')&&p!=='404.astro')
    .map(p=>p==='index.astro'?'/':'/'+p.slice(0,-6)+'/').concat(apartments.map(a=>'/apartments/'+a.id+'/'));
  return [{params:{productionmap:'sitemap'},props:{routes}}];
}
export function GET({props}: {props:{routes:string[]}}) {
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+props.routes.map(p=>'<url><loc>'+publicOrigin+p+'</loc></url>').join('')+'</urlset>', {headers:{'Content-Type':'application/xml'}});
}
