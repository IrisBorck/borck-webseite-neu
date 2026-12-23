# Reiseführer lokal prüfen

Seit 7.14-G.4 enthalten Vorschau und Produktionsbuild die vollständige Gästeausgabe unter `/reisefuehrer/`. Die Pflege, die Rechte am Kartenmaterial und die lokalen Prüfungen beschreibt [7.14-G.4 – Reiseführer](714G4-Reisefuehrer.md). Die normale Vorschau bleibt für Suchmaschinen gesperrt.

## Getrennte Prüfung älterer Arbeitskopien

Nur für den Vergleich mit früheren **privaten** Gästeauszügen bleibt `node scripts/build-guide-preview.mjs /pfad/zur/arbeitskopie` verfügbar. Der externe Ordner muss die bisherige Auswahl aus `places.json`, einer flachen Terminliste in `events.json` und `edition.json` enthalten. Die lokale Übersichtskarte kommt aus dem Projekt. Private Kartenbilder werden auch hier nicht eingelesen.

Das Programm schreibt in ein neues Unterverzeichnis der Arbeitskopie und gibt dessen Pfad in der letzten Zeile aus. Ohne expliziten Pfad, in der CI und im Produktionsmodus bricht es ab. Die Arbeitskopie und das Ergebnis bleiben außerhalb des Projekts. Frühere Auszüge können von der jetzigen Gästeausgabe abweichen. Sie sind kein Eingang für einen Produktionsbuild.
