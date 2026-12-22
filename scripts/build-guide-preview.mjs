// One local build into a fresh, private folder. No repository-relative input, deployment or server.
import { build } from 'astro';
import { realpathSync, mkdtempSync } from 'node:fs';
import { resolve, sep } from 'node:path';
const root=realpathSync('.');
const inside=path=>path===root || path.startsWith(root+sep);
if(process.env.CI || process.env.AQUAMARIN_SITE_TARGET==='production' || process.argv.length!==3)
  throw Error('Nur lokal mit genau einem externen Ordner für die Gästeauswahl ausführen.');
const source=realpathSync(process.argv[2]);
const temp=source;
if(inside(source))throw Error('Eingaben und Ausgabe müssen außerhalb des Projekts liegen.');
const outDir=mkdtempSync(resolve(temp,'aquamarin-guide-'));
await build({outDir, vite:{define:{__LOCAL_GUIDE_SOURCE__:JSON.stringify(source)}}});
console.log(outDir);
