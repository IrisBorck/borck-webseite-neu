// Field order follows the original Einzelmeldeschein workbook and its VBA writer.
export const categories={2:'Erwachsene',3:'Behinderte',7:'Jahresgästekarte',8:'Befreit',14:'Geschäftsreisende',11:'Kinder (0–5)',16:'Jahresgästekarte ermäßigt',18:'Jugendliche (6–15)',20:'Junge Erwachsene (16–17)'};
export function ageCategory(birth,arrival){
 const age=Number(arrival.slice(0,4))-Number(birth.slice(0,4))-Number(arrival.slice(5)<birth.slice(5));
 return age<6?'11':age<16?'18':age<18?'20':'2';
}
const leadKeys='hotelid anrede vorname name strasse hausnummer plz ort land staatsang persausweisnr gebdatum anreise abreise kategorie email digit_gastkart'.split(' ');
const companionKeys='anrede vorname name gebdatum kategorie anreise abreise staatsang persausweisnr email digit_gastkart'.split(' ');
function fields(person,keys){
 if(!Object.hasOwn(categories,person.kategorie))throw Error('Kategorie prüfen.');
 return keys.map(k=>{
  const v=String(person[k]??'');
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/u.test(v))throw Error('Unzulässiges XML-Zeichen.');
  return '<'+k+'>'+v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</'+k+'>';
 }).join('');
}
export function avsXml(people){
 if(!people.length||!people[0].hotelid)throw Error('Bitte die AVS-Betriebskennung eintragen.');
 return '<?xml version="1.0" encoding="UTF-8"?>\n<meldescheine><meldeschein>'+fields(people[0],leadKeys)+people.slice(1).map(p=>'<begleitperson>'+fields(p,companionKeys)+'</begleitperson>').join('')+'</meldeschein></meldescheine>';
}
