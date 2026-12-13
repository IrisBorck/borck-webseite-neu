# Apartmentvergleich · 7.13-C.4b

Entwicklungsstand vom 13.12.2026 auf `work/7.13-c4b-apartmentvergleich`, direkt ab [C.4a](https://github.com/IrisBorck/borck-webseite-neu/commit/2c1b8ff1c194addcfe55f6be19e347a81f2f87d2). Keine Bereitstellung.

## So lässt sich der Vergleich beurteilen

In der vorhandenen Apartmentübersicht „Alle vergleichen“ öffnen oder auf den Karten eine Auswahl treffen. Die Schaltflächen über der Tabelle ergänzen oder entfernen einzelne Apartments. „Nur Unterschiede“ blendet übereinstimmende Merkmale aus. Reisepreis und Verfügbarkeit bleiben auch bei gleichem Ergebnis sichtbar. Schließen behält die Auswahl, „Auswahl aufheben“ löscht sie. Die Auswahl der Vergleichsspalten gilt auf der aktuellen Seite.

Alle gesetzten Ausstattungsfilter müssen gemeinsam zutreffen. Passende Apartments stehen zuerst, innerhalb der Gruppen haben verfügbare Angebote Vorrang. Danach greift die gewählte Sortierung nach Gesamtpreis, Größe, Schlafplätzen oder Name. Auch bei null Treffern bleiben alle sieben Apartments erreichbar. Die Zahl der Filtertreffer und die Zahl der verfügbaren Apartments beschreiben verschiedene Kriterien.

Am Smartphone passen zwei Apartments nebeneinander, mit der jeweiligen Zeilenbezeichnung darüber. Bei mehr Spalten bleibt beim seitlichen Scrollen die Merkmalsbezeichnung sichtbar. Das spart Platz, erfordert aber Wischen. Für eine direkte Gegenüberstellung auf kleinen Displays empfehlen wir zwei Apartments.

## Daten und offene Fragen für Iris

Fotos, Wohnfläche, Etage, Schlafzimmer, Außenbereich und Kapazität stammen aus dem vorhandenen Apartmentbestand in `src/data/home.ts` mit der Belegungszuordnung aus `apartment-search.mjs`. Ergänzende Angaben in `src/data/apartment-comparison.ts` wurden mit den Beschreibungen des Hauses abgeglichen. Die Küche zeigt eine Auswahl der Ausstattung.

| Apartment und Quelle | Schlafmöglichkeiten und Hinweise |
| --- | --- |
| [Saphir](https://www.nordsee-buesum-fewo.de/saphir) | Doppelbett und Etagenbett, Terrasse, Gartenblick |
| [Rubin](https://www.nordsee-buesum-fewo.de/rubin) | Doppelbett und Etagenbett. Bitte Bettbreite klären. Der Projekttext nennt 200 cm, die bestehende Beschreibung 180 cm. Im Vergleich steht keine Breite. Ist ein Geschirrspüler vorhanden? |
| [Opal](https://www.nordsee-buesum-fewo.de/opal) | Doppelbett und Etagenbett, zwei Balkone, Mini-Geschirrspüler |
| [Türkis](https://www.nordsee-buesum-fewo.de/tuerkis) | Doppelbett und Etagenbett, kleiner Balkon, Deichblick |
| [Topas](https://www.nordsee-buesum-fewo.de/topas) | Doppelbett und drei Einzelbetten, Deich- und Meerblick, Mini-Geschirrspüler |
| [Bernstein](https://www.nordsee-buesum-fewo.de/bernstein) | Doppelbett, eigener Eingang mit einer Stufe, kein Geschirrspüler |
| [Smaragd](https://www.nordsee-buesum-fewo.de/smaragd) | Zwei Einzelbetten, eigener Eingang über offene Stahltreppe. Ist ein Geschirrspüler vorhanden? |

Die beiden ungeklärten Geschirrspüler erscheinen als „Nicht bestätigt“. Mini-Geräte zählen beim Filter mit und sind in der Tabelle als „Mini“ gekennzeichnet. Bei fehlenden besonderen Zugangshinweisen steht „Keine Angabe“. Daraus lässt sich keine Barrierefreiheit ableiten. Einzelbetten meint separate Betten und schließt Etagenbetten aus.

## Preise und Abrufbedarf

Die bestehende Suche wertet ein gemeinsames Angebot für alle sieben Apartments aus. Karten und Vergleich erhalten denselben Centbetrag aus `stayPrice` mit regulärer Kurabgabe und gegebenenfalls einmaligem Kurzreisezuschlag, ohne Extras. Ein fehlender Gesamtpreis wird nicht geschätzt. Ohne vollständige Reise entfällt die Preiszeile und die Preissortierung ist gesperrt. Änderungen entwerten alte Ergebnisse sofort. Die Übernahme in die Detailansicht nutzt die vorhandenen Reiseparameter.

Die Ergebnisübersicht lädt bei vollständiger Reise einmal für alle Apartments. Beim Wechsel von der Startseite kann dort bereits eine eigene Abfrage erfolgt sein. Die Seiten teilen die Angebotslogik, keinen seitenübergreifenden Browsercache. Filter, Spaltenauswahl, Sortierung und „Nur Unterschiede“ brauchen keine zusätzliche Preis- oder Kalenderabfrage.

Die [Belastungsgrenzen aus C.4a](../abnahme-713c4a/README.md) gelten weiter. Vier Gäste mit je acht Kalenderabrufen in derselben Minute kämen rechnerisch auf 32 bei 30 erlaubten Abrufen je Prozess. Der Cache spart vorgelagerte Arbeit, sein Treffer zählt mit. Für Angebote gelten ein getrenntes Minutenlimit von 30 und maximal vier parallele Abrufe. Vor der Produktivfreigabe sind reale Lastspitzen und mögliche unterschiedliche Kinder- und Erwachsenenaufschläge zu klären. Keine eigenen Aufschläge ergänzt. Der Dienst muss vor dem Abschluss erneut prüfen.

## Abnahmeaufnahmen

Die Aufnahmen zeigen das lokal gebaute Verzeichnis mit Originalfotos und simulierten Angeboten für den 8. bis 15. März 2027. Die Zahlen sind ausschließlich Testfälle. Saphir ist absichtlich belegt, für Bernstein und Smaragd ist die Gruppe zu groß.

| Ansicht | Abnahmebilder in Chromium |
| --- | --- |
| Alle sieben Apartments nach Gesamtpreis | [1440 px](alle-1440.jpg) |
| Kacheln mit Balkon- und Geschirrspülerfilter | [1440 px](uebersicht-1440.jpg) |
| Opal und Topas mit allen Merkmalen | [1440 px](vergleich-1440.jpg) · [768 px](vergleich-768.jpg) · [390 px](vergleich-390.jpg) · [320 px](vergleich-320.jpg) |
| Nur Unterschiede | [1440 px](unterschiede-1440.jpg) · [390 px](unterschiede-390.jpg) |

## Prüfprotokoll

Die Abläufe verwenden lokale Testdaten, abgefangene Schnittstellenanfragen und isolierte Simulationsdatenbanken. Weder der VPS noch der tatsächliche Smoobu-Bestand wurden für diese Prüfungen benötigt. Die Browserläufe unter Linux ersetzen keine persönliche Prüfung in Safari.

| Prüfung | Ergebnis |
| --- | --- |
| `npm run test:apartments` | Bestanden. Preisregeln, Zeitgrenzen, HMAC, HTTP, Kapazität, Altersgruppen, Extras, Übergabe, Preis- und Währungssperren, Cache, Ausfälle, parallele Abrufe, Grenzen 4/5 und 30/31 |
| `node --test --test-concurrency=2 scripts/booking/*.test.mjs` | Alle 37 bestanden, keine übersprungen |
| `python3 -B -m unittest discover -s scripts/contact -p 'test_*.py'` | Alle sechs bestanden |
| Buchungsfenster | Berliner Frist, Zeitumstellungen, Jahreswechsel, Teilangaben und Kontaktlinks bestanden |
| `npm run build` | Vorschau mit Indexierungsschutz, 15 geprüfte HTML-Seiten, 40 Kurabgabenfälle, Saphir-Interaktionen, sieben Kalender, Preisaktualisierung und Kurzvergleich bestanden |
| Verzeichnis ohne Reise im Build | Preiszeile und Preissortierung gesperrt, aktive Filter kombiniert, unbekannte Ausstattung unterschieden, Auswahl ohne Netzabruf gelöscht |
| `scripts/check-home-results-browser.mjs` | Chromium und WebKit bestanden bei 1440, 768, 390 und 320 px. Zusätzlich 649, 650, 651, 999, 1000 und 1001 px bei geöffneter Zweierauswahl. Die Tabelle blieb in der Seitenbreite, identische Merkmale verschwanden, Reisepreise blieben sichtbar |
| Angebotsabfragen im Verzeichnistest | In beiden Browsern pro Einstieg mit vollständiger Reise genau eine im Verzeichnis, keine weitere durch den Vergleich. Einschließlich der vorherigen Eingaben auf der Startseite wurden insgesamt zwei bis drei gezählt |
| `scripts/check-interactive-calendars.mjs` | Chromium und WebKit bei 1440, 768, 390 und 320 px bestanden. Sieben Kalender, acht Monatsabrufe, Monatswechsel, belegte Nacht und Abreise, Gruppenwechsel und Gesamtpreis |
| Kalenderlauf mit `--layout` | Beide Browser bestanden. Sieben Apartments bei je 20 Breiten vor und nach Preisanzeige und mit Gruppenwechsel |
| `scripts/check-booking-preview.mjs` | Chromium und WebKit bei 1440, 390 und 320 px bis 200 % Schrift bestanden |
| `npm run test:booking:browser` | Desktop und Mobil bestanden, lokale Simulation mit Neuladen und Überlaufprüfung |
| `npm run build:production:check` | Reiner lokaler Kontrollbau, 15 HTML-Seiten und sieben Wohnungsidentitäten bestanden. Keine Veröffentlichung |
| `scripts/booking/direct-browser.mjs` | Vollständiger Lauf in Chromium und WebKit bei 1440, 390 und 320 px bestanden. Übergabe aus der lokalen Pages-Nachbildung bei 1440 px, Serverangebot, Bestätigung, Wiederaufnahme, Zugriffsschutz, Verwaltung, Notiz, CSV und Test-XML |

### Einordnung der Browserläufe

Für WebKit wurden die Vergleichs- und Kalenderläufe mit `CALENDAR_WEBKIT=1`, die beiden Formular- und Direktbuchungsläufe mit `PREVIEW_WEBKIT=1` ausgeführt. Die Kalenderbreiten waren 320, 390, 559, 560, 561, 680, 681, 700, 701, 768, 780, 781, 849, 850, 851, 949, 950, 951, 952 und 1440 px.

Erste parallele Läufe erreichten Zeitlimits. Der Vorschautest beobachtet den 200 ms sichtbaren Status nun vor Enter. Der Übergabetest prüft den Saphir-Link anhand von Beschriftung und vollständiger Zieladresse. In einem WebKit-Vorlauf kam der 03. statt des 07.12.2026 an. Die längere Reise erklärte die Kurabgabe von 67,20 € statt 44,80 €. Der Test wartet jetzt auf das vollständige Laden und kontrolliert beide Daten in Formular und URL vor und nach dem Übergang. Der Abschlusslauf bestätigte den 07.–14.12. und 657,80 € inklusive Extras. Bei persönlicher Safari-Abnahme bitte die Eingabe direkt nach dem Seitenwechsel mitprüfen. Ein Fehler im realen Safari ist damit weder nachgewiesen noch ausgeschlossen.

Der WebKit-Direktlauf verwendet reduzierte Bewegung. Nach einem Klick während des Scrollens wird die Zahlungsoption im Test vor dem Anklicken mittig in den sichtbaren Bereich geholt. Alle fachlichen Prüfungen bleiben aktiv. Es gab keine Änderung an der Buchungs- oder Preislogik.
