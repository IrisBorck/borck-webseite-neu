import fontkit from '@pdf-lib/fontkit';
import {readFile} from 'node:fs/promises';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import {guestContact} from './confirmation.mjs';
import {guestFacts,transferRows,cancelInfo,taxHint,checkInTitle,checkInInfo,showSeparate} from './guest-mail-template.mjs';

// The same frozen facts drive the attachment and the guest's downloads. No
// address from the private mail transport, link token or database ID belongs here.
export async function renderGuestPdf(row,{sample=true,print=false,bank,mode='link',checkInProven=false}={}){
 const {reference,name,details,prices,total,payments,nextPayment,taxIndex}=guestFacts(row);
 payments.push(...transferRows(reference,{sample,bank}));
 const separate=showSeparate({sample,mode,checkInProven});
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
 function wrap(value,face,size,width){
  const lines=[];let line='';
  for(const word of value.split(' ')){
   if(line&&face.widthOfTextAtSize(line+' '+word,size)>width&&face.widthOfTextAtSize(word,size)<=width){
    lines.push(line);line='';
   }
   if(line)line+=' ';
   for(const char of word){
    if(line&&face.widthOfTextAtSize(line+char,size)>width){lines.push(line);line='';}
    line+=char;
   }
  }
  if(line)lines.push(line);
  return lines;
 }
 function prepare(rows){
  return rows.map(([label,value])=>{
   const guest=label==='Gast'||label==='Kontoinhaber';
   return {label,guest,parts:guest?wrap(value,names,10.6,393):[value]};
  });
 }
 // Fit dense statements by reducing whitespace, never by dropping lines.
 const journey=prepare(details),items=prepare(prices),plan=prepare(payments);
 const lines=[...journey,...items,...plan].reduce((n,r)=>n+r.parts.length,0);
 const notice=wrap(cancelInfo,regular,10,515);
 const checkIn=separate?checkInInfo.split(/(?<=\.)\s+/).flatMap(s=>wrap(s,regular,10,515)):[];
 const compact=lines>21;
 const gap=compact?7:10,leading=compact?12:13;
 const titleHeight=compact?19:21;
 const infoHeight=parts=>17+parts.length*leading;
 const closingHeight=infoHeight(notice)+37;
 const fixed=3*titleHeight+3*gap+28+12+(nextPayment>=0?6:0)+closingHeight+
  (separate?gap+infoHeight(checkIn):0);
 const start=compact?703:693;
 const step=Math.min(18,Math.max(14.5,(start-68-fixed)/lines));
 function page(){
  sheet=doc.addPage([595,842]);
  if(!print)sheet.drawRectangle({x:0,y:746,width:595,height:96,color:navy});
  sheet.drawImage(logo,{x:39,y:766,...logo.scaleToFit(59,59)});
  text('HAUS AQUAMARIN    /    BÜSUM',114,805,bold,10.5,print?green:rgb(.65,.93,.91));
  text(sample?'Musterbestätigung':'Buchungsbestätigung',114,773,bold,23,print?navy:white);
  text(reference,556,773,bold,reference.length>16?13:15,print?green:white,true);
  sheet.drawRectangle({x:0,y:743,width:595,height:3,color:rgb(.263,.71,.682)});
  text('Apartment '+name,39,start+17,bold,19);
  text(sample?'BEISPIEL   /   Keine Buchung oder Zahlungsaufforderung':'Dein Aufenthalt an der Nordsee',556,start+19,bold,10,green,true);
  y=start;
 }
 function room(height){if(y-height<66)page();}
 function table(title,list,{due=-1,tax=-1}={}){
  const height=list.reduce((n,r)=>n+r.parts.length*step,titleHeight)+
   (due>=0?6:0)+(tax>=0?12+28:0);
  room(height);
  text(title,39,y-10,bold,13,green);y-=titleHeight;line(y+2,rule,1);
  for(const [index,{label,guest,parts}] of list.entries()){
   const next=index===due;
   const h=step*parts.length+(next?6:0)+(index===tax?12:0);
   const baseline=y-step/2-3.8-(next?3:0);
   if(next){
    sheet.drawRectangle({x:32,y:y-h,width:531,height:h,color:aqua});
    sheet.drawRectangle({x:32,y:y-h,width:2,height:h,color:green});
   }
   text(next?'Nächste Zahlung  ·  '+label:label,39,baseline,next?bold:regular,11,next?navy:gray);
   parts.forEach((v,i)=>text(v,556,baseline-i*step,guest?names:bold,guest?10.6:next?12:11,next?green:navy,true));
   if(index===tax)text(taxHint,39,baseline-12,regular,9.5,gray);
   y-=h;line(y);
  }
 }
 function info(title,parts){
  text(title,39,y-10,bold,12,green);y-=17;
  for(const part of parts){text(part,39,y-9,regular,10);y-=leading;}
 }
 page();
 table('Deine Reise',journey);y-=gap;
 table('Dein Reisepreis',items,{tax:taxIndex});
 if(!print)sheet.drawRectangle({x:32,y:y-28,width:531,height:28,color:aqua});
 text(total[0],39,y-19,bold,14);text(total[1],556,y-19,bold,14,green,true);
 y-=28+gap;
 table('Deine Zahlung',plan,{due:nextPayment});y-=gap;
 if(separate){room(infoHeight(checkIn));info(checkInTitle,checkIn);y-=gap;}
 room(closingHeight);
 info('Gut zu wissen',notice);
 text('Die Rechnung erhältst du gesondert. Hinweise zu Parkplatz und Schlüssel folgen vor deiner Anreise.',39,y-13,regular,10);
 text('Bis bald an der Nordsee!   Iris',39,y-33,bold,11.5,green);
 for(const [index,p] of doc.getPages().entries()){
  sheet=p;line(59,green,.85);
  text(guestContact.provider,39,40,bold,9.5);text(guestContact.contact,39,25,regular,9.5);
  text((index+1)+' / '+doc.getPageCount(),556,25,regular,9.5,gray,true);
 }
 return Buffer.from(await doc.save());
}
