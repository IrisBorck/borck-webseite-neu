import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,decodePDFRawStream} from 'pdf-lib';
import {paymentPlan} from '../../src/lib/payment-plan.mjs';
import {copyFile,mkdir,mkdtemp,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

test('Bestätigter Zahlungsplan bei 45, 30 und 7 Tagen Vorlauf',()=>{
 const now=new Date('2026-12-01T10:00Z');
 assert.deepEqual(paymentPlan(87500,'2027-01-15',now),[{kind:'deposit',due:'2026-12-08',cents:5000},{kind:'balance',due:'2026-12-16',cents:82500}]);
 for(const arrival of ['2026-12-31','2026-12-08'])
  assert.deepEqual(paymentPlan(87500,arrival,now),[{kind:'full',due:'2026-12-01',cents:87500}]);
});
test('Bestätigungs-PDFs haben eingebettete Bilder und umbrechende Preislisten',async t=>{
 // Run the unchanged renderer against the original public assets in an isolated layout.
 const root=fileURLToPath(new URL('../../',import.meta.url));
 const fixture=await mkdtemp(join(tmpdir(),'aquamarin-pdf-'));
 t.after(()=>rm(fixture,{recursive:true,force:true}));
 const renderer='server/booking/confirmation.mjs';
 await mkdir(join(fixture,'server/booking'),{recursive:true});
 await mkdir(join(fixture,'dist'));
 await copyFile(join(root,renderer),join(fixture,renderer));
 await symlink(join(root,'public/images'),join(fixture,'dist/images'),'dir');
 for(const dir of ['src','node_modules'])await symlink(join(root,dir),join(fixture,dir),'dir');
 const {confirmationPdf}=await import(pathToFileURL(join(fixture,renderer)).href);
 const selection={apartment:'saphir',arrival:'2026-12-14',departure:'2026-12-21',adults16:3,children3to15:0,infants2:0};
 const lines=[{key:'accommodation',label:'Übernachtungspreis',quantity:1,cents:87500},{key:'visitorTax',quantity:3,label:'Kurabgabe · 3 Erwachsene / 8 Tage',cents:6720}];
 const price={totalCents:94220,lines,payments:[{kind:'full',due:'2026-12-07',cents:94220}]};
 const booking={quote:{selection,price},booking_no:123,first_name:'Test',last_name:'Gast',payment:'transfer'};
 for(const print of [false,true]){
  const pdf=await PDFDocument.load(await confirmationPdf(booking,print));
  assert.equal(pdf.getPageCount(),1);
  // Check positions in the rendered page, including the text above its baseline.
  const content=Buffer.from(decodePDFRawStream(pdf.getPage(0).node.Contents().lookup(0)).decode()).toString();
  const images=[...content.matchAll(/q\n1 0 0 1 [\d.]+ ([\d.]+) cm\n[^Q]+?\/Image-[\d]+ Do/g)];
  const label=Buffer.from('Buchungsnummer').toString('hex').toUpperCase();
  const row=content.match(new RegExp('1 0 0 1 40 ([\\d.]+) Tm\\n<'+label+'> Tj'));
  assert.equal(images.length,2);
  assert(row && Number(images[1][1])-Number(row[1])>=21,'Foto braucht Abstand zur ersten Datenzeile');
  assert(pdf.getPage(0).node.normalizedEntries().XObject.keys().length>=2);
  const rubin={...booking,quote:{selection:{...selection,apartment:'rubin',providerId:133683},price}};
  const other=await PDFDocument.load(await confirmationPdf(rubin,print));
  const stream=Buffer.from(decodePDFRawStream(other.getPage(0).node.Contents().lookup(0)).decode()).toString();
  assert(stream.includes(Buffer.from('Rubin').toString('hex').toUpperCase()));
  assert.equal(other.getPage(0).node.normalizedEntries().XObject.keys().length,1);
  await assert.rejects(confirmationPdf({...booking,quote:{selection:{...selection,providerId:133683},price}},print),/invalid_apartment/);
  const extended={...booking,quote:{selection,price:{...price,lines:Array(12).fill(lines).flat()}}};
  assert((await PDFDocument.load(await confirmationPdf(extended,print))).getPageCount()>1);
 }
});
