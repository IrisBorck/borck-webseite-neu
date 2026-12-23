# 7.14-G.4 · Reiseführer für Büsum

Stand 23. Dezember 2026. Lokal gebaut und geprüft. Ein Produktionsbuild hier ist eine lokale Ausgabe für die Abnahme. Eine Veröffentlichung oder Änderung an Buchungen und Versand ist damit nicht verbunden.

## Gästeausgabe

Der Menüpunkt „Reiseführer“ und der Link im Fußbereich führen zur vorhandenen Seite `/reisefuehrer/`. Die drei Fußwege behalten ihre Sprungziele `#deich`, `#lagune` und `#hundestrand`. Der gleichnamige Ausflug hat ein eigenes Ziel `#tipp-lagune`.

| Bestand | Ergebnis |
| --- | --- |
| Orte und Angebote | 40, davon 13 in der Gastronomie |
| Auswahl | 14 Themen und 7 Gastronomierubriken, Gebiet und Sortierung |
| Entfernungen | 17 ungefähre Luftlinien. Der Filter bis 50 km schließt Ziele ohne Entfernungsangabe aus. |
| Karte | 11 nummerierte Ziele und das Haus als Ausgangspunkt |
| Termine | 68 einzeln änderbare Termine, am 23.12.2026 davon 66 aktuell oder künftig |

Bis 760 Pixel Breite beginnt die Ansicht mit der Liste. Höchstens sechs Treffer sind zunächst sichtbar. Der Knopf nennt die gefilterte Gesamtzahl, entfällt bei sechs oder weniger Treffern und bringt beim Einklappen zur alten Position zurück. Auf größeren Bildschirmen stehen Karte und Liste nebeneinander. Auswahl und Sortierung gelten für beide. Der zuletzt geöffnete Tipp ist hervorgehoben. Ziele ohne Kartenpunkt bleiben in der Liste erreichbar. Die Liste funktioniert auch mit blockierter Karte und ohne JavaScript über aufklappbare Texte.

„Gut zu wissen“ öffnet direkt die Tipps zum Krabben-Express, zur Meerzeit, zur Bibliothek am Meer und zum Parkplatz P1. Für ein zweites Auto nennt der Tipp Neuenkoog 1 neben Adventure-Golf und verweist auf die Beschilderung. Verfügbarkeit, Gebührenfreiheit und längeres Parken werden nicht zugesagt. Der Ladepunkt bleibt separat. „Mit Hund“ empfiehlt Bernstein mit eigenem Eingang und einer Stufe. Die Rückkehr zur vorher gewählten Wohnung bleibt unabhängig davon.

## Bildrechte und Daten

Für die genaue Herkunft und Weiterverwendung der vorgelegten gerenderten Karte sowie des Standbildes aus dem Kutterfilm lag kein eindeutiger Nachweis vor. Verwendet werden die eigene kräftige, schematische Übersicht `public/images/guide-buesum.svg` und das vorhandene Hausfoto mit Blick aus Topas. Ein Straßen- oder Wegeplan für die Navigation ist die Übersicht nicht. Verwendet werden dieselben relativen Bildpositionen der elf Ziele. Der jederzeit sichtbare [OpenStreetMap-Quellenvermerk mit ODbL-Hinweis](https://www.openstreetmap.org/copyright) gehört zur Karte. Grundlage sind die [Hinweise der OpenStreetMap Foundation](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines). Es gibt keinen Abruf externer Kartenkacheln.

Die Gästeausgabe besteht aus lokalem HTML, CSS, JavaScript und lokalen Bildern. Weder private Pflegekopien, interne Quellenlisten und Rohdaten noch die Simulationsdatei gehören in Git oder die Website. Anbieter, OpenStreetMap und Google Maps werden erst durch bewusste Auswahl aufgerufen, mit `noopener noreferrer` und `no-referrer`. Routen verwenden die öffentliche Hausanschrift und das gewählte Ziel. Der Reisezeitraum und die Zahl der Gäste gelangen nicht in diese Links.

Am 23.12. wurden die 59 verschiedenen HTTPS-Ziele der Tipps und Termine abgeglichen. Für 54 lag eine direkte HTTP-Antwort 200 vor, einschließlich der [Marktsatzung im amtlich verlinkten PDF](https://www.amt-buesum-wesselburen.de/medien/dokumente/marktssatzung_v2026.pdf?20251222115600=#page=1). Für Phänomania, zwei Tapas-Seiten, Café Bohne und Café Gretchen erfolgte der Abgleich über öffentlich auffindbare Betreiberseiten. Zusätzlich gibt es zwei Telefonlinks und 38 Routenlinks zu 36 Zielen, die technisch geprüft wurden. Es wurden keine Anrufe getätigt. Für die [Helgoland-Winterfahrten](https://www.adler-eils.de/schiffstouren/winterfahrten.html) am 28.–30.12.2026 war die Abfahrt um 9.45 Uhr ausgewiesen. [Fahrplanänderungen](https://www.adler-eils.de/reiseinformationen/fahrplanaenderungen/) vor der Fahrt erneut prüfen. Ein erfolgreicher Linkabruf bescheinigt weder eine bestimmte Öffnungszeit noch Durchführung, Verfügbarkeit oder künftige Preise.

Beim Abgleich der Einzelausgaben stimmten alle 40 Ortskennungen, Themen, Zuordnungen, Bildpositionen und Luftlinien mit der freigegebenen Auswahl überein. Alle 68 Terminkennungen, Titel, Kalendertage, Anfangs- und Endzeiten sowie Veranstalter- und Fahrplanlinks stimmen mit der Übergabe überein. Die Reederei nannte auch die acht weiteren Abfahrten vom 28. bis 31. Dezember. Die vier Märztermine der Testreise waren mit Uhrzeit in den Angeboten der Schutzstation enthalten. Das abgelaufene Angebot „Watt für Einsteiger“ vom 20. Dezember stand dort nicht mehr im laufenden Programm. Es ist nur bei ausdrücklicher Datumssuche als früherer Termin zu finden.

## Pflege einer Änderung

1. Die letzte geprüfte Arbeitskopie privat sichern. Änderungen und Nachweise zuerst dort am einzelnen Tipp oder Termin anhand der stabilen Kennung prüfen. Quellenvermerke, persönliche Daten, interne Hinweise und ungeklärte Positionen bleiben privat.
2. Nur den freigegebenen Gästetext und geprüfte öffentliche Ziele übernehmen. In `src/data/guide/places.json` stehen die Tipps und Rubriken, in `src/data/guide/edition.json` die Einleitung, praktischen Hinweise und die Empfehlung. Fehlende Entfernungen oder Bildpositionen können entfallen. `route` nur für bestätigte Ziele aktivieren.
3. In `src/data/guide/events.json` bündeln gleichlautende Angebote ihre Termine in `dates`. Die Kennung `id` bleibt bei Verschiebungen erhalten. Den Anfang in `firstDate` und nur einen abweichenden letzten Tag in `lastDate` als JJJJ-MM-TT eintragen. Uhrzeiten in `startTime` und gegebenenfalls `endTime` als HH:MM in Berliner Ortszeit führen. Ändert sich der Inhalt nur an einem Tag, diesen in eine eigene Gruppe verlegen. Bei Ausfall nur den betroffenen Termin entfernen und Nachbartage kontrollieren.
4. Eine neue lokale Vorschau bauen und die betroffenen Filter, Details, Nachbartage und Links vergleichen. Bei geänderten Beständen die erwarteten Zahlen in den Tests nach fachlichem Abgleich fortschreiben. Die private Einzeldatei muss nach Änderungen neu erzeugt werden. Der Stand davor bleibt zum Rückwechsel erhalten.

## Nachvollziehbare Prüfung

```sh
npm run build
node scripts/check-guide-navigation.mjs dist
npm run build:production:check
node scripts/check-guide-navigation.mjs dist-production production
```

Die Browserprüfung arbeitet mit lokal beantworteten Anfragen, künstlichen Preisen und einer festen Testuhr. Sie prüft bei 320, 390 und 1440 Pixeln den Einstieg über das Menü, Filter und Detailansichten, Positionsrückkehr, Ausfall der Karte und die Suche. Ohne JavaScript bleiben die 40 Tipps aufklappbar. Die Terminsuche prüft die Ortszeit auch bei abweichender Browserzeitzone. Eine ausdrücklich gewählte vergangene Zeitspanne zeigt frühere Angebote nur mit entsprechendem Hinweis. Ohne Startdatum entfallen abgelaufene Einträge sowie bereits gestartete Einzeltage mit bekannter Startzeit und unbekanntem Ende.

| Stichprobe | Erwartung |
| --- | --- |
| 28.–31.12.2026, Schiff | 11 Abfahrten |
| 08.–15.03.2027, alle Themen | Zwei Termine am 12., je einer am 14. und 15. |
| 05.–06.06.2027, Poolparty | Ein Ereignis von 19 bis 1 Uhr des Folgetags, an beiden Tagen auffindbar |
| 01.–14.08.2027, alle Themen | Sechs Termine, darunter zwei getrennte Markttage am 7. und 8. |
| Ungültige Reihenfolge und leere Suche | Verständlicher Hinweis und Zurücksetzen nur der Terminsuche |

Für alle sieben Wohnungen führt der Test bei 390 und 1440 Pixeln zum Hundestrand und zurück. Bei Topas wechselt der Belegungskalender vorab auf April. Danach übernimmt die Terminsuche auf Wunsch die Reise vom 8. bis 15. März 2027 und wird anschließend auf den 14. März eingegrenzt. Beim Rückweg bleiben Topas, die März-Reise, je eine Person in jeder der drei Altersgruppen, der angezeigte Reisepreis, April, der Meerblickfilter und der Vergleich Topas/Rubin samt Unterschiedsansicht erhalten. Das ist ein Chromium-Nachweis unter Testbedingungen. Safari auf echten Geräten und ein produktiver Anbieterabruf sind davon nicht erfasst.
