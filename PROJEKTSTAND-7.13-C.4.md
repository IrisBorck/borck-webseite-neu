# Projektstand · Apartmentvergleich · 13.12.2026

Gezielter Nachtrag zum [zentralen Projektstand](PROJEKTSTAND.md) von Haus Aquamarin. Iris und der Schreibtisch haben C.4a und C.4b fachlich und gestalterisch abgenommen. Freigegeben ist die gemeinsame Testvorschau.

| Paket | Gesicherter Ausgangspunkt und Ergebnis |
| --- | --- |
| [C.4a](docs/abnahme-713c4a/README.md) | [2c1b8ff](https://github.com/IrisBorck/borck-webseite-neu/commit/2c1b8ff1c194addcfe55f6be19e347a81f2f87d2) versorgt sieben Kalender und einen Kurzvergleich aus einer gemeinsamen Angebotsabfrage. |
| [C.4b](docs/abnahme-713c4b/README.md) | [7995c74](https://github.com/IrisBorck/borck-webseite-neu/commit/7995c7443e1f85af9a43398da6d78e14618bc5d0) erweitert die Apartmentübersicht um Ausstattungsfilter, Sortierung, Auswahl und „Nur Unterschiede“. |
| C.4c | Auf `work/7.13-c4c-testbereitstellung` für die manuelle Veröffentlichung der Testvorschau vorbereitet. Das Ergebnis des Pages-Laufs ist separat am veröffentlichten Commit zu prüfen. |

## Bestätigte Ausstattung

Iris hat die drei offenen Angaben aus C.4b verbindlich geklärt. Rubin hat ein 200 cm breites Doppelbett und einen Geschirrspüler. Smaragd hat keinen Geschirrspüler. Die älteren Fragen und Abnahmebilder in C.4b dokumentieren den Stand vor dieser Bestätigung.

| Kombination | Passende Apartments nach Ausstattung |
| --- | --- |
| Geschirrspüler einschließlich Mini-Geräten | Saphir, Rubin, Opal, Türkis, Topas |
| Zusätzlich Erdgeschoss und Terrasse | Saphir, Rubin |
| Geschirrspüler und Balkon | Opal, Türkis, Topas |

Beim Vergleich von Saphir und Rubin bleibt die konkrete Breite von Rubins Bett sichtbar. „Nur Unterschiede“ blendet die übereinstimmende Angabe zum Geschirrspüler aus. Filter und Sortierung benötigen keine eigene Preisabfrage.

## Bereitstellung und Rückweg

Der für C.3b belegte Pages-Lauf Nr. 53 und die VPS-Installation beruhen auf `fb79d305ef45be6e80a79229a9538e54b7be96be`. Im Vergleich dazu bleiben der Server, die Datenbankschemata, die Buchungsübergabe, die gemeinsamen Bibliotheken in src/lib, die Laufzeitabhängigkeiten und die Bereitstellungskonfiguration unverändert. Auch die Grenzen für Abrufe gelten unverändert. Ein zusätzlicher Vergleich erfordert keinen neuen Dienst.

Nur die Pages-Vorschau aktualisieren. Die geschützte Saphir-Seite behält ihren auf dem VPS installierten C.3b-Build. Keine Installation, kein Neustart und keine Datenbankoperation auf dem VPS vorgesehen. Die frühere Sicherung ersetzt keinen aktuellen Bestandsnachweis. Ein Rückwechsel der Vorschau ist über den bisherigen Pages-Workflow mit `work/7.13-c3-kalender` nach Prüfung des genannten C.3b-Commits möglich.

Nach dem manuellen Lauf den erfolgreichen Deploy-Job und dessen Commit kontrollieren. Startseite, Übersicht und Saphir auf Erreichbarkeit und Indexierungssperre prüfen. In Safari Reise, Gruppe, Kurzvergleich, Filter, Unterschiede und Übergabe prüfen. Ohne Anmeldung müssen Gast- und Verwaltungsbereich gesperrt bleiben. In der Hafenmeisterei den tatsächlichen Bestand mit dem Stand vor der Freischaltung vergleichen. Letzte dokumentierte Referenz sind sechs bestätigte Testbuchungen über 4.901,70 €. Keine Buchung für die Prüfung abschließen.

## Weiter offen

- Schnittstellenlast bei parallelen Suchen, insbesondere der getrennte Kalenderzähler mit 30 Abrufen pro Minute und Prozess.
- Mögliche Unterschiede zwischen Kinder- und Erwachsenenaufschlägen in Smoobu vor der Produktivfreigabe klären.
- Bei schneller Datumseingabe nach einem Seitenwechsel An- und Abreise in Safari kontrollieren.
- Terminal-Anmeldung der Hafenmeisterei beim nächsten erforderlichen VPS-Einsatz klären.

Keine Freigabe der Hauptdomain oder weiterer Entwicklungsarbeiten.
