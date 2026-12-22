import {bookingLineLabel} from '../../src/lib/booking-line-label.mjs';
import fontkit from '@pdf-lib/fontkit';
import {house} from '../../src/data/house.mjs';
import {readFile} from 'node:fs/promises';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import photos from '../../src/data/saphir-images.json' with {type:'json'};
import {previewOrigin,previewBase} from '../../src/data/site.mjs';
import {protectedApartment,bookingApartment,euro} from '../../src/data/booking-policy.mjs';

const photoSets={saphir:photos[0]};
function apartment(b){
 const s=b.quote.selection;
 return bookingApartment(s.apartment,s.providerId);
}
function photoFor(b){
 const set=apartment(b).photoSet;
 if(!set)return null;
 const photo=photoSets[set];
 return {path:'/images/'+set+'/'+encodeURIComponent(photo.file),alt:photo.alt};
}
const heading='Anker gesetzt – deine Auszeit ist gebucht!';
const welcome='Deine Buchung ist sicher im Hafen angekommen.';
const intro='Ab jetzt darfst du schon mal von salziger Meeresluft, Sand zwischen den Zehen und einer ordentlichen Portion Nordsee träumen.';
const goodbye='Die Nordsee wartet auf dich. Und ich auch!';
const paymentIntro='Damit wir alles in trockene Tücher bringen, findest du hier deine vereinbarten Zahlungsinformationen.';
const arrivalInfo='Dein Apartment ist am Anreisetag ab 15 Uhr bezugsfertig und steht dir am Abreisetag bis 10 Uhr zur Verfügung.';
const arrivalDetails='Alle wichtigen Informationen zur Anreise, zum Parkplatz und zur Schlüsselübergabe erhältst du rechtzeitig vor deinem Aufenthalt.';
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const provider='Iris Borck-Martin · Haus Aquamarin · Rehdamm 2 · 25746 Heide';
const contact=house.phoneDisplay+' · '+house.email;
const day=iso=>iso.split('-').reverse().join('.');
function summary(b){
 const {price,selection:s}=b.quote;
 const nights=(Date.parse(s.departure)-Date.parse(s.arrival))/86400000;
 return [
  ['Buchungsnummer','B-'+b.booking_no],['Apartment',apartment(b).name],['Urlaubsanschrift',house.name+' · '+house.addressLine],['Lage',apartment(b).floor],['Gast',[b.first_name,b.last_name].filter(Boolean).join(' ')],
  ['Anreise',day(s.arrival)+' · ab 15 Uhr'],['Abreise',day(s.departure)+' · bis 10 Uhr'],
  ['Übernachtungen',String(nights)],['Reisegruppe',[s.adults16+' '+(s.adults16===1?'Erwachsener':'Erwachsene'),s.children3to15 && s.children3to15+' '+(s.children3to15===1?'Kind':'Kinder'),s.infants2 && s.infants2+' '+(s.infants2===1?'Kleinkind':'Kleinkinder')].filter(Boolean).join(' · ')],
  ...price.lines.filter(l=>l.cents!==0).map(l=>[bookingLineLabel(l),euro(l.cents)]),
  ['Gesamtpreis',euro(price.totalCents)],
  ['Zahlungsart',b.payment==='transfer'?'Überweisung':'Nicht hinterlegt'],
  ...price.payments.map(p=>[({full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'})[p.kind]+' bis '+day(p.due),euro(p.cents)])
 ];
}
// Use the header rendered by ApartmentHeader, including its responsive navigation.
async function page(title,body){
 const layout=await readFile(new URL('../../dist/agb/index.html',import.meta.url),'utf8');
 const header=layout.match(/<header class="site-header"[^>]*>[\s\S]*?<\/header>/)?.[0];
 if(!header)throw new Error('Bestätigung: Website-Navigation im Build fehlt');
 const navigation=header.replaceAll('href="'+previewBase+'/"','href="/pilot/direct/start"')
  .replaceAll('href="'+previewBase+'/#verfuegbarkeit"','href="/pilot/direct/?neu=1"')
  .replaceAll('href="'+previewBase+'/','href="'+previewOrigin+previewBase+'/');
 const assets=layout.match(/<link rel="stylesheet" href="[^"]+">|<script type="module" src="[^"]+"><\/script>/g) || [];
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · Haus Aquamarin</title>'+assets.join('')+'<link rel="stylesheet" href="/pilot/direct/confirmed.css"></head><body><a class="skip-link" href="#inhalt">Zum Hauptinhalt springen</a>'+navigation+'<main id="inhalt">'+body+'</main><footer><a href="/pilot/direct/impressum">Impressum</a> · <a href="/pilot/direct/agb">AGB</a> · <a href="/pilot/direct/datenschutz">Datenschutz</a></footer></body></html>';
}
export function startPage(){
 return page('Haus Aquamarin','<h1>Haus Aquamarin</h1><p>Geschützte Testumgebung · Buchungen werden simuliert.</p><a class="button" href="/pilot/direct/?neu=1">Apartment '+escape(protectedApartment.name)+' ansehen und buchen</a>');
}
const icon=path=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="'+path+'"/></svg>';
const downloadIcon=icon('M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5');
const printerIcon=icon('M7 8V3h10v5M7 17H3V8h18v9h-4M7 14h10v7H7z');
export function confirmationHtml(b){
 const photo=photoFor(b);
 const picture=photo?'<img class="photo" src="'+previewBase+photo.path+'" alt="'+escape(photo.alt)+'">':'';
 return page('Buchungsbestätigung','<article><p class="badge">Simulierte Buchung · keine Zahlungsaufforderung</p><h1>'+heading+'</h1><p>'+welcome+'</p><p>'+intro+'</p>'+picture+'<dl>'+summary(b).map(([label,value])=>(label==='Zahlungsart'?'</dl><h2>Deine Zahlung</h2><p>'+paymentIntro+'</p><dl>':'')+'<div'+(label==='Gesamtpreis'?' class="grand-total"':'')+'><dt>'+escape(label)+'</dt><dd>'+escape(value.replace(/ · (ab 15 Uhr|bis 10 Uhr)$/,''))+'</dd></div>').join('')+'</dl><p>'+arrivalInfo+'</p><p>'+arrivalDetails+'</p><p>'+goodbye+'<br>Iris</p><address>Geschäftliche Kontaktanschrift<br>'+provider+'<br>'+contact+'</address><section class="documents"><h2>Deine Buchungsbestätigung</h2><p>Hier kannst du deine Buchungsunterlagen herunterladen und für deine Nordsee-Auszeit aufbewahren.</p><div><a class="button" href="B-'+b.booking_no+'.pdf">'+downloadIcon+'Buchungsbestätigung als PDF herunterladen</a><small>Farbige Originalversion</small></div><div><a class="button secondary" href="B-'+b.booking_no+'-druck.pdf">'+printerIcon+'Druckfreundliche PDF-Version</a><small>Für deine Unterlagen – tintensparend gestaltet</small></div><a href="/pilot/direct/start">Zurück zur Startseite</a></section></article>');
}
export async function confirmationPdf(b,print=false){
 const pdf=await PDFDocument.create();
 pdf.setTitle('Buchungsbestätigung B-'+b.booking_no);
 pdf.registerFontkit(fontkit);
 const nameFont=await pdf.embedFont(await readFile(new URL(import.meta.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'))),{subset:true});
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.118,.216,.353);
 const logo=await pdf.embedPng(await readFile(new URL('../../dist/images/logo.png',import.meta.url)));
 const photo=photoFor(b);
 const image=photo && await pdf.embedJpg(await readFile(new URL('../../dist'+photo.path,import.meta.url)));
 let sheet,y;
 function newPage(){
  sheet=pdf.addPage([595,842]);
  if(!print)sheet.drawRectangle({x:0,y:774,width:595,height:68,color:navy});
  sheet.drawImage(logo,{x:40,y:784,...logo.scaleToFit(48,48)});
  const ink=print?navy:rgb(1,1,1);
  sheet.drawText('Haus Aquamarin · Buchungsbestätigung',{x:102,y:809,font:bold,size:19,color:ink});
  sheet.drawText('Simulation · keine Rechnung oder Zahlungsaufforderung',{x:102,y:789,font,size:11,color:ink});
  y=752;
 }
 function room(height){if(y-height<68)newPage();}
 // Measure each line using the actual embedded face, including long guest names.
 function wrap(text,face,size,width){
  const lines=[];let line='';
  for(const word of String(text).replace(/[\u202f\u00a0]/g,' ').split(/\s+/)){
   const combined=line?line+' '+word:word;
   if(face.widthOfTextAtSize(combined,size)<=width){line=combined;continue;}
   if(line)lines.push(line);
   line='';
   for(const char of word){
    if(line && face.widthOfTextAtSize(line+char,size)>width){lines.push(line);line='';}
    line+=char;
   }
  }
  if(line)lines.push(line);
  return lines;
 }
 function paragraph(text,face=font,size=11){
  for(const line of wrap(text,face,size,515)){
   room(15);sheet.drawText(line,{x:40,y,font:face,size,color:navy});y-=15;
  }
 }
 function section(title){room(54);y-=6;paragraph(title,bold,13);}
 newPage();
 const size=image?.scaleToFit(print?92:145,print?62:86);
 const photoBottom=image?y+12-size.height:y;
 if(image)sheet.drawImage(image,{x:555-size.width,y:photoBottom,...size});
 paragraph(heading,bold,16);paragraph(welcome);
 if(image)y=Math.min(y,photoBottom-22);
 for(const [label,value] of summary(b)){
  if(label==='Zahlungsart'){
   section('Deine Zahlung');
   paragraph(paymentIntro);
  }
  const total=label==='Gesamtpreis',point=total?15:11,face=label==='Gast'?nameFont:total?bold:font;
  const left=wrap(label,total?bold:font,point,227),right=wrap(value,face,point,275);
  const height=Math.max(left.length,right.length)*15+(total?6:1);
  room(height+4);
  if(total)y-=4;
  left.forEach((line,i)=>sheet.drawText(line,{x:40,y:y-15*i,font:total?bold:font,size:point,color:navy}));
  right.forEach((line,i)=>sheet.drawText(line,{x:555-face.widthOfTextAtSize(line,point),y:y-15*i,font:face,size:point,color:navy}));
  y-=height;
  if(print)sheet.drawLine({start:{x:40,y:y+9},end:{x:555,y:y+9},thickness:.35,color:rgb(.83,.86,.88)});
 }
 section('Falls sich deine Reisepläne ändern');
 paragraph('Bis einschließlich 30 Tage vor Anreise kannst du kostenfrei stornieren. Danach gelten grundsätzlich 90 % Stornierungskosten gemäß den vereinbarten Buchungsbedingungen.');
 paragraph('Bitte informiere mich schriftlich, falls du deine Reise nicht antreten kannst.');
 section('Gut zu wissen');
 paragraph(arrivalInfo);
 paragraph(arrivalDetails);
 room(71);y-=6;paragraph(intro);paragraph(goodbye,bold);paragraph('Iris');
 for(const [i,page] of pdf.getPages().entries()){
  page.drawText('Geschäftliche Kontaktanschrift: '+provider,{x:40,y:42,font,size:10,color:navy});
  page.drawText(contact,{x:40,y:27,font,size:10,color:navy});
  page.drawText(String(i+1)+' / '+pdf.getPageCount(),{x:520,y:27,font,size:10,color:navy});
 }
 return Buffer.from(await pdf.save());
}

// The private pilot remains available with its original layout. Guest mail, downloads
// and web views render the same confirmed facts without pilot resources or sessions.
export function guestSummary(b){
 const rows=summary(b);
 const dog=rows.find(([key])=>key==='2 × Hundepauschale');
 if(dog)dog[0]='Hundepauschale für zwei Hunde';
 return rows;
}
export const guestContact=Object.freeze({provider,contact,arrivalInfo,arrivalDetails});
export async function guestConfirmationPdf(b,options){
 const {renderGuestPdf}=await import('./guest-mail-pdf.mjs');
 return renderGuestPdf(b,options);
}
export async function guestConfirmationHtml(b,options){
 const {renderGuestPage}=await import('./guest-mail-template.mjs');
 return renderGuestPage(b,options);
}
