# 7.14-C · Vorbereitung der Saphir-Gesamtabnahme

**Nachtrag 15.12.2026** · Variante B wurde als gesonderter Prüfweg angenommen und im Entwicklungszweig integriert. [Aktueller Ablauf und Grenzen](SAPHIR-714-C-INTEGRATION.md). Der folgende Text dokumentiert den vorangegangenen Entscheidungsstand. Keine Freigabe zur Anlage oder Stornierung.

Stand 14.12.2026. **Gesperrt für echte Vorgänge.** Kein aktiver Auftrag, kein Schlüssel, kein Betriebszugang und keine Freigabe in dieser Dokumentation. Termin, Konto, Kontakte, Portalzuordnungen und Nachweise bleiben privat.

| Weg | Aussage der Prüfung |
| --- | --- |
| [Geschützte Buchungsstrecke](../PROJEKTSTAND-7.14-B.1.md) | Auswahl, lesendes Angebot, Zusatzleistungen, Gästeformular, Erklärungen, Zahlungsplan, lokale Reservierung, Bestätigungen, PDF, Verwaltung und simulierte Rückabwicklung sind abgenommen. Der Webdienst bleibt in Simulation. |
| Separater Operatorweg | Verwendet dieselbe Angebots- und Buchungslogik, aber eigene Daten und gesonderten Versand. Erst später prüfbar sind externe Anlage, Preisrückgabe, Kanal, Portalsperren, manuelles Storno und Rücklesen. Keine echte Buchung aus dem Webformular, kein Nachweis echter Dokumentzustellung oder automatischer Folgeprozesse. |

## Freigegebener Prüfumfang, weiterhin ohne Anlagefreigabe

Nur für den separaten Saphir-Piloten mit zwei Erwachsenen sind bei Anlage zwei einmalige Smoobu-E-Mails und optional eine bestehende interne Teambenachrichtigung vorgesehen. Gast- und Vermieterpostfach müssen ausschließlich unter Iris’ Kontrolle stehen. Keine Änderung der Automationen, kein zusätzlicher Versand aus Aquamarin.

| Nachricht | Bindung und Abnahme |
| --- | --- |
| Gast | Genau eine sofortige Buchungsbestätigung für die Quelle Webseite mit persönlichem Check-in-Link. Separat geprüftes Testpostfach, Gastangabe und endgültige Empfängeradresse stimmen exakt überein. Nach Eingang Daten und Vorhandensein des Links prüfen. Link weder ausfüllen noch weitergeben. |
| Vermieterin | Genau eine reguläre E-Mail zur neuen Buchung an die unabhängig geprüfte Smoobu-Kontoadresse. Diese wird nicht als zusätzlicher Gastempfänger übermittelt. Inhalt und Zuordnung zur selben Reservierung kontrollieren. |

| Vermieterin bei Rückabwicklung | Höchstens eine reguläre interne E-Mail zur manuellen Stornierung derselben Testreservierung an dieselbe Kontoadresse. Keine Stornomail an den Gast. |
| Team, optional | Eine reguläre interne Neubuchungsnachricht über die bestehende Saphir-Freigabe an genau ein von Iris benanntes aktives Teamkonto. Keine Gastkopie, keine zusätzliche App-Freigabe, keine ausstehenden Einladungen. |
| App, optional | Nur reguläre interne Hinweise zur Anlage und/oder Stornierung dieses Vorgangs auf vorab verifizierten eigenen Geräten von Iris. Maximal ein Hinweis je zugelassenem Ereignis und Gerät. |

Der gesperrte Standardfall ohne Nachrichtenausnahme bleibt erhalten. Für die Ausnahme bindet `checkInApproval` beide rollenspezifischen Adressprüfwerte an Testmarker, Konto, Nachweis, Gastdaten, Vorlage, Kanal und Angebot. Der neue Signaturzweck V3 bindet auch die optionale Teamregel, die interne Stornoregel und die Push-Auswahl. Frühere Signaturen sind unzulässig. `testMailbox` und `hostMailbox` werden unabhängig vom Formular bereitgestellt. Keine Verteiler, Weiterleitungen, fremden Zugriffe, Kopien oder zusätzlichen Empfänger. Keine Kontodaten oder persönlichen Links im Repository.

Die optionale Angabe `teamMailbox` ist privat und unabhängig mit der aktiven Teamfreigabe abzugleichen. Ohne Angabe müssen Teamnachrichten ausgeschlossen sein. Bei zusätzlichen Empfängern, geänderten Berechtigungen oder weiteren Teamereignissen stoppen. Die Berechtigung erweitert weder die Zahl der Anlageversuche noch die Empfänger der Gastnachricht.

Der unabhängige Prüfer muss beim ersten Aufruf und nach der letzten Angebotsabfrage die aktuelle Lage für Konto, Nachweis und Testmarker bestätigen. Beide eigenen Empfänger, gegebenenfalls das benannte Teamkonto, tatsächliche Vorlagen- und Kontoereignisse und alleinige Kontrolle der eigenen Postfächer prüfen. Ausgeschlossen bleiben weitere Nachrichten einschließlich sonstiger Push-Mitteilungen, Buchungsänderungen und Gaststornos, verzögerte Aufgaben, Rechnung, Zahlung, Check-in-Folgeaktionen und Gästemeldung. Fehlende, alte oder widersprüchliche Nachweise sperren den Versuch. Kein Überschreiben des Prüfergebnisses durch Sollwerte. Die Freigabe prüft Nachweise, sie steuert keine Smoobu-Zustellung.

**Nachweis vor Anlage und nochmals vor Rückabwicklung.** Die [Kontobenachrichtigungen](https://support.smoobu.com/hc/de/articles/360010033260) sind getrennt von Gastvorlagen zu prüfen. Die Kontoadresse allein belegt keine Gerätekontrolle. Den vollständigen Kreis der angemeldeten Empfängergeräte und die tatsächlich wirksamen Ereignisse privat prüfen. Keine Einstellungen ändern. Ohne Push-Ausnahme muss der Prüfer ausgeschlossenen Push nachweisen. Bei aktiver Ausnahme enthält die private Konfiguration `push.devices` ausschließlich eindeutige SHA-256-Prüfwerte der geprüften Geräte und `push.events` nur die tatsächlich aktivierten Ereignisse `new-booking` und/oder `cancellation`. Keine Geräteliste aus Vermutungen ableiten. Unabhängig ermittelten Gerätebestand mit dem an den Testmarker gebundenen Prüfwert vergleichen. Bei unklarer Zuordnung oder weiteren Aktionen stoppen und klären. Der spätere manuelle Stornoschritt bleibt eine Entscheidung von Iris. Die App-Benachrichtigungen werden nicht vom Pilotcode versandt oder gefiltert.

## Gebündelte Vorbereitung und Entscheidung

1. **Einmaliger Abgleich mit Iris.** Kontobenachrichtigungen einschließlich Push und weitere Empfänger nur ansehen. Beide Postfächer privat prüfen, Weiterleitungen ausschließen. Aktive Portale, Automationseinstellungen und offene historische Nachweise zusammenstellen. Keine neuen personenbezogenen Buchungsbeispiele anfordern. Bei Unsicherheit nur die offenen Ereignisfragen an den Anbieter geben.
2. **Technik in einem Wartungsfenster nach gesonderter Betriebsfreigabe.** Sicherung und Wiederherstellung auf Kopie, isolierte Datenbank nach Vorlage unten, getrennte Rollen, Signaturumgebung und unabhängigen Nachweisprüfer einrichten. Keine Schlüssel im Webdienst. Anschluss ausschließlich lesend prüfen. Für den gewählten Aufenthalt Pflichtfelder, Website-Kanal, Preisbestandteile und Übernachtungen im Ausgangszustand dokumentieren. Unveränderten Buchungsdienst und Webauftritt beibehalten.
3. **Eine Entscheidungsvorlage vor dem Versuch.** Termin, Extras, aktueller Gesamtbetrag, Anzahlung, Empfängerrollen, Testkennung, Nachweise, betreutes Zeitfenster und Abbruchzeitpunkt gemeinsam abgleichen. Nur bei vollständigem Nachweis die separate Entscheidung für einen Anlageversuch und die spätere manuelle Rückabwicklung einholen. Die Bereitschaftsprüfung erteilt keine Versandberechtigung.
4. **Spätere Kontrolle.** Beide Eingänge einschließlich Spamordner prüfen, lokale und externe Zuordnung und Portalstände abgleichen. Fehlende oder zusätzliche Nachrichten dokumentieren und keine Buchung wiederholen. Keine manuelle Rechnungs- oder Meldescheinbearbeitung. Die Einmalsperre begrenzt Anlageversuche, externe Zustellzahlen sind separat nachzuweisen.

Gezielte Prüfung mit `scripts/booking/parallel-714.mjs --check-in` auch mit den Optionen `--team` und `--no-push` im frischen lokalen PostgreSQL-Testcluster gemäß 7.14-B. Künstliche Anbieterantworten und Testadressen. Geprüft wurden beide Adressbindungen, alte Freigabe, Empfängerwechsel, Mehrfachadresse, Vorlagenmanipulation, Kanal, Anzahl, Inhalt, veraltete Nachweise, Weiterleitung, Push, zusätzliche und verspätete Aktionen, Änderung der Stornonachweise zwischen beiden Prüfungen, Antwortverlust und dauerhaft verbrauchter Versuch. Der bisherige Prüfweg ohne Ausnahme wurde getrennt geprüft.

## Sperrbedingungen vor einer Freigabe

1. Den historischen [November-Befund](SAPHIR-EIGENE-BUCHUNG-2026-10-02.md#belegter-live-befund) getrennt klären. Nachrichten wurden ausgelöst. Schlussbeleg und vollständige Portalkontrolle sind im Projektstand offen. Keine historische Änderung. Den kontospezifischen Rücklesekanal prüfen, die Eingabe-ID allein genügt nicht.
2. Aktive Vorlagen für Saphir und die tatsächliche Buchungsquelle mit Auslöser, Zeitpunkt, Empfängern und Geltungsbereich prüfen. Buchung, Änderung, Check-in, Erinnerung, Warteliste, Storno und verzögerten Versand einbeziehen. [Sofortversand](https://support.smoobu.com/hc/de/articles/360003170840) kann vor einem nachträglichen Eingriff erfolgen. [Vorlagen und Einzelversand](https://support.smoobu.com/hc/de/articles/5482581617810) nicht pauschal deaktivieren. In der [Anlageschnittstelle](https://docs.smoobu.com/) ist kein allgemeiner Ausschluss aller Folgeprozesse belegt.
3. Für Nachrichten, Rechnungen einschließlich möglicher Exporte, Zahlungslinks und Einzüge sowie Gästekarten und Meldewege jeweils Quelle, aktive Regeln, angeschlossene Apps, Webhooks, wartende Aufträge und Ausschluss für den konkreten Test dokumentieren. Auch Gast- und Gastgeberbenachrichtigungen getrennt prüfen. Keine echten Gastkontakte. Eine Testadresse oder ein Hinweis im Freitext verhindert keinen Versand. Nur ein belegter, auf den Test begrenzter Ausschluss ist akzeptabel. Wenn er fehlt, Anbieterklärung oder isolierter Testzugang. Letzterer kann die echte Portalsynchronisierung nicht belegen.
4. Eine getrennte, dauerhaft eindeutige Pilotdatenbank und eine vom Webdienst unabhängige Bedienumgebung erfordern gesonderte Einrichtung. Vorherigen Zustand sichern. Keine Wiederherstellung zum Zurücksetzen des Einmalversuchs. Kopien immer ohne Versandmöglichkeit.
5. Der betriebliche Prüfer für `verifyIsolation` fehlt. Er muss die Nachweise aktuell und unabhängig prüfen, an Konto, tatsächlichen Kanal, Testmarker und Gültigkeit binden, auch bei unbekannter oder geänderter Lage ablehnen und beide Aufrufe bestehen. Ein Hash allein oder fest vorgegebene Antworten reichen nicht. Ausschluss bis zum Ende aller Folgetermine gewährleisten, vor Storno erneut prüfen.
6. Nur lesend ein vollständiges Angebot über den Pilotanbieter prüfen. Öffentliche Preise belegen keine vollständigen Preispositionen. Vor der Freigabe Kontaktpflichtfelder, Preisformat, Zählweise der Reisenden und Kanalzuordnung abgleichen. Der bisherige Administratorbefehl für die Vorprüfung verwendet den alten Zeitraum und ist ungeeignet.

## Späteres Prüfprotokoll

- Iris gibt separat Saphir, zwei Erwachsene, genaue Daten, Optionen, Testkontakt, Betrag, einmalige Anlage und Rückabwicklungsrahmen frei. Portalstatus je angeschlossener Unterkunft mit Uhrzeit und Synchronisationsart privat festhalten. Kein Versuch bei unklarer Belegung oder parallelen Änderungen. Der getrennte Pilot sperrt die Websimulation nicht.
- Vorhandene Funktionen in `server/booking/operator-pilot.mjs` verwenden. Frisches Angebot, eindeutige Testkennung, Konto, Prüfnachweis und Gastdaten an die externe Ed25519-Signatur binden. Höchstens zehn Minuten, niemals länger als das Angebot. Bei abweichenden Positionen, fehlender Freigabe oder veralteter Prüfung stoppen. Der erneute Angebotsabruf muss beim Versand weniger als zehn Sekunden zurückliegen.
- Dauerhafte Einmalsperre vor dem einzigen Versand. Danach Versandweg schließen. Bei Abbruch, verlorenem Ergebnis oder Neustart nur anhand interner UUID, Kennung und Anbieter-ID zurücklesen. Kein neuer Versuch, keine Freigabe der Nächte auf Verdacht. Bei null oder mehreren Treffern manuell klären.
- Anbieter-ID, Typ, Quelle, Saphir, Anreise, Abreise, Gruppe, Kontakt und Kennung abgleichen. Unterkunft, ausgewiesene Aufschläge, Rabatte, Extras, Kurzreise, Kurabgabe, EUR-Gesamtpreis und Anzahlung centgenau prüfen. Keine erfundenen Einzelpositionen. Fehlende oder abweichende Daten bedeuten Klärungsbedarf. Zahlungsstatus separat als offen prüfen.
- Pro Portal vorab, nach Anlage und nach Storno je Zeitpunkt, Nächte, angrenzende Daten und Synchronisationsstatus erfassen. Smoobu direkt und öffentlichen Kalender nach Ablauf der jeweiligen Cachegültigkeit prüfen. Die Abreise gehört nicht zu den gesperrten Nächten. Bei Abweichung keine weitere Anlage, Nachweis sichern und vorab vereinbarten Abbruchzeitpunkt beachten. Keine fremden Sperren ändern.
- Iris storniert nur die eindeutig identifizierte eigene Testreservierung nach erneuter Kontrolle der Stornofolgen und ausdrücklicher Freigabe. Dann mit gesperrtem Versand `verifyCancellation` auf der Pilotdatenbank ausführen. Nur ein eindeutiger Stornodatensatz mit passender Identität und unveränderter Nachtfolge gibt lokale Nächte frei. Bei 404, Timeout oder Widerspruch Sperren erhalten, Anbieterstatus klären und nur den Leseabgleich wiederholen. Keine zweite Stornierung auf Verdacht.
- Abschließend jede Portalbelegung mit dem Ausgangszustand abgleichen und zwischenzeitliche echte Buchungen schützen. Nachrichtenlisten, Warteschlangen, Rechnungen, Zahlungsstatus und Meldewege noch einmal prüfen, auch zur nächsten geplanten Verarbeitung. Einmalsperre und Prüfprotokoll erhalten. Keine Freigabe weiterer Apartments.

## Getrennte Datenhaltung als Offline-Vorlage

Nur für eine später separat genehmigte, frische PostgreSQL-Instanz mit eigenem Eigentümer. Keine Verbindung zu Bestand, Simulation oder Webdienst. Datenbankzugriff vor Einrichtung abschotten. Zuerst die vorhandene Funktion `migration()` für 001–005 und einmalig `operatorSchema` als Eigentümer anwenden. Keine Beispieldaten oder alten Reservierungen übernehmen. Danach folgt das geprüfte Rechteprofil. Es enthält keine Anmeldung. In der Betriebsumgebung zusätzlich Eigentum, Standardrechte, Rollenzugehörigkeiten, Suchpfad und ausgeschlossene Fremdzugänge prüfen. Den öffentlichen Schlüssel später einmalig als Eigentümer hinterlegen. Privater Schlüssel und Nachweise verbleiben außerhalb des Dienstes.

```sql
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'aquamarin_saphir_714'
    OR EXISTS (SELECT FROM public.aq_bookings)
    OR EXISTS (SELECT FROM public.aq_714_dispatch)
    OR EXISTS (SELECT FROM public.aq_714_key)
    OR to_regclass('public.aq_simulated_provider') IS NOT NULL
 THEN RAISE EXCEPTION 'empty isolated pilot required'; END IF;
END $$;
CREATE ROLE aq714_executor NOLOGIN NOINHERIT;
REVOKE ALL ON DATABASE aquamarin_saphir_714 FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE aquamarin_saphir_714 TO aq714_executor;
GRANT USAGE ON SCHEMA public TO aq714_executor;
GRANT SELECT ON aq_booking_schema, aq_714_key TO aq714_executor;
GRANT SELECT, INSERT ON aq_714_dispatch, aq_bookings, aq_quotes TO aq714_executor;
GRANT UPDATE (state, reason, updated_at, reservation_id, create_attempts, pilot_marker)
 ON aq_bookings TO aq714_executor;
GRANT UPDATE (owner_hash) ON aq_quotes TO aq714_executor;
GRANT INSERT ON aq_guests, aq_travellers, aq_guest_cards, aq_booking_events TO aq714_executor;
GRANT USAGE ON SEQUENCE aq_booking_events_id_seq TO aq714_executor;
GRANT SELECT, INSERT, UPDATE (night), DELETE ON aq_stay_nights TO aq714_executor;
GRANT SELECT (booking_id), DELETE ON aq_pilot_slots TO aq714_executor;
COMMIT;
```

Die Spaltenrechte für Angebot und Nächte dienen den Zeilensperren. Der Fehlerpfad des gemeinsamen Dienstes benötigt Zugriff auf die leere Alttabelle für Pilotsperren. In einem vergänglichen PostgreSQL-17.10-Cluster wurden zwei Verbindungen mit eingeschränkten Rechten und ausschließlich künstlichen Anbieterantworten geprüft. Änderungen am Schlüssel und Versandprotokoll, Leeren des Versandprotokolls, Buchungslöschung und eigene Tabellenerstellung wurden abgewiesen. Die erste Prüfung mit temporärem Rollenwechsel war ungeeignet, da der Pool nach Fehlern als Eigentümer neu verbinden konnte. Die erfolgreiche Prüfung verwendete deshalb direkte Anmeldungen als eingeschränkte Rolle nur im lokalen Testcluster. Keine Eigentümerverbindung im späteren Operatorprozess. Der Cluster wurde entfernt.

## Vormerkung für die Produktivvorbereitung

Eigene Bestätigungs-E-Mail im Aquamarin-Design, durch Iris bearbeitbare Vorlagen in der Hafenmeisterei und Prüfung der sicheren Übernahme des persönlichen Smoobu-Check-in-Links. Vor Umschaltung pro Buchungsquelle genau einen Absender festlegen und Doppelversand verhindern, einschließlich möglicher Überschneidungen mit der bisherigen Website. Kein Bestandteil dieses Piloten.
