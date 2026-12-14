# 7.14-C · Entscheidung zum Nachweis der Folgeprozesse

**Nachtrag 15.12.2026** · Variante B wurde als gesonderter Prüfweg angenommen und im Entwicklungszweig integriert. [Aktueller Ablauf und Grenzen](SAPHIR-714-C-INTEGRATION.md). Der folgende Text dokumentiert den vorangegangenen Entscheidungsstand. Keine Freigabe zur Anlage oder Stornierung.

Stand 15.12.2026 · Vorschlag zur Entscheidung durch Iris und Schreibtisch. Die Reservierung bleibt gesperrt.

## Entscheidung

**Empfehlung B für genau einen betreuten Vorgang.** Für nicht maschinenlesbare Einstellungen darf eine gesondert signierte persönliche Bestätigung als Nachweis dienen. Die technische Zuordnung und der externe Preisvergleich bleiben Pflicht. Bei Ablehnung oder ausbleibender Entscheidung gilt A.

| Variante | Nachweis und Konsequenz |
| --- | --- |
| A · Bisherige Regel | Unabhängige aktuelle Prüfung aller Folgeprozesse. Bis eine hinreichende Quelle verfügbar ist, bleibt der Versuch gesperrt. |
| B · Begrenzte Ausnahme | Iris übernimmt für die bezeichneten Einstellungen die persönliche Kontrolle. Kein zweiter unabhängiger Beobachter. Zwischen Kontrolle und Versand bleiben Änderungen, übersehene Regeln und verspätete Nachrichten möglich. Die Signatur erkennt diese nicht. |

Die [Smoobu-API](https://docs.smoobu.com/) dokumentiert Angebote und Reservierungen. Ein vollständiger Abruf aller wirksamen Vorlagen, Weiterleitungen, Geräte und Folgeaufträge ist darin nicht belegt. Ein aktiver Webhook belegt keinen erfolgreichen Versand. Ein leeres Nachrichtenprotokoll schließt spätere Aktionen nicht aus. Keine zusätzlichen Konten, Dauerprozesse, kostenpflichtigen Dienste oder Änderungen an bestehenden Automationen vorgesehen.

**Entscheidungstext** „Wir akzeptieren für den einmaligen Saphir-Piloten die persönliche, separat signierte Betreiberbestätigung gemäß Variante B einschließlich des benannten Restrisikos. Die Umsetzung des getrennten Nachweiswegs ist freigegeben. Eine Reservierung oder Stornierung ist damit nicht freigegeben.“

## Was bereits funktioniert

Der [Offline-Prüfer](../scripts/booking/review-714.mjs) verarbeitet ausschließlich übergebene Daten. Keine Verbindung zu Datenbank, Smoobu oder Maildienst. Keine Änderung an Webanwendung, bestehendem [Operator](../server/booking/operator-pilot.mjs) oder [Sicherheitskonzept](SAPHIR-714-C.md). Der Rückgabewert von verifyIsolation ist bewusst inkompatibel mit dem automatisierten Nachweis. Die Vorschau enthält keine ausführbare Freigabe. Die [gezielten Prüfungen](../scripts/booking/check-review-714.mjs) laufen mit künstlichen Daten und flüchtigen Testschlüsseln über `node scripts/booking/check-review-714.mjs`.

| Quelle | Abdeckung |
| --- | --- |
| Technisch geprüft | Ed25519-Signatur gegenüber vorgegebenem Prüfschlüssel, unveränderte Notizen, Zeitfenster, Zweck, Konto- und Vorgangsbindung, Angebot und Gastdaten über ihre Prüfwerte, Rollen der Adressen, Geräte- und Ereignisbindung, Portalumfang. Zweite Prüfung nach dem Angebotsabruf. |
| Iris persönlich | Tatsächliche Kontozuordnung, Vorlage und Kanal, Kontrolle beider Postfächer ohne Weiterleitungen, aktives Teamkonto, eigene Geräte, Ereignisse und Ausschluss weiterer oder späterer Folgeprozesse. Frühere Sichtprüfung übernehmen und Änderungen gezielt nachtragen. Kein pauschales Abhaken unbekannter Punkte. |
| Später tatsächlich zu beobachten | Eingänge einschließlich Spam, echte Reservierungs-ID, Preispositionen, offener Zahlungsstatus, Kalender und Rückabwicklung. Der Kalendervergleich prüft protokollierte Beobachtungen. Er liest keine externen Portale selbst aus. |

## Privates Prüfblatt und Signatur

1. Vorhandene Befunde mit Zeitpunkt, Quelle und Geltungsbereich privat zusammenführen. Historische Entfernung laut Betreiberin als persönliche Auskunft führen. Fehlende historische Portalbelege bleiben offen. Keine Rekonstruktion durch eine neue Buchung. Vorab prüfen, ob der frühere Vorgang noch offene Folgen hat. Keine Gastlinks, Anschriften, Gerätekennungen oder Nachweisdateien in Git.
2. Im privaten Blatt zu jeder Zeile aus blankReview Quelle, Prüferin, Ergebnis und etwaige Änderung festhalten. Alle Felder starten leer. Bestätigt werden dürfen nur die konkret geprüften Aussagen. Sofortige Gastbestätigung mit persönlichem Link ausschließlich an das Testpostfach, reguläre Vermieterbestätigung, höchstens eine interne Vermieter-Stornomail, bestehende Teamnachricht nur zur Neubuchung, reguläre Hinweise auf dem geprüften eigenen Gerät nur bei Anlage und Storno. Weitere Teamereignisse oder Buchungsupdates sind nicht abgedeckt. Aktivierte allgemeine Einstellungen sind auf tatsächliche Auslösung für diesen Vorgang zu prüfen. Bei Unklarheit stoppen.
3. Keine weiteren Empfänger, Kopien, Gaststornos, nachgelagerten Meldungen, Rechnungen, Zahlungen, sonstigen ausgelösten Integrationen oder AVS-Übertragungen. Erforderliche Kalendersynchronisierung gesondert protokollieren. Check-in-Link nur auf Vorhandensein prüfen. Kein Ausfüllen oder Aktualisieren des Meldescheins.
4. Signiert werden die exakten Bytes von reviewBytes(reviewDocument(...)). Dokument und Notizen unverändert privat speichern. Die Signatur bindet den SHA-256-Wert der Notizen, die Phase, die Antworten, den Umfang und beide Zeitpunkte. Höchstens zehn Minuten ab persönlicher Bestätigung. Bei Anlage zusätzlich innerhalb des Angebots und des einmaligen Zeitfensters. Prüfung verlängert keine Frist. Für Storno neue Bestätigung mit ursprünglichem Nachweiswert und eindeutiger Reservierungs-ID.
5. Bei Zustimmung B erst die private Anzeige und lokale Signierung auf dem Mac anbinden. Vor dem Signieren vollständige Klartextansicht aus denselben Daten zeigen. Bestehenden Schlüssel verwenden. Serverseitig Prüfschlüssel aus der gesperrten Schlüsseltabelle und Kontext aus separaten geprüften Quellen laden. Weder Schlüssel noch Sollwerte aus dem eingereichten Nachweis übernehmen. Den Nachweiswert aus dem separat signierten Auftrag vergleichen. Widerruf, Änderung und fehlende Quellen sperren den Versuch.
6. Einen eigenen Signaturzweck für den späteren Einzelauftrag verwenden. Keine Umdeutung des automatisierten V3-Nachweises. Vor der Beanspruchung und nach frischer Anbieterabfrage erneut prüfen, Gültigkeit zusätzlich unmittelbar vor Versand kontrollieren. Bestehende dauerhafte Einmalsperre, Preisprüfung, Zehn-Sekunden-Grenze, Wiederholungsschutz und Schreibsperre der Website beibehalten. Die getrennte Integration und ein gezielter Negativtest stehen bis zur Entscheidung aus.

## Ablauf nach gesonderter Freigabe

- **Vorlage für die Entscheidung zur Anlage** · Testkennung, Saphir, zwei Erwachsene, sieben Nächte, reguläre Abgabe, je zwei Wäsche- und Handtuchpakete, exakte Daten, aktuelle Einzelbeträge und Fälligkeiten, Empfängerrollen, Zeitfenster in Berlin, Abbruchzeitpunkt, betreute Rückabwicklung. Alle Werte privat aus frischem Angebot übernehmen. Jede Änderung erfordert neue Entscheidung. Die geschützte Gaststrecke bleibt in Simulation.
- **Vorher** · Kontospezifischen Website-Rücklesekanal getrennt vom Eingabekanal abgleichen. Pflichtfelder und aktive Portale feststellen. Für Smoobu, öffentliche Ansicht und jedes tatsächlich verbundene Portal die Nacht vor Anreise, sieben freie Nächte und Abreisenacht mit Uhrzeit und Synchronisationsstand erfassen. Bei unbekannter Belegung stoppen.
- **Anlage** · Nur der getrennte Operator darf nach ausdrücklicher Freigabe einen einzigen Versuch ausführen. Versand danach schließen. Bei unklarer Antwort ausschließlich lesend zuordnen. Kein erneuter Versand, keine Wiederherstellung zum Zurücksetzen der Sperre, kein Storno auf Verdacht.
- **Rücklesen** · Eindeutige ID, Testmarker, Buchungskennung, Unterkunft, Kanal, Zeitraum, Gruppe und Kontakt prüfen. Reservierungsdetail einschließlich Preispositionen mit der übermittelten Aufstellung vergleichen. Unterkunft, Rabatte, Zuschläge, Extras, Abgabe, EUR-Summe und Anzahlung centgenau. Preis und Anzahlung müssen offen sein. Fehlende Felder oder Differenzen dokumentieren und klären. Der Status des Dienstes allein genügt nicht.
- **Kalender und Kommunikation** · Nach Synchronisierung müssen genau die sieben Nächte belegt sein. Randnächte unverändert. Tatsächliche Empfänger, Inhalt und Zeitpunkt kontrollieren. Bei Verzögerung bis zum vereinbarten Abbruchzeitpunkt nur lesen. Fehlende Belege dürfen die vereinbarte Rückabwicklung nicht unbefristet verschieben.
- **Rückabwicklung** · Neue persönliche Prüfung und ausdrückliche Stornoentscheidung für genau die identifizierte Reservierung. Iris storniert manuell in Smoobu. Der Versand bleibt geschlossen. [verifyCancellation](../server/booking/cancellation.mjs) liest den Stornodatensatz zurück und prüft Identität und Nachtfolge vor lokaler Freigabe. Bei 404, Timeout oder Widerspruch Sperren erhalten und manuell klären. Keine zweite Stornierung.
- **Abschluss** · Zeitfolge und Nachtzustände je Portal über reviewCalendars vergleichen. Zwischenzeitliche fremde Buchungen schützen. Nachrichten, wartende Prozesse und Meldungen nach Storno und zum nächsten relevanten Verarbeitungstermin prüfen. Einmalprotokoll erhalten. Abweichungen offen ausweisen.

Die Annahme der Variante B, die technische Integration, die Freigabe einer konkreten Anlage und die Entscheidung zur manuellen Stornierung sind getrennte Schritte.
