# 7.13-C.4a · Gemeinsamer Reisepreis und Kurzvergleich

Entwicklung auf `work/7.13-c4a-reisepreis` ab `fb79d305ef45be6e80a79229a9538e54b7be96be`. Der bisherige Teststand bleibt online. Die Aufnahmen zeigen ausschließlich synthetische Preise und Belegungen.

## Bedienung

Nach gültiger Datumsauswahl im Kalender steht der Vergleich direkt unter der betreffenden Apartmentkarte. Eine Änderung der Reisegruppe in einem anderen Kalender versetzt ihn zu dieser Karte. Die sechs anderen Apartments sind über ihren Namen, den Farbpunkt und den Pfeil erreichbar. Der Pfeil führt zum Kalender, auch bei fehlender Eignung. Ein aktiver Filter wird bei Bedarf auf „Alle Apartments“ zurückgesetzt. Per Tastatur lässt sich der Vergleich über die Überschrift auf- und zuklappen.

Bei zentraler Auswahl erscheint dieselbe Übersicht einmal mit allen sieben Apartments unter dem Einstieg. Der Suchknopf öffnet weiterhin die bestehende Ergebnisübersicht. Auch dort steht nun der Gesamtpreis einschließlich regulärer Kurabgabe an erster Stelle. Die Kompaktansicht der Ausstattung, weitere Filter, Sortierung und „Nur Unterschiede“ bleiben C.4b vorbehalten.

## Preis und Verfügbarkeit

- Die bestehende Schnittstelle liefert alle sieben Ergebnisse mit einer Anfrage. Der Browser prüft Zeitraum, Belegung, Vollständigkeit, eindeutige Apartment-IDs, zulässige Statusangaben, Mindestdauer, Währung und Centbeträge. Eine ungültige Sammelantwort gibt keine Preise frei. Ein gültiger Einzelstatus wie „Preis derzeit nicht abrufbar“ betrifft nur das betreffende Apartment.
- Kalender und Kurzvergleich teilen eine Antwort im Arbeitsspeicher. Eine neue Auswahl entfernt alte Preise und Weiterleitungen sofort. Eingaben innerhalb von 180 ms werden zusammengefasst. Abgebrochene und verspätete Antworten dürfen die aktuelle Auswahl nicht überschreiben. Ein Fehler erfordert eine bewusste Wiederholung.
- Die Startseite und die bestehende Ergebnisübersicht nutzen dieselbe Angebotsprüfung und Berechnung. Der bewusste Seitenwechsel lädt ein frisches Angebot. Eine zwischenzeitliche Preisänderung kann daher einen anderen Betrag ergeben. Keine Preise im Link oder im dauerhaften Browserspeicher.
- Grundpreise im Kalender bleiben unabhängig von der Personenzahl. Die Aufenthaltsabfrage verwendet weiterhin die reguläre Belegung ab drei Jahren. Für die Kurabgabe zählt die angegebene Altersaufteilung. Zusätzliche Kinderaufschläge werden nicht erfunden. Unterschiede zwischen Kinder- und Erwachsenenaufschlägen in Smoobu sind vor einer öffentlichen Freigabe zu klären.
- Einmaliger Kurzreisezuschlag und reguläre Kurabgabe laufen über die bisherigen Rechenfunktionen. Ohne bekannte Kurabgabe gibt es keine bestätigte Gesamtsumme. Optionale Extras folgen gesondert. Die Detailseite und die geschützte Buchung behalten ihre eigenen verbindlichen Prüfungen.
- Bei einer Kalenderauswahl werden die Nächte bis ausschließlich zum Abreisetag überprüft. Bei anderen Apartments ist das gemeinsame Aufenthaltsangebot maßgeblich. Bekannte abweichende Belegungen, unklare Tagesdaten oder Mindestaufenthalte verhindern die Freigabe am betroffenen Kalender. Für den Vergleich werden keine zusätzlichen, noch unsichtbaren Monatsraster angefordert.

## Abrufbedarf und Grenzen

Die vorhandenen Grenzen gelten pro Serverprozess für alle Gäste gemeinsam. Sie wurden unverändert gelassen. Der lokale HTTP-Test verwendet einen isolierten Dienst mit künstlich offengehaltenen Antworten. Er testet die Begrenzung ohne Smoobu-Last.

| Vorgang | Bedarf bzw. Ergebnis |
| --- | --- |
| Vollständige Reiseauswahl | Eine gemeinsame Angebotsanfrage für sieben Apartments |
| Auf- und Zuklappen oder Sprung zu einem bereits geladenen Kalender | Keine neue Angebotsanfrage |
| Sieben Kalender im selben Monat und ein zusätzlicher Monat bei Saphir | Acht Monatsabrufe im Browserablauf |
| Vier Gäste mit je sieben neu geladenen Monaten | Rechnerisch 28 von 30 Kalenderabrufen im selben Minutenfenster |
| Vier Gäste mit je acht neu geladenen Monaten | Rechnerisch 32 Abrufe, zwei über der Grenze bei sonst leerem Fenster |
| Gleichzeitige Angebote | Vier gleichzeitig zugelassen, fünftes mit HTTP 429 und 60 Sekunden Wartehinweis abgewiesen |
| Getrennte Minutenfenster | Test des 30. und 31. Abrufs bei Kalender und Angebot |

Der Monatszähler greift vor dem Servercache. Ein Cachetreffer reduziert die Last bei Smoobu, verbraucht aber weiterhin einen Abruf am Kalenderdienst. Die Gegenüberstellung ist eine Kapazitätsrechnung, keine Messung realer Gäste oder von Smoobu-Latenzen. Der Gast muss bei erschöpftem Budget gegebenenfalls warten. Keine automatische Fehlerschleife. Vor einer Öffnung für größere Besucherzahlen empfehlen wir eine gesonderte Auswertung aggregierter 429-Antworten.

Die Kalender berücksichtigen die verbleibende Gültigkeit anhand der Serverzeit. Angebote laufen spätestens fünf Minuten nach Beginn des Abrufs ab. Verdeckte Fenster starten keine periodische Abfrage. Die Aufenthaltsantwort enthält keinen eigenen Provider-Zeitstempel. Ein upstream veralteter, aber formal gültiger Betrag ist im Browser allein nicht erkennbar. Die erneute serverseitige Prüfung bleibt erforderlich.

## Prüfprotokoll vom 13.12.2026

Alle Prüfungen liefen lokal mit isolierten Daten. Keine echte Smoobu-Abfrage, keine Änderung an der vorhandenen Testdatenbank, keine Veröffentlichung.

| Prüfung | Ergebnis |
| --- | --- |
| `npm run test:apartments` | Bestehende Angebots-, Reisegruppen-, Kalender-, Cache-, HMAC- und Grenztests sowie zusätzlicher Paralleltest bestanden |
| `npm run test:booking` | 37 bestanden, 0 fehlgeschlagen, 0 übersprungen |
| `python3 -B -m unittest discover -s scripts/contact -p 'test_*.py'` | 6 bestanden |
| `npm run build` | Erfolgreich, einschließlich Vorschauprüfung, 15 HTML-Seiten, 40 Kurabgabenfällen, Kalenderaktualisierung und neuem Vergleichstest |
| `scripts/check-trip-comparison.mjs` | Alle sieben Antwortzustände, Reihenfolge, ungültige Beträge, IDs, Währung, Antwortalter, Ausfall, 429, Wiederholung, neue Belegung, Ablauf und schnelle Eingaben bestanden |
| `scripts/check-interactive-calendars.mjs` | Chromium und WebKit unter Linux bei 1440, 768, 390 und 320 px bestanden. Jahreswechsel, Abreise zu Belegungsbeginn, Gruppensynchronisierung, Zielparameter, Preisübereinstimmung und Sprung zu Rubin geprüft |
| Derselbe Browserlauf mit Ausgabeordner und `--layout` | Je Browser sieben Apartments bei 20 Breiten vor und nach Preisanzeige. Auswahl und Positionsprüfung in jedem Kalender bei 768 px. Alle bestanden |
| `scripts/check-home-results-browser.mjs` | Chromium bei allen vier Hauptbreiten bestanden. Einstieg, Reihenfolge, gesperrte Preise und Reiseparameter bei der Rückkehr geprüft |
| Zusätzlicher isolierter Statusvergleich | WebKit bei allen vier Hauptbreiten bestanden. Belegung, Mindestaufenthalt, unbekannter Preis und zu große Gruppe neben bestätigtem Preis |

Die Layoutbreiten waren 320, 390, 559, 560, 561, 680, 681, 700, 701, 768, 780, 781, 849, 850, 851, 949, 950, 951, 952 und 1440 Pixel. Die vollständige WebKit-Reiseprüfung lief vor der letzten Positionskorrektur. Danach wurden das Layout, die Position des gewählten Tages und die gemischten Statusangaben in WebKit erneut geprüft. Die persönliche Safari-Abnahme bleibt separat.

Bei den Zwischenprüfungen blockierte die Vorschau inline gesetzte Farbpunkte. SVG-Füllungen verwenden jetzt die zentralen Statistikfarben ohne CSP-Änderung. Ein Versatz um etwa 26 Pixel bei der WebKit-Auswahl wurde durch frühere Messung und unmittelbaren Ausgleich der Höhenänderung oberhalb des sichtbaren Kalenders behoben. Die Positionsprüfung erlaubt weniger als drei Pixel Abweichung. Bei den ersten parallelen Testläufen gab es Zeitüberschreitungen, eine während des Neubaus fehlende HTML-Datei und einen Zugriff nach dem Schließen des Testfensters. Getrennte Build-Verzeichnisse und die Prüfung auf ein verbundenes Element ermöglichten die vollständigen Abschlussläufe.

## Abnahmeaufnahmen

Die ersten beiden Spalten mit Aufnahmen zeigen drei Nächte über den Jahreswechsel für zwei Erwachsene. Bei Saphir ergeben 300 € Unterkunft, 85 € Kurzreisezuschlag und 32 € Kurabgabe insgesamt 417 €. Die Statusaufnahmen zeigen einen anderen Testzeitraum mit drei Erwachsenen. Alle Werte sind Testdaten.

| Breite | Kurzvergleich | Ausführliche Ansicht | Unterschiedliche Statusangaben |
| --- | --- | --- | --- |
| 1440 px | [Vergleich](kurzvergleich-1440.jpg) | [Apartment und Kalender](kalender-1440.jpg) | [Status](status-1440.jpg) |
| 768 px | [Vergleich](kurzvergleich-768.jpg) | [Apartment und Kalender](kalender-768.jpg) | |
| 390 px | [Vergleich](kurzvergleich-390.jpg) | [Kalender](kalender-390.jpg) | |
| 320 px | [Vergleich](kurzvergleich-320.jpg) | [Kalender](kalender-320.jpg) | [Status](status-320.jpg) |
