# Reiseführer lokal prüfen

Die normale Vorschau und der Produktionsbuild verwenden auf `/reisefuehrer/` nur die öffentlichen Wege ab Haus. Die Seite, das Menü und die Sprungziele bleiben ohne Datenpaket nutzbar. Es gibt keinen Datenabruf vom Browser.

## Getrennte Ausgabe

1. Die Arbeitskopie des freigegebenen Gästeauszugs in einem eigenen privaten Verzeichnis außerhalb des Projekts ablegen. Keine Rohquellen, Quellennachweise, Notizen oder fremden Dokumente hineinlegen. Auch die erzeugten Dateien bleiben außerhalb des Projekts.
2. Im Projektstamm mit installierten Abhängigkeiten `node scripts/build-guide-preview.mjs /pfad/zur/arbeitskopie` aufrufen. Das Programm erzeugt dort ein neues Verzeichnis und gibt den Pfad in der letzten Zeile aus. Ohne expliziten Pfad, in der CI und im Produktionsmodus bricht es ab.
3. `node scripts/check-guide-navigation.mjs /pfad/zur/neuen/ausgabe` prüft die Navigation mit lokalen Browserantworten und künstlichen Buchungsdaten. Der feste Testzeitraum muss zum geprüften Kalenderstand passen. Für einen neuen Kalenderstand auch die erwartete Trefferzahl im Testfall abgleichen. `node scripts/check-seo.mjs /pfad/zur/neuen/ausgabe` prüft Seitenstruktur und Verweise.
4. Über Änderungen anhand der privaten Ausgabe entscheiden. Ergebnisse weder in Pages noch in eine öffentliche Ablage kopieren. Für die Weitergabe als einzelne lokale Datei Bilder und Schriften einbetten, externe Angebote und Versand sperren und ausschließlich simulierte Preise und Belegung verwenden. Anbieterlinks im Reiseführer nur bei bewusster Auswahl öffnen.

## Pflege

- `places.json` enthält Kategorien, Gebiete, Tipps, geprüfte Links und optionale Entfernungen und Bildpositionen. Die Positionsangaben beziehen sich in Prozent auf die lokale `map.png` mit 800 × 510 Pixeln. Quelle und Rechte für jede Karte vor einer Weitergabe prüfen. Eine Route wird nur mit ausdrücklicher Aktivierung am einzelnen Ziel angeboten.
- `events.json` enthält je Aufführung oder Abfahrt eine stabile Kennung, Zeitraum, Ortszeit, Beschreibung und Direktlink zum Anbieter. Die Termine werden nach Ortsdatum in Berlin ausgewertet. Das Enddatum zählt mit.
- `edition.json` enthält die Einleitung, die Eckdaten der Ansicht, praktische Hinweise und die optionale Verknüpfung zu einer Wohnung. Der Weg zurück zur zuvor gewählten Wohnung wird unabhängig davon im Browser erhalten.

Nur die in den Komponenten explizit ausgewählten Gästefelder werden als HTML gerendert. Platzhalter, Herkunftsnachweise der Redaktion und persönliche Angaben gehören in keine dieser Dateien. Die technische Plausibilitätsprüfung ersetzt die inhaltliche Kontrolle beim jeweiligen Anbieter nicht.
