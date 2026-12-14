# 7.14-A · Gemeinsame Buchungsarchitektur · 14.12.2026

Nachtrag zum [Projektstand](PROJEKTSTAND.md) und zu [C.4c](PROJEKTSTAND-7.13-C.4.md). Grundlage ist `9f580dae10830593a2f72686d2c57d42fc8e778c`, laut Abnahme Pages-Lauf 54 und persönliche Safari-Prüfung. Dieser Entwicklungsstand auf `work/7.14-a-buchungsarchitektur` ist ausschließlich lokal getestet. Keine Bereitstellung.

## Zuständigkeiten und Dateien

| Dateien | Aufgabe |
| --- | --- |
| `src/data/booking-policy.mjs`, `home.ts` | Unveränderliche Buchungskonfiguration aus dem vorhandenen Suchbestand. Eindeutigkeit von Namen im Sinne der internen Kennung, numerischen Anbieter-IDs und gültige Kapazität werden beim Laden geprüft. Name und Etage stammen aus den bisherigen Seitendaten. |
| `src/lib/saphir-travel.mjs`, `saphir-handoff.mjs`, `src/scripts/direct-checkout.ts`, `availability-wish.ts` | Gemeinsame Kapazitäts- und Mengengrenzen, Übergabe und Reisewunsch für die geschützte Wohnung. |
| `server/booking/direct.mjs`, `domain.mjs`, `service.mjs`, `store.mjs` | Eingabeprüfung, Zuordnung des Angebots, Sperrung, Preisprüfung, Versandstatus und Rücklesen. |
| `server/booking/provider.mjs`, `stage-provider.mjs`, `stage-reader.mjs`, `protected-http.mjs`, `http.mjs` | Getrennte lokale Belegung, privater Leseweg mit Apartmentkennung, beschränkte Routen und Stilllegung der früheren Schreibfreigabe. |
| `server/booking/confirmation.mjs`, `management.mjs`, `ui/manage.js` | Name und Lage in der Bestätigung, konfigurierte Fotoquelle, Apartmentkennung in Suchergebnissen und Name im Verwaltungsdetail. |
| `server/booking/pilot-plan.mjs` | Isolierte Probe des einmaligen Freigabeablaufs. Kein Import in den laufenden Dienst. |
| `scripts/booking/apartments.test.mjs`, `confirmation.test.mjs`, `direct-browser.mjs` | Neue Tests, beide PDF-Varianten und eindeutige Zuordnung der synthetischen Belegung. |

| Apartment | Smoobu-ID | Reguläre Plätze | Eigene Buchungsstrecke |
| --- | ---: | ---: | --- |
| Saphir | 133655 | 4 | Geschützte Simulation |
| Rubin | 133683 | 4 | Nur isolierter Test mit expliziter Freigabe im Testcode |
| Opal | 133658 | 4 | Gesperrt |
| Türkis | 133656 | 4 | Gesperrt |
| Topas | 133657 | 5 | Gesperrt |
| Bernstein | 133660 | 2 | Gesperrt |
| Smaragd | 133659 | 2 | Gesperrt |

Die Zuordnungen wurden gegen den vorhandenen Datenbestand in `src/data/apartment-search.mjs` geprüft. Es gab keinen Abruf bei Smoobu. Kleinkinder bleiben in der Reisegruppe und zählen nach der bisherigen Regel nicht zur regulären Kapazität. Für die sechs weiteren Wohnungen fehlen Freigaben zu buchbaren Extras, Mengen und Bestätigungsfotos. Rubin akzeptiert in der Simulation ausschließlich Nullmengen und zeigt kein Apartmentfoto. Die Startseitenfotos bleiben unverändert.

Der Browser übergibt die interne Kennung. Der Server ergänzt die Anbieter-ID im neuen Angebot. Beim Abschluss wird nur das gespeicherte Angebot verwendet und unter Datenbanksperre erneut verglichen. Getrennte Zuordnungen gelten auch für die letzte Verfügbarkeits- und Preisprüfung, die Reservierungsdaten und das Rücklesen. Der Preisalgorithmus blieb unverändert. Die Statistik verwendet weiterhin die bestehenden Apartmentkennungen und zählt bestätigte Direktbuchungen insgesamt. Reisewünsche bleiben nach Apartment, Reise und Empfänger getrennt. Geschützte Einstiegsseite, Lesesocket und Buchungslink sind weiterhin ausschließlich für Saphir freigeschaltet. Die bestehenden Saphir-Seitenmarker und die alte Preisregelkennung bleiben kompatibel.

## Bestand und Rückkehr

Schema 004 reicht aus. Die historische Migration 002 behält ihre Zuordnung der damaligen Pilotsperren zu Saphir. Neue Sperren verwenden den Schlüssel aus Apartment und Nacht, von Anreise einschließlich bis Abreise ausschließlich. Eine Kollision bricht die gesamte Transaktion ab. Angebot, Wiederholungsschlüssel und fremde Reservierungs-ID sind jeweils eindeutig. Unklare Anlageversuche behalten die Sperre. Nur Rücklesen ist erlaubt. Bei widersprüchlicher Zuordnung erfolgt keine Bestätigung.

Alte direkte Saphir-Angebote ohne zusätzliche Anbieter-ID bleiben lesbar. Für den älteren Piloten ohne Apartmentfeld gilt die enge historische Eingabeprüfung. Keine Datenumschreibung, keine neue Migration der Anwendung. Die Tabelle für die Einmalprobe gehört ausschließlich in eine getrennte leere Probedatenbank.

Bei späterer Installation Schreibvorgänge anhalten, tatsächliche Programmstände, Konfiguration, Daten und Dienstzustände sichern, Rücksicherung getrennt prüfen und Tabelleninhalte vergleichen. Geschützten Dienst und privaten Leser wegen des geänderten Socket-Formats gemeinsam wechseln. Bei Abweichung beide vorherigen Programme samt Konfiguration wiederherstellen und prüfen. Keine neueren Vorgänge durch Einspielen einer älteren Kopie verlieren. Vor Freischaltung weiterer Apartments muss auch der Rückfallstand deren Sperren verstehen.

## Prüfprotokoll

Alle folgenden lokalen Prüfungen waren erfolgreich. Die Browser verwendeten Testantworten und lokale Simulationen.

- `node --test --test-concurrency=2 scripts/booking/*.test.mjs` mit 43 bestandenen Tests, keinen Fehlern oder übersprungenen Tests. Sechs neue Tests und erweiterte PDF-Prüfung. Bestehende Prüfungen für Zugriffsschutz, Sitzungen, CSRF, Preise, Zustimmung, Gastdaten, Wiederaufnahme, Anbieterfehler, Verwaltung, Statistik und Reisewünsche blieben erhalten.
- Synthetischer Aufenthalt 08.–15.03.2027 mit zwei Erwachsenen. Saphir und Rubin wurden parallel bestätigt, mit zwei verschiedenen Reservierungs-IDs, je sieben gesperrten Nächten und korrekter Zuordnung in der Verwaltung. Gleiche synthetische Grundbeträge ergaben gleiche Preisaufstellungen. Eine überlappende Saphir-Buchung scheiterte. Anreise am Abreisetag blieb möglich.
- Zwei überlappende Rubin-Versuche mit verlorener Antwort ergaben eine einzige Anlage. Die Wiederholung lieferte denselben Vorgang. Rücklesen bestätigte ihn. Saphir blieb verfügbar. Fremde Angebotsdaten, falsche IDs, fremde Rücklesedaten, doppelte Anbieter-ID, manipulierte Übergaben und unzulässige Extras wurden abgefangen.
- PGlite-Datenabbild in eine zweite Instanz geladen, Migrationen erneut ausgeführt und alle 19 Anwendungstabellen zeilenweise verglichen. Auch simulierte Anbieterbelege, Statistik und ein Reisewunsch waren inhaltsgleich. Die sechs bestehenden VPS-Buchungen wurden weder gelesen noch verändert. Gleichzeitige Aufrufe in PGlite prüfen den Anwendungsablauf. Ein Last- und Sperrtest über unabhängige PostgreSQL-Verbindungen bleibt vor einem echten Einsatz erforderlich.
- `npm run test:apartments`, `node scripts/check-booking-window.mjs`, sechs Python-Kontakttests, `npm run build` einschließlich 40 Kurabgabenprüfungen, Kalenderaktualisierung und Preisvergleich sowie `npm run build:production:check` als lokaler Buildtest. Beide Builds prüften 15 Seiten.
- Chromium und WebKit mit `check-home-results-browser.mjs` und `check-interactive-calendars.mjs` bei 1440, 768, 390 und 320 px sowie 20 Layoutbreiten je Wohnung und Browser. `booking/direct-browser.mjs` und `check-booking-preview.mjs` bei 1440, 390 und 320 px einschließlich simulierter Direktbuchung, PDF-Zugriffsschutz und Verwaltung bzw. Formularvorschau bis 200 Prozent Schrift. Zusätzlich Pilotbrowser und Navigation auf Desktop und Mobil. Keine persönliche Geräteabnahme dieser Version.

## Einmalprobe und Grenzen für 7.14-B

Die [historische Dokumentation](docs/SAPHIR-EIGENE-BUCHUNG-2026-10-02.md#belegter-live-befund) belegt für 09.–14.11.2026 einen Versuch, die Smoobu-Reservierung, Kalendersperre und tatsächlich ausgelöste Nachrichten. Die abweichenden Kanalnummern bei Anlage und Rücklesen führten zu einer manuellen Prüfung. Das Dokument beschreibt eine Nachprüfung. Ein abschließender Beleg für Statuskorrektur, Stornierung und Freigabe auf jedem Portal wurde im geprüften Bestand nicht gefunden. Das erlaubt keine Aussage zum heutigen Anbieterstatus. Keine historische Änderung.

Die alte Freigabe kann auch mit dem damaligen Schalter keine Reservierung mehr auslösen. Die neue Probe bindet eine eindeutige Testkennung an ein bestimmtes Angebot, Saphir, ein künftiges Datumspaar und eine exakt vorgegebene Zahl Erwachsener innerhalb der Kapazität. Konservativ sind Kinder und Kleinkinder für diese Probe ausgeschlossen. Das Zeitfenster beträgt höchstens zehn Minuten und endet spätestens mit der Angebotsgültigkeit. Eine einzige dauerhaft belegte Position pro separater Probedatenbank verhindert eine Wiederholung auch nach Neustart oder Kennungswechsel. Die Probe gibt immer deaktivierten Schreibzugriff zurück. Sie ist keine Aktivierung und bietet keinen externen Versandweg.

Vor einem echten Versuch sind eine einzige dauerhaft zugeordnete, zugriffsbeschränkte Pilotdatenbank, ein kontrollierter Freigabeprozess, die erneute Prüfung direkt vor Versand und eine verbindliche Zuordnung der Testkennung zur Reservierung erforderlich. Kein Zurücksetzen der Einmalsperre bei unklarem Status oder Wiederherstellung. Zuerst Anbieterstatus klären. Iris legt später Zeitraum, Gruppe, Empfänger und Freigabefenster fest. Vorher Kanal, Preisbestandteile, Altersaufschläge, Ausschluss automatischer Nachrichten, Rechnungen, Zahlungen und Gästekarten sowie kontrollierte Stornierung und Wiederfreigabe aller Portale nachweisen. Erweiterter Preisabgleich und Stornoverarbeitung bleiben 7.14-B vorbehalten. Rubin folgt erst mit 7.15.
