# Tagespreiskalender Saphir · Paket 6.1

## Datenherkunft und Geltungsbereich

Im lesenden Abgleich über den vorhandenen VPS entsprach die Tagesratensumme für Saphir bei zwei Gästen dem Aufenthaltsangebot in Euro, auch über einen Tarifwechsel. Bei vier Gästen enthielt das Angebot einen Belegungsaufschlag. Der Kurzreisezuschlag gehört weiterhin zur konkreten Preisprüfung. Die Tagesantwort weist keine eigene Währung aus. Zwei geprüfte Tagesdatensätze je Apartment waren auch für sieben Apartments gemeinsam erhältlich. Nur die Preisbasis von Saphir ist für die Anzeige bestätigt. Rabattfälle bleiben offen.

Mindestdauer kann einen Aufenthalt trotz freier Nächte ausschließen. Am Anfang einer nicht verfügbaren Nacht war eine Abreise möglich. Die geprüften Bestandsgrenzen stimmten mit der Verwaltungsansicht überein. Innere Reservierungswechsel bei durchgehend fehlendem Bestand lassen sich daraus nicht ableiten.

## Schnittstelle und Ausfallverhalten

Der bestehende Node-Lesedienst akzeptiert GET /calendar mit genau einem stabilen Apartmentbezeichner und einem Monat, beispielsweise apartment=saphir und month=YYYY-MM. Zulässig sind der aktuelle Berliner Monat und die folgenden 17 Monate. Die Oberfläche leitet die öffentliche URL als Geschwisterpfad der konfigurierten Verfügbarkeits-URL ab. Herkunftsprüfung und eine eigene Begrenzung auf 30 Kalenderzugriffe pro Minute schützen den Dienst; die konkrete Angebotssuche behält ihr eigenes Kontingent.

Smoobu GET /api/rates erhält die zentrale numerische Apartment-ID und genau einen Monat plus Vortag zur Grenzermittlung. Es werden ausschließlich die benötigten Tagesfelder übernommen. Eine laufende Abfrage je Apartment und Monat wird geteilt. Gültige Antworten verbleiben fünf Minuten im Arbeitsspeicher, Browserantworten sind no-store. Nach Ablauf erfolgt eine erneute Abfrage. Bei Ausfall werden keine alten Beträge angezeigt. Eine abgelaufene noch vorliegende Antwort wird als veraltet gemeldet. Das bestehende Widget kann über den aufklappbaren Rückfallbereich geladen werden.

Die Antwort enthält apartment, month, currency, baseGuests, updatedAt, expiresAt und days. Jeder Tag enthält date (ISO), availability (available/unavailable/unknown), priceCents (Ganzzahl oder null), priceStatus (known/unknown), minimumNights (Ganzzahl oder null) und boundary (start/end/null aus zwei bekannten benachbarten Nachtzuständen). Unbekannte Werte bleiben offen. Fehlende Mindestdauer bedeutet keine bestätigte Regel. Reservierungsgrund und personenbezogene Daten gehören nicht zum Modell. Die Antwort ist kein verbindliches Angebot.

## Gestaltung und Prüfung

Die statische Überschrift, Einführung und Preisbasis bleiben ohne API lesbar. Die HTML-Tabelle enthält Spaltenüberschriften, ISO-Datumsangaben und ausführliche zugängliche Texte. Vorherige Nächte werden durchgestrichen, fehlender Bestand durch ein Kreuz, unbekannte Angaben durch ein Fragezeichen dargestellt. Die diagonal eingefärbten Grenzen kennzeichnen ausschließlich Bestandswechsel. Tageszellen dienen der Orientierung. Navigation erfolgt mit nativen Schaltflächen, Monatswechsel und Fehler werden als Status gemeldet. Tagespreise werden nicht in JSON-LD eingebettet.

Kontrastverhältnisse nach relativer sRGB-Luminanz: Seegrün auf Navy 4,84:1, Navy auf freier Fläche 11,40:1, Navy auf Rot 4,80:1, Navy auf Aqua 11,09:1, weiße Pfeile und Fokus auf Navy 12,00:1. Seegrün auf heller Fläche dient als Akzent. Die Navigationsflächen sind mindestens 44 × 44 CSS-Pixel groß.

Der Build enthält die vorhandenen Saphir-, SEO-, Kurabgaben- und Interaktionsprüfungen. npm run test:apartments führt zusätzlich synthetische Kalendertests aus, unter anderem zu HMAC, Schaltjahr, Grenztagen, Tarifwechsel, Datenlücken, Ablauf des Cache und parallelen Zugriffen. Die bestehenden Buchungstests wurden lokal ausgeführt. Lokale Chromium-Abnahme bei 1440, 390 und 320 Pixeln umfasst Tastaturnavigation, zugängliche Beschriftung, Erfolg, veraltete Antwort und Laden der Widget-Hilfsseite. Zusätzlich wurde die Kalenderbreite bei 320 Pixeln mit vergrößerter Schrift geprüft. Das externe Widget wurde dabei nicht live geladen. Eine manuelle VoiceOver-/Safari-Abnahme und die Prüfung des installierten Dienstes stehen aus.

## Gesonderter Installationsschritt

Nach Freigabe den Iststand des Verfügbarkeitsdienstes unter /opt/aquamarin-api und die effektive nginx-Pfadzuordnung überprüfen. Betroffene Dienstdateien sichern. Die gezielt geprüften Server- und Moduldateien synchronisieren, den bestehenden Lesedienst kontrolliert neu starten und den Kalenderpfad neben /availability über denselben HTTPS-Ursprung erreichbar machen. Einen signierten Monatsabruf, Fehlerzustand und die bisherige Angebotssuche getrennt prüfen. Konfiguration und Dienstdateien müssen auf den vorherigen Stand zurücksetzbar sein. Erst nach separater Freigabe Testseite veröffentlichen und Rückfallwidget im tatsächlichen Browser prüfen.

Abnahmeansichten mit ausdrücklich gekennzeichneten synthetischen Testdaten: [Desktop 1440 px](kalender-abnahme/kalender-1440.png), [Mobil 390 px](kalender-abnahme/kalender-390.png), [Mobil 320 px](kalender-abnahme/kalender-320.png).

## 7.13-A · Vorbereitung für sieben Apartments, 09.12.2026

Ausgangscommit 023783aeb18245cd52cbed738b975f2129548424. Separater Zweig
`work/7.13-a-apartmentkalender`. Die gemeinsame Zuordnung bezieht ID und
reguläre Schlafplätze aus `src/data/apartment-search.mjs`. Kleinkinder werden
nach den bestehenden Reisegruppenregeln separat erfasst. Kapazität und
Referenzbelegung für den Nachtpreis sind zwei verschiedene Angaben.

| Apartment | Smoobu-ID | Reguläre Plätze | Referenzpersonen / Währung der Tagesrate | Unterkunftsangebot für 2 Erwachsene |
|---|---:|---:|---|---:|
| Saphir | 133655 | 4 | 2 / EUR, geprüft | 840 € |
| Rubin | 133683 | 4 | offen | 644 € |
| Opal | 133658 | 4 | offen | 525 € |
| Topas | 133657 | 5 | offen | 630 € |
| Bernstein | 133660 | 2 | offen | 483 € |
| Smaragd | 133659 | 2 | offen | 483 € |
| Türkis (tuerkis) | 133656 | 4 | offen | 840 € |

Lesende Stichprobe über den vorhandenen Verfügbarkeitsdienst, 08.–15.03.2027:
Alle sieben Apartments wurden als verfügbar mit Unterkunftsangebot in EUR
gemeldet. Saphirs Kalender lieferte sieben verfügbare Nächte zu je 120 €;
deren Summe stimmt mit dem Angebot überein. Das sind Momentaufnahmen,
keine Tariftabelle und keine Buchungszusage. Für die anderen sechs gibt der
freigegebene Kalenderendpunkt keine Monatsdaten aus. Ihr Aufenthaltsangebot
belegt weder eine Tagesrate noch deren Referenzbelegung. Die ältere
VPS-Stichprobe mit Rohdaten ist oben dokumentiert.

**Freigabe je Apartment.** Über den autorisierten internen Lesezugang oder
mit Iris die Smoobu-Ratenbasis einschließlich Währung belegen. Tagesratensumme
und Unterkunftsangebot für die Referenzbelegung sowie eine weitere zulässige
Belegung vergleichen, möglichst auch über einen Tarifwechsel. Zuschläge und
Rabatte separat prüfen. Freigegebenen alternativen Widget-Link einschließlich
apartmentbezogener Verifizierung bestätigen. Aktuell ist nur Saphirs
Hilfsseite hinterlegt. Ohne bestätigte Preisbasis lehnt der Lesedienst
die Anfrage ab. Ohne bestätigtes Widget bietet die gemeinsame Komponente
bei Bedarf den persönlichen Kontakt an. Es gibt keinen Rückgriff auf das
Widget oder die Preise einer anderen Unterkunft.

**Isolierte Prüfung.** Nach Installation der Projektabhängigkeiten
`npm run test:apartments` ausführen. Für die sieben Kalenderansichten
anschließend `npm run build` und `npm run test:calendar:views` ausführen.
Die Tests verwenden ausschließlich lokale synthetische Antworten.
Unterschiedliche Preise, Belegungen, Mindestaufenthalte, Monatsgrenzen,
fehlende Daten und abgelaufene Antworten werden pro Wohnung geprüft.
Sieben gleichzeitig eingebundene Kalender verwenden den tatsächlichen
Browsercode in einem isolierten Testdokument. Die Testkonfiguration wird
weder als Website-Seite gebaut noch als Serverfreigabe verwendet.

Vor der späteren Übertragung fehlen die oben genannten Freigaben, der Einbau
auf den sechs Detailseiten sowie deren eigene Gestaltungs- und Funktionsabnahme.
Die geschützte Buchungssimulation bleibt auf Saphir begrenzt.

Prüfergebnis dieses Zwischenstands: Vorschau-Build mit konfigurierter
Lese-URL und Produktions-Prüfbuild erfolgreich. Apartment- und Kalendertests,
sieben isolierte Kalenderansichten, 37 Buchungstests und sechs Kontaktprüfungen
bestanden. Kein Deployment und keine manuelle Prüfung der sechs Detailseiten.
