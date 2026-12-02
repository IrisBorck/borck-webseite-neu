// Run on Iris' Mac. Only the script travels over SSH. The code is entered on the VPS.
import {spawnSync} from 'node:child_process';
const remote=async()=>{
 const {readFileSync}=await import('node:fs');
 const {execFileSync}=await import('node:child_process');
 const {parseEnv}=await import('node:util');
 const {randomUUID}=await import('node:crypto');
 const {SmoobuProvider}=await import('/opt/aquamarin-pilot/server/booking/provider.mjs');
 const env=parseEnv(execFileSync('sudo',['-n','cat','/etc/aquamarin-api/availability.env'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}));
 const code=readFileSync(0,'utf8').trim();
 if(!code||!env.SMOOBU_API_KEY||!env.SMOOBU_API_SECRET||!Number(env.SMOOBU_CUSTOMER_ID))throw Error();
 const provider=new SmoobuProvider(env),invalid='PROBE'+randomUUID().replaceAll('-','');
 const cases=[['2026-12-04','2026-12-12',2],['2026-12-04','2026-12-12',4],['2026-12-07','2026-12-09',2],['2026-12-18','2026-12-23',2],['2026-12-21','2026-12-26',2]];
 const id=133655;
 for(const [arrivalDate,departureDate,guests] of cases){
  for(const [label,c] of [['ohne',null],['bekannt',code],['Negativkontrolle',invalid],['Kontrollpreis',null]]){
   const raw=await provider.call('POST','/booking/checkApartmentAvailability',{apartments:[id],arrivalDate,departureDate,guests,customerId:Number(env.SMOOBU_CUSTOMER_ID),...(c?{discountCode:c}:{})});
   const price=raw.prices?.[id],available=raw.availableApartments?.includes(id)&&!raw.errorMessages?.[id];
   const currency=['EUR','€'].includes(price?.currency)?'EUR':'offen';
   if(!available||!Number.isFinite(price?.price)||currency==='offen'){console.log(arrivalDate,departureDate,guests,label,'kein auswertbares EUR-Angebot');break;}
   const coupons=Array.isArray(price.priceElements)?price.priceElements.filter(p=>p?.type==='coupon').map(p=>Number.isFinite(p.amount)?p.amount:'unbekannt'):[];
   console.log(arrivalDate,departureDate,guests,label,price.price,currency,'Coupon-Beträge',JSON.stringify(coupons),'explizite Annahme',typeof price.discountCodeAccepted==='boolean'?price.discountCodeAccepted:'offen');
  }
 }
};
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const js='('+remote.toString()+')().catch(()=>{console.error("Prüfung gestoppt. Zugang oder Antwort nicht auswertbar.");process.exitCode=1;})';
const command="set +x; sudo -v && read -rsp 'Aktionscode (verdeckt): ' aq_code && echo && printf %s \"$aq_code\" | node --input-type=module -e "+quote(js);
const run=spawnSync('ssh',['-t','-o','NumberOfPasswordPrompts=1','irisadmin@217.160.119.163','bash -c '+quote(command)],{stdio:'inherit'});
process.exitCode=run.status??1;
