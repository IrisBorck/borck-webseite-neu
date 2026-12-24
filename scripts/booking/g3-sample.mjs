// Synthetic data only. Private offline deliverables stay outside the repository.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {bookingApartment} from '../../src/data/booking-policy.mjs';
import {priceSnapshot} from '../../server/booking/domain.mjs';
import {guestMailContent} from '../../server/booking/guest-mail.mjs';

export function sampleRow(apartment='rubin'){
 const unit=bookingApartment(apartment);
 const selection={apartment,providerId:unit.providerId,guestMode:'simulation',
  arrival:'2027-03-08',departure:'2027-03-13',adults16:2,children3to15:0,infants2:0,
  children15:0,guests:2,totalPeople:2,extras:{dogs:2,linen:0,towels:0,cot:0,chair:0},categories:['regular','regular']};
 const price=priceSnapshot(selection,46000,new Date('2026-12-23T12:00Z'));
 return {booking_no:714,first_name:'Kim',last_name:'Muster',payment:'transfer',quote:{selection,price}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.argv[2])throw Error('Ausgabeordner fehlt');
 const dir=resolve(process.argv[2]);
 if(dir===process.cwd()||dir.startsWith(process.cwd()+'/'))throw Error('Privaten Ordner außerhalb des Projekts verwenden');
 await mkdir(dir,{recursive:true,mode:0o700});
 const {html,attachments}=await guestMailContent(sampleRow(),{sample:true,mode:'separate'});
 const name='Aquamarin-7.14-G4-Musterbestaetigung';
 const pdf=attachments[0].content;
 const button='<p><a style="display:inline-block;background:#1e375a;color:white;padding:13px 20px;text-decoration:none;border-radius:26px" download="'+name+'.pdf" href="data:application/pdf;base64,'+pdf.toString('base64')+'">Muster-PDF herunterladen</a></p>';
 await writeFile(join(dir,name+'.html'),html.replace('<!--check-in-->',button),{mode:0o600});
 await writeFile(join(dir,name+'.pdf'),pdf,{mode:0o600});
}
