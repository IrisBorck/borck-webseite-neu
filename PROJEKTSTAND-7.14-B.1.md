# 7.14-B.1 · Gemeinsame technische Testbereitstellung

Am 14.12.2026 von Iris abgenommen. Grundlage ist [7.14-B](PROJEKTSTAND-7.14-B.md), Commit `8368d6f636d7bc5efed88caba2c3a5ce0cbc0cc9`. Dieser Bericht enthält keine Gastdaten, individuellen Belege, Zugangsdaten, Serverpfade oder internen Buchungswerte.

## Bereitstellung und Bestand

- Programm, Konfiguration und Simulationsdaten gesichert. Prüfsummen, Rücksicherung und Probemigration auf getrennten Kopien geprüft. Geschützten Buchungsdienst und privaten Lesedienst gemeinsam aktualisiert. Allgemeiner Kalenderdienst und GitHub Pages blieben unverändert.
- Migration 005 erfolgreich. Die Bestandskontrolle über 19 Tabellen berücksichtigte die neue Schemaversion und das leere Pilotmerkmal in Altbuchungen. Alle sechs bisherigen Testbuchungen, ihre Werte, die 40 zugehörigen Übernachtungssperren und die vorherigen Statistikdaten blieben erhalten.
- Der parallele Testlauf auf dem Testserver brach wegen Speichermangels ab. Er zählt nicht als bestandener Volltest. Die [ausgelagerten Regressionsergebnisse](PROJEKTSTAND-7.14-B.md#lokale-prüfungen) gelten für denselben Code. Vorschau, Seitenprüfung mit angepasstem Speichereinsatz, Dienstzustände, Zugriffsschutz und lesende Angebotsabfrage wurden gezielt kontrolliert.

## Persönliche Abnahme

Iris durchlief in Safari die geschützte Saphir-Simulation einschließlich Zusatzleistungen, Abgabe, Zahlungsplan, Bestätigung und beider PDF-Fassungen. Die Hafenmeisterei übernahm die zusätzliche Testbuchung und die offenen Aufgaben.

Die Rückabwicklung wurde auf einer Kopie einschließlich Wiederholungsschutz erprobt. Nach separater Freigabe und neuer Sicherung wurde ausschließlich die siebte Simulation mit einem lokalen Stornonachweis abgeglichen. Der geprüfte Datenbestand wurde erneut geöffnet und übernommen. Die sieben zugehörigen Nächte wurden frei. Die sechs früheren Buchungen und ihre 40 Sperren blieben unverändert. Die Historie zeigt einen Stornofall. Bestätigter Wert und Aufgaben kehrten zum Ausgangsstand zurück, Besuchsereignisse blieben erhalten. Safari bestätigte Filter, Detailansicht und Statistik.

Der Schreibzugriff blieb gesperrt. Kein echter Reservierungs- oder Stornovorgang, keine Zahlung, Rechnung, Gästekartenmeldung oder Gästekommunikation. Ein externer Synchronisationsnachweis steht noch aus.

Für die nächste gebündelte Pflege der Hafenmeisterei sind die Umbrüche der Statistikbeschriftungen und die Einzahl bei genau einem Suchtreffer vorgemerkt. Die Preisstrategie bleibt unverändert.
