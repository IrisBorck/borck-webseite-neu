import assert from 'node:assert/strict';
import {termsVersion} from '../src/data/legal-version.mjs';
import {taxSource} from '../src/data/visitor-tax.mjs';
import {previewBase} from '../src/data/site.mjs';

// Check the actual static HTML, including collapsed dialogs and FAQ answers.
export function checkGuestNotices(doc,route,production){
 const text=doc.body.textContent.replace(/\s+/g,' ');
 if(production)assert.doesNotMatch(text,/\bVorschau\b|[Ss]imulation|[Ss]imuliert|Teststand|Testpostfach|Testbuchung|Testdaten|[Ff]ormularvorschau|Berechnungsbasis.{0,80}offen|erfundene Daten/,route);
 if(route==='/agb/'){
  const date=termsVersion.slice(-10).split('-').reverse().join('.');
  assert.ok(text.includes(date),termsVersion);
  if(termsVersion.startsWith('vorschau-'))assert.ok(text.includes('Entwurfsstand: '+date));
  assert.match(text,/Ab 29 Tagen vor Anreise sowie bei Nichtanreise: 90 % des vereinbarten Unterkunftspreises/);
 }
 if(route==='/datenschutz/'){
  assert.equal(text.includes('Teststand')||text.includes('geschützten Simulation'),!production);
  for(const field of ['Smoobu','Kurabgabe und Gästekarten','Digitale Gästekarte','Einwilligung','Mitreisenden','Telefonnummer','Speicherdauer und Löschung'])assert.ok(text.includes(field),field);
 }
 if(doc.querySelector('#tax-info-title')){
  assert.ok(doc.querySelector('a[href="'+taxSource+'"]'));
  assert.ok(text.includes('Für 2027 rechnen wir mit den bisherigen Büsumer Sätzen.'));
 }
 if(!doc.querySelector('[data-booking-preview]'))return;
 const terms=doc.getElementById('booking-summary-terms').textContent.replace(/\s+/g,' ');
 for(const clause of ['bis einschließlich 30 Tage vor Anreise kostenfrei','Ab 29 Tagen vor Anreise sowie bei Nichtanreise','90 % des vereinbarten Unterkunftspreises','Kurabgabe und ersparte Zusatzleistungen','Ersatzvermietung','ersparte Aufwendungen','kein oder ein wesentlich geringerer Schaden','geleistete Zahlungen','Rücktritts- und Kündigungsrechte'])assert.ok(terms.includes(clause),route+' '+clause);
 for(const [kind,path] of [['terms','agb'],['privacy','datenschutz']]){
  const link=doc.querySelector('#booking-summary-'+kind+' a');
  assert.equal(link.getAttribute('href'),(production?'':previewBase)+'/'+path+'/');
  assert.equal(link.target,'_blank');
  assert.ok(link.relList.contains('noopener'));
 }
}
