import pg from 'pg';
import {pathToFileURL} from 'node:url';
import {bankActions} from './bank-admin.mjs';
import {createBookingServer} from './http.mjs';
import {requireThat} from './domain.mjs';

// This listener can serve only the private bank subtree. No provider, SMTP,
// pilot database or guest-session configuration belongs to this process.
export function bankConfig(env){
 const origin=env.BOOKING_ORIGIN;
 const port=Number(env.AQUAMARIN_BANK_PORT);
 requireThat(origin&&origin.startsWith('https://')&&new URL(origin).origin===origin&&
   Number.isInteger(port)&&port>=1024&&port<65536&&env.AQUAMARIN_BANK_DATABASE_URL&&
   env.BOOKING_ADMIN_USER&&env.BOOKING_ADMIN_PASSWORD?.length>=24&&
   !env.DATABASE_URL&&!env.BOOKING_SIMULATION_DIRECTORY&&!env.BOOKING_PASSWORD&&!env.BOOKING_DIRECT_PASSWORD&&
   !env.SMOOBU_API_SECRET&&!env.SMOOBU_API_KEY&&!env.BOOKING_ENABLE_LIVE_WRITE&&!env.AQUAMARIN_MAIL_PASSWORD,'bank_configuration_required',503);
 return {origin,port};
}
export async function bankDatabaseStatus(db){
 const {rows}=await db.query(`SELECT current_database() AS name,
  has_table_privilege('aq_bank_revisions','SELECT')
  AND has_table_privilege('aq_bank_revisions','INSERT')
  AND NOT has_table_privilege('aq_bank_revisions','UPDATE,DELETE,TRUNCATE,TRIGGER')
  AND NOT has_any_column_privilege('aq_bank_revisions','UPDATE')
  AND NOT has_table_privilege('aq_booking_schema','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
  AND NOT EXISTS (
   SELECT 1 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind IN ('r','p','v','m') AND left(c.relname,3)='aq_'
      AND c.relname NOT IN ('aq_bank_revisions','aq_booking_schema')
      AND (has_table_privilege(c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')
        OR has_any_column_privilege(c.oid,'SELECT,INSERT,UPDATE'))
  ) AS allowed FROM aq_booking_schema WHERE version=7`);
 return rows[0];
}
export async function startBank(env){
 const config=bankConfig(env);
 const db=new pg.Pool({connectionString:env.AQUAMARIN_BANK_DATABASE_URL,max:2,connectionTimeoutMillis:5000,statement_timeout:5000});
 try{
  const bank=bankActions(db,env);
  const status=await bankDatabaseStatus(db);
  requireThat(status?.name==='aquamarin_guest'&&status.allowed,'bank_database_required',503);
  const server=await createBookingServer({service:{env,bank},config});
  server.once('close',()=>void db.end());
  server.listen(config.port,'127.0.0.1');
  return server;
 }catch(error){await db.end();throw error;}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const server=await startBank(process.env);
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close());
 }catch{console.error('Bankverwaltung konnte nicht gestartet werden.');process.exitCode=1;}
}
