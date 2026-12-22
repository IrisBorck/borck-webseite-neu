import {readFile} from 'node:fs/promises';
import {guestApartments} from '../../src/lib/guest-apartments.mjs';
import {publicOrigin} from '../../src/data/site.mjs';
import {validDate} from '../../src/lib/travel-search.mjs';
import {termsVersion} from './direct.mjs';
import {requireThat,positiveId} from './domain.mjs';
import {GuestService,GuestSimulationProvider} from './guest-service.mjs';
import {GuestStore,createGuestServer} from './guest-http.mjs';
import {smtpSender,processMail} from './guest-delivery.mjs';
import {migration,runtime} from './runtime.mjs';
import {websiteChannelId} from './config.mjs';

export const guestMigration=async()=>await migration()+'\n'+await readFile(new URL('migrations/006.sql',import.meta.url),'utf8');

export function cutover(env){
 const ids=guestApartments(env.AQUAMARIN_GUEST_APARTMENTS);
 if(!ids.length)return Object.freeze({});
 const releases=JSON.parse(env.AQUAMARIN_GUEST_RELEASES||'{}');
 requireThat(env.BOOKING_MODE==='live'&&env.BOOKING_ORIGIN===publicOrigin&&
   env.BOOKING_ENABLE_LIVE_WRITE==='AQUAMARIN-DIRECT'&&
   env.BOOKING_APPROVED_TERMS===termsVersion&&!termsVersion.startsWith('vorschau-')&&
   env.AQUAMARIN_MAIL_RELEASE==='confirmed'&&env.AQUAMARIN_OPERATIONS==='D1-F-F1-G4'&&
   positiveId(env.SMOOBU_CUSTOMER_ID)&&env.SMOOBU_API_KEY&&env.SMOOBU_API_SECRET&&
   ['major','minor'].includes(env.SMOOBU_PRICE_UNIT)&&!env.BOOKING_READ_SOCKET&&
   !env.BOOKING_SIMULATION_DIRECTORY&&validDate(env.AQUAMARIN_TARIFF_THROUGH),'release_required',503);
 return Object.freeze(Object.fromEntries(ids.map(id=>{
  const r=releases[id];
  requireThat(r&&positiveId(r.template)&&r.channel===websiteChannelId(env)&&r.formVerified===true&&
   r.websiteMailOff===true&&r.legacyRouteChecked===true&&r.mailProven===true&&r.checkInProven===true&&
   ['link','separate'].includes(r.mode),'cutover_incomplete',503);
  return [id,r.mode];
 })));
}

// Tests run with an ephemeral, separately migrated PGlite database only.
export async function guestSimulation({apartments=[],origin,clock,provider=new GuestSimulationProvider(),send=async()=>({accepted:true})}){
 requireThat(provider instanceof GuestSimulationProvider&&provider.mode==='simulation','simulation_required',403);
 const {PGlite}=await import('@electric-sql/pglite');
 const db=new PGlite();
 await db.exec(await guestMigration());
 const policies=Object.fromEntries(apartments.map(id=>[id,'link']));
 const store=new GuestStore(db);
 const service=new GuestService({store,provider,clock,apartments});
 const server=createGuestServer({service,origin,policies});
 return {service,server,db,store,provider,policies,flush:()=>processMail({store,provider,policies,send})};
}

// Three spaced, read-only provider checks after a missing acknowledgement
// or delayed calendar update. Never create from a background worker.
export async function recoverGuests({store,service,policies}){
 const jobs=await store.db.query(`WITH candidate AS (
    SELECT m.quote_id,b.id FROM aq_bookings b
    JOIN aq_guest_mail_quotes m ON m.quote_id=b.quote_id JOIN aq_quotes q ON q.id=b.quote_id
    WHERE b.state IN ('submitting','uncertain') AND b.create_attempts=1 AND b.pilot_marker IS NULL
      AND m.sample=$1 AND m.recovery_reads<3
      AND ($2::jsonb->>(q.document->'selection'->>'apartment'))=m.mode
      AND b.updated_at<now()-interval '30 seconds'
      AND (m.last_read IS NULL OR m.last_read<now()-interval '30 seconds')
      AND b.created_at>now()-interval '5 minutes'
      AND NOT EXISTS(SELECT 1 FROM aq_guest_checks c WHERE c.booking_id=b.id)
    ORDER BY b.created_at LIMIT 1 FOR UPDATE OF m SKIP LOCKED
   ) UPDATE aq_guest_mail_quotes m SET last_read=now(),recovery_reads=recovery_reads+1
     FROM candidate c WHERE c.quote_id=m.quote_id RETURNING c.id`,
   [service.provider.mode==='simulation',JSON.stringify(policies)]);
 if(!jobs.rows.length)return 'idle';
 return (await service.reconcile(jobs.rows[0].id)).state;
}

export async function startGuest(env){
 const policies=cutover(env);
 const apartments=Object.keys(policies);
 if(!apartments.length)throw Error('guest_disabled');
 const send=smtpSender(env);
 const port=Number(env.AQUAMARIN_GUEST_PORT);
 requireThat(Number.isInteger(port)&&port>=1024&&port<65536,'invalid_port',503);
 const {db,provider,close}=await runtime(env);
 try{
  const verified=await db.query('SELECT current_database() AS name FROM aq_booking_schema WHERE version=6');
  requireThat(verified.rows[0]?.name==='aquamarin_guest','guest_schema_required',503);
  const store=new GuestStore(db);
  const service=new GuestService({store,provider,apartments,env});
  const server=createGuestServer({service,origin:publicOrigin,policies});
  let busy=false,reading=false;
  const recovery=setInterval(async()=>{
   if(reading)return;
   reading=true;
   try{
    const state=await recoverGuests({store,service,policies});
    if(!['idle','confirmed'].includes(state))console.warn('Gastbuchung prüfen.');
   }catch{console.error('Nachprüfung der Gastbuchung offen.');}
   finally{reading=false;}
  },5000);
  recovery.unref();
  const interval=setInterval(async()=>{
   if(busy)return;
   busy=true;
   try{
    const states=await processMail({store,provider,policies,send,approved:true});
    if(states.some(s=>s!=='accepted'))console.warn('Gastpost prüfen.');
   }catch{console.error('Gastpost vorübergehend ungeklärt.');}
   finally{busy=false;}
  },5000);
  interval.unref();
  server.once('close',()=>{clearInterval(recovery);clearInterval(interval);void close();});
  server.listen(port,'127.0.0.1');
  return server;
 }catch(error){await close();throw error;}
}
