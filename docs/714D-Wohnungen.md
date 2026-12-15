# Apartmentseiten · Datenpflege und Bildnachweis

Stand 16. Dezember 2026. Die Vorschau stellt sieben Wohnungen vor. Eine vollständig beschriebene Wohnung erhält dadurch keine technische Buchungsfreigabe.

## Wo Änderungen hingehören

- [Inventar](../src/data/apartment-search.mjs) und [Buchungsregeln](../src/data/booking-policy.mjs) liefern Kennung, reguläre Belegung, Name und Etage. Preise, Extras und Berechtigungen bleiben außerhalb der Redaktion.
- [Hausübersicht](../src/data/home.ts) und [Vergleich](../src/data/apartment-comparison.ts) liefern die Eckdaten. Die neuen Seiten übernehmen daraus auch Außenbereich, Betten, Küchengeräte und Geschirrspüler.
- [Wohnungsprofile](../src/data/apartment-details.ts) ergänzen persönliche Texte, Zugang, Hinweise für Hundebesitzer, individuelle Ausstattung, Fotoauswahl und je eine begründete Alternative. Der Verweis empfiehlt eine Ausstattung. Erst die Suche prüft die konkrete Reise.
- Die [vorhandene Saphir-Galerie](../src/data/saphir-images.json) und [Saphir-Ausstattung](../src/data/saphir-equipment.ts) bleiben eingebunden. Die beiden Lagebilder zählen nicht als Wohnungsfotos.

## Quellen und Freigabe

Grundlage sind der [geprüfte Aquamarin-Stand](https://github.com/IrisBorck/borck-webseite-neu/tree/e0958857cb18165fb9bfd912a3d7b3d4a944cf50), die [Bestätigung in C.4c](../PROJEKTSTAND-7.13-C.4.md) und die zur Wiederverwendung freigegebenen [Wohnungsprofile](https://github.com/Marvin2702/haus-aquamarin/blob/717593c7d9dad8df1067cbfc898ed3d2484de9c3/src/data/homes.ts) und [Bildbestände](https://github.com/Marvin2702/haus-aquamarin/tree/717593c7d9dad8df1067cbfc898ed3d2484de9c3/public/photos). Der [Quellen- und Freigabenachweis](https://github.com/Marvin2702/haus-aquamarin/blob/717593c7d9dad8df1067cbfc898ed3d2484de9c3/docs/Wohnungen.md) dokumentiert die Zuordnung zum Haus. Übernommen wurden die 38 Wohnungsfotos der sechs ergänzten Einheiten jeweils als Vollbild und in 720 Pixel Breite, unverändert und ohne EXIF- oder XMP-Daten. Fremde Karten, Kundenbewertungen und zusätzliche Bibliotheken sind darin nicht enthalten.

| Wohnung | Motive | Besonderheiten |
| --- | ---: | --- |
| Saphir | 14 | Bestehende Auswahl. Bild 1 und 5 sowie 2 und 7 zeigen jeweils denselben Wohnbereich in ähnlich gewählten Ausschnitten. |
| Rubin | 6 | Bestätigung C.4c hat Vorrang. Doppelbett 200 cm, Geschirrspüler vorhanden. |
| Opal | 7 | Zwei Balkone, einer mit seitlichem Deichblick. Küche auf dem Motiv `opal-2`. |
| Türkis | 6 | Kleiner Balkon mit Deichblick und Induktionskochfeld |
| Topas | 7 | Drei Einzelbetten im zweiten Schlafzimmer, Meerblick über den Deich |
| Bernstein | 6 | Eine Stufe am Eingang, kein Backofen und kein Geschirrspüler |
| Smaragd | 6 | Studio mit zwei Einzelbetten, offene Außentreppe aus Stahl, kein Geschirrspüler |

Die Sichtung der Bilder und der Vergleich ähnlicher Motive ergaben bei den sechs ergänzten Wohnungen keine Dubletten oder erkennbaren Fehlzuordnungen. Eine kleinere Datei desselben Motivs zählt nie als weiteres Foto. Für die spätere Auswahl wären vor allem Badfotos für Opal und Türkis sowie Außenansichten mehrerer Wohnungen hilfreich.

## Offene Angaben und Grenzen

- Für Smaragd widersprechen sich die älteren Quellen zur Backofenfunktion der Mikrowelle. Bis zur Klärung wird in Vergleich und Detail nur die Mikrowelle zugesagt.
- Genaue Schwellenmaße und Stufenzahlen sind nicht für alle Eingänge belegt. Erdgeschoss und niedriger Duscheinstieg ergeben keine Zusage eines stufenlosen Zugangs.
- Vor der öffentlichen Freigabe die Aktualität der Fotos und die Bildnachweise im Impressum abgleichen.

## Gemeinsame Technik

[DetailPage](../src/components/apartment/DetailPage.astro) verbindet die individuellen Profile mit Galerie, Lage und persönlichen Tipps. Der Seitenrahmen, die Reiseeingabe, der Belegungskalender, die Kostendarstellung, die Kurabgabe und die Zusatzleistungen haben jeweils eine gemeinsame Quelle. Eine zusätzliche Wohnung benötigt ein geprüftes Profil und einen Eintrag in den bestehenden Stammdaten. Bilder und redaktionelle Texte können später unabhängig von Preisen und Berechtigungen aus einer Inhaltspflege kommen.

- Bei zu kurzem Aufenthalt lässt sich die frühestmögliche Abreise nach der gemeldeten Mindestdauer ausdrücklich prüfen. Erst ein neues Ergebnis belegt die Verfügbarkeit. Alternativen stammen entweder aus den geprüften Ergebnissen derselben Reise oder aus einem erklärten Ausstattungsvergleich.
- Im Vergleich bleiben nur bewusst markierte Wohnungskennungen für den aktuellen Tab erhalten. Löschen entfernt die Auswahl. Ohne Browserspeicher funktioniert der Vergleich auf der geöffneten Seite. Die Suchdaten für den Rückweg aus dem Reiseführer stehen im URL-Fragment. Preise, Kontaktdaten und Ermäßigungsgründe werden dort nicht abgelegt. Die drei Wege in der Vorschau nutzen die vorhandene Entfernungsliste. Für die spätere redaktionelle Anbindung eignen sich stabile Ortskennungen wie `hundestrand`.
- Die sechs weiteren Wohnungen bieten einen unverbindlichen Anfrageentwurf und einen gekennzeichneten Wechsel zur bisherigen Website. Dort müssen Datum, Belegung und Extras neu gewählt werden. Vor der Domainumstellung diesen Übergang für jede Wohnung prüfen. Wenn sich die alte Adresse ändert, muss das Buchungsziel planmäßig ersetzt werden. Die eigene geschützte Formularsimulation bleibt Saphir vorbehalten.
- Der Testauftritt bleibt von der Indexierung ausgeschlossen. Die Zielversion enthält eine Sitemap und eindeutige Wohnungsseiten. Jede alte Detailadresse braucht vor einer Umstellung ein bestätigtes Ziel. Die Seiten enthalten strukturierte Wohnungsdaten ohne erfundene Bewertungen oder Preisangebote.

## Lokale Prüfung

- `npm run build` prüft die Vorschau einschließlich 28 Layoutfällen, Preisübergabe mit künstlichen Daten, Ablauf und Teilantworten, Vergleichsauswahl sowie Reiseführer-Rückweg.
- `npm run build:production:check` baut und prüft das Zielverzeichnis lokal. Der Befehl veröffentlicht nichts.
- `node scripts/booking/direct-browser.mjs` prüft die getrennte Simulation und die geschützte Übergabe mit lokalen Testdiensten.
- Die Änderungen am Anbieterbudget sind in [Steuerung](714D-Steuerung.md) und [Lastvergleich](714D-Last.md) dokumentiert. Eine Veröffentlichung der statischen Vorschau installiert diese Funktionen nicht auf dem Server.
