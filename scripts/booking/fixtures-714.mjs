import {randomUUID} from 'node:crypto';
import {termsVersion} from '../../server/booking/direct.mjs';
export const trip=(apartment='saphir')=>({apartment,arrival:'2027-03-08',departure:'2027-03-15',
 adults16:2,children3to15:0,infants2:0,categories:['regular','regular'],
 extras:{dogs:0,linen:0,towels:0,cot:0,chair:0}});
export function submit(q){
 const lead={firstName:'Test',lastName:'Simulation',street:'Testweg',postalCode:'00000',city:'Testort',country:'Deutschland',email:randomUUID()+'@example.invalid'};
 return {quoteId:q.id,key:randomUUID(),accepted:true,guest:{lead,payment:'transfer',termsVersion,
  travellers:['Test','Zwei'].map(firstName=>({firstName,lastName:lead.lastName,birthDate:'1980-01-01'})),
  guestCard:'paper',digitalConsent:false,dogNames:[],wishes:''}};
}
