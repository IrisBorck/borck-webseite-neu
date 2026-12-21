# 7.14-F · Betriebsprüfung mit 7.14-D.1

**Status am 21.12.2026** · Die gemeinsame Prüfung auf dem VPS steht aus. Installation, Änderungen an Rechten und Schlüsseln sowie echte Anbieterabrufe erfordern eine gesonderte Entscheidung. Die Schreibsperre bleibt bestehen. Für die Abnahme sind weder eine neue Buchung noch eine Stornierung erforderlich.

## Nachprüfung ohne neue Buchung

Der [gesicherte Stand 7.14-E](https://github.com/IrisBorck/borck-webseite-neu/tree/sicherung/2026-12-21-vor-714f-ea4de3b) ist die Grundlage für den separaten Zweig `work/7.14-f-buchungssicherheit`. Das Datenbankschema bleibt bei 005. Bei einer Rückkehr zum alten Programmstand den aktuellen Buchungsbestand, die Nachtbelegung und das Einmalprotokoll erhalten. Alte Datenbanksicherungen dürfen keine neueren Vorgänge verdrängen.

Die Nachprüfung ist eine interne Verwaltungsfunktion. Sie darf nur bei ausgeschaltetem Live-Schreibzugang und genau einem ursprünglichen Anlageversuch laufen. Die bisherige Nachprüfung bei abweichenden Reservierungsdaten bleibt verfügbar. Neu ist die Klärung bei fehlender Nummer, etwa nach Antwortverlust, einer Antwort ohne Nummer oder einer zunächst fehlenden E-Mail-Adresse. Offene Übermittlungen, bekannte Mehrfachtreffer, Nummernkonflikte und Stornovorgänge lassen sich mit der Eingabe nicht aufheben.

| Aufruf im später freigegebenen Verwaltungsbetrieb | Wirkung |
|---|---|
| `node scripts/booking/admin.mjs recheck-review <interne-UUID>` | Eine bereits verknüpfte Nummer führt direkt zur Detailprüfung. Ohne gespeicherte Nummer sucht der Dienst nach der eigenen Buchungskennung. |
| Derselbe Aufruf mit zusätzlichem `--mit-nummer` | Nur bei fehlender Verknüpfung. Die Smoobu-Nummer verdeckt eingeben. Eine leere oder ungültige Eingabe bricht ab. Die Nummer gehört weder in Befehlsargumente noch in Protokolle oder Bildschirmfotos. |

1. Die Ersatzsuche liest für das betreffende Apartment alle Ergebnisse von `from` (Anreise) bis `to` (Abreise), einschließlich Stornos. Sie prüft beide Tage nochmals auf exakte Übereinstimmung. Unvollständige, wechselnde oder doppelte Seiten sowie widersprüchliche Hinweise verhindern eine Bestätigung.
2. Eine manuelle Nummer darf bei verdeckter Listennotiz zum Detailabruf führen, wenn sie in der vollständigen Liste eindeutig zum Aufenthalt passt. Ohne Treffer gibt es keine Zuordnung. Die Nummer allein genügt nie. Bei mehreren eigenen Treffern bleibt der Fall für eine separate Klärung gesperrt.
3. Im Detail müssen Nummer, aktiver Buchungstyp, Apartment, Website-Kanal, An- und Abreise, Belegung, E-Mail und die erste Notizzeile samt möglicher Pilotkennung passen. Die neue Zuordnung beim echten Anbieter verlangt außerdem offene Zahlungsmerkmale, Gesamtbetrag, Anzahlung und die vollständigen Preispositionen. Der Anbieter muss die Belegung bestätigen. Eine Mindestaufenthaltsregel reicht dafür nicht.
4. Eine Datenbanktransaktion gleicht den ursprünglichen Stand erneut ab und prüft die lokal gesperrten Nächte. Erst dann speichert sie Nummer, Bestätigung und Ereignis zusammen. Bei einer konkurrierenden Änderung verwirft sie die veraltete Entscheidung. Die Nachprüfung versendet weder eine Anlage noch eine Stornierung und gibt keine Nächte frei.

**Auswertung** · Exitcode 0 bestätigt die lokale Zuordnung, 2 meldet einen offenen Vorgang und 1 einen abgewiesenen oder abgebrochenen Aufruf. Bei unklarem Ausgang den bestehenden Vorgang klären und keinen neuen Anlageversuch starten. Fehlertexte enthalten nur vorgegebene Kategorien. Die internen Hinweise `provider_auth_check`, `provider_access_check` und `provider_rate_limited` verweisen auf Anmeldung, Zugriffsrechte und Anfragelimit. Die D.1-Pausen bleiben unabhängig von der Ausgabe wirksam.

## Lokal geprüft

Die beiden neuen Testdateien `scripts/booking/lookup-714f.test.mjs` und `scripts/booking/recovery-714f.test.mjs` verwenden künstliche Anbieterantworten und eine isolierte PostgreSQL-Testdatenbank mit PGlite. Schwerpunkte sind verlorene Antworten, Wiederaufnahme nach einem Neustart, Identitäts- und Preisabweichungen, blockierte Mehrfachtreffer, konkurrierende Datenbankänderungen und datensparsame Fehlerausgaben. Die echten Filter und Feldfreigaben des Gastgeberkontos sind damit weiterhin offen.

`node scripts/check-provider-budget.mjs` war mit künstlichen Antworten erfolgreich. Eine HTTP-429-Antwort bei der Ersatzsuche ohne Reservierungsnummer pausierte auch den Kalender. Umgekehrt sperrte eine Pause des Lesediensts die Nachprüfung. Nach Fristablauf konnte eine neue Kalenderanfrage starten. Die Ersatzsuche wiederholte sich nicht selbstständig. Beim Ausfall des Vermittlers erfolgte kein Direktabruf. Die Entwicklungsumgebung erlaubte keine Unix-Sockets. Der Test verwendete deshalb isolierte lokale TCP-Verbindungen.

## Gemeinsamer Termin nach Freigabe

Vorab den freigegebenen Programmstand und die zugehörigen Dienstkonfigurationen samt Rückfallweg sichern. Die [D.1-Konfiguration](714D-Steuerung.md) einmal für alle beteiligten Dienste abgleichen. Ausfälle und Grenzfälle ausschließlich in einer abgetrennten Umgebung mit künstlichen Daten simulieren.

| Prüfpunkt | Was für die Abnahme belegt sein muss |
|---|---|
| Zeit und Schlüssel | Systemuhr synchronisiert, UTC-Abweichung innerhalb der aktuellen HMAC-Toleranz. Der Zeitstempel entsteht nach Zuteilung. Die vorhandenen Schlüssel liegen geschützt außerhalb des Projekts. Nur die vorgesehenen Dienste haben Zugriff. Keine Geheimnisse ausgeben. |
| Gastdaten | Die [bestehende Zugriffsberechtigung](https://support.smoobu.com/hc/de/articles/360003170740) kontrollieren. Fehlen in der Detailantwort die E-Mail oder die vollständige erste Notizzeile einschließlich eines etwaigen Pilotmarkers, bleibt die Zuordnung offen. |
| Diagnose | HTTP 401, 403 und 429 simulieren. Intern höchstens eine Warnung je Status, Minute und Prozess mit festem Fehlercode. Bei 401 zuerst Uhr und Signaturkonfiguration prüfen, bei 403 die vorhandenen Rechte. Keine eigenständige Änderung. |
| Gemeinsames Budget | Ein Vermittler ohne Smoobu- oder Datenbankzugang. Zwei getrennte Unix-Sockets mit Modus 0660 und passenden Verzeichnisgruppen. Öffentliche API und Angebotsleser dürfen nur den Lesezugang nutzen. Nachprüfung und Operator verwenden den geschützten Zugang. Falsche Dienstkonten werden abgewiesen. |
| Pause und Ausfall | Mit künstlichen Daten beide Zugänge bei HTTP 429 und verbrauchtem Restkontingent prüfen. Bei Ausfall darf kein Direktabruf ausweichen. Nach Neustart mindestens 60 Sekunden und jede längere, noch gültige Anbieterpause abwarten. Der Vermittler speichert frühere Fristen nur im Arbeitsspeicher. |
| Nachprüfung | In der Testdatenbank einen ungeklärten Versand prüfen. Ersatzsuche und manueller Hinweis nutzen dasselbe Budget. Bei verdeckter Listennotiz darf die Nummer nur bei vollständiger Liste, genau passendem Apartment und Reisezeitraum und ohne konkurrierenden Treffer zum Detailabruf führen. Für eine neue Zuordnung im Livebetrieb müssen auch alle Preispositionen und der Kalender stimmen. Bei Unklarheit bleiben die Nächte gesperrt. Eine vorhandene Nummer bleibt unverändert. Kein zweiter Anlageversuch. |

Nur bei gesonderter Lesefreigabe eine vorhandene, zulässige Referenz nutzen, um [Listenfilter und Seitenangaben](https://docs.smoobu.com/#get-bookings-api), Detailfelder und Kanalzuordnung abzugleichen. Die Nachprüfung kann den lokalen Buchungsstatus ändern. Für einen reinen Lesevergleich keine Nachprüfung gegen den Betriebsbestand starten.

**Protokoll** · Stand, Zeitpunkt, Prüfschritt, Ergebnis und aggregierte Zähler genügen. Keine Kennungen, Gastdaten, URLs, Antworttexte oder Schlüssel aufnehmen. Bei fehlendem Nachweis bleibt der Punkt offen und die Freigabe ausgesetzt.
