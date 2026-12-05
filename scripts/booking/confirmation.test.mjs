import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {paymentPlan} from '../../src/lib/payment-plan.mjs';
import {confirmationPdf} from '../../server/booking/confirmation.mjs';

test('Bestätigter Zahlungsplan bei 45, 30 und 7 Tagen Vorlauf',()=>{
 const now=new Date('2026-12-01T10:00Z');
 assert.deepEqual(paymentPlan(87500,'2027-01-15',now),[{kind:'deposit',due:'2026-12-08',cents:5000},{kind:'balance',due:'2026-12-16',cents:82500}]);
 for(const arrival of ['2026-12-31','2026-12-08'])
  assert.deepEqual(paymentPlan(87500,arrival,now),[{kind:'full',due:'2026-12-01',cents:87500}]);
});
test('Bestätigungs-PDFs haben eingebettete Bilder und umbrechende Preislisten',async()=>{
 const selection={apartment:'saphir',arrival:'2026-12-14',departure:'2026-12-21',adults16:3,children3to15:0,infants2:0};
 const lines=[{key:'accommodation',label:'Übernachtungspreis',quantity:1,cents:87500},{key:'visitorTax',quantity:3,label:'Kurabgabe · 3 Erwachsene / 8 Tage',cents:6720}];
 const price={totalCents:94220,lines,payments:[{kind:'full',due:'2026-12-07',cents:94220}]};
 const booking={quote:{selection,price},booking_no:123,first_name:'Test',last_name:'Gast',payment:'transfer'};
 for(const print of [false,true]){
  const pdf=await PDFDocument.load(await confirmationPdf(booking,print));
  assert.equal(pdf.getPageCount(),1);
  assert(pdf.getPage(0).node.normalizedEntries().XObject.keys().length>=2);
  const extended={...booking,quote:{selection,price:{...price,lines:Array(12).fill(lines).flat()}}};
  assert((await PDFDocument.load(await confirmationPdf(extended,print))).getPageCount()>1);
 }
});
