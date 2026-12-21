// Server administration only. Provider operations here never create or cancel.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {verifyCancellation} from '../../server/booking/cancellation.mjs';
import {BookingService} from '../../server/booking/service.mjs';
import {runtime} from '../../server/booking/runtime.mjs';
import {BookingError,positiveId,requireThat} from '../../server/booking/domain.mjs';

async function readHint(){
 // Keep reservation numbers out of argv, terminal echo, shell history and output.
 let text='';
 if(process.stdin.isTTY){
  const silent=new Writable({write(_chunk,_encoding,done){done();}});
  const line=createInterface({input:process.stdin,output:silent,terminal:true,historySize:0});
  process.stderr.write('Reservierungsnummer verdeckt eingeben und Enter drücken. Leer bricht ab. ');
  const cancel=new AbortController();
  line.on('SIGINT',()=>cancel.abort());
  line.on('close',()=>cancel.abort());
  try{text=await line.question('',{signal:cancel.signal});}
  catch{throw new BookingError('invalid_reservation');}
  finally{line.close();process.stderr.write('\n');}
 }else{
  process.stdin.setEncoding('utf8');
  for await(const chunk of process.stdin){
   text+=chunk;
   requireThat(text.length<=18,'invalid_reservation');
  }
  text=text.replace(/\r?\n$/,'');
 }
 requireThat(positiveId(text),'invalid_reservation');
 return Number(text);
}

async function main([action,id,option,...extra],env){
 requireThat(['verify-cancellation','migrate','preflight','recheck-review'].includes(action),'unknown_admin_action');
 requireThat(env.BOOKING_MODE==='live','live_mode_required');
 requireThat(!env.BOOKING_ENABLE_LIVE_WRITE,'disable_writes_before_preflight');
 let hint;
 if(action==='recheck-review'){
  requireThat(id&&extra.length===0&&(option===undefined||option==='--mit-nummer'),'invalid_review_arguments');
  if(option)hint=await readHint();
 }
 const r=await runtime(env,{migrate:action==='migrate'});
 try{
  if(action==='verify-cancellation'){
   requireThat(positiveId(option),'invalid_id');
   const state=await verifyCancellation({...r,env},id,Number(option));
   console.log(JSON.stringify({state,writeEnabled:false}));
   if(state!=='cancelled')process.exitCode=2;
  }else if(action==='preflight'){
   const a=await r.provider.availability();requireThat(a.status==='available'&&a.currency==='EUR'&&Number.isSafeInteger(a.baseCents),'not_available',409);
   await r.store.savePreflight(a.baseCents,new Date());
   console.log(JSON.stringify({scope:'Saphir 09.–14.11.2026 / 2 Erwachsene',baseCents:a.baseCents,currency:'EUR',validForMinutes:10,writeEnabled:false}));
  }else if(action==='recheck-review'){
   const {state,attempts,reason,checkReason}=await new BookingService({...r,env}).recheckReview(id,hint);
   const diagnostic=checkReason??reason;
   const outcome=state==='confirmed'?null:reviewReasons.has(diagnostic)?diagnostic:'review_pending';
   console.log(JSON.stringify({state,attempts,reason:outcome,writeEnabled:false}));
   if(state!=='confirmed')process.exitCode=2;
  }else console.log('Booking schema installed. No external API called.');
 }finally{await r.close();}
}

const reviewReasons=new Set(['no_match_yet','verification_unavailable','calendar_not_verified',
 'multiple_reservations','reservation_mismatch','reservation_id_conflict','night_lock_mismatch']);
const safeErrors=new Set(['unknown_admin_action','live_mode_required','disable_writes_before_preflight',
 'disable_writes_before_review','invalid_review_arguments','invalid_id','invalid_reservation',
 'booking_not_found','booking_changed','review_not_eligible','reservation_already_linked',
 'wrong_reservation','not_confirmed','not_available','night_lock_mismatch']);
try{await main(process.argv.slice(2),process.env);}
catch(error){
 const code=error instanceof BookingError&&safeErrors.has(error.code)?error.code:'admin_check_failed';
 console.error(JSON.stringify({error:code}));
 process.exitCode=1;
}
