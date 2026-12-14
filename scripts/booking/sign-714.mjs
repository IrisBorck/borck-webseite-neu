// Local Mac only. This module has no network, SQL or dispatch dependencies.
import {createPrivateKey,createPublicKey,sign,createHash} from 'node:crypto';
import {openSync,readFileSync,readSync,writeFileSync,lstatSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {blankReview,reviewDocument,reviewBytes,verifyIsolation} from './review-714.mjs';
import {personalOrder} from '../../server/booking/personal-pilot.mjs';
import {directGuest} from '../../server/booking/direct.mjs';
import {requireThat} from '../../server/booking/domain.mjs';

const labels={
 templateAndChannel:'Saphir, Website-Kanal und Vorlage geprüft',
 guestMailboxAndLink:'Eine sofortige Gastbestätigung mit Check-in-Link nur an mein Testpostfach',
 hostMailboxAndEvents:'Mein Vermieterpostfach erhält die Buchungsnachricht und höchstens eine interne Stornomail',
 teamScope:'Bestehendes Teamkonto nur für eine interne Neubuchungsnachricht',
 devicesAndEvents:'Nur mein geprüftes Gerät für Neubuchung und Storno, höchstens einmal je Ereignis',
 noCopiesOrForwarding:'Keine Kopien, Weiterleitungen oder anderen Empfänger',
 noGuestCancellation:'Keine Stornonachricht an den Gast',
 noUpdatesOrOtherMessages:'Keine weiteren Nachrichten oder Updates',
 noDelayedJobs:'Keine unerwünschten zeitversetzten Aufträge',
 noOtherIntegrationsTriggered:'Keine weiteren Integrationen außer der vorgesehenen Kalendersynchronisierung',
 noInvoices:'Keine Rechnung',noPayments:'Keine Zahlung oder Zahlungsaufforderung',
 noCheckInActionOrReporting:'Kein Ausfüllen des Links, keine Meldung oder Gästekarte',
 noChangesKnown:'Keine bekannten Änderungen seit meiner Prüfung'
};
const hash=b=>createHash('sha256').update(b).digest('hex');
const json=x=>JSON.stringify(x,null,2).replace(/[\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'?');
export function localSignature(mode,bundle,privateKey,ask){
 const {plan,quote,input,policy,notes,prior,confirmedReservationId,confirmedAt,creationEvidence}=bundle;
 const guest=directGuest(input.guest,quote.selection,new Date());
 requireThat(input.accepted===true&&input.quoteId===quote.id&&typeof notes==='string'&&notes.trim()&&
  privateKey.asymmetricKeyType==='ed25519','invalid_package');
 const context={...policy,plan,quote,guest,confirmedReservationId,confirmedAt,creationEvidence};
 const cancellation=mode==='storno-pruefung';
 const phase=cancellation?'before-cancellation':'before-create';
 const berlin=t=>new Date(t).toLocaleString('de-DE',{timeZone:'Europe/Berlin'});
 const eur=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 const display=[
  'Saphir · '+plan.arrival+' bis '+plan.departure+' · '+plan.adults+' Erwachsene',
  'Kennung '+plan.marker,
  ...(cancellation?['Rückabwicklung prüfen · Reservierung '+confirmedReservationId]:
    ['Zeitfenster Berlin · '+berlin(plan.start)+' bis '+berlin(plan.end)]),
  ...quote.price.lines.map(l=>l.label+' · '+eur(l.cents)),
  'Gesamt '+eur(quote.price.totalCents),
  ...quote.price.payments.map(x=>eur(x.cents)+' bis '+x.due),
  'Gast '+policy.testMailbox,'Vermieterin '+policy.hostMailbox,'Team '+policy.teamMailbox,
  'Portale '+policy.portals.join(', '),'Prüfnotiz '+notes,
  'Vollständige Daten zum Abgleich',json({phase,plan,quote,guest,policy,confirmedReservationId,confirmedAt,creationEvidence})
 ].map((line,i,lines)=>i===lines.length-1?line:json(line).slice(1,-1)).join('\n');
 const signature=b=>sign(null,b,privateKey).toString('base64');
 if(mode==='einmalauftrag'){
  const checkReview=()=>verifyIsolation({context,record:prior.record,notes:Buffer.from(notes),
   pinnedKey:createPublicKey(privateKey),signature:prior.reviewSignature,phase,expectedEvidence:prior.evidence});
  checkReview();
  requireThat(ask(display+'\nEchte einmalige Anlage gesondert freigegeben? Nur dann ANLAGE plus Leerzeichen und Testkennung eingeben: ')===
   'ANLAGE '+plan.marker,'not_authorized');
  checkReview();
  const approval=personalOrder(context,prior.record,input.key);
  return {approval,signature:signature(Buffer.from(JSON.stringify(approval)))};
 }
 requireThat(cancellation||mode==='pruefung','invalid_mode');
 const answers=blankReview(),fields=Object.keys(answers);
 const list=fields.map((key,i)=>(i+1)+'. '+labels[key]).join('\n');
 const answer=ask(display+'\nPersönliche Kontrolle, keine Buchung oder Stornierung.\n'+list+
  '\nNur die persönlich bestätigten Nummern mit Leerzeichen eingeben. Bei Unklarheit abbrechen: ');
 const selected=new Set(answer.trim().split(/\s+/));
 requireThat(selected.size===fields.length&&fields.every((k,i)=>selected.has(String(i+1))),'incomplete');
 fields.forEach((key,i)=>{answers[key]=selected.has(String(i+1));});
 const reviewedAt=Date.now();
 const record={phase,answers,reviewedAt,notesDigest:hash(notes),
  expiresAt:cancellation?reviewedAt+600000:Math.min(plan.end,Date.parse(quote.expiresAt),reviewedAt+600000),
  ...(cancellation?{reservationId:confirmedReservationId}:{})};
 const encoded=reviewBytes(reviewDocument(context,record));
 return {record,reviewSignature:signature(encoded),evidence:hash(encoded)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 let pass;
 try{
  process.umask(0o077);
  const dir=join(homedir(),'.aquamarin-714');
  const read=name=>{
   requireThat(/^[a-zA-Z0-9._-]+$/.test(name),'invalid_name');
   const path=join(dir,name),stat=lstatSync(path);
   requireThat(stat.isFile()&&stat.uid===process.getuid()&&!(stat.mode&0o077),'unsafe_file');
   return readFileSync(path);
  };
  const [mode,source,target,statement]=process.argv.slice(2);
  requireThat(!process.stdin.isTTY&&/^[a-zA-Z0-9_-]+\.json$/.test(target)&&
   /^[a-zA-Z0-9_-]+\.json$/.test(source),'invalid_input');
  const pem=read('privat.pem');
  requireThat(pem.toString().startsWith('-----BEGIN ENCRYPTED PRIVATE KEY-----'),'encrypted_key_required');
  pass=readFileSync(0);
  const key=createPrivateKey({key:pem,passphrase:pass});
  pass.fill(0);
  requireThat(createPublicKey(key).equals(createPublicKey(read('public.pem'))),'key_mismatch');
  const tty=openSync('/dev/tty','r+');
  const bundle=JSON.parse(read(source));
  if(mode==='einmalauftrag'){
   requireThat(typeof statement==='string'&&/^[a-zA-Z0-9_-]+\.json$/.test(statement),'missing_statement');
   bundle.prior=JSON.parse(read(statement));
  }
  const result=localSignature(mode,bundle,key,prompt=>{
   writeFileSync(tty,prompt);
   const answer=Buffer.alloc(256),n=readSync(tty,answer,0,answer.length,null);
   requireThat(n>0&&answer[n-1]===10,'incomplete');
   return answer.toString('utf8',0,n).trim();
  });
  writeFileSync(join(dir,target),JSON.stringify(result),{flag:'wx',mode:0o600});
  console.log('Lokal signiert. Keine Übertragung.');
 }catch{console.error('Abbruch. Eingaben, Zeitfenster und lokale Dateien prüfen.');process.exitCode=1;}
 finally{pass?.fill(0);}
}
