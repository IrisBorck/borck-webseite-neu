import { publicOrigin } from '../data/site.mjs';
export function GET({site}: {site:URL}) {
  // In der Vorschau muss Crawling möglich sein, damit Robots das HTML-noindex sehen.
  const sitemap = site.origin === publicOrigin ? 'Sitemap: '+site.origin+'/sitemap.xml\n' : '';
  return new Response('User-agent: *\nAllow: /\n'+sitemap, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
