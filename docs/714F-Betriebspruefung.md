# 7.14-F und F.1 · Betriebsprüfung mit 7.14-D.1

**Fortschreibung vom 24.12.2026** · [G.4 ordnet die sechs Nachweise zu](714G4-Abnahme.md). Bereits belegte Einzelfälle beibehalten. Die folgenden Angaben dokumentieren den damaligen Stand.

**Status am 22.12.2026** · Die gemeinsame Prüfung auf dem VPS steht aus. Installation, Änderungen an Rechten und Schlüsseln sowie echte Anbieterabrufe erfordern eine gesonderte Entscheidung. Die Schreibsperre bleibt bestehen. Für die Abnahme sind weder eine neue Buchung noch eine Stornierung erforderlich.

## Nachprüfung ohne neue Buchung

Der [gesicherte Stand 7.14-E](https://github.com/IrisBorck/borck-webseite-neu/tree/sicherung/2026-12-21-vor-714f-ea4de3b) ist die Grundlage für den separaten Zweig `work/7.14-f-buchungssicherheit`. Für 7.14-F.1 liegt der [Ausgangsstand mit Reiseführer](https://github.com/IrisBorck/borck-webseite-neu/tree/sicherung/2026-12-22-vor-714f1-1e904c6) getrennt vom Entwicklungszweig `work/7.14-f1-mehrfachtreffer`. Das Datenbankschema bleibt bei 005. Bei einer Rückkehr zum alten Programmstand den aktuellen Buchungsbestand, die Nachtbelegung und das Einmalprotokoll erhalten. Alte Datenbanksicherungen dürfen keine neueren Vorgänge verdrängen.

Die Nachprüfung ist eine interne Verwaltungsfunktion. Sie darf nur bei ausgeschaltetem Live-Schreibzugang und genau einem ursprünglichen Anlageversuch laufen. Die bisherige Nachprüfung bei abweichenden Reservierungsdaten bleibt verfügbar. Neu ist die Klärung bei fehlender Nummer, etwa nach Antwortverlust, einer Antwort ohne Nummer oder einer zunächst fehlenden E-Mail-Adresse. Offene Übermittlungen, bekannte Mehrfachtreffer, Nummernkonflikte und Stornovorgänge lassen sich mit der Eingabe nicht aufheben.

| Aufruf im später freigegebenen Verwaltungsbetrieb | Wirkung |
|---|---|
| `node scripts/booking/admin.mjs recheck-review <interne-UUID>` | Eine bereits verknüpfte Nummer führt direkt zur Detailprüfung. Ohne gespeicherte Nummer sucht der Dienst nach der eigenen Buchungskennung. |
| Derselbe Aufruf mit zusätzlichem `--mit-nummer` | Nur bei fehlender Verknüpfung. Die Smoobu-Nummer verdeckt eingeben. Eine leere oder ungültige Eingabe bricht ab. Die Nummer gehört weder in Befehlsargumente noch in Protokolle oder Bildschirmfotos. |

1. Vor einer Zuordnung liest die Ersatzsuche für das betreffende Apartment alle Ergebnisse von `from` (Anreise) bis `to` (Abreise), einschließlich Stornos. Sie prüft beide Tage nochmals auf exakte Übereinstimmung. Unvollständige, wechselnde oder doppelte Seiten sowie widersprüchliche Hinweise verhindern eine Bestätigung.
2. Eine manuelle Nummer darf bei verdeckter Listennotiz zum Detailabruf führen, wenn sie in der vollständigen Liste eindeutig zum Aufenthalt passt. Ohne Treffer gibt es keine Zuordnung. Die Nummer allein genügt nie. Bei mehreren eigenen Treffern bleibt der Fall für eine separate Klärung gesperrt.
3. Im Detail müssen Nummer, aktiver Buchungstyp, Apartment, Website-Kanal, An- und Abreise, Belegung, E-Mail und die erste Notizzeile samt möglicher Pilotkennung passen. Die neue Zuordnung beim echten Anbieter verlangt außerdem offene Zahlungsmerkmale, Gesamtbetrag, Anzahlung und die vollständigen Preispositionen. Der Anbieter muss die Belegung bestätigen. Eine Mindestaufenthaltsregel reicht dafür nicht.
4. Eine Datenbanktransaktion gleicht den ursprünglichen Stand erneut ab und prüft die lokal gesperrten Nächte. Erst dann speichert sie Nummer, Bestätigung und Ereignis zusammen. Bei einer konkurrierenden Änderung verwirft sie die veraltete Entscheidung. Die Nachprüfung versendet weder eine Anlage noch eine Stornierung und gibt keine Nächte frei.

### 7.14-F.1 · Dauerhafte Sperre bei Mehrfachtreffern

Zwei **verschiedene** gültige Nummern mit passender erster Notizzeile einschließlich einer etwaigen Pilotkennung, demselben Apartment und denselben beiden Reisetagen reichen für die Sperre. Stornierte Einträge zählen bei der Suche nach konkurrierenden eigenen Referenzen mit. Das beweist keine zwei aktiven Aufenthalte.

Sobald die zweite eigene Nummer feststeht, endet die Suche. Dadurch können eine verdeckte Notiz, eine unvollständige Trefferliste oder der Ausfall einer Folgeseite den Befund nicht mehr verdrängen. Die Transaktion speichert `review` mit `multiple_reservations` und dem zugehörigen Ereignis. Nach Neustart, bei später nur einer sichtbaren Nummer und bei manueller Eingabe bleibt der Vorgang gesperrt. Es gibt keine automatische Aufhebung. Vor jedem weiteren Schritt ist eine gesonderte fachliche Klärung erforderlich.

Eine wiederholte Nummer, eine unlesbare Zeile oder ein Hinweis ohne sichtbare Kennung belegen keinen zweiten Treffer. Bleibt die Suche vor dem Nachweis unvollständig, bleiben die Nächte belegt und die Zuordnung offen. Erst eine vollständige spätere Prüfung darf diesen offenen Fall klären.

Bei gleichzeitigen Prüfungen kann die zweite eigene Referenz auch nach einem zwischenzeitlichen Einzelergebnis desselben Versuchs zur Sperre führen. Eine schon gespeicherte Nummer bleibt stehen. Ein veränderter Auftrag, eine andere Pilotkennung oder eine laufende bzw. abgeschlossene Stornoklärung dürfen nicht überschrieben werden. Eine vorab gestartete Stornoprüfung prüft den aktuellen Sperrgrund vor Freigabe der Nächte erneut.

Die Änderung rekonstruiert keine früher verworfenen Befunde. Vor dem Einsatz vorhandene ungeklärte Altvorgänge gesondert beurteilen. Bei einem Rückfall auf den alten Programmstand die automatische Nachprüfung für betroffene Vorgänge aussetzen.

**Auswertung** · Exitcode 0 bestätigt die lokale Zuordnung, 2 meldet einen offenen Vorgang und 1 einen abgewiesenen oder abgebrochenen Aufruf. Bei unklarem Ausgang den bestehenden Vorgang klären und keinen neuen Anlageversuch starten. Fehlertexte enthalten nur vorgegebene Kategorien. Die internen Hinweise `provider_auth_check`, `provider_access_check` und `provider_rate_limited` verweisen auf Anmeldung, Zugriffsrechte und Anfragelimit. Die D.1-Pausen bleiben unabhängig von der Ausgabe wirksam.

## Lokal geprüft

Die Testdateien `scripts/booking/lookup-714f.test.mjs`, `scripts/booking/recovery-714f.test.mjs` und `scripts/booking/restart-714f1.test.mjs` verwenden künstliche Anbieterantworten und eine isolierte PostgreSQL-Testdatenbank mit PGlite. Schwerpunkte sind verlorene Antworten, Wiederaufnahme nach einem Neustart, Identitäts- und Preisabweichungen, blockierte Mehrfachtreffer, konkurrierende Datenbankänderungen und datensparsame Fehlerausgaben. Der Neustarttest öffnet die gesicherte Testdatenbank in einem neuen Node-Prozess und kontrolliert den gespeicherten Grund, das Ereignis, genau einen Anlageversuch und alle sieben Testnächte. Die echten Filter und Feldfreigaben des Gastgeberkontos sind damit weiterhin offen.

`node scripts/check-provider-budget.mjs` war mit künstlichen Antworten erfolgreich. Eine HTTP-429-Antwort bei der Ersatzsuche ohne Reservierungsnummer pausierte auch den Kalender. Umgekehrt sperrte eine Pause des Lesediensts die Nachprüfung. Nach Fristablauf konnte eine neue Kalenderanfrage starten. Die Ersatzsuche wiederholte sich nicht selbstständig. Beim Ausfall des Vermittlers erfolgte kein Direktabruf. Die Entwicklungsumgebung erlaubte keine Unix-Sockets. Der Test verwendete deshalb isolierte lokale TCP-Verbindungen.

## Gemeinsamer Termin nach Freigabe

Im Ausgangsstand vom 22. Dezember standen alle sechs Betriebsnachweise aus. Der Abgleich vom 24. Dezember in G.4 ersetzt diesen Status. Die örtliche Prüfung erfolgt zusammen mit [D.1](714D-Steuerung.md). Ausfälle und Grenzfälle ausschließlich in der abgetrennten Testumgebung mit künstlichen Antworten simulieren. Weder eine neue Buchung noch eine Stornierung ist erforderlich.

### Auf dem VPS und in der getrennten Testumgebung

| Prüfpunkt | Abnahmekriterium |
|---|---|
| 01 · Stand, Uhr und Schlüssel | Programm und Konfiguration vorab sichern, Rückfallweg prüfen und Bestand, Nächte und Einmalprotokoll erhalten. Systemuhr synchronisiert und Abweichung von UTC innerhalb von ±5 Minuten, bei engerer Anbietertoleranz deren Vorgabe beachten. Signaturzeitstempel erst nach Zuteilung. Schlüssel geschützt außerhalb des Projekts, Zugriff nur durch vorgesehene Dienste. Ausgelieferte Dateien auf versehentlich enthaltene Geheimnisse prüfen. |
| 02 · Gemeinsame Zugänge | Alle Dienste über einen gemeinsamen Vermittler ohne Smoobu- oder Datenbankzugang. Zwei Unix-Sockets mit Modus 0660 und getrennten Gruppen. Öffentliche API und Angebotsleser ausschließlich am Lesezugang. Nachprüfung und Operator am geschützten Zugang. Fremde Konten abweisen. |
| 03 · Diagnose und Pausen | 401, 403, 429 und Restkontingent null simulieren. Je Status, Minute und Prozess höchstens eine feste Warnung. Bei 401 Uhr und Signatur, bei 403 vorhandene Rechte prüfen. Bei 429 oder erschöpftem Kontingent müssen beide Zugänge pausieren. Die längere gültige Frist aus `X-RateLimit-Retry-After` und `Retry-After` gilt, ohne gültige Frist 60 Sekunden. Bei Vermittlerausfall kein Direktabruf. |
| 04 · Neustart und Sperren | Nach Neustart mindestens 60 Sekunden sowie jede längere, noch gültige Anbieterpause abwarten. Der Vermittler hält die Fristen im Arbeitsspeicher. In der Testdatenbank Suche und Nummernhinweis mit gemeinsamem Budget prüfen. Zwei markierte Nummern plus verdeckte Notiz über mehrere Seiten, Abbruch, dann Neustart mit nur einem Treffer. Sperrgrund und Ereignis müssen bleiben. Kein Neuversand, kein Nummernwechsel und keine Nachtfreigabe. Gegenprobe mit einem unvollständigen Eintrag ohne Nachweis eines zweiten Treffers. |

### Nur nach gesonderter Lesefreigabe im Gastgeberkonto

Ausschließlich eine bereits vorhandene, zulässige Referenz verwenden. Keine Nachprüfung auf dem Betriebsbestand starten, da sie den lokalen Status verändern kann.

| Prüfpunkt | Abnahmekriterium |
|---|---|
| 05 · Listensuche | Die gewählten [Listenfilter und Seitenangaben](https://docs.smoobu.com/#get-bookings-api) mit `from` und `to`, Apartment, Stornos, Vollständigkeit und beide exakten Reisetage am Konto belegen. Den Sammelabruf für D.1 getrennt vergleichen. |
| 06 · Detail und Website-Kanal | [Vorhandene Leserechte](https://support.smoobu.com/hc/de/articles/360003170740) für E-Mail, vollständige erste Notizzeile samt Kennung, Buchungstyp, Belegung, Zahlungsstatus, Gesamtpreis, Anzahlung, Preispositionen und Kalender belegen. Den tatsächlichen Kontowert von `channel.id` prüfen. Der Sendewert 70 reicht für das Rücklesen nicht aus. Fehlende Felder bleiben offen. |

**Protokoll** · Stand, Zeitpunkt, Prüfschritt, Ergebnis und aggregierte Zähler genügen. Keine Kennungen, Gastdaten, URLs, Antworttexte oder Schlüssel aufnehmen. Ungeklärte sicherheitsrelevante Übergänge sperren die Freigabe. Alte Zeitstempel allein sind dafür nicht ausschlaggebend.
