import {readFile} from 'node:fs/promises';
import {requireThat} from './domain.mjs';

export const bankPath='/pilot/manage/bankverbindung';
export const isBankPath=path=>path===bankPath||path.startsWith(bankPath+'/');
const files=new Map([
 ['bank.js',['ui/bank.js','text/javascript']],
 ['bank.css',['ui/bank.css','text/css']],
 ['style.css',['ui/style.css','text/css']],
 ['manage.css',['ui/manage.css','text/css']],
 ['manrope.woff2',['../../public/fonts/manrope.woff2','font/woff2']],
 ['source-sans-3.woff2',['../../public/fonts/source-sans-3.woff2','font/woff2']]
]);

export function bankRoutes(act){
 const sessions=new Map();
 return async function handle({req,url,send,readBody,key,issue}){
  const path=url.pathname;
  requireThat(isBankPath(path)&&req.url===path,'invalid_path');
  for(const [id,end] of sessions)if(end<=Date.now())sessions.delete(id);
  if(req.method==='GET'&&path===bankPath){
   if(!sessions.has(key))sessions.set(issue('aq_bank',bankPath,900),Date.now()+900000);
   return send(200,await readFile(new URL('ui/bank.html',import.meta.url)),'text/html; charset=utf-8',{
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
   });
  }
  requireThat(sessions.has(key),'session_required',403);
  const action=path.slice(bankPath.length+1);
  if(req.method==='GET'&&files.has(action)){
   const [file,type]=files.get(action);
   return send(200,await readFile(new URL(file,import.meta.url)),type);
  }
  requireThat(['unlock','review','correct','lock','save'].includes(action),'not_found',404);
  return send(200,await act(key,action,await readBody()));
 };
}
