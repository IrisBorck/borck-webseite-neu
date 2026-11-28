# Lage, Routenplaner und Büsum-Video

`src/data/distances.mjs` enthält die 18 von Iris im November 2026 geprüften Ziele ab Haus Aquamarin. Die Entfernungen sind Näherungswerte: zu Fuß und per Auto jeweils Meter und Minuten; unbekannte Werte bleiben `null`. Die Startseite zeigt die acht mit `home` markierten Ziele. Saphir verwendet dieselbe Quelle und zeigt die übrigen Ziele unter „Weitere Entfernungen anzeigen“. Anschrift und An-/Abreisezeiten kommen aus `house.mjs`.

Am 28.11.2026 hat Iris den Gebäudemittelpunkt (54.1376163, 8.8448759) anhand der Google-Maps-Satellitenansicht bestätigt. Quelle: [© OpenStreetMap-Mitwirkende, Gebäude 167698959](https://www.openstreetmap.org/way/167698959), [ODbL](https://www.openstreetmap.org/copyright).

## Google Maps im Vorschaubuild

Iris hat das Projekt `haus-aquamarin-routenplaner` am 28.11.2026 eingerichtet. Der Browserschlüssel ist auf Maps Embed API, den Pages-Ursprung sowie die Produktivdomain mit und ohne www beschränkt. Beide GitHub-Workflows lesen die Repository-Variable `PUBLIC_MAPS_EMBED_KEY` beim Build. Erst ein freigegebener Build auf einem zugelassenen Host ermöglicht den Live-Test.

Ohne Schlüssel bleibt die Anschrift mit Entfernungen und einem ausdrücklich externen Google-Maps-Link sichtbar. Es findet keine automatische Weiterleitung statt. Mit Schlüssel legt ausschließlich der Browser nach Bestätigung den [Directions-Frame](https://developers.google.com/maps/documentation/embed/embedding-map) an. Eigener Server, Analytics und URLs unserer Seiten erhalten den Startort nicht. Der Startort hat kein HTML-name-Attribut. Das Schließen der Routenplanung entfernt den Frame und leert das Formular. Beim Anklicken des externen Links wird nur das feste Ziel übergeben.

## Bild- und Videoherkunft

- Regionale Karte: die übergebene Farbversion, Freigabe **02401342050427**. Die Originalansicht ist eine unveränderte JPEG-Datei (1969 × 1041 Pixel). Das WebP in 960 Pixel Breite verkleinert die gesamte Fläche ohne Beschnitt. Die Rechteangaben sind sowohl im Motiv als auch in der Bildunterschrift erhalten. Orientierungskarte, kein Navigationsdienst.
- Büsum-Video: Die vorhandene produktive Startseite enthielt am 27.11.2026 im Klickhandler des Players unter „Wo das Glück in Büsum bei Ebbe und Flut bleibt.“ die YouTube-ID `ftqUvt3vdLI`. Als Vorschau dient das eigene, bereits auf der Startseite verwendete Perlebucht-Panorama – keine unklare Nutzung eines YouTube-Thumbnails. Erst nach Öffnen der Erläuterung und Klick auf „YouTube-Video laden“ wird `www.youtube-nocookie.com` kontaktiert. Es gibt kein Autoplay. Der Player wird beim Schließen entfernt. Der zugelassene Browser-Test prüft das Laden des richtigen Frames mit abgefangenem Fremdverkehr; er ersetzt keinen realen Wiedergabetest.
