// Optional same-origin endpoint for a future static website. Receives only
// allowlisted values and shares neither cookies nor booking credentials.
import {pageKey,sources} from '../../src/lib/statistics-pages.mjs';
export function collector(stats,origin){
 let window=0,requests=0;
 return async function(req,res){
  function done(status){res.writeHead(status,{'Cache-Control':'no-store'});res.end();}
  if(req.method!=='POST'||req.url!=='/site-count'||req.headers.origin!==origin||
   req.headers['content-type']!=='application/json')return done(403);
  const minute=Math.floor(Date.now()/60000);
  if(minute!==window){window=minute;requests=0;}
  if(++requests>600)return done(429);
  try{
   const chunks=[];let size=0;
   for await(const part of req){size+=part.length;if(size>256)return done(413);chunks.push(part);}
   const data=JSON.parse(Buffer.concat(chunks));
   if(!data||Object.keys(data).length!==2||typeof data.path!=='string'||!pageKey(data.path)||!sources.includes(data.source))return done(400);
   await stats.classifiedPage(data.path,data.source);
   done(204);
  }catch{done(400);}
 };
}
