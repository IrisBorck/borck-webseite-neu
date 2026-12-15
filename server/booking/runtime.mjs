import {requireSharedBudget} from '../provider-budget.mjs';
import {StageProvider} from './stage-provider.mjs';
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {PostgresStore} from './store.mjs';
import {SimulationProvider,SmoobuProvider} from './provider.mjs';
export const migration=async()=>(await Promise.all(['001','002','003','004','005'].map(v=>readFile(new URL('migrations/'+v+'.sql',import.meta.url),'utf8')))).join('\n');
export async function runtime(env,{migrate=false,readerTransport}={}){
 const mode=env.BOOKING_MODE||'simulation';let db;
 if(env.BOOKING_READ_SOCKET && (mode!=='simulation'||!env.BOOKING_SIMULATION_DIRECTORY||env.SMOOBU_API_SECRET||env.SMOOBU_API_KEY||env.DATABASE_URL||env.BOOKING_ENABLE_LIVE_WRITE))throw Error('Isolated simulation configuration required');
 if(mode==='simulation'){
  // Separate local PostgreSQL/WASM database, never pointed at production.
  const {PGlite}=await import('@electric-sql/pglite');if(env.BOOKING_SIMULATION_DIRECTORY&&!env.BOOKING_SIMULATION_DIRECTORY.startsWith('/'))throw Error('Absolute simulation directory required');
  db=new PGlite(env.BOOKING_SIMULATION_DIRECTORY||undefined);await db.exec(await migration());
  await db.exec(await readFile(new URL('../wishes/schema.sql',import.meta.url),'utf8'));
  await db.exec(await readFile(new URL('../statistics/schema.sql',import.meta.url),'utf8'));
 }else{
  if(!env.DATABASE_URL)throw Error('DATABASE_URL required');
  if(!migrate)requireSharedBudget(env);
  db=new pg.Pool({connectionString:env.DATABASE_URL,max:4,connectionTimeoutMillis:5000,statement_timeout:15000});
  if(migrate)await db.query(await migration());
  const v=await db.query('SELECT version FROM aq_booking_schema');if(!v.rows.some(x=>x.version===5))throw Error('Migration required');
 }
 let provider;
 if(mode==='simulation'){
  const sim=env.BOOKING_READ_SOCKET?new StageProvider(env.BOOKING_READ_SOCKET,readerTransport):new SimulationProvider();
  if(env.BOOKING_SIMULATION_DIRECTORY){
   await db.exec('CREATE TABLE IF NOT EXISTS aq_simulated_provider(id bigint PRIMARY KEY,document jsonb NOT NULL)');
   for(const {id,document} of (await db.query("SELECT id,document FROM aq_simulated_provider p WHERE NOT EXISTS (SELECT FROM aq_bookings b WHERE b.reservation_id=p.id AND b.state='cancelled')")).rows)sim.records.set(Number(id),document);
   sim.calls=Math.max(0,Number((await db.query('SELECT max(id) AS last FROM aq_simulated_provider')).rows[0].last)-900000);
   const create=sim.create.bind(sim);
   sim.create=async b=>{
    const attempt=create(b),id=900000+sim.calls;
    try{return await attempt;}
    finally{
     if(sim.records.has(id))await db.query('INSERT INTO aq_simulated_provider VALUES($1,$2)',[id,sim.records.get(id)]);
    }
   };
  }
  provider=sim;
 }else provider=new SmoobuProvider(env);
 return {store:new PostgresStore(db),provider,close:()=>db.end?db.end():db.close(),db};
}
