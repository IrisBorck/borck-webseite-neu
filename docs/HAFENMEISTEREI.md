# Saphir buchen und in der Hafenmeisterei bearbeiten

## Lokale Abnahme

Die private Direktstrecke und die Hafenmeisterei laufen im bestehenden Buchungsdienst. Für die Abnahme ausschließlich erfundene Daten verwenden. Nach `npm ci` und `npm run build` den Dienst mit `BOOKING_MODE=simulation` und `npm run start:booking` starten. Er bindet standardmäßig an 127.0.0.1:8788. Für Pilot, Gast und Verwaltung jeweils eigene Zugangsdaten über die Prozessumgebung setzen. Für den Pilotzugang dienen `BOOKING_USER` und `BOOKING_PASSWORD`, für Gäste `BOOKING_DIRECT_USER` und `BOOKING_DIRECT_PASSWORD`, für die Verwaltung `BOOKING_ADMIN_USER` und `BOOKING_ADMIN_PASSWORD`. Drei unterschiedliche Passwörter mit mindestens 24 Zeichen verwenden. Für einen Neustarttest `BOOKING_SIMULATION_DIRECTORY` auf ein privates, absolutes Verzeichnis außerhalb des Repository setzen. Ohne Verzeichnis sind die Simulationsdaten flüchtig.

* Gastzugang unter `/pilot/direct/`. Reisegruppe und Daten auswählen, Personen ergänzen, Papier- oder digitale Gästekarte wählen und ein Serverangebot bestätigen. Der Simulationsanbieter kennt den synthetischen Code TEST-10. Die Angebotsgültigkeit beträgt zehn Minuten. Abschluss und Wiederaufnahme zeigen die interne Buchungsnummer, Preise und Fälligkeiten. Bei unklarem Status den vorhandenen Vorgang prüfen.
* Verwaltung unter `/pilot/manage/`. Nach Name, Buchungsnummer, Anwesenheitszeitraum und Status suchen. Im Detail sind Reisende, Zahlungsplan, offene Beträge und Bearbeitungsaufgaben einsehbar. Zahlungen und Gegenbuchungen erhalten Datum und Begründung. Rechnungsnummer, Kundennummer, Arbeitsstände und Notizen lassen sich manuell pflegen.
* Gastangebote gehören zur jeweiligen Sitzung. Verwaltung und Gastzugang haben getrennte Berechtigungen. Der Dienst kontrolliert bei JSON-Änderungen den Ursprung und verlangt einen eigenen Anfrageheader. Im öffentlichen Build ist der geschützte Serverabschluss nicht aktiviert.
* Bei einem Verlust der Anbieterantwort bleiben die Nächte gesperrt. Die erneute Statusprüfung liest den vorhandenen Vorgang zurück. Eine neue Anlage wird nicht angestoßen. Wenn Vergleichsfelder oder die passende Kalenderbelegung fehlen, ist manuelle Klärung erforderlich. Die lokale Nachtsperre schützt Vorgänge derselben Datenbank. Konkurrenz über Buchungsportale bleibt vom Verhalten des Anbieters abhängig.

## Rechnung und Kundenexport

Die Buchung speichert die Rechenpositionen und den Zahlungsplan des bestätigten Angebots. Die Hafenmeisterei kann die Rechnungspositionen kopieren und eine Kontaktdatei für den Rechnungsempfänger erzeugen. Sie erstellt keine Rechnung. Vor dem Export in sevdesk nach einem bestehenden Kontakt suchen und dessen Kundennummer gegebenenfalls direkt zuordnen. Die Anwendung vergibt keine sevdesk-Kundennummer. Bereits exportierte oder zugeordnete Empfänger mit gleichem Namen und gleicher E-Mail werden erkannt. Abweichende Schreibweisen und geänderte E-Mail-Adressen erfordern einen manuellen Abgleich. Bei abgebrochenem Download zunächst den gespeicherten Exportstatus prüfen.

Die Originalvorlage enthält 37 Spalten und eine Kopfzeile ohne Beispielwerte. Der Export übernimmt Reihenfolge und Semikolon, schreibt UTF-8 und behandelt Postleitzahlen als Text. In Tabellenprogrammen die PLZ-Spalte ausdrücklich als Text importieren. Ausgegeben werden Name, Anschrift, Land und E-Mail. Die übrigen Spalten bleiben leer. Gefährliche Formelpräfixe und Steuerzeichen stoppen den Export. Länderzuordnung, leere Kategoriefelder, Zeichendarstellung und Vergabe der Kundennummer beim tatsächlichen Import sind vor dem Betrieb durch Iris zu prüfen. Der Import erfolgt manuell. [sevdesk-Kontaktimport](https://my.sevdesk.de/admin/system/contactImport)

## AVS-Testdatei

Die beiden Originalarbeitsmappen vom 13.12.2024 wurden einschließlich ihrer VBA-Exportlogik statisch gelesen. Der Einzelmeldeschein verwendet ein Wurzelelement `meldescheine`, darin `meldeschein` und direkt darin je Begleitperson ein `begleitperson`-Element. Der Generator folgt der Elementreihenfolge der Einzelvorlage, verwendet ISO-Daten und schreibt die digitale Auswahl als `true` oder `false`. Die Gruppenvorlage aggregiert Kategorien mit Personenzahlen. Für einzelne Ferienwohnungen wird der Einzelmeldeschein verwendet. [Referenzvorlagen Glarnerland Tourismus](https://visit.glarnerland.ch/de/gaestetaxe/excel-vorlagen.html)

Die Maske schlägt die Alterskategorie zum Anreisetag vor. Alle neun von Iris bestätigten Büsumer Oberflächenwerte sind korrigierbar. Betriebskennung, aufgeteilte Anschrift, Herkunftsland, gesonderte Staatsangehörigkeit und digitale Auswahl vor dem Download prüfen. Für eine digitale Karte ist eine dokumentierte Zustimmung erforderlich. Der Export überträgt keine interne Buchungsnummer als Meldescheinnummer. Individuelle Änderungen am XML-Entwurf gelten für den jeweiligen Download. Der Bearbeitungsstatus der Gästekarten wird separat gespeichert.

Der Download ist auf den Simulationsbetrieb begrenzt. Büsum muss vor einer Freigabe Importcodes, Betriebskennung, Länderwerte, DigiCard-Felder und das angenommene XML-Format bestätigen. Es gibt keine automatische Übertragung an AVS.

## Betrieb und Abnahmegrenzen

Vor einem getrennt freizugebenden Serverrollout den Datenbankstand sichern, Wiederherstellung in separater Datenbank prüfen und anschließend Schema 003 anwenden. Für eine Rückkehr alte Dienstversion und passende Sicherung gemeinsam wiederherstellen. Zwischenzeitliche Buchungen vor einem Rücksetzen abgleichen. Dienstzugänge, HTTPS-Domain, Zugriff auf Sicherungen, Aufbewahrung und Löschung von Reise- und Gästekartendaten sowie die finalen Kundeninformationen mit Iris abstimmen. Eine spätere Schreibfreigabe erfordert einen eigenen Auftrag. Für die fachliche Abnahme stehen echtes iPhone, VoiceOver und die Prüfung durch Iris aus.

## Privater Codespace für die persönliche Abnahme

Den bestehenden Codespace auf `work/apartments-direkt` fortsetzen. Im Reiter **Ports** für 8788 die Sichtbarkeit **Private** prüfen. Im Codespace-Terminal ausführen:

```bash
git pull --ff-only origin work/apartments-direkt && npm run build && bash scripts/booking/codespace-simulation.sh
```

Der Start liest die beiden Testpasswörter verdeckt ein (Gast **gast**, Verwaltung **iris**, jeweils mindestens 24 Zeichen). Er verwendet die private HTTPS-Portadresse als exakten zulässigen Ursprung, einen simulierten Anbieter und das bestehende Verzeichnis `$HOME/aquamarin-testdaten-72`. Das Terminal mit dem laufenden Dienst offen lassen. Die ausgegebene Gastadresse in einem eigenen Safari-Tab öffnen. Bei einem abgebrochenen Build zuerst die Fehlermeldung prüfen.

Für den Vergleich 7.–14.12.2026 zwei Erwachsene, ein Kind, drei Bettwäsche-Sets und drei Handtuchpakete auswählen. Erwartet werden 550,00 € Unterkunft, 0,00 € Kurzreisezuschlag, 36,00 € Bettwäsche, 27,00 € Handtücher und 44,80 € Kurabgabe. Ohne Code ergeben sich 657,80 €, mit TEST-10 und einmaligem Rabatt von 55,00 € sind es 602,80 €. Bei späterer Abnahme sieben freie Nächte der Nebensaison mit acht regulären Abgabetagen auswählen. Beide Preise vor demselben Abschluss vergleichen. Anschließend die fiktiven Reisenden erfassen, Serverangebot bestätigen und simulieren. Buchungsnummer nach Neuladen und im Verwaltungsdetail vergleichen. Bei unklarem Status den vorhandenen Vorgang erneut prüfen. Zum Beenden im Terminal Strg+C drücken und den Codespace stoppen.

Bei fehlendem Angebot die genaue Meldung, den HTTP-Status von `POST /pilot/direct/quotes` (falls vorhanden) und gegebenenfalls den Fehlernamen der Safari-Konsole festhalten. Keine Passwörter, Cookies, Header oder persönlichen Formulardaten weitergeben. Bei falschem Ursprung die ausgegebene HTTPS-Adresse und den Start des Simulators prüfen. Der Server verlangt die gültige Gastsitzung, die exakte Origin und den Anfrageheader für Buchungen.
