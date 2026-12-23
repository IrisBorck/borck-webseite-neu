import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {appendBank,bankKey,loadBank,validateBank} from './bank.mjs';
import {exactKeys,requireThat} from './domain.mjs';

const derive=promisify(scrypt);
const options={N:2**17,r:8,p:1,maxmem:160*1024*1024};
const randomToken=()=>randomBytes(32).toString('base64url');
const digest=text=>createHash('sha256').update(text).digest();
const lifetime=5*60*1000;
const allowed=password=>typeof password==='string'&&password.length>=16&&password.length<=256&&password.trim().length>=16;

// Provision out of band. Only this salted verifier, never the owner's password,
// is installed in the isolated bank service.
export async function makeOwnerVerifier(password){
 requireThat(allowed(password),'invalid_owner_password');
 const salt=randomBytes(16);
 const hash=await derive(password,salt,32,options);
 return salt.toString('base64url')+'.'+hash.toString('base64url');
}
const mask=bank=>bank?'•••• '+bank.iban.slice(-4):null;
function fields(values){
 exactKeys(values,['holder','iban','bic']);
 return validateBank(values);
}

export function bankActions(db,env,now=Date.now){
 bankKey(env);
 const verifier=env.AQUAMARIN_BANK_OWNER_VERIFIER;
 requireThat(typeof verifier==='string'&&/^[\w-]{22}\.[\w-]{43}$/.test(verifier),'bank_owner_required',503);
 const [salt,expected]=verifier.split('.').map(v=>Buffer.from(v,'base64url'));
 const grants=new Map();
 let verifying=false,failures=[];
 async function verify(password){
  failures=failures.filter(t=>t>now()-15*60*1000);
  requireThat(!verifying&&failures.length<5,'owner_busy',429);
  verifying=true;
  try{
   const distinct=![env.BOOKING_PASSWORD,env.BOOKING_DIRECT_PASSWORD,env.BOOKING_ADMIN_PASSWORD,env.AQUAMARIN_BANK_KEY].includes(password);
   if(!allowed(password)||!distinct||!timingSafeEqual(expected,await derive(password,salt,32,options))){
    failures.push(now());
    requireThat(false,'owner_required',403);
   }
   failures=[];
  }finally{verifying=false;}
 }

 return async function act(session,action,data){
  for(const [id,g] of grants)if(g.until<=now())grants.delete(id);
  if(action==='unlock'){
   exactKeys(data,['password']);
   grants.delete(session);
   await verify(data.password);
   let bank;
   try{bank=await loadBank(db,env);}
   catch(error){if(error.code!=='bank_missing')throw error;}
   const token=randomToken();
   grants.set(session,{token:digest(token),version:bank?.version??0,until:now()+lifetime});
   return {token,expiresIn:lifetime,masked:mask(bank)};
  }
  const grant=grants.get(session);
  requireThat(grant&&typeof data?.token==='string'&&timingSafeEqual(grant.token,digest(data.token)),'owner_required',403);
  if(action==='lock'){
   grants.delete(session);
   return {locked:true};
  }
  if(action==='correct'){
   delete grant.review;
   return {editing:true};
  }
  if(action==='review'){
   delete grant.review;
   exactKeys(data,['token','bank']);
   const bank=fields(data.bank),ticket=randomToken();
   grant.review=digest(JSON.stringify([ticket,bank]));
   return {ticket,bank};
  }
  requireThat(action==='save','not_found',404);
  // One attempt per reauthentication, including a rejected or interrupted save.
  grants.delete(session);
  exactKeys(data,['token','bank','ticket','confirmed']);
  const bank=fields(data.bank);
  requireThat(data.confirmed===true&&typeof data.ticket==='string'&&grant.review&&
    timingSafeEqual(grant.review,digest(JSON.stringify([data.ticket,bank]))),'bank_review_required',403);
  const stored=await appendBank(db,env,bank,grant.version);
  return {masked:mask(stored)};
 };
}
