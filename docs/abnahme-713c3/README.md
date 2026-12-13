# 7.13-C.3 · Kalender und Reisegruppe

Ausgangspunkt ist `f09d3339a428fac3f0d9885773a835d3961af58c`. Entwicklung auf `work/7.13-c3-kalender`. Keine Bereitstellung. Alle Abnahmebilder verwenden synthetische Testdaten.

## Bisheriges Fehlerbild

Der Timer der Kalenderkomponente blendete die Tabelle beim Ablauf aus, noch bevor die neue Antwort eintraf. Eine fehlgeschlagene Abfrage ließ sie verborgen. Zudem konnten frische Antworten mit einem Zeitstempel kurz nach der lokalen Gerätezeit als veraltet erscheinen, wenn die Geräteuhr nachging. Bei einer vorgehenden Uhr konnte ein noch gültiger Servercache aus Sicht des Browsers schon abgelaufen sein. Die Meldung konnte auch aus einer fehlgeschlagenen Aktualisierung des Servercaches stammen. Ohne zeitgleiche Netzwerkaufzeichnung lässt sich der einzelne Safari-Vorfall keiner Ursache sicher zuordnen.

Der Kalenderdienst begrenzt weiterhin auf 30 Monatsabrufe pro Minute und Prozess, auch bei Cachetreffern. Vier vollständige Durchläufe über je sieben Apartments verbrauchen bereits 28 Abrufe. Weitere Gäste oder Monatswechsel können HTTP 429 erhalten. Die Grenze bleibt unverändert. Eine spätere Auswertung aggregierter HTTP-Fehler wäre sinnvoll, falls das Problem erneut auftritt.

## Verhalten

- Der Lesedienst ergänzt bei Erfolg `servedAt` zum tatsächlichen Antwortzeitpunkt. Der Ablauf bleibt an `updatedAt` gebunden und beträgt höchstens fünf Minuten. Das Frontend zieht die gesamte Abrufdauer ab und berücksichtigt sowohl die Geräteuhr als auch die monotone Laufzeit. Bei mehr als einer Minute Zeitabweichung, nicht plausibler Reihenfolge, erkennbar zwischengespeicherten oder wiederholten alten Antworten bleibt die Ausgabe gesperrt. Ohne `servedAt` gilt die bisherige lokale Zeitprüfung. Für die vollständige Korrektur sind später Backend und Frontend gemeinsam zu aktualisieren.
- Während der Erneuerung bleiben Raster, Datum und Auswahl stehen. Fragezeichen ersetzen abgelaufene Angaben. Ein veralteter Aufenthaltspreis auf der Startseite gibt keinen Buchungslink frei. Die Auswahl umfasst auch vorangehende Monate. Die Abreisenacht zählt weiterhin zum nächsten Aufenthalt.
- Der Browser teilt laufende Abrufe je Kalender und Monat. Ein fast abgelaufener Cachetreffer kann einmal nach Ablauf erneut geladen werden. Nach einem Fehler ist ein bewusster Klick möglich. Rückkehr, Sichtbarkeit und Fokus prüfen den Datenstand. Die Startseite lädt in der Nähe des sichtbaren Bereichs. Für einen ausgeblendeten Tab werden keine regelmäßigen neuen Aktualisierungen gestartet.
- Der Kalender mit der aktiven Auswahl zeigt die drei Eingaben unter dem Zeitraum. Änderungen gehen an die zentrale Reiseauswahl. Die Aufenthaltsabfrage bündelt rasche Änderungen über 180 ms. Späte Ergebnisse ersetzen kein neueres Angebot. Erwachsene und Kinder ab drei Jahren zählen zur Kapazität. Kleinkinder bleiben in den Reiseparametern erhalten. Eigene Kinderaufschläge werden nicht berechnet. Die unterschiedliche Behandlung von Kindern und Erwachsenen durch den Anbieter bleibt vor öffentlicher Freigabe zu klären.
- Die Saphir-Detailseite nutzt weiterhin ihre eigene Reisegruppen- und Angebotsprüfung. Ihre Buchungslogik, die serverseitige Abschlussprüfung und die Regeln für Zusatzleistungen wurden nicht geändert.

## Reproduktion

`npm run build` enthält die isolierte Zeitprüfung aus `scripts/check-calendar-refresh.mjs` sowie die interaktive Chromium-Prüfung. Die Zeitprüfung verwendet kontrollierte Uhren, eine um zwölf Sekunden nachgehende Geräteuhr, eine verzögerte Antwort, Fehler und Wiederholung, eine neue Belegung, einen Tarifwechsel und eine Antwort mit 400 ms Restlaufzeit.

Die erweiterten Prüfungen laufen lokal gegen den gebauten Stand. Browseranfragen für Kalender und Angebote werden mit Testantworten beantwortet.

```sh
node scripts/check-interactive-calendars.mjs docs/abnahme-713c3
node scripts/check-interactive-calendars.mjs docs/abnahme-713c3 --layout
CALENDAR_WEBKIT=1 node scripts/check-interactive-calendars.mjs /tmp/kalender-webkit
```

Für die persönliche Safari-Prüfung nach gesonderter Bereitstellung einen Zeitraum über das Monatsende wählen, die Reisegruppe ändern, den Tab über fünf Minuten im Hintergrund lassen und zurückkehren. Monat, Zeitraum und Personen müssen erhalten bleiben. Nur die neu bestätigten Beträge dürfen wieder erscheinen.

## Ergebnisse der isolierten Abnahme

- Alle sieben Apartments in Chromium bei 320, 390, 680, 681, 700, 701, 768, 780, 781, 850, 949, 950, 951, 952 und 1440 Pixeln. 105 Kombinationen vor und nach Anzeige des Angebots, einschließlich Kapazitätsprüfung beim Gruppenwechsel. Die erneute Tablet-Aufnahme gelang nach einem Timeout im ersten parallelen Lauf.
- Playwright WebKit 26.6 unter Linux bestand die vier Hauptbreiten mit je sieben Kalendern, acht Monatsabrufen, Jahreswechsel, belegter Nacht, Abreise am Beginn einer Belegung, Preisberechnung und Reiseübergabe. Die vier Kalenderbilder stammen aus diesem Lauf. Das zusätzliche Tabletbild vor Anzeige der Preisübersicht stammt aus Chromium. Die Prüfung auf den Apple-Geräten bleibt offen.
- Die Apartmenttests einschließlich HMAC, Währung und Cache, 37 Buchungs- und Sicherheitstests, sechs Kontaktprüfungen, 40 Kurabgabenprüfungen und der isolierte Buchungsablauf mit Neuladen auf Desktop und Mobilgerät bestanden. Kein Aufruf echter Anbieter für die Tests.
- Vollständiger Build aus einem frischen Quellarchiv mit vorhandenen Abhängigkeiten erfolgreich. Nach Zeitüberschreitungen bei paralleler lokaler Browserausführung lief die abschließende Chromium-Prüfung einzeln mit deaktiviertem WebGL bei allen vier Hauptbreiten durch. Alle Prüfungen und Zeitlimits blieben erhalten. Die Ursache der vorangegangenen Zeitüberschreitungen ist nicht abschließend belegt.
