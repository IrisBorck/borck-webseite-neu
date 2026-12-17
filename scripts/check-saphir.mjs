import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync('dist/apartments/saphir/index.html','utf8');
assert.equal((html.match(/<h1\b/g)||[]).length,1);
assert.match(html,/name="robots" content="noindex, nofollow, noarchive"/);
assert.equal((html.match(/data-photo="/g)||[]).length,6);
assert.equal((html.match(/data-photo-entry/g)||[]).length,14);
assert.match(html,/Alle 14 Fotos ansehen/);
assert.ok(!html.includes('viewer-description'));
assert.ok(!html.includes('Buchungen sind hier noch nicht möglich'));
assert.match(html,/data-preview-handoff[^>]*href="https:\/\/api\.nordsee-buesum-fewo\.de\/pilot\/direct\/"/);
assert.doesNotMatch(html,/data-booking-window|data-booking-frame|https:\/\/booking\.smoobu\.com/);
for(const s of ['Wohn- &amp; Essbereich','Einbauküche','Induktionskochfeld','Backofen mit Mikrowellenfunktion','Geschirrspüler','Kühlschrank mit Gefrierfach','Kaffeemaschine','Wasserkocher','Toaster','Haartrockner','180 cm','90 cm','Etagenbett','Kopfkissen','Bettdecken','SAT-Anschluss','DAB+','Fahrradträger','Münzwaschmaschine','Münztrockner','Babybett','Hochstuhl','Zweiter Hund','Weitere Entfernungen anzeigen','Mehr zu Lage &amp; Anfahrt','Berechnung anzeigen','Zur geschützten Simulation','innerhalb von 7 Tagen nach der Buchungsbestätigung','30 Tage oder weniger','bis einschließlich 30 Tage vor Anreise kostenfrei','3 bis 15 Jahren','bis einschließlich 2 Jahre']) assert.ok(html.includes(s),s);
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'eindeutige IDs');
for(const [,id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id),`Anker ${id}`);
for(const [,url] of html.matchAll(/(?:src|href)="(\/borck-webseite-neu\/[^"#?]*)"/g)) {
 const file = decodeURI(url.slice('/borck-webseite-neu/'.length));
 if(file) assert.ok(fs.existsSync(`dist/${file}`),file);
}
const local = fs.readFileSync('src/scripts/visitor-tax.ts','utf8') + fs.readFileSync('src/lib/visitor-tax.mjs','utf8');
assert.ok(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|postMessage)\s*[.(]/.test(local),'keine Übertragung/Speicherung aus dem Rechner');
console.log('Saphir geprüft: 14 Bilder, sechs Vorschauen, Inhaltsabgleich, Buchungszuordnung, HTML, Anker, Assets, Datensparsamkeit.');

assert.match(html,/Angezeigt werden die Tagesgrundpreise\. Deinen individuellen Reisepreis erhältst du nach Auswahl des Reisezeitraums und der Personenzahl\./);
assert.ok(!html.includes('Dein Reisezeitraum'));
assert.ok(!html.includes('Freie Termine auf einen Blick'));
assert.ok(!html.includes('saphir-travel-dialog'));
assert.equal((html.match(/name="adults16"/g)||[]).length,1);
assert.equal((html.match(/name="children3to15"/g)||[]).length,1);
assert.equal((html.match(/name="infants2"/g)||[]).length,1);
assert.ok(!html.includes('id="tax-adults"'));
assert.ok(!html.includes('id="tax-arrival"'));
assert.equal((html.match(/data-extra=/g)||[]).length,5);
assert.match(html,/Diese Kostenübersicht ist keine Zahlungsaufforderung/);
const calendar=fs.readFileSync('public/calendar/saphir.html','utf8');
assert.match(calendar,/width:18px!important;height:18px!important/);
assert.match(calendar,/width:44px!important;height:44px!important/);
console.log('Saphir-Einstieg geprüft: eine Altersauswahl, reduzierte Kalendertexte, kleine Pfeilbilder/große Klickfläche, fünf Extras-Auswahlen, getrennte Zahlungsdarstellung.');
