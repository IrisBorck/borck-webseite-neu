# 7.14-D.1 · Kalender und Aufenthaltssuche

Stand 16.12.2026. Nur Entwicklung, keine Installation auf dem VPS. Alle Zahlen stammen aus dem isolierten Test des Node-Lesedienstes auf Loopback. Anbieterantworten und Zugangsdaten sind künstlich. Die Messung belegt weder reale Besucherzahlen noch die Geschwindigkeit der Website oder die Auslastung des VPS.

## Vorher und nachher

Die Ausgangswerte stammen aus der Prüfung von `e095885`. Der neue Lauf nutzt dieselben Fallgruppen. Jede Zeile beginnt mit einem frischen Server und Anbieterbudget. Die simulierten Antworten warten, bis alle Anfragen eingetroffen sind. Eine Gruppe von acht Einträgen umfasst sieben Wohnungen im selben Monat und Saphir im Folgemonat. Bei gefülltem Speicher sind die acht Einträge 61 Sekunden alt. Die Füllung selbst zählt nicht zur Messung.

| Gleichzeitige Eingänge | Erfolgreich vorher → jetzt | Abgewiesen vorher → jetzt | Anbieterabrufe vorher → jetzt |
| --- | ---: | ---: | ---: |
| 4 × 8 Kalendereinträge, gespeichert | 30 → 32 | 2 → 0 | 0 → 0 |
| 20 × 8 Kalendereinträge, gespeichert | 30 → 160 | 130 → 0 | 0 → 0 |
| 4 × 8 Kalendereinträge, leer | 30 → 32 | 2 → 0 | 15 → 9 |
| 30 verschiedene Kalendereinträge, leer | 30 → 30 | 0 → 0 | 37 → 12 |
| 20 identische Aufenthaltssuchen | 4 → 20 | 16 → 0 | 4 → 1 |
| 10 verschiedene Aufenthaltssuchen | 4 → 10 | 6 → 0 | 4 → 10 |

Im letzten Fall wurden alle zehn unterschiedlichen Reisen verarbeitet, höchstens vier gleichzeitig. Bei zusätzlich einer Sekunde künstlicher Antwortzeit je Aufruf dauerte der gesamte Durchlauf rund drei Sekunden. Das Testziel liegt unter zwölf Sekunden. Die Tests erzwingen keine feste Netzgeschwindigkeit. Beim Kalender hängen die Zahlen von den Ankunftszeiten ab. Im Lauf lagen je Monat alle Eingänge im selben 15-ms-Fenster. Zwei bzw. fünf Tagesdatenabrufe und je sieben Währungsprüfungen ergaben neun bzw. zwölf Abrufe.

## Technische Grenzen

- Der Dienst zählt auch ungültige Abfragen und Speichertreffer gegen eigene rollierende Eingangsgrenzen je Prozess. Im Entwicklungsprofil sind dies pro Minute 240 Kalenderabrufe, 60 öffentliche Aufenthaltssuchen und 30 interne Hintergrundsuchen. Vor dem Ausrollen die faire Verteilung auf einzelne Besucher am vorgeschalteten Webserver prüfen. Der Lesedienst wertet keine weitergereichten IP-Adressen aus.
- Die [gemeinsame Steuerung](714D-Steuerung.md) begrenzt die tatsächlich ausgehenden Abrufe. Ein öffentlicher Suchauftrag enthält alle sieben Wohnungen. Nur bei gleicher Priorität, gleicher Preiseinheit und identischem, validiertem Anbieterkörper teilen Gäste laufende Abrufe. CORS, Statistik und Preisberechnung je Reisegruppe bleiben getrennt. Fertige Suchantworten werden nicht wiederverwendet. Der Buchungsabschluss erhält stets seine eigene frische Prüfung.
- Der Kalender prüft nur angeforderte Wohnungen im zulässigen Fenster von 18 Monaten. Laufende und gespeicherte Ergebnisse sind pro Wohnung und Monat getrennt. Ein Sammelabruf enthält den Vortag für den Belegungswechsel. Sortierte, wiederholte `apartments[]` werden einschließlich der kodierten Klammern signiert. Fehlende Wohnungen ergeben einen gezielten Fehler, fehlende Tage bleiben unbekannt. Keine automatische Vervielfachung fehlgeschlagener Abrufe.
- Bestätigte Währungen gelten höchstens fünf Minuten je Wohnung. Die frühere Frist von Tagesdaten und Währungsprüfung begrenzt den Kalender. Treffer verlängern sie nicht. Fehlende oder widersprüchliche Währungsnachweise liefern keinen Preis. Bei fehlgeschlagener Erneuerung werden keine abgelaufenen Kalender ausgeliefert. Anbieterantworten mit positivem HTTP-Alter werden verworfen.
- `server.performanceSnapshot()` gibt aggregierte Zähler im Prozess aus. Beispiele sind Speichertreffer, zusammengefasste Anfragen, Abweisungen und Fehler. Es gibt keinen öffentlichen Diagnosepfad. Laufende Schlüssel und Reisedaten gelangen nicht in diese Zähler.

## Prüfen und später bereitstellen

`node scripts/check-load-714d.mjs` führt die obigen Szenarien aus. Hinzu kommen HMAC und umgekehrte Reihenfolge der Wohnungsantworten, verschiedene Belegungen, getrennte Herkunft und Statistik, abgelaufene Monate, Teilfehler, Ausfall und Erholung, Pause nach HTTP 429 bei weiterhin nutzbarem Speicher, ein frischer Dienst mit leerem Speicher sowie reservierte Kapazität bei gleichzeitigem Reisewunsch und Suchbetrieb. Die Buchung selbst wird hier durch einen belegten Prioritätsplatz modelliert. Konkurrenz um dieselben Übernachtungen wird separat in den Buchungstests geprüft.

[GET Rates](https://docs.smoobu.com/#get-rates) unterstützt mehrere Wohnungen. Bei einer späteren Bereitstellung empfiehlt sich ein einzelner lesender Abgleich für dieses Konto. Bis dahin steht mit `AQUAMARIN_RATES_BATCH=off` der getestete Einzelabruf zur Verfügung. Auch dann bleiben alle Budgetgrenzen aktiv. Vor dem Start mehrere Prozesse an denselben lokalen Budgetdienst anbinden. Kein neuer Redis-Dienst und kein zusätzlicher Server erforderlich.
