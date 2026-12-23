// Builds isolated static variants only. All provider and delivery data are synthetic.
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {apartmentBooking} from '../../src/data/booking-policy.mjs';
const root=await mkdtemp(resolve('../aq-guest-'));
const all=Object.keys(apartmentBooking).join(',');
const env={PATH:process.env.PATH,HOME:root,ASTRO_TELEMETRY_DISABLED:'1',
 PUBLIC_AVAILABILITY_URL:'https://rates.example.invalid/availability'};
const run=(path,...args)=>execFileSync(process.execPath,[path,...args],{env,stdio:'inherit'});
try{
 const preview=join(root,'preview');
 const form=async (dir,ids,production)=>{
  env.AQUAMARIN_GUEST_APARTMENTS=ids;
  if(production)env.AQUAMARIN_SITE_TARGET='production';
  else delete env.AQUAMARIN_SITE_TARGET;
  run(resolve('node_modules/.bin/astro'),'build','--outDir',dir);
  run('scripts/check-seo.mjs',dir,production?'production':'preview');
 };
 await form(preview,all,false);
 const first=join(root,'first'),old=join(root,'legacy');
 await form(old,'',true);
 await form(first,'saphir,rubin',true);
 const website=join(root,'all');
 await form(website,all,true);
 run('scripts/check-guest-redirects.mjs',website,preview,old,first);
 run('scripts/booking/g2-browser.mjs',website);
}finally{
 await rm(root,{force:true,recursive:true});
}
