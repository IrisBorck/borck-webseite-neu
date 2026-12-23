import fontkit from '@pdf-lib/fontkit';
import {readFile} from 'node:fs/promises';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import {guestContact} from './confirmation.mjs';
import {guestFacts,transferRows,cancelInfo} from './guest-mail-template.mjs';

// The same frozen facts drive the attachment and the guest's downloads. No
// address from the private mail transport, link token or database ID belongs here.
export async function renderGuestPdf(row,{sample=true,print=false,bank}={}){
 const {reference,name,details,prices,total,payments}=guestFacts(row);
 payments.push(...transferRows(reference,{sample,bank}));
 const doc=await PDFDocument.create();
 doc.setTitle((sample?'Muster · ':'')+'Haus Aquamarin · '+name+' · '+reference);
 doc.setLanguage('de-DE');
 doc.registerFontkit(fontkit);
 const [regular,bold,names,logo]=await Promise.all([
  doc.embedFont(StandardFonts.Helvetica),doc.embedFont(StandardFonts.HelveticaBold),
  readFile(new URL(import.meta.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'))).then(data=>doc.embedFont(data,{subset:true})),
  readFile(new URL('../../public/images/logo.png',import.meta.url)).then(data=>doc.embedPng(data))
 ]);
 const navy=rgb(.118,.216,.353),white=rgb(1,1,1),green=rgb(.065,.403,.38),aqua=rgb(.924,.974,.968);
 const gray=rgb(.32,.403,.48),rule=rgb(.83,.88,.89);
 let sheet,y;
 function text(value,x,y,face=regular,size=11,color=navy,right=false){
  const line=String(value).replace(/[\u202f\u00a0]/g,' ');
  sheet.drawText(line,{x:right?x-face.widthOfTextAtSize(line,size):x,y,font:face,size,color});
 }
 function line(y,color=rule,width=.5){sheet.drawLine({start:{x:39,y},end:{x:556,y},color,thickness:width});}
 function page(){
  sheet=doc.addPage([595,842]);
  if(!print)sheet.drawRectangle({x:0,y:746,width:595,height:96,color:navy});
  sheet.drawImage(logo,{x:39,y:766,...logo.scaleToFit(59,59)});
  text('HAUS AQUAMARIN    /    BÜSUM',114,805,bold,10.5,print?green:rgb(.65,.93,.91));
  text(sample?'Musterbestätigung':'Buchungsbestätigung',114,773,bold,23,print?navy:white);
  text(reference,556,773,bold,15,print?green:white,true);
  sheet.drawRectangle({x:0,y:743,width:595,height:3,color:rgb(.263,.71,.682)});
  text('Apartment '+name,39,710,bold,19);
  text(sample?'BEISPIEL   /   Keine Buchung oder Zahlungsaufforderung':'Dein Aufenthalt an der Nordsee',556,712,bold,10,green,true);
  y=688;
 }
 function room(height){if(y-height<59)page();}
 function section(label,height=55){room(height);y-=6;text(label,39,y,bold,13,green);y-=9;line(y,rule,1);y-=17;}
 function longName(value){
  const rows=[];let row='';
  for(const char of value){
   if(row&&names.widthOfTextAtSize(row+char,10.6)>338){rows.push(row);row='';}
   row+=char;
  }
  if(row)rows.push(row);
  return rows;
 }
 function rows(list){
  for(const [label,value] of list){
   const guest=label==='Gast'||label==='Kontoinhaber';
   const parts=guest?longName(value):[value];
   const height=18+(parts.length-1)*15;
   room(height);
   text(label,39,y,regular,11,gray);
   parts.forEach((v,i)=>text(v,556,y-i*15,guest?names:bold,guest?10.6:11,navy,true));
   y-=height;line(y+12);
  }
  y-=8;
 }
 page();
 section('Deine Reise');
 rows(details);
 section('Dein Reisepreis',prices.length*18+78);
 rows(prices);
 if(!print)sheet.drawRectangle({x:32,y:y-6,width:531,height:30,color:aqua});
 text(total[0],39,y+4,bold,14);text(total[1],556,y+4,bold,14,green,true);
 y-=28;
 section('Deine Zahlung',payments.length*18+45);rows(payments);
 const notice=[];
 for(const word of cancelInfo.split(' ')){
  const next=notice.length?notice.at(-1)+' '+word:word;
  if(!notice.length||regular.widthOfTextAtSize(next,10)>515)notice.push(word);
  else notice[notice.length-1]=next;
 }
 room(76+notice.length*13);
 text('Gut zu wissen',39,y,bold,12,green);y-=17;
 for(const part of notice){text(part,39,y,regular,10);y-=13;}
 y-=4;text('Die Rechnung erhältst du gesondert. Hinweise zu Parkplatz und Schlüssel folgen vor deiner Anreise.',39,y,regular,10);
 y-=20;text('Bis bald an der Nordsee!   Iris',39,y,bold,11.5,green);
 for(const [index,p] of doc.getPages().entries()){
  sheet=p;line(59,green,.85);
  text(guestContact.provider,39,40,bold,9.5);text(guestContact.contact,39,25,regular,9.5);
  text((index+1)+' / '+doc.getPageCount(),556,25,regular,9.5,gray,true);
 }
 return Buffer.from(await doc.save());
}
