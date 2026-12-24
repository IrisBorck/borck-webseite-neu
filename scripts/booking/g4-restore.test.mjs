// Local recovery rehearsal only. No configured database, actual accounts, SMTP or provider.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createCipheriv,createDecipheriv} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {guestSimulation,guestDatabaseStatus} from '../../server/booking/guest-runtime.mjs';
import {appendBank,loadBank} from '../../server/booking/bank.mjs';
import {registerGuestMail} from '../../server/booking/guest-mail.mjs';
import {createProviderBudget} from '../../server/provider-budget.mjs';
import {testBank} from './g4-fixtures.mjs';
import {trip,submit} from './fixtures-714.mjs';
import {publicOrigin} from '../../src/data/site.mjs';

test('D.1 · warning limits and longer of two pause instructions, no response content',async()=>{
 const warnings=[],log=console.warn;
 try{
  console.warn=(...v)=>warnings.push(v);
  for(const status of [401,403,429]){
   for(let repeat=0;repeat<2;repeat++){
    const budget=createProviderBudget();
    const seconds=budget.observe(new Response('never log this',{status,headers:{
     'Retry-After':'99','X-RateLimit-Retry-After':String(Math.floor(Date.now()/1000)+20)}}));
    if(status===429)assert.equal(seconds,99);
   }
  }
  assert.deepEqual(warnings,[['provider_auth_check'],['provider_access_check'],['provider_rate_limited']]);
  const remaining=createProviderBudget().observe(new Response(null,{status:429,headers:{
   'Retry-After':'3','X-RateLimit-Retry-After':String(Math.floor(Date.now()/1000)+99)}}));
  assert.ok(remaining>=98&&remaining<=100);
  assert.equal(createProviderBudget().observe(new Response(null,{status:429})),60);
 }finally{console.warn=log;}
});

async function snapshot(db){
 const rows={};
 for(const table of ['aq_bookings','aq_stay_nights','aq_guest_mail','aq_guest_mail_quotes','aq_guest_checks',
   'aq_guest_bank_bindings','aq_bank_revisions','aq_booking_schema','aq_quotes']){
  rows[table]=(await db.query('SELECT to_jsonb(t) AS row FROM '+table+' t ORDER BY to_jsonb(t)::text')).rows;
 }
 return rows;
}

test('G.4 · encrypted offline recovery into a different isolated DB. No dispatch or release',async t=>{
 const env={AQUAMARIN_BANK_KEY:randomBytes(32).toString('base64')};
 const r=await guestSimulation({apartments:['saphir','rubin','opal','topas'],origin:publicOrigin,
  clock:()=>new Date('2026-12-23T12:00Z'),send:async()=>{throw Error('lost receipt');}});
 const {db,provider,service}=r;
 t.after(()=>db.close());
 async function quote(id){
  const token=randomUUID();
  await db.query("INSERT INTO aq_guest_sessions(token_hash,expires_at) VALUES($1,now()+interval '1 hour')",[token]);
  const q=await service.offer(trip(id),token);
  await db.query('UPDATE aq_guest_sessions SET active_guest_quote=$1 WHERE token_hash=$2',[q.id,token]);
  return q;
 }
 const reserved=await quote('topas');
 // Synthetic unsubmitted offer exercises the real version binding without a real booking.
 await db.query(`UPDATE aq_quotes SET document=jsonb_set(document,'{selection,guestMode}','"live"') WHERE id=$1`,[reserved.id]);
 const bind=()=>registerGuestMail(db,reserved.id,{sample:false,mode:'link',bankEnv:env});
 await assert.rejects(bind(),{code:'bank_missing'});
 await appendBank(db,env,testBank());
 await bind();
 await appendBank(db,env,testBank(2),1);
 await assert.rejects(bind(),{code:'invalid_mail_quote'});
 const version=async db=>(await db.query('SELECT bank_version FROM aq_guest_bank_bindings WHERE quote_id=$1',[reserved.id])).rows[0].bank_version;
 assert.equal(await version(db),1);
 for(const id of ['saphir','rubin','opal']){
  const q=await quote(id);
  await registerGuestMail(db,q.id,{sample:true,mode:'link'});
  provider.fault=id==='opal'?'after_create':null;
  const data=submit(q);data.guest.lead.phone='00000000';
  const booking=await service.submit(data);
  assert.equal(booking.state,id==='opal'?'uncertain':'confirmed');
  if(id==='saphir')assert.deepEqual(await r.flush(),['uncertain']);
 }
 const before=await snapshot(db);
 assert.equal(before.aq_bookings.length,3);
 assert.equal(before.aq_stay_nights.length,21);
 assert.deepEqual(before.aq_guest_mail.map(x=>x.row.state).sort(),['queued','uncertain']);
 const folder=await mkdtemp(join(tmpdir(),'aq-restore-'));
 t.after(()=>rm(folder,{recursive:true,force:true}));
 const file=join(folder,'synthetic.gcm'),key=randomBytes(32),nonce=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',key,nonce);
 const dump=Buffer.from(await (await db.dumpDataDir()).arrayBuffer());
 const content=Buffer.concat([cipher.update(dump),cipher.final()]);
 await writeFile(file,Buffer.concat([nonce,cipher.getAuthTag(),content]),{mode:0o600,flag:'wx'});
 function open(data){
  const dec=createDecipheriv('aes-256-gcm',key,data.subarray(0,12),{authTagLength:16});
  dec.setAuthTag(data.subarray(12,28));
  return Buffer.concat([dec.update(data.subarray(28)),dec.final()]);
 }
 const altered=await readFile(file);altered[100]^=1;assert.throws(()=>open(altered));
 const restored=new PGlite({loadDataDir:new Blob([open(await readFile(file))])});
 t.after(()=>restored.close());
 assert.deepEqual(await snapshot(restored),before);
 assert.equal((await loadBank(restored,env,await version(restored))).holder,testBank().holder);
 assert.equal((await loadBank(restored,env)).holder,testBank(2).holder);
 assert.equal(provider.calls,3);
 // Only a synthetic role inside the throwaway copy. The guest service may
 // read an existing account and bind its version, never edit either record.
 assert.equal((await guestDatabaseStatus(restored)).rows.length,0);
 await restored.exec(`CREATE ROLE aq_guest_fixture;
  GRANT SELECT(version) ON aq_booking_schema TO aq_guest_fixture;
  GRANT SELECT ON aq_bank_revisions TO aq_guest_fixture;
  GRANT SELECT, INSERT ON aq_guest_bank_bindings TO aq_guest_fixture;
  SET ROLE aq_guest_fixture;`);
 assert.equal((await guestDatabaseStatus(restored)).rows.length,0);
 await restored.exec('RESET ROLE; GRANT SELECT(booking_id,amount_cents,paid_on) ON aq_receipts TO aq_guest_fixture; SET ROLE aq_guest_fixture');
 assert.equal((await guestDatabaseStatus(restored)).rows.length,1);
 await restored.exec('RESET ROLE; GRANT SELECT(reason) ON aq_receipts TO aq_guest_fixture; SET ROLE aq_guest_fixture');
 assert.equal((await guestDatabaseStatus(restored)).rows.length,0);
 await restored.exec('RESET ROLE; REVOKE SELECT(reason) ON aq_receipts FROM aq_guest_fixture; SET ROLE aq_guest_fixture');
 assert.equal((await guestDatabaseStatus(restored)).rows.length,1);
 await restored.exec('RESET ROLE; GRANT UPDATE(bank_version) ON aq_guest_bank_bindings TO aq_guest_fixture; SET ROLE aq_guest_fixture');
 assert.equal((await guestDatabaseStatus(restored)).rows.length,0);
 await restored.exec('RESET ROLE');
});
