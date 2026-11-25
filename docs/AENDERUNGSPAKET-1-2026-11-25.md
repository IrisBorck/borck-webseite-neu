# Änderungspaket 1 – 25.11.2026

## Stand und Umfang

Lokal auf `work/apartments-direkt`, Ausgangscommit `b010cc8fff55ccd9a21f4e52443311d951a76c57`; mit GitHub-Branchstand abgeglichen. AGENTS.md berücksichtigt. Keine Commits, Pushes, Deployments, Merges oder Smoobu-Abfragen. Bereits vorhandene Änderungen am Saphir-Pilotprotokoll und an Bilddateien gehören nicht zu diesem Paket und wurden erhalten.

## Umsetzung

- Startseite: gewünschter Seitentitel, Einstiegsbegriff Ferienwohnungen, ergänzter Langzeittext und Link. Hauptüberschrift, Panorama, Farben und bisherige Komponenten bleiben erhalten. Sechs Vorteile passen in ein dreispaltiges Raster, mobil zweispaltig.
- Beschreibungstexte unverändert bis auf Smaragds ausdrücklich beauftragten Studio-Apartment-Satz.
- Glasfaser-WLAN aus gemeinsamer Quelle `src/data/amenities.ts`, auf Startseite und Saphir verwendet. Künftige Apartmentseiten sollen dieselbe Quelle importieren.
- Gästekarten-FAQ wortgetreu ersetzt; keine Ausstellung implementiert.
- Langzeitseite `/langzeitaufenthalte/`: als Vorschau in Vorbereitung markiert, mit Kontaktlink und Telefonnummer bereits sinnvoll nutzbar. Keine Preis-, Rabatt- oder Vertragsvorgaben. Wie alle Vorschauseiten noindex/nofollow/noarchive. Inhalt vor Produktivfreigabe redaktionell abnehmen.

## Gemeinsame Kurabgabenlogik

Tarife in `src/data/visitor-tax.mjs` mit `id`, `validFrom` (einschließlich), `validUntil` (ausschließlich oder null). Tarif ab 01.01.2026 hat kein Ablaufdatum. Auswahl pro Aufenthaltstag durch `tariffForDate`; die späteste zutreffende Version gilt. Wiederkehrende Hauptsaison 01.–07.01., 01.04.–31.10., 25.–31.12.; übrige Tage Nebensaison. Keine Änderung an Beträgen, Kategorien, Befreiungen, An-/Abreisetag oder jährlichen Obergrenzen.

Die reine Berechnung in `src/lib/visitor-tax.mjs` wird bereits von Website und Buchungsserver verwendet und bleibt die verbindliche Grundlage auch für künftige KI-Schnittstellen. Keine neue externe Schnittstelle. Ergebnisse kennzeichnen Tarifversionen in den Tagesgruppen. Neue Satzung als neue Version ergänzen, historische Werte behalten; keine Jahreskopien. Explizite Gültigkeitslücken oder Daten vor 2026 liefern keine Teilsumme. Ändern sich Jahresobergrenzen innerhalb eines Kalenderjahres, ist zunächst eine ausdrückliche Übergangsregel erforderlich; bis dahin keine scheinbar verbindliche Summe für einen Aufenthalt über diese Änderung hinweg.

Hinweistext ersetzt, offizielle Gemeindeseite verlinkt. Informationskomponente verwendet die am Buildtag wirksame Version. Nach späteren Satzungsänderungen ist deshalb auch ein neuer Website-Build erforderlich; bestehende gespeicherte Buchungsangebote werden nicht rückwirkend überschrieben.

Offizielle Quellen, am 25.11.2026 lesend geprüft:
- https://www.buesum.de/urlaub-planen/buesumer-gaestekarte
- https://www.buesum.de/fileadmin/Mediendatenbank/PDF/Dokumente/251114-Kurabgabesatzung-2026-webKA01.pdf

## Verbindliche offene Anforderung: Gästekartenwahl

Vor öffentlichem Einsatz der eigenen Buchungsstrecke Auswahl anbieten: „Digital per E-Mail“ oder „Papierform im Apartment“. Auswahl ausdrücklich durch den Gast; serverseitig validiert und am Buchungsvorgang gespeichert. In Zusammenfassung und Betreiberansicht anzeigen, bei Wiederaufnahme erhalten. Bestehende Vorgänge ohne Auswahl als „noch nicht angegeben“ behandeln. Keine Ableitung aus einer vorhandenen E-Mail-Adresse. Keine automatische Ausstellung, kein automatischer Versand und keine neue Schnittstelle in diesem Paket. Ausstellung erfolgt durch Haus Aquamarin; technische und betriebliche Auslieferung sind ein eigener Folgeauftrag.

## Prüfungen

- Build einschließlich bestehender DOM-/Inhalts-/Interaktionstests erfolgreich.
- 40 Kurabgabenfälle bestanden: vorhandene 2026-Regeln, 2027-Saisonwechsel, 2026/2027 und 2027/2028, Schaltjahr, jährliche Obergrenzen, datierter Tarifwechsel und explizite Tariflücke.
- `npm run test:apartments` erfolgreich; Anbieterantworten simuliert, keine Smoobu-Abfragen.
- `npm run test:booking`: 20 Tests bestanden (lokale PGlite-Datenbanken, simulierte Anbieter), einschließlich Wiederholungsschutz und kontrollierter Nachprüfung.
- Browserprüfung über `node scripts/check-package1-browser.mjs`: lokaler statischer Testserver, externe Netzaufrufe gesperrt. Desktop 1440×1000 und Mobilansicht 390×844; Titel, Texte, Langzeitnavigation/Kontakt, noindex, Menü, horizontaler Überlauf und JavaScript-Fehler geprüft. Screenshots in `docs/package1-review/`. Kein physisches iPhone-/Safari-Testing und kein Laden des echten Smoobu-Kalenders.
- Bestehende Dialog-, Datums-, Fokus-, Sticky- und Buchungslogik zusätzlich durch die DOM-Tests des Builds geprüft. Kein Buchungsabschluss im Live-System.

Keine neuen Abhängigkeiten oder kostenpflichtigen Dienste. Google-Bewertungen, Reiseführer, Sprachauswahl und Smoobu-Einbindung unverändert. Keine Ab-Preise und kein eigener Preiskalender.
