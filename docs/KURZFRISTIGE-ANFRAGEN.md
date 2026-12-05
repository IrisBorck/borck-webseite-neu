# Kurzfristige Buchungsanfragen · lokale Abnahme vom 29.11.2026

**Nachtrag zum Serverbetrieb, 29.11.2026:** Die lokal abgenommene Fristregel ist auf dem IONOS-Buchungsdienst installiert. Die Schreibsperre für echte Buchungen bleibt aktiv. Die folgenden Abschnitte dokumentieren die ursprüngliche lokale Abnahme. Dienstprüfung, Sicherung und Rückweg stehen im [VPS-Betriebsstand](VPS-API-SETUP.md).

## Regel und Wartung

Die Berliner Ortszeit gilt unabhängig von der Zeitzone des Gasts. Der Grenzzeitpunkt am Vortag ist einschließlich der vollen Stunde zulässig (derzeit 16:00:00,000). Ab der nächsten Millisekunde ist eine persönliche Anfrage erforderlich. Bei Anreise heute gilt das den ganzen Tag. „Regulär“ bezeichnet ausschließlich die bestandene Fristprüfung. Die Anbieterprüfung, Mindestaufenthalt, Belegung und Preis bleiben eigenständige Voraussetzungen.

Die Stunde steht in `src/data/booking-policy.mjs`. `src/lib/booking-window.mjs` stellt die Fristprüfung für Oberfläche, eigenen Server und künftige Schnittstellen bereit. Der lokale Buchungsdienst prüft vor und nach der Verfügbarkeitsabfrage für das Angebot sowie beim Abschluss einschließlich der letzten Übergabe an den Anbieter. Bestehende Vorgänge können weiterhin mit ihrem ursprünglichen Schlüssel abgefragt werden. Der geschützte Pilot bleibt auf seinen bisherigen Testzeitraum beschränkt.

## Datumsauswahl und Kontakt

Die vorhandenen nativen Datumseingaben bleiben erhalten. Da Betriebssystem-Kalender keine eigenen Beschriftungen pro Tag unterstützen, sind kurzfristige Tage neben dem Feld als eigene, über die Tastatur wählbare „Auf Anfrage“-Schaltflächen gekennzeichnet. Auch die Auswahl im Datumsfeld öffnet den Dialog. Ein Fristwechsel im Hintergrund öffnet ihn nicht. Das vorgeschlagene Datum bezeichnet den ersten Tag nach der Fristregel, ohne eine freie Wohnung zu versprechen.

Für WhatsApp und E-Mail werden ausschließlich die im Dialog angezeigten Angaben verwendet. Ergänzungen sind freiwillig. Die Altersgruppen entsprechen der Reisesuche. Links öffnen eine bearbeitbare Nachricht. Das Kontaktformular übernimmt ausschließlich Reisedaten aus einem vorübergehenden URL-Fragment und entfernt dieses nach der Übernahme. Das Fragment wird beim HTTP-Abruf nicht an den Webserver übertragen. Personennamen, Telefonnummern und E-Mail-Adressen des Gastes werden nicht in Links aufgenommen.

Für die abschließende Datenschutzerklärung: lokale Vorbereitung ohne eigene dauerhafte Speicherung, Übergabe an WhatsApp bzw. E-Mail-Programm erst bei bewusster Linknutzung, mögliche Verarbeitung durch den gewählten Anbieter und Kontaktformularversand gemäß tatsächlichem Betriebsstatus beschreiben. Das Deaktivieren des Versands bleibt von der Vorbelegung unabhängig.

## Lesender Abgleich mit Smoobu

Am 29.11.2026 gegen 17:06 Uhr Berliner Zeit wurde der bestehende Verfügbarkeits-Endpunkt ausschließlich per GET für zwei reguläre Personen und fünf Nächte abgefragt. Er meldete je siebenmal:

| Anreise | Abreise | Antwort | Eigene Buchungsfrist |
|---|---|---|---|
| 29.11.2026 | 04.12.2026 | restriction | Persönliche Anfrage |
| 30.11.2026 | 05.12.2026 | available | Persönliche Anfrage |
| 01.12.2026 | 06.12.2026 | available | Regulärer Weg |

Dies ist eine Momentaufnahme. Der genaue interne Umschaltzeitpunkt von Smoobu und der Abschluss beim Anbieter lassen sich daraus nicht bestimmen. Eine extern aufgerufene Smoobu-Maske oder bisherige Website verarbeitet nachträgliche Datumsänderungen in ihrem eigenen System. Auf diese fremden Buchungsabschlüsse kann die eigene serverseitige Regel nicht angewandt werden. Die eigene Seite sperrt die Übergabe mit kurzfristigen Daten und entfernt bei Fristablauf einen bereits geladenen Saphir-Buchungsframe.

## Abnahme

`npm run build`, `node scripts/check-booking-window.mjs` und `npm run test:booking` prüfen den Build, die Zeitgrenzen und den lokalen Buchungsdienst. Für die visuelle Abnahme `npm run dev` ausführen und die angezeigte lokale Startseite öffnen. Unter „Deine Auszeit beginnt hier“ öffnet „Heute · Auf Anfrage“ den Dialog. Im Bereich „Reisedaten ansehen und ergänzen“ lassen sich optionale Angaben vor der Übergabe bearbeiten.
