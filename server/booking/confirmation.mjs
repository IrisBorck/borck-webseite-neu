import fontkit from '@pdf-lib/fontkit';
import {house} from '../../src/data/house.mjs';
import {readFile} from 'node:fs/promises';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import photos from '../../src/data/saphir-images.json' with {type:'json'};
import {previewOrigin,previewBase} from '../../src/data/site.mjs';
import {euro} from '../../src/data/booking-policy.mjs';

const photo=photos.find(image=>image.file.includes('Saphir'));
const photoPath=previewBase+'/images/saphir/'+encodeURIComponent(photo.file);
const heading='Anker gesetzt – deine Auszeit ist gebucht!';
const welcome='Deine Buchung ist sicher im Hafen angekommen.';
const intro='Ab jetzt darfst du schon mal von salziger Meeresluft, Sand zwischen den Zehen und einer ordentlichen Portion Nordsee träumen.';
const goodbye='Die Nordsee wartet auf dich. Und ich auch!';
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const provider='Iris Borck-Martin · Haus Aquamarin · Rehdamm 2 · 25746 Heide';
const contact=house.phoneDisplay+' · '+house.email;
const day=iso=>iso.split('-').reverse().join('.');
function summary(b){
 const {price,selection:s}=b.quote;
 const nights=(Date.parse(s.departure)-Date.parse(s.arrival))/86400000;
 return [
  ['Buchungsnummer','B-'+b.booking_no],['Apartment','Saphir'],['Gast',[b.first_name,b.last_name].filter(Boolean).join(' ')],
  ['Anreise',day(s.arrival)+' · ab 15 Uhr'],['Abreise',day(s.departure)+' · bis 10 Uhr'],
  ['Übernachtungen',String(nights)],['Reisegruppe',[s.adults16+' '+(s.adults16===1?'Erwachsener':'Erwachsene'),s.children3to15 && s.children3to15+' '+(s.children3to15===1?'Kind':'Kinder'),s.infants2 && s.infants2+' '+(s.infants2===1?'Kleinkind':'Kleinkinder')].filter(Boolean).join(' · ')],
  ...price.lines.filter(l=>l.cents!==0).map(l=>[(l.quantity>1?l.quantity+' × ':'')+l.label,euro(l.cents)]),
  ['Gesamtpreis',euro(price.totalCents)],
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
 return page('Haus Aquamarin','<h1>Haus Aquamarin</h1><p>Geschützte Testumgebung · Buchungen werden simuliert.</p><a class="button" href="/pilot/direct/?neu=1">Apartment Saphir ansehen und buchen</a>');
}
export function confirmationHtml(b){
 return page('Buchungsbestätigung','<article><p class="badge">Simulierte Buchung · keine Zahlungsaufforderung</p><h1>'+heading+'</h1><p>'+welcome+'</p><p>'+intro+'</p><img class="photo" src="'+photoPath+'" alt="'+escape(photo.alt)+'"><dl>'+summary(b).map(([label,value])=>'<div'+(label==='Gesamtpreis'?' class="grand-total"':'')+'><dt>'+escape(label)+'</dt><dd>'+escape(value.replace(/ · (ab 15 Uhr|bis 10 Uhr)$/,''))+'</dd></div>').join('')+'</dl><p>Leinen los Richtung Nordsee! Ab 15 Uhr ist deine Kajüte bezugsfertig.</p><p>Zeit zum Ankerlichten. Bis 10 Uhr heißt es leider wieder Leinen los.</p><p>'+goodbye+'<br>Iris</p><address>'+provider+'<br>'+contact+'</address><footer><a class="button" href="B-'+b.booking_no+'.pdf">Buchungsbestätigung als PDF herunterladen</a><a class="button" href="B-'+b.booking_no+'-druck.pdf">Druckfreundliche PDF-Version</a><a class="button" href="/pilot/direct/start">Zurück zur Startseite</a></footer></article>');
}
export async function confirmationPdf(b,print=false){
 const pdf=await PDFDocument.create();
 pdf.setTitle('Buchungsbestätigung B-'+b.booking_no);
 pdf.registerFontkit(fontkit);
 const nameFont=await pdf.embedFont(await readFile(new URL(import.meta.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'))),{subset:true});
 const font=await pdf.embedFont(StandardFonts.Helvetica);
 const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const navy=rgb(.118,.216,.353);
 const sheet=pdf.addPage([595,842]);
 if(!print)sheet.drawRectangle({x:0,y:762,width:595,height:80,color:navy});
 sheet.drawText('Haus Aquamarin  |  Buchungsbestätigung',{x:40,y:796,font:bold,size:21,color:print?navy:rgb(1,1,1)});
 sheet.drawText('Simulation · keine Rechnung oder Zahlungsaufforderung',{x:40,y:774,font,size:11,color:print?navy:rgb(.8,.95,.94)});
 const image=await pdf.embedJpg(await readFile(new URL('../../dist/images/saphir/'+photo.file,import.meta.url)));
 const size=image.scaleToFit(print?110:180,print?75:110);
 sheet.drawImage(image,{x:375,y:640,...size});
 sheet.drawText('Apartment Saphir',{x:40,y:705,font:bold,size:19,color:navy});
 sheet.drawText(welcome,{x:40,y:680,font,size:12,color:navy});
 let y=610;
 for(const [label,value] of summary(b)){
  const face=label==='Gast'?nameFont:label==='Gesamtpreis'?bold:font;
  const point=label==='Gesamtpreis'?15:11;
  sheet.drawText(label,{x:40,y,font:label==='Gesamtpreis'?bold:font,size:point,color:navy});
  const amount=String(value).replace(/[\u202f\u00a0]/g,' ');
  let line='';
  for(const char of amount){
   if(line && face.widthOfTextAtSize(line+char,point)>340){
    sheet.drawText(line,{x:554-face.widthOfTextAtSize(line,point),y,font:face,size:point,color:navy});
    y-=16;line='';
   }
   line+=char;
  }
  sheet.drawText(line,{x:554-face.widthOfTextAtSize(line,point),y,font:face,size:point,color:navy});
  if(print)sheet.drawLine({start:{x:40,y:y-5},end:{x:554,y:y-5},thickness:.4,color:rgb(.8,.84,.86)});
  y-=23;
 }
 sheet.drawText(goodbye+'  Iris',{x:40,y:y-18,font:bold,size:12,color:navy});
 sheet.drawText(provider,{x:40,y:48,font,size:10,color:navy});
 sheet.drawText(contact,{x:40,y:32,font,size:10,color:navy});
 return Buffer.from(await pdf.save());
}
