import {readFile} from 'node:fs/promises';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import photos from '../../src/data/saphir-images.json' with {type:'json'};
import {previewOrigin,previewBase} from '../../src/data/site.mjs';
import {euro} from '../../src/data/booking-policy.mjs';

const photo=photos.find(image=>image.file.includes('Saphir'));
const photoPath=previewBase+'/images/saphir/'+encodeURIComponent(photo.file);
const site=previewOrigin+previewBase;
const heading='Anker gesetzt – deine Auszeit ist gebucht!';
const welcome='Deine Buchung ist sicher im Hafen angekommen.';
const intro='Ab jetzt darfst du schon mal von salziger Meeresluft, Sand zwischen den Zehen und einer ordentlichen Portion Nordsee träumen.';
const goodbye='Die Nordsee wartet auf dich. Und ich auch!';
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const day=iso=>iso.split('-').reverse().join('.');
function summary(b){
 const {price,selection:s}=b.quote;
 const nights=(Date.parse(s.departure)-Date.parse(s.arrival))/86400000;
 return [
  ['Buchungsnummer','B-'+b.booking_no],['Apartment','Saphir'],
  ['Anreise',day(s.arrival)+' · ab 15 Uhr'],['Abreise',day(s.departure)+' · bis 10 Uhr'],
  ['Übernachtungen',String(nights)],['Reisegruppe',s.adults16+' Erw. · '+s.children3to15+' Kinder · '+s.infants2+' Kleinkinder'],
  ...price.lines.filter(l=>l.cents!==0).map(l=>[(l.quantity>1?l.quantity+' × ':'')+l.label,euro(l.cents)]),
  ['Gesamtpreis',euro(price.totalCents)],
  ...price.payments.map(p=>[({full:'Gesamtzahlung',deposit:'Anzahlung',balance:'Restzahlung'})[p.kind]+' bis '+day(p.due),euro(p.cents)])
 ];
}
function page(title,body){
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · Haus Aquamarin</title><link rel="stylesheet" href="/pilot/direct/confirmed.css"></head><body><header><a href="/pilot/direct/start"><img width="58" height="58" src="'+previewBase+'/images/logo.png" alt=""> Haus Aquamarin</a><nav aria-label="Hauptnavigation">'+[['Apartments','/apartments/'],['Lage & Anfahrt','/#lage'],['Reiseführer','/reisefuehrer/'],['Über mich','/#iris'],['Kontakt','/kontakt/']].map(([label,path])=>'<a href="'+site+path+'">'+label+'</a>').join('')+'</nav></header><main>'+body+'</main><footer><a href="/pilot/direct/impressum">Impressum</a> · <a href="/pilot/direct/agb">AGB</a> · <a href="/pilot/direct/datenschutz">Datenschutz</a></footer></body></html>';
}
export function startPage(){
 return page('Haus Aquamarin','<h1>Haus Aquamarin</h1><p>Geschützte Testumgebung · Buchungen werden simuliert.</p><a class="button" href="/pilot/direct/?neu=1">Apartment Saphir ansehen und buchen</a>');
}
export function confirmationHtml(b){
 return page('Buchungsbestätigung','<article><p class="badge">Simulierte Buchung · keine Zahlungsaufforderung</p><h1>'+heading+'</h1><p>'+welcome+'</p><p>'+intro+'</p><img class="photo" src="'+photoPath+'" alt="'+escape(photo.alt)+'"><dl>'+summary(b).map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('')+'</dl><p>Leinen los Richtung Nordsee! Ab 15 Uhr ist deine Kajüte bezugsfertig.</p><p>Zeit zum Ankerlichten. Bis 10 Uhr heißt es leider wieder Leinen los.</p><p>'+goodbye+'<br>Iris</p><footer><a class="button" href="B-'+b.booking_no+'.pdf">Buchungsbestätigung als PDF herunterladen</a><a class="button" href="/pilot/direct/start">Zurück zur Startseite</a></footer></article>');
}
export async function confirmationPdf(b){
 const pdf=await PDFDocument.create();
 pdf.setTitle('Buchungsbestätigung B-'+b.booking_no);
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.118,.216,.353);
 const sheet=pdf.addPage([595,842]);
 sheet.drawRectangle({x:0,y:762,width:595,height:80,color:navy});
 sheet.drawText('Haus Aquamarin  |  Buchungsbestätigung',{x:40,y:796,font:bold,size:21,color:rgb(1,1,1)});
 sheet.drawText('Simulation · keine Rechnung oder Zahlungsaufforderung',{x:40,y:774,font,size:11,color:rgb(.8,.95,.94)});
 const image=await pdf.embedJpg(await readFile(new URL('../../dist/images/saphir/'+photo.file,import.meta.url)));
 const size=image.scaleToFit(180,110);
 sheet.drawImage(image,{x:375,y:640,...size});
 sheet.drawText('Apartment Saphir',{x:40,y:705,font:bold,size:19,color:navy});
 sheet.drawText(welcome,{x:40,y:680,font,size:12,color:navy});
 let y=610;
 for(const [label,value] of summary(b)){
  sheet.drawText(label,{x:40,y,font,size:11,color:navy});
  const amount=String(value).replace(/[\u202f\u00a0]/g,' ');
  sheet.drawText(amount,{x:554-font.widthOfTextAtSize(amount,11),y,font,size:11,color:navy});
  y-=23;
 }
 sheet.drawText(goodbye+'  Iris',{x:40,y:y-18,font:bold,size:12,color:navy});
 return Buffer.from(await pdf.save());
}
