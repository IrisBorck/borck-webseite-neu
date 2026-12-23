import {validateBank} from './bank.mjs';
import {guestSummary,guestContact} from './confirmation.mjs';

const escape=value=>String(value).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const navy='#1e375a',teal='#146963',aqua='#edf7f6';
export function guestFacts(row){
 if(!/^[1-9]\d{0,18}$/.test(String(row.booking_no)))throw Error('invalid_confirmation');
 const [reference,unit,address,floor,guest,arrival,departure,nights,group,...costs]=guestSummary(row);
 const boundary=costs.findIndex(([title])=>title==='Zahlungsart');
 if(boundary<1||costs[boundary][1]!=='Überweisung')throw Error('invalid_confirmation');
 const details=[guest,address,floor,arrival,departure,nights,group];
 const prices=costs.slice(0,boundary-1);
 const price=row.quote.price;
 const taxes=price.lines.filter(x=>x.key==='visitorTax');
 const sum=entries=>entries.reduce((n,x)=>n+(Number.isSafeInteger(x.cents)?x.cents:NaN),0);
 if(price.currency!=='EUR'||!Number.isSafeInteger(price.totalCents)||taxes.length!==1||
    sum(price.lines)!==price.totalCents||sum(price.payments)!==price.totalCents)throw Error('invalid_confirmation');
 if(taxes[0].cents===0)prices.push(['Kurabgabe','0,00 €']);
 return {reference:reference[1],name:unit[1],details,prices,total:costs[boundary-1],payments:costs.slice(boundary)};
}

// Never use a real payment destination for a sample. Only the private
// confirmation mail and its PDF render the frozen account from the server.
export function transferRows(reference,{sample,bank}){
 const {holder,iban,bic}=sample
  ? {holder:'Kim Muster',iban:'DE•• •••• •••• •••• •••• ••',bic:'Muster'}
  : validateBank(bank);
 return [['Kontoinhaber',holder],['IBAN',sample?iban:iban.match(/.{1,4}/g).join(' ')],
  ...(bic?[['BIC',bic]]:[]),['Verwendungszweck',reference]];
}

export const checkInInfo='Den persönlichen Link für deinen Online-Check-in erhältst du gesondert über Smoobu.';
const checkInHelp='Bitte ergänze dort die Angaben für alle Mitreisenden, damit ich eure Gästekarten vorbereiten kann.';
export const cancelInfo='Bis einschließlich 30 Tage vor Anreise kannst du kostenfrei stornieren. Ab 29 Tagen vor Anreise sowie bei Nichtanreise gelten 90 % des vereinbarten Unterkunftspreises. Kurabgabe und ersparte Zusatzleistungen sind ausgenommen. Es gelten alle Anrechnungen, Nachweisrechte und weiteren Regelungen in Abschnitt 5 der AGB.';
const greeting='Ich freue mich auf deinen Besuch in Büsum!';
const sampleLabel='Private Vorschau · Musterdaten · keine Buchung oder Zahlungsaufforderung';
function table(rows){
 return '<table style="width:100%;border-collapse:collapse;font-size:15px;color:'+navy+'">'+rows.map(([key,value])=>{
  const style='padding:7px 0;vertical-align:top;border-bottom:1px solid #dfeae9;';
  return '<tr><th scope="row" style="'+style+'text-align:left;width:44%;font-weight:400">'+escape(key)+'</th>'+
   '<td style="'+style+'text-align:right;padding-left:9px;font-weight:600;overflow-wrap:anywhere;word-break:break-word">'+escape(value)+'</td></tr>';
 }).join('')+'</table>';
}
const section=title=>'<h2 style="margin:22px 0 6px;font-size:18px;color:'+teal+'">'+title+'</h2>';
const action='display:inline-block;padding:12px 18px;font-size:15px;font-weight:700;color:white;background:'+navy+';border-radius:24px;text-decoration:none;margin:4px 0';
function render(row,{sample=true,mode='link',link,bank,web=false}={}){
 const {reference,name,details,prices,total,payments}=guestFacts(row);
 if(!web)payments.push(...transferRows(reference,{sample,bank}));
 const title=(sample?'Muster · ':'')+'Buchungsbestätigung für '+name+' · '+reference;
 const lead='Moin '+row.first_name+',';
 const intro='vielen Dank für deine Buchung! Ich bestätige dir deinen Aufenthalt im Apartment '+name+'.';
 const checkIn=web?'Die Informationen zum Online-Check-in erhältst du per E-Mail.':mode==='separate'?checkInInfo:sample?'Persönlicher Online-Check-in · Beispiel ohne aktiven Link':checkInHelp;
 const end='Bis bald an der Nordsee!\nIris';
 const text=[sample&&sampleLabel,title,lead,intro,...[...details,...prices,total,...payments].map(pair=>pair.join(' · ')),
  'Die Rechnung erhältst du gesondert.','Online-Check-in',checkIn,link,cancelInfo,guestContact.arrivalDetails,greeting,end,guestContact.provider,guestContact.contact].filter(Boolean).join('\n');
 const html='<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta name="robots" content="noindex,nofollow,noarchive"><title>'+escape(title)+'</title></head>'+
  '<body style="margin:0;background:#f2f7f7;padding:15px 8px;color:'+navy+';font:16px/1.5 Arial,sans-serif">'+
  '<main style="max-width:620px;margin:0 auto;background:white;border-radius:20px;overflow:hidden">'+
  '<header style="background:'+navy+';color:white;padding:24px 6%;border-bottom:5px solid #43b5ae">'+
  '<div style="font-size:13px;font-weight:bold;letter-spacing:1.5px;color:#aae3de">HAUS AQUAMARIN · BÜSUM</div>'+
  '<h1 style="font-size:26px;margin:12px 0 5px;line-height:1.2;overflow-wrap:anywhere">Deine Buchungsbestätigung</h1>'+
  '<div>Apartment '+escape(name)+' &nbsp;·&nbsp; '+escape(reference)+'</div></header>'+
  (sample?'<div style="background:#fff0cd;font-size:14px;padding:12px 6%;font-weight:bold">'+sampleLabel+'</div>':'')+
  '<div style="padding:10px 6% 20px"><p style="overflow-wrap:anywhere"><b>'+escape(lead)+'</b></p><p>'+escape(intro)+'</p>'+
  section('Deine Auszeit')+table(details)+section('Dein Reisepreis')+table(prices)+
  '<table style="width:100%;background:'+aqua+';color:'+navy+';font-weight:bold;font-size:17px;margin:4px 0"><tr><th scope="row" style="text-align:left;padding:10px 6px">'+escape(total[0])+'</th><td style="text-align:right;padding:10px 6px">'+escape(total[1])+'</td></tr></table>'+
  section('Deine Zahlung')+table(payments)+'<p>Die Rechnung erhältst du gesondert.</p>'+
  (web?'<p><a style="'+action+'" download href="'+reference+'.pdf">Bestätigung als PDF</a> &nbsp; <a style="color:'+teal+';display:inline-block;padding:10px 0" download href="'+reference+'-druck.pdf">Druckfassung</a></p>':'')+
  '<!--check-in-->'+section('Online-Check-in')+'<p>'+checkIn+'</p>'+
  (link?'<p><a style="'+action+'" rel="noreferrer" href="'+escape(link)+'">Zum persönlichen Check-in</a></p>':'')+
  section('Gut zu wissen')+'<p>'+cancelInfo+'</p><p>'+guestContact.arrivalDetails+'</p><p>'+greeting+'</p><p>'+end.replace('\n','<br>')+'</p>'+
  (web?'<a style="color:'+teal+'" href="/">Zur Startseite</a>':'')+
  '</div><footer style="background:'+aqua+';font-size:14px;padding:18px 6%;overflow-wrap:anywhere">'+escape(guestContact.provider)+'<br>'+escape(guestContact.contact)+'</footer></main></body></html>';
 return {subject:title,text,html};
}
export function renderGuestPage(row,{sample=true}={}){
 // A guest session must never receive booking credentials from the mail channel.
 return render(row,{sample,web:true}).html;
}
export function renderGuestMail(row,options){return render(row,options);}
