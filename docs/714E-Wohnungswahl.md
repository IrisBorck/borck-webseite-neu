# Haus Aquamarin · Wohnungswahl 7.14-E

17. Dezember 2026 · Eigener Entwurf zur persönlichen Sichtung. Die öffentliche Freigabe steht aus.

## Empfehlung für Iris

Ich würde den direkten Vergleich neben der Reisesuche und die Kalenderleiste behalten. Wer zum ersten Mal kommt, sieht gleich die Unterschiede. Wer seine Wohnung schon kennt, gelangt mit einem Klick zu ihrem Kalender. Für beides genügt die gleiche Startseite. Das Panorama, das alte Logo, die echten Gästestimmen, Iris mit Mia und der direkte Draht zur Gastgeberin geben der Seite ihren Charakter.

Die Wohnungswahl braucht keinen zusätzlichen Fragebogen. Die Auswahl der Wohnungen und „Nur Unterschiede“ bleiben im selben Tab erhalten, sofern der Browser Sitzungsspeicher erlaubt. Der Reisetermin und die Altersgruppen folgen den internen Links. Preise, Kontaktdaten und Ermäßigungsgründe gelangen dadurch weder in die Vergleichsspeicherung noch in externe Buchungslinks. Ein Preis ohne Datum wäre für die jeweilige Reise wenig aussagekräftig. Es gibt deshalb keinen pauschalen Einstiegspreis. Der vorhandene Bereich „Kurze Wege ab Haus Aquamarin“ führt zu drei Fußwegen und zurück zur Wohnung. Für den späteren Reiseführer bleibt der bisherige Pfad reserviert.

## Vorher und nachher

D.2 war am 17.12.2026 auf dem Stand des Pages-Laufs 55, Commit `7e37e47ba587cbd7cb86cc919baab6c9ff253e32`. Der Sicherungszweig und die separat geprüfte Wiederherstellung gingen der Arbeit an E voraus. Die vorhandene Veröffentlichung ersetzt den gesamten Projektpfad. Sie wurde nicht ausgeführt. Die zweite Ansicht ist eine lokale Kopie mit gesperrten Außenzielen. Der PDF-Vergleich dokumentiert zusätzlich den Funktionslauf mit künstlichen Anbieterantworten. Keine Livewerte, kein Zugriff auf den Belegungsdienst oder Drittkonten.

| Aufgabe im Browser | D.2 | E |
| --- | --- | --- |
| Zu zweit mit Hund, wenige Stufen | Bernstein nennt die Stufe schon im Text. | Direkter Hinweis in der Übersicht, Eingang und Bett auch auf der Startkarte. |
| Rubin und Topas vergleichen | Tabelle und Filter sind vorhanden. | Link direkt bei der Suche, „Nur Unterschiede“ und das geöffnete Auswahlfenster bleiben beim Zurückwechseln erhalten. |
| Gesamtkosten und nächster Schritt | Der vollständige Betrag steht in der Aufstellung. Saphir zeigt oben zunächst nur den Unterkunftsanteil. | Dieselbe Auswahl führt bei Saphir auch oben zum Gesamtbetrag. Bei offener Kurabgabe bleibt die Summe ausdrücklich vorläufig und unvollständig. Anfrage, Simulation und Anbieterformular sind unterscheidbar. |

Im Vergleich mit ausgefüllten Testkalendern schrumpfte die Höhe der sieben Karten zusammen um rund 69 % am Desktop und 61 % im Smartphoneformat. Beim Durchscrollen fielen vor dem Öffnen keine der sieben Monatsabfragen mehr an. Das sind Beobachtungen aus lokalem Chromium bei 1.360 × 920 und 390 × 844 Pixeln. Sie messen weder Ladezeiten in realen Mobilfunknetzen noch die Auslastung des laufenden Servers.

## Zwei Fragen aus dem statischen HTML

1. **„Wir reisen zu zweit mit Hund. Wo gibt es wenig Treppen?“** Unter [Bernstein](../src/pages/apartments/%5Bid%5D.astro) stehen Erdgeschoss, zwei Plätze, Hunde willkommen und ein eigener Eingang mit einer Stufe. Die Seite gibt keine Zusage eines stufenlosen Zugangs. Beleg im ausgelieferten Pfad `/apartments/bernstein/` unter den Eckdaten und „So kommst du hinein“.
2. **„Wo schlafen die Kinder einzeln und welche Küche hat die Wohnung?“** [Topas](../src/pages/apartments/%5Bid%5D.astro) hat neben einem Doppelbett drei Einzelbetten, eine Mikrowelle mit Grill und einen Mini-Geschirrspüler. [Rubin](../src/pages/apartments/%5Bid%5D.astro) hat ein 200 cm breites Doppelbett und ein Etagenbett, Ceranfeld, Backofen und Geschirrspüler. Die Abschnitte „Schlafen“ und „Küche“ unter `/apartments/topas/` und `/apartments/rubin/` sowie die [Übersicht](../src/pages/apartments.astro) geben das schon ohne JavaScript aus.

## Pflege und technische Abnahme

- [Wohnungsdaten](../src/data/home.ts) bündeln die Merkmale für Start, Übersicht und Ausstattung. Belegung, Kennung, Name und Etage kommen aus dem bisherigen Inventar. [Vergleich](../src/data/apartment-comparison.ts) leitet Zeilen und Filter daraus ab. Die [Profile](../src/data/apartment-details.ts) ergänzen persönliche Texte und Bilder. [Buchungshinweise](../src/data/booking-notices.mjs) halten Erklärungen zu Zahlung, Storno und Altersgruppen zusammen.
- `npm run build` prüft die statische Vorschau, die sieben Detailseiten, Reisegruppe mit und ohne Datum, Rückkehr, Kalender, Galerie, Bedienung und Preisangaben. [Rückwegtest](../scripts/check-choice-return.mjs) und die übrigen Browserproben verwenden abgefangene Anfragen und künstliche Daten. Der simulierte Direktablauf wurde zusätzlich mit `node scripts/booking/direct-browser.mjs` geprüft. Es gab keine echte Reservierung, Kontaktanfrage oder Änderung am Anbieter.
- `npm run build:production:check` erzeugt eine getrennte lokale Fassung für `https://www.nordsee-buesum-fewo.de`. [HTML-Prüfung](../scripts/check-seo.mjs) vergleicht sichtbare Fakten und JSON-LD, normale Links, Canonicals, Bilder, Sitemap, robots.txt und Buchungsziele. Alle 15 öffentlichen Seiten sind im Produktionsprofil indexierbar. 404, Kalenderhilfe und die beiden internen Layoutseiten bleiben auf noindex. Im Vorschauprofil gilt noindex für alle 19 HTML-Dateien. Die private Simulation ist kein öffentliches Produktionsziel. Zugriffsschutz am VPS war nicht Gegenstand der lokalen Prüfung.
- Die zehn dokumentierten alten Pfade sind lokal zugeordnet. Start bleibt Start, `/apartments` führt zu `/apartments/`, die sieben Kurzadressen zu `/apartments/{kennung}/`. Für `/ueber-mich` ist die Startseite mit Iris, Kontakt und dem bisherigen Anker `#AGBundBuchungsbedingungen` als Ziel vorgesehen. Der Anker verlinkt auf `/agb/`. Bei der späteren Weiterleitung keinen eigenen Fragmentnamen vorgeben. Serverregeln, externer Zugriff und Suchergebnisdarstellung bleiben ungetestet.
- Beispiele und Tests liefern keine Garantie für ein Suchranking. Es gibt keine Sonderbehandlung einzelner KI-Dienste.

## Was vor einem öffentlichen Start fehlt

| Wohnung | Vorschau im Projekt | Produktionsweg im lokalen Entwurf |
| --- | --- | --- |
| Saphir | Geschützte Simulation | Vorhandenes Smoobu-Formular. Altersgruppen für Familien vor Freigabe klären. |
| Rubin | Unverbindliche Anfrage oder bisherige Seite | Eigenes Smoobu-Ziel für Rubin |
| Opal | Unverbindliche Anfrage oder bisherige Seite | Eigenes Smoobu-Ziel für Opal |
| Türkis | Unverbindliche Anfrage oder bisherige Seite | Eigenes Smoobu-Ziel für Türkis |
| Topas | Unverbindliche Anfrage oder bisherige Seite | Eigenes Smoobu-Ziel für Topas |
| Bernstein | Unverbindliche Anfrage oder bisherige Seite | Eigenes Smoobu-Ziel für Bernstein |
| Smaragd | Unverbindliche Anfrage oder bisherige Seite | Eigenes Smoobu-Ziel für Smaragd |

**Alle sieben Buchungswege bleiben offen.** Die sechs Kurzadressen auf der bisherigen Domain würden nach dem Wechsel zur neuen Detailseite zurückführen. Im lokalen Produktionsprofil steht deshalb der bekannte wohnungsspezifische Anbieterlink mit alleiniger Wohnungskennung. Dort müssten Gäste ihre Reisedaten, Belegung und Extras neu eingeben und den Endpreis prüfen. Falls die bisherige Website selbst erreichbar bleiben soll, benötigt sie ein getrenntes, dauerhaftes Ziel. Die Tests haben die Zuordnungen lokal verifiziert. Der reale Abschluss über die sieben Formulare bleibt gesondert abzunehmen. Saphirs bestehende Vorbelegung zählt Gäste ab drei Jahren als Erwachsene und übermittelt keine Kleinkinder. Die bisherige Geschäftslogik blieb unverändert.

Vor der Freigabe sind außerdem die Berechnungsbasis der 90 % im AGB-Entwurf, die endgültigen Vertrags- und Datenschutzhinweise, Bildfreigaben, der Betrieb der Angebots- und Kontaktwege sowie die Umleitungen zu klären. D.1 ist im Code enthalten. Installation und Abnahme am VPS sowie die externe Datenbanksicherung nach dem Saphir-Echtversuch stehen gesondert aus. Derzeit erfolgte keine Betriebsänderung.

Später können detailliertere Schwellenmaße, ergänzende Ausflugsziele aus Dottis Reiseführer und eine belastbare Preisorientierung für konkret ausgewählte Aufenthalte folgen.
