import {house} from '../data/house.mjs';
import {validDate} from './travel-search.mjs';
export const inquirySubject='Kurzfristige Buchungsanfrage – Haus Aquamarin';
export function inquiryMessage(data,general=false) {
  const rows=[];
  for(const [key,label] of [['arrival','Anreise'],['departure','Abreise']]){
    if(validDate(data[key])) rows.push(label+': '+data[key].split('-').reverse().join('.'));
  }
  for(const [key,label] of [['adults16','Erwachsene ab 16 Jahren'],['children3to15','Kinder von 3 bis 15 Jahren'],['infants2','Kleinkinder bis 2 Jahre'],['dogs','Hunde']]){
    if(/^\d+$/.test(String(data[key]??''))) rows.push(label+': '+data[key]);
  }
  if(data.apartment)rows.push('Wunsch-Apartment: '+data.apartment);
  if(general){
    for(const [key,label] of [['linen','Bettwäsche'],['towels','Handtuchpakete'],['cot','Babybett'],['chair','Hochstuhl']]){
      if(/^[1-8]$/.test(String(data[key]??'')))rows.push(label+': '+data[key]);
    }
    return ['Moin Iris,','ich interessiere mich für einen Aufenthalt im Haus Aquamarin.',rows.join('\n'),'Kannst du mir ein unverbindliches Angebot machen?','Vielen Dank und liebe Grüße!'].join('\n\n');
  }
  return ['Moin Iris,','ich würde gerne kurzfristig einen Aufenthalt im Haus Aquamarin anfragen.',rows.join('\n'),'Ist eine kurzfristige Buchung noch möglich?','Vielen Dank und liebe Grüße!'].filter(Boolean).join('\n\n');
}
export function inquiryLinks(data){
  const body=encodeURIComponent(inquiryMessage(data));
  return {whatsapp:house.whatsapp+'?text='+body,email:'mailto:'+house.email+'?subject='+encodeURIComponent(inquirySubject)+'&body='+body};
}
