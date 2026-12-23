# Projektstand – Haus Aquamarin

23.12.2026 · [7.14-G.4 · Lokale Prüfung und offene Betriebsnachweise](docs/714G4-Abnahme.md). Grundlage `b02ac76`, Sicherung `sicherung/2026-12-23-vor-714g4-b02ac76`. Der neue Zweig `work/7.14-g4-abschluss` enthält die geschützte Bankverwaltung, die Tariffortschreibung und die Gästefassung des Reiseführers. Keine Veröffentlichung oder Freischaltung.

23.12.2026 · [7.14-G · Direktbuchung für sieben Apartments](docs/714G-Direktbuchung.md) · [Gastbestätigung](docs/714G-Gastpost.md) · [Betriebsabnahme ausstehend](docs/714G-Betriebspruefung.md). Entwicklung auf Basis von `1a3406e`. Sämtliche öffentlichen Gastabschlüsse und der eigene Bestätigungsversand bleiben gesperrt.

Ergänzungen vom 14.12.2026 · [Abnahme 7.14-B.1](PROJEKTSTAND-7.14-B.1.md) · [Vorbereitung 7.14-C](docs/SAPHIR-714-C.md)

Stand: 02.12.2026. Siehe [Projekthandbuch](PROJEKTHANDBUCH.md), [Entscheidungen](ENTSCHEIDUNGEN.md), [AGENTS.md](AGENTS.md).

## Historischer Bezugspunkt der ersten Übergabe am 01.12.2026

- Arbeitsbranch: `work/apartments-direkt`.
- Letzter funktionaler Änderungscommit: [8fd5907](https://github.com/IrisBorck/borck-webseite-neu/commit/8fd5907db7224b72cf834f5ac07cd9a3467b4302), Änderungspaket 5.6.
- Dokumentationscommit 2df493b: abgestimmtes 404-Konzept; keine Implementierung.
- Hauptbranch zuletzt geprüft am 01.12.2026: 4c67121, unverändert.
- Aktuellen Branchkopf bei jedem neuen Auftrag lesen. Diese Dokumentation ist kein Nachweis des aktuellen Deployments.
- Letzte belegte Pages-Veröffentlichung: Workflow #37, Commit 210dc24 (5.5), anhand Nutzer-Screenshot bestätigt. Für 5.6 liegt hier noch kein verifizierter Veröffentlichungsnachweis vor. Pages-Vorschau: https://irisborck.github.io/borck-webseite-neu/apartments/saphir/ . Keine Produktionsfreigabe.

## Abgeschlossene Entwicklungsarbeiten

| Paket | Commit | Inhalt |
|---|---|---|
| 1 | ef047e2 | Startseiten-/Inhaltsanpassungen, zentrale Tarifregeln |
| 2 | c1ae368 | Übersicht, sieben crawlbare Detailseiten (sechs zunächst Kurzseiten), Kontakt, Reiseführer-Vorschau, Entfernungen |
| 3 | e881d5c | Startseiten-H1, Karten/Orientierung und weitere Gestaltungsanpassungen |
| 4 | 3732bd2 | Kurzfristige Anfrage und Fristregel |
| 5.1 | b1b8cf0 | Saphir-Galerie |
| 5.2 | 4d58b97 | Saphir-Belegungskalender |
| 5.3 | b356cb5 | Preis-/Verfügbarkeitsbox, Sticky-Bar |
| 5.4 | ac752de | Ausstattung, H2/H3, zentrale Ausstattungsdaten und JSON-LD |
| 5.5 | 210dc24 | Doppelten Kurabgabe-Hinweis entfernt, Quellhinweis ohne externen Link, EDEKA-Entfernungen und Ausrichtung |
| 5.6 | 8fd5907 | Abschließende Feinjustierung: Seitenanfang, Plus-Lupe, Preisfelder, ARIA-Preisbezüge, kompakte Kinderzeilen und Überschriftenfarbe |

Work-Bericht 5.6: Build, Apartment-Prüfungen, 40 Kurabgabenprüfungen, 21 Buchungstests erfolgreich; lokale Chromium-Prüfung 1440/390 px, Tastatur/Fokus, Sticky-Bar, Preise, Sonderfälle, keine JavaScript-Fehler/Überläufe; Preisabfragen simuliert. Unabhängiger GitHub-Diff-Abgleich bestätigte sieben geänderte Dateien, den Commit und unveränderten main; Tests nicht unabhängig erneut ausgeführt. Abschließende Sichtkontrolle der veröffentlichten Version auf tatsächlichen Endgeräten noch bestätigen.

## Funktionsstand

- Startseite/Übersicht: Live-Verfügbarkeitsprüfung über bestehenden lesenden Dienst; reguläre Kapazität und getrennte Altersgruppen. Sechs Apartmentseiten sind noch keine vollständig abgenommenen Detailseiten.
- Saphir: echte Fotos/Galerie, korrekt zugeordneter Smoobu-Kalender, eigene Reisegruppen-/Preisberechnung, Zusatzleistungen, individueller Kurabgabenrechner, Kostenübersicht und Sticky-Bar. Ausstattung semantisch als H2/H3 mit Listen, öffentlich sichtbare Angaben und JSON-LD aus gemeinsamer Quelle. Die eingebettete Smoobu-Maske ist noch der letzte verbindliche Buchungsschritt, Extras werden nicht übernommen. Keine fertige durchgängige eigene Direktbuchung behaupten.
- Eigene Buchungsstrecke: geschützter Pilot mit PostgreSQL, serverseitigem Angebot, Gastformular, Wiederholungsschutz, Smoobu-Anlage und Rückprüfung vorhanden. Eine kontrollierte echte Reservierung im Oktober dokumentiert; Quellen-ID-Abweichung erkannt und korrigiert. Aktuellen Prüf-/Bereinigungsstatus und Serverversion vor Erweiterung gesondert abgleichen. Schreibzugang laut letztem dokumentiertem Stand deaktiviert; Pilot weiterhin eingeschränkt, nicht öffentlich verlinkt. Historische Live-Ergebnisse siehe [Pilotdokumentation](docs/SAPHIR-EIGENE-BUCHUNG-2026-10-02.md). Keine neue echte Reservierung ohne Freigabe.
- Kontaktformular: eigenständiger IONOS-Dienst, Testseitenversand, Erfolgsmeldung, tatsächlicher E-Mail-Empfang/Weiterleitung und Reply-To am 29./30.11. bestätigt. Produktivdomain noch nicht freigegeben. Siehe [KONTAKTFORMULAR](docs/KONTAKTFORMULAR.md).
- VPS: dokumentierte Wartung und Sicherung vom 30.11.2026, Datenbank- und Konfigurationssicherung; verschlüsselte Kopie und Prüfsumme geprüft. Vollständige Wiederherstellung dieser Sicherung nicht getestet. Betriebsstand vor Änderungen erneut prüfen. Siehe [VPS-API-SETUP](docs/VPS-API-SETUP.md).
- Keine integrierte sevdesk-Rechnungserstellung, Stripe-Zahlungsstrecke, vollständige Gästekartei, eigene Statistik oder KI-Buchungsschnittstelle. Bestehende externe Zahlungs-/Nachrichtenfunktionen in Smoobu sind davon zu unterscheiden.
- 404: Konzept gesichert, Originalbild noch nicht im Repository, Implementierung offen. [Dokumentation](docs/404-FEHLERSEITE.md).

## Nächste Schritte – in Abstimmung, noch keine Umsetzungsfreigabe

1. Sichtabnahme von 5.6 abschließen: bei bestätigtem Testdeployment nur betroffene Bereiche auf Mac und iPhone überprüfen. Saphir als gestalterische Referenz freigeben.
2. Technische Bestandsaufnahme (lesend): aktuellen Pilot, gemeinsame Preisregeln, Datenmodell, Smoobu-Anbindung, Schutzmaßnahmen, Fehlerfälle, Gastdaten, vorhandene Nachrichten/Zahlungsarten und Produktionsgrenzen prüfen. Keine doppelte Entwicklung.
3. Durchgängige technische Konzeption für Saphir verbindlich abstimmen; einzelne begrenzte Work-Aufträge mit klaren Tests. Bestehenden eigenen Checkout auf reguläre Zeiträume/Reisegruppen erweitern, Angebote und Zusatzleistungen sicher übernehmen, Kurabgaben-Sonderfälle und Datenschutz klären, Gastformular ohne redundante Eingaben integrieren. Smoobu-Frame erst nach sicherem Ersatz entfernen.
4. Schnittstellen für Gästewiedererkennung und Kommunikation, sevdesk, Zahlungen und Statistik im Daten-/Ereignismodell berücksichtigen; getrennte Module erst bei Bedarf umsetzen. Rechnungen ausschließlich aus bestätigten Buchungen erzeugen; keine Doppelrechnungen, Steuerpositionen/Zahlungsplan und Storno-/Korrekturen prüfen. Stripe-Zahlungsstatus, Buchungsstatus und Rückabwicklung konsistent planen. Kosten und konkrete Tarifbedingungen privat prüfen, Testphase erst bei Bereitschaft starten.
5. Nachrichtenvorlagen/Formulare nach Buchungskanal abstimmen; bestehende Check-in-/Portalprozesse nicht unkontrolliert verändern. Buchungsablauftexte aktualisieren, doppelte Zusatzleistungs-Hinweise entfernen, „Unterkunftspreis“ einheitlich verwenden, Gesamtpreis klar hervorheben, sobald der tatsächliche Ablauf passt.
6. Machbarkeit Tagespreiskalender rein lesend prüfen, bestehende Belegungszuordnung erhalten. Eigene Statistik mit Datenschutzkonzept, Messpunkten ab Veröffentlichung, geschützt zugänglichen aggregierten Berichten. Private historische Vergleichsdaten getrennt halten.
7. Consent-/Datenschutzprüfung, rechtliche Texte und Buchungsbedingungen, sichere Konfiguration, Endgeräte-/Barrierefreiheitstests und kontrollierte End-to-End-Abnahme einschließlich unklarer Buchungen/Fehlerfälle. 404-Seite inkl. Originalbild umsetzen. KI-Schnittstelle gemäß SEO-Roadmap konkretisieren, nicht als zweite Buchungsmaschine.
8. Nach fachlich und technisch abgenommener Referenz gemeinsame Komponenten für sieben Apartments zentralisieren; restliche Detailseiten mit individuellen Daten/Fotos/Ausstattung und korrekten Zuordnungen fertigstellen. Priorisierung der Erweiterungen und öffentliche Freigabe ausdrücklich abstimmen.
9. Produktionsprofil, URL-Migration, Search Console, Canonicals/Sitemap, endgültige Freigabe und Rückweg vor Umschaltung. Keine automatische Veröffentlichung.

## Weitere Vorhaben

Langzeitaufenthalte und Konditionen, Reiseführer/Ortsdatenbank, Gutscheine, Bildverwaltung, Satzungsüberwachung und Betriebswartungs-/Sicherungsautomatisierung bleiben auf der Planungsliste. Wirtschaftliche Rentabilitätsanalyse ist ein separates privates Thema. Keine vertraulichen Zahlen im Repository.

## Fortschreibung

Nach jedem freigegebenen Änderungspaket Datum, Commit, Umfang, tatsächliche Tests, Deploymentstand, offene Abnahmen und nächste Schritte aktualisieren. Referenzen auf Fachberichte pflegen. Neue Entscheidungen in ENTSCHEIDUNGEN.md, dauerhafte Standards im PROJEKTHANDBUCH.md, verbindliche Arbeitsgrenzen in AGENTS.md. Keine automatisch erteilte Freigabe aus einem Statusbericht ableiten.

### Paket 6.1 – Entwicklungsstand nach dem gesicherten Saphir-Meilenstein

Machbarkeitsprüfung und Live-Abgleich abgeschlossen. Kalender-Endpunkt und Saphir-Komponente sind lokal mit synthetischen Testdaten geprüft. Die Entwicklung erfolgt ausschließlich im Arbeitsbranch. Die Serverinstallation, öffentliche Testveröffentlichung und gestalterische Abnahme stehen aus. [Technischer Bericht und Ansichten](docs/TAGESPREISKALENDER.md).

## 02.12.2026 – Saphir-Tagespreiskalender, Paket 6.2

Iris hat die Veröffentlichung von 6.1 auf der Testseite und die erste gestalterische Prüfung am iMac bestätigt. Paket 6.2 reduziert die sichtbaren Hinweise. Lade- und Erfolgsmeldungen sowie die Legende bleiben im Accessibility Tree. Der Link zur konkreten Preisprüfung wird bei Tastaturfokus sichtbar. Datenlücken, veraltete Daten und Abruffehler werden weiterhin sichtbar gemeldet.

Die Wochentage behalten Navy auf Aqua mit seegrüner Unterlinie. Für die kleinen Buchstaben erreicht originales Seegrün auf Aqua 2,29:1, Navy auf Aqua 11,09:1. Als mögliche Variante für seegrüne Schrift käme ein Navy-Hintergrund infrage (4,84:1).

Vollständiger Vorschau-Build, Apartment-/Kalendertests und Buchungstests erfolgreich. Lokale Chromium-Prüfung mit synthetischen Monatsdaten bei 1440, 390 und 320 Pixeln einschließlich 200 % Schrift, Kalenderbreite, Tastaturnavigation, Accessibility Tree, Datenlücken, Fehlerzuständen und Öffnen der Rückfallansicht. Die manuelle Safari-/VoiceOver-Abnahme und die separate Veröffentlichung von 6.2 durch Iris stehen aus.

## 02.12.2026 – Bedarfsabhängiger Rückfallkalender, Paket 6.3

Nach der gestalterischen iMac-Abnahme von 6.2 erscheint „Alternativen Kalender öffnen“ bei Abruffehlern, Zeitüberschreitung, veralteten oder unvollständigen Tagesdaten. Nach vollständigem aktuellem Abruf wird der Bereich samt Link ausgeblendet. Ein geöffneter Bereich bleibt bis zum Schließen zugänglich, ein fokussierter bis zum Verlassen. Das Widget lädt erst beim Öffnen. Ohne JavaScript funktionieren der native Aufklappbereich und der separate Link. Da die Smoobu-Anzeige JavaScript benötigt, ist dort auch die persönliche Verfügbarkeitsanfrage verlinkt.

Lokale Prüfung mit synthetischen Monatsdaten in Chromium: Normalbetrieb, HTTP-Fehler, zwölfsekündige Zeitüberschreitung, abgelaufene Daten, fehlende Preise, Wiederherstellung, Fokus, Tastatur und Accessibility Tree. Der separate Link und der Kontaktweg wurden zusätzlich mit deaktiviertem JavaScript geprüft. Vorschau-Build und Apartment-/Kalendertests erfolgreich. Eine manuelle Safari-/VoiceOver-Abnahme steht aus. Die Veröffentlichung erfolgt separat.

## 02.12.2026 – Paket 7.0 und aktueller Bezugspunkt

| Gesicherter Entwicklungsstand | Meilensteinbranch | Commit |
| --- | --- | --- |
| Saphir-Design vom 01.12.2026 | `meilenstein/saphir-design-2026-12-01` | `ff1a0e1b10961da19293c1a25825323b08cdd20a` |
| Tagespreiskalender einschließlich 6.3 | `meilenstein/saphir-tagespreiskalender-2026-12-02` | `3816321dd08db9cc08e18a99afca57790de2c8cf` |

Iris hat die Gestaltung am iMac und in der mobilen Safari-Vorschau abgenommen. Die praktische VoiceOver-Prüfung, der Test auf einem echten iPhone und weitere abschließende Funktionstests folgen in der späteren Qualitätsprüfung.

Paket 7.0 dokumentiert die Arbeitsbefugnisse und den Vorrang des laufenden Vermietungsbetriebs (E-027 und E-028). Das Projekthandbuch enthält das Konzept für die regelmäßige Reservierungssicherung und die spätere Wiederherstellungsprüfung. Der Meilenstein bezeichnet den funktionalen Stand vor diesem Dokumentationspaket. Für 7.0 ist keine Testseitenveröffentlichung vorgesehen.

## 02.12.2026 – Paket 7.1, eigene Formularvorschau für Saphir

Nach erfolgreicher Preisprüfung mit berechenbarer Kurabgabe führt „Eigenes Buchungsformular mit Testdaten ausprobieren“ von der Preisübersicht zur lokalen Simulation. Sie übernimmt die ausgewählte Reisegruppe einschließlich Kleinkindern, Zusatzleistungen, Hundestaffelung und Gesamtkosten. Persönliche Testangaben stehen ausschließlich im Formular. Die Simulation umfasst Geburtsdaten, Gästekartenwahl mit ausdrücklicher Zustimmung zur digitalen Zusendung, freiwillige Wünsche, Hundenamen und die Wahl der Zahlungsart. Bei abweichenden Altersgruppen ist eine Korrektur vor dem Abschluss erforderlich. Die bisherigen Anbieter-Schaltflächen führen weiterhin in die separate verbindliche Smoobu-Buchungsmaske.

Geprüft wurden Vorschau-Build mit SEO-, Saphir- und Kurabgabenprüfungen, Apartment-/Kalendertests, Buchungstests und die lokale Pilot-Browsersimulation. Der neue Test `node scripts/check-booking-preview.mjs` läuft nach dem Build mit synthetischen Angeboten. Er prüft Solo-, Paar- und Familienreisen, dynamische Felder, Preisübernahme, Datumsgrenzen, Zahlungsplan, Tastatur, Accessibility Tree und Breiten von 1440, 390 und 320 Pixeln bis 200 % Schriftgröße. Die gemessenen Kontraste betragen 4,84:1 für Kopf und Button, 5,64:1 für den pinken Hinweis und 7,65:1 für die positive Datumsbestätigung. Die praktische Safari-/VoiceOver- und iPhone-Abnahme steht aus.

Für 7.2 benötigt der geschützte Pilot einen erweiterten, serverseitig validierten Vertrag für Reisegruppen, internationale Adressen, Mitreisende, Hunde und die gewählten Optionen. Das bestätigte, zeitlich begrenzte Serverangebot muss Preis und Fälligkeiten bestimmen. Verfügbarkeit, Frist, Wiederholungsschutz und Umgang mit zwischenzeitlichen Preisänderungen sind vor dem Abschluss erneut zu prüfen. Zweckbindung, Aufbewahrung, Einwilligungsnachweis und endgültige Rechtstexte sind vor Freigabe abzustimmen. AVS, Stripe, sevdesk und tatsächliche Reservierungsanlage benötigen eigene Integrationsentscheidungen.

## 02.12.2026 – Paket 7.1.1, Feinschliff der Saphir-Formularvorschau

Hauptreisende und Mitreisende verwenden dieselbe Datumsprüfung. Früher wurde ein zweistelliges Jahr nur beim Verlassen des Jahresfelds ausgewertet. Jetzt wird es auch nach Ergänzung von Tag oder Monat aufgelöst. Die vierstellige Eingabe hat Vorrang. Namen und Geburtsdaten bleiben beim Wechsel der Alterszusammensetzung erhalten.

Der Vergleich der Reisegruppen bietet zwei Wege: Geburtsdaten korrigieren oder die zentrale Reiseauswahl übernehmen und das Angebot erneut prüfen. Während und nach einer fehlgeschlagenen Prüfung bleibt die Simulation gesperrt. Der aktualisierte Gesamtpreis muss bestätigt werden. Bei zuvor aktivierten Sonderkategorien wird ausdrücklich zur Prüfung der Zuordnung im Kurabgabenrechner aufgefordert. Kostenübersicht, Mitreisendenbereiche, Gästekartenwahl, Zahlungsplan und Abschlussbereich wurden überarbeitet.

Der lokale Browservergleich für den 04.–12.12.2026 verwendet den festen Testzeitpunkt 02.12.2026. Beim Wechsel von zwei Erwachsenen, einem Kind und einem Kleinkind auf drei Erwachsene und ein Kind stieg die reguläre Kurabgabe für neun Tage von 50,40 € auf 75,60 €. Die simulierten Unterkunftsangebote von 420 € und 520 € sind Testwerte für drei bzw. vier reguläre Schlafplätze. Geprüft wurden auch Ausfall, Wiederholung, eine Geburtsdatenänderung während einer verzögerten Antwort sowie die ausdrückliche Bestätigung vor dem Abschluss.

Erfolgreich geprüft: vollständiger Vorschau-Build, Apartment- und Kalendertests, 21 Buchungstests, lokale Pilot-Browsersimulation und der erweiterte Formulartest in Chromium und Playwright-WebKit bei 1440, 390 und 320 Pixeln bis 200 % Schriftgröße. Die Fokusprüfungen umfassten den Formularanker, ungültige Eingaben und das Öffnen der Mitreisenden. Der beobachtete Safari-Sprung zur Straße ließ sich mit synthetischen Eingaben nicht reproduzieren. Das Verhalten mit gespeicherten Safari-Kontaktdaten, VoiceOver und auf einem echten iPhone bleibt praktisch abzunehmen. Die verbindliche serverseitige Prüfung folgt in Paket 7.2.

## 02.12.2026 – Paket 7.1.2, Formularabschluss und persönliche Buchung

Tag und Monat wechseln bei der ersten gültigen zweistelligen Eingabe ins nächste Feld. Die Pfeiltasten wechseln am Feldrand zwischen den drei Teilen des Geburtsdatums. Bereits ausgefüllte Felder bleiben beim Korrigieren fokussiert. Die Startseite und die Saphir-Seite bieten die telefonische Buchung über eine gemeinsame Komponente an. Im Formularabschluss steht eine kurze Variante. Die FAQ nutzt dieselbe zentrale Telefonnummer.

In der Buchungsübersicht lassen sich Werberabatt und Wertguthaben lokal an einer festen Beispielreise erproben. Der angefragte Unterkunftspreis, die Kurabgabe und der Zahlungsplan werden von dieser Vorschau nicht verändert. Die [technische Vorprüfung](docs/AKTIONSCODES.md) dokumentiert den API-Vertrag, die offenen Anbieterfragen und den vorgesehenen lesenden Test für 7.2. Ein gültiger Smoobu-Aktionscode wurde nicht live geprüft.

Prüfumfang: vollständiger Vorschau-Build, Apartment-/Kalenderregression, Buchungstests, Pilot-Browsersimulation und Formularprüfungen in Chromium und WebKit. Die praktischen Prüfungen mit Safari/VoiceOver und auf einem echten iPhone stehen aus.

## 02.12.2026 – Dritter Meilenstein: eigenes Buchungsformular Saphir

Der auf GitHub geprüfte Branch `meilenstein/saphir-buchungsformular-2026-12-02` sichert Paket 7.1.2 auf Commit `12a564e0546762206ffc03b660774ed19dd8525c`. Der Entwicklungsbranch ist `work/apartments-direkt`. Die beiden früheren Meilensteine zeigen weiterhin auf die oben dokumentierten Commits. Für die abschließende Qualitätssicherung stehen die praktischen Prüfungen mit VoiceOver und auf einem echten iPhone aus.

## 02.12.2026 – Paket 7.2, serverseitiger Zwischenstand

Die drei GitHub-Meilensteine wurden vor Beginn mit ihren dokumentierten Commit-IDs verglichen. Der neue Saphir-Angebotsvertrag erweitert den geschützten Piloten um variable Daten, die drei Altersgruppen, Zusatzleistungen, Tarifklassen und den zentralen Zahlungsplan. Der Altvertrag bleibt für vorhandene Pilotdaten verfügbar. Die neue Strecke weist externe Schreibversuche unabhängig vom alten Pilotschalter ab.

Migration 002 ergänzt nächteweise Sperren, getrennte Reisenden- und Gästekartendaten, interne Gäste-IDs, Sitzungszuordnung und manuelle Bearbeitungsdaten. Der synthetische Migrationstest übernimmt eine bestehende Pilotsperre und prüft die wiederholte Migration. Die Tests für den Altvertrag, verlorene Anbieterantworten und widersprüchliches Rücklesen bleiben erhalten. Nächster Abschnitt: geschützte Formular- und Verwaltungsoberfläche, durchgehende Browserabnahme sowie Bereitstellungsplan. Der Live-Abgleich des Aktionscodes erfordert Iris’ geschützten SSH-Zugang.

## 03.12.2026 – Paket 7.2, Arbeitsschritt B

Iris hat den lesenden Smoobu-Vergleich für Saphir durchgeführt. Alle 20 Angebote waren auswertbar. Der eingegebene Testcode hatte in allen fünf Fällen dieselben ausgewiesenen Preise wie die Kontrollen. Die verbindliche Einlösung bleibt bis zur Klärung mit Smoobu gesperrt. [Prüfergebnisse und Abgrenzung](docs/AKTIONSCODES.md)

## 03.12.2026 – Saphir-Direktbuchung und Hafenmeisterei zur lokalen Abnahme

Die geschützte Simulation verbindet das Saphir-Formular mit Angebot, Preisbestätigung, nächteweiser Sperre, Abschluss, Rücklesen und Wiederaufnahme. Die Hafenmeisterei umfasst Suche, Gäste- und Buchungsdetails, Aufgaben, manuelles Zahlungsjournal, externe Referenzen, Rechnungspositionen und Dateiexporte. Der ergänzende lesende Aktionscode-Test und die Antwort des Smoobu-Technikteams sind in [AKTIONSCODES.md](docs/AKTIONSCODES.md) festgehalten.

Geprüft wurden Buchungs- und Berechtigungsfälle, die Migration historischer Pilotdaten, das Wiederanlaufen nach verlorener Anbieterantwort, der Astro-Build und die Apartmentprüfungen. Mit isoliertem PostgreSQL 16.2 wurden wiederholte Migration und Wiederherstellung in einer zweiten Datenbank geprüft. Chromium und WebKit durchliefen Angebot, ungültigen und gültigen Code, Abschluss, erneutes Öffnen, Wiederaufnahme nach simulierter verlorener Anlageantwort bei 390 Pixeln, Verwaltung, Zahlung und beide Dateidownloads bei 1440, 390 und 320 Pixeln. Die öffentliche Formularvorschau und der bisherige geschützte Pilot wurden separat geprüft.

Ausstehend sind Iris’ fachliche und praktische Geräteabnahme, ein bestätigtes Importprofil für Büsum, das tatsächliche sevdesk-Importverhalten und die betriebliche Freigabe. Echte Schreibvorgänge für die neue Strecke sind gesperrt. Der vierte Meilenstein folgt erst nach gemeinsamer Abnahme. [Abnahme und offene Punkte](docs/HAFENMEISTEREI.md)

## 04.12.2026 – Korrekturen zur geschützten Saphir-Simulation

Beim manuellen Test auf c86503e gelangen Anmeldung und simulierte Verfügbarkeitsprüfung. Die Ursache für die ausgebliebene Angebotsantwort ist aus dem damaligen Netzwerkausschnitt nicht bestimmbar. Die geschützte Ansicht führt jetzt direkt zum eigenen Formular. Der Dienst entfernt die externe Buchungsmaske und ihren Fensterlink bereits aus dem ausgelieferten HTML. Fehlt im Build die Trennung der Buchungswege, bricht die Auslieferung der geschützten Seite ab.

Vorläufige Preise bleiben bis zur Serverantwort gekennzeichnet. Das Serverangebot bestimmt danach die Einzelpositionen, den einmaligen Rabatt, Gesamtpreis und Zahlungsplan. Anfragefehler, abgelaufene Sitzungen und abgelehnte Anfragen haben eigene Hinweise. Kinder und Kleinkinder starten bei einer neuen Reisegruppenauswahl in der Simulation mit null. Die verdeckte Passworteingabe und die private Vorschauadresse sind im [Codespace-Ablauf](docs/HAFENMEISTEREI.md) dokumentiert.

Erweiterungswunsch für später: Ortsvorschläge für deutsche Postleitzahlen aus einem lokalen Verzeichnis, Auswahlliste bei Mehrdeutigkeit, frei korrigierbare Ortsangaben und weiterhin manuelle Eingabe für ausländische Adressen.

Abschlussprüfung mit kontrollierter Dezember-Testzeit: vollständiger Build, 27 Buchungstests, Apartment- und Kalendertests sowie bestehende Pilot- und Formularprüfungen erfolgreich. Der Familientest in Chromium und WebKit über einen lokalen HTTPS-Proxy bestand bei 1440, 390 und 320 Pixeln. Geprüft wurden Angebote vor und nach Rabatt, Bestätigung, erneutes Laden mit derselben Buchungsnummer und Verwaltung. Bei 390 Pixeln wurden außerdem ein abgewiesener Ursprung und der Verlust einer simulierten Anbieterantwort geprüft. Der erneute persönliche Safari-Test über die tatsächliche Codespace-Portweiterleitung steht aus.

## 04.12.2026 – Zweiter Safari-Praxistest und Vorbereitung der VPS-Abnahme

Auf 00eb2e9 hat Iris Gastanmeldung, Reisegruppenübernahme einschließlich Nullvorbelegung, simulierte Verfügbarkeit, Unterkunftspreis, Zusatzleistungen, Kurabgabe, Einstieg in das eigene Formular und die vorläufige Summe von 657,80 € bestätigt. Die Angebotsanfrage scheiterte mit der gemeinsamen Schutzmeldung. Aus der alten Meldung lässt sich die konkret fehlgeschlagene Bedingung nicht ermitteln. Die Hafenmeisterei wartet weiter auf die persönliche Abnahme.

Die große Buchungsbox erläutert den Unterkunftspreis ohne Kurabgabe und Extras. Die fixierte Leiste benennt den enthaltenen Kurabgabenbetrag und bei Auswahl auch die Summe der Extras. Vorläufige Preise bleiben gekennzeichnet. Die Codeprüfung meldet ihren Fortschritt, den tatsächlich gewährten Rabatt, Nichtanwendbarkeit und technische Unterbrechungen am Eingabefeld. Abgewiesene Buchungsanfragen liefern nach der Anmeldung unterschiedliche feste Fehlerkennungen für Ursprung, Inhaltstyp und Anfragekennung. Es werden keine Anfragedaten zusätzlich protokolliert.

Die vorhandene Testdatenbank im Codespace bleibt erhalten. Der nächste vollständige Praxistest ist auf dem VPS nach gesonderter Installationsfreigabe vorgesehen. Der [Installations- und Abnahmeplan](docs/HAFENMEISTEREI.md#vps-abnahme-nach-dem-zweiten-safari-test--installationsvorschlag-vom-04122026) beschreibt die Abnahmeinstanz, den vorhandenen Kalenderleser, die noch benötigte interne Leseverbindung, Sicherung und Rückbau sowie die Voraussetzungen für einen späteren persönlich ausgelösten Echtversuch. Die statische Pages-Vorschau enthält keine Verwaltungsroute und keinen eigenen serverseitigen Buchungsabschluss.

Lokale Abschlussprüfung: erfolgreicher Vorschau-Build mit noindex- und Inhaltsprüfungen, 27 Buchungstests, Apartment- und Kalendertests sowie sechs Kontaktprüfungen. Chromium und WebKit prüften den geschützten Familienablauf über einen lokalen HTTPS-Proxy bei 1440, 390 und 320 Pixeln. Erwartete Gesamtsummen: 594,80 € einschließlich regulärer Kurabgabe, 657,80 € mit Extras, 602,80 € mit TEST-10. Auch Wiederaufnahme, Zugriff auf das Verwaltungsdetail und die synthetischen Dateidownloads wurden geprüft.

### Geschützte VPS-Testumgebung für Saphir · Vorbereitung am 04.12.2026

Auf Grundlage von b99fc9b wurde der interne Angebotsleser für Saphir vorbereitet. Der Testdienst verwendet seinen eigenen lokalen Datenbestand für simulierte Abschlüsse und die bestehende Kalender-API für Tagesdaten. Der Angebotsleser übernimmt die HMAC-Signierung. Die Dienstvorlagen, die getrennten Zugänge und die Einbaureihenfolge sind in der Hafenmeisterei-Dokumentation beschrieben.

Die lokale Prüfung umfasste den Build, 29 erfolgreiche Buchungstests, die Apartment- und Kalendertests sowie den Chromium-Browserablauf. Die interne Schnittstelle wurde mit synthetischen Antworten über Loopback geprüft. Die systemd-Socketaktivierung, echte Smoobu-Antworten, HTTPS-Zugriff und persönliche Safari-Abnahme stehen auf dem VPS aus. Die gemeldete Bestandsprüfung bestätigte die laufenden Dienste und einen freien lokalen Port für den Testdienst. Die Installation folgt nach Sicherung der betroffenen Konfiguration.

## Paket 7.3 · Gastbestätigung und Hafenmeisterei

Iris hat in Safari für den VPS-Stand 7.2 die echte Saphir-Preisprüfung, den Aktionsrabatt, den simulierten Abschluss, die Übernahme der Reisenden und beide Dateiexporte bestätigt. Der bestätigte Vergleich für drei Erwachsene vom 14. bis 21. Dezember ergab 854,70 € einschließlich Kurabgabe und Rabatt.

Paket 7.3 ergänzt getrennte Adressfelder, freiwilliges Telefon, gezielte Pflichtfeldhinweise, eine bewusste digitale Kartenauswahl mit versioniertem Nachweis sowie eine eigenständige Bestätigung mit Apartmentfoto und PDF. Gäste öffnen ihre Bestätigung innerhalb ihrer berechtigten Sitzung. Der Wiedereinstieg über die geschützte Startseite beginnt einen neuen Vorgang. Kurze Nummern werden beim Datenbankupgrade auch für vorhandene Datensätze vergeben. Die Hafenmeisterei trennt Buchung, Gäste, Zahlungsplan, Rechnungsvorbereitung und Gästekarten. Die Betriebskennung wird nur im geschützten Verwaltungsbereich für Testexporte gepflegt. Rechnungen und Zahlungsabgleich verbleiben in sevdesk.

Die Rechtsdialoge sind für separat übergebene, freigegebene Kurztexte vorbereitet. Ihre Auslöser werden erst mit den Texten sichtbar. AVS-Büsum-Importkennung und Importfreigabe sind offen. Die persönliche Safari-Abnahme von 7.3 und die Aktualisierung der Testinstanz stehen aus.

## Paket 7.4 · Rechtstexte zur Abnahme

Version 7.3 wurde auf der geschützten VPS-Testinstanz mit erhaltenen Testdaten, Schema 004 und aktiviertem Autostart eingerichtet. Iris bestätigte in Safari zwei Simulationen einschließlich PDF und Datenübernahme. Der erste reguläre Systemstart bleibt praktisch zu beobachten.

Die drei Rechtsseiten, Inhaltsverzeichnisse, Kurzdialoge und die neue AGB-Testversion vom 04.12.2026 gehören zum Entwicklungsstand. Die ursprüngliche Fassung bleibt über den vorigen Commit zuordenbar. Abschnitt 15 des Datenschutzentwurfs und seine Querverweise bleiben bis zur tatsächlichen Aktivierung des Verfügbarkeitsalarms ausgenommen. Die übrigen Abschnittsnummern bleiben für die Abstimmung stabil. Die Vorschau unterscheidet GitHub Pages, Smoobu und die isolierte VPS-Simulation. sevdesk führt die Rechnungen und Zahlungseingänge. Eigene aggregierte Serverstatistik erst nach gesonderter Festlegung und Datenschutzinformation.

Vor produktiver Freigabe gemeinsam klären:

- Berechnungsbasis und Angemessenheit der 90-%-Stornopauschale, Vertragsannahme, Hausordnung und Bereitstellung der angenommenen Vertragsfassung auf dauerhaftem Datenträger. Bestehende Buchungen behalten ihren ursprünglichen Nachweis.
- Tatsächlicher Facebook-Profillink, Registerstatus, Streitbeilegung und Kennzeichnung bzw. Vermittlerpflichten der HanseMerkur-Kooperation.
- Tatsächliche Hosting-/DNS-/CDN-Dienstleister, AV-Verträge, Datenregionen, Drittlandgarantien, Mailweiterleitung und mögliche iCloud-Synchronisation. Aufbewahrungs- und Löschfristen auch für Zugriffsprotokolle, Sicherungen und Nachweise festlegen.
- Information der Mitreisenden, Melderecht getrennt von Kurabgabe, Rechtsgrundlage für Gesundheitsdaten, AVS-Importfreigabe und menschliche Überprüfung bei automatisierten Entscheidungen fachlich prüfen. Die Simulation exportiert ausschließlich Testdateien.

## Paket 7.4 · Buchungsbestätigung und Hafenmeisterei zur Abnahme

Das Saphir-Formular öffnet nach bewusster Auswahl, mit den bereits erfassten Reisedaten und Leistungen. Bei einem belegten Zeitraum bleibt die Auswahl zur Korrektur geöffnet. Der Zeitraum 14.–21.12.2026 wurde lokal mit einer überlappenden synthetischen Belegung zweimal geprüft. Die ursprüngliche Safari-Beobachtung lässt sich ohne den damaligen Browser- und Antwortverlauf keiner eindeutigen Ursache zuordnen.

Die geschützte Bestätigung nutzt die Navigation und das Original-Logo der Website. Sie nennt Gast und Anbieter und hebt den Gesamtpreis hervor. Farb- und Druck-PDF haben dieselbe Datenquelle und dieselbe sitzungsgebundene Zugriffsprüfung. Für die spätere Testinstallation werden der aktuelle Website-Build einschließlich der Rechtsseiten und die Produktionsabhängigkeiten aus dem Lockfile benötigt.

Vier Zähler öffnen die zugehörigen Buchungslisten: bestätigte Buchungen ohne Bearbeitungsstand, Rechnungsvorbereitung, ausstehende Gästekarten und Gästeinformationen. Grundlage sind die gespeicherten Bearbeitungsstände. Technische Karteneinwilligungen sind aufklappbar. Geldbeträge in der Arbeitsansicht beziehen sich auf Buchungspreis und Zahlungsplan.

Geprüft mit synthetischen Daten: Build, 30 Buchungs- und Diensttests, Chromium bei 1440, 390 und 320 Pixeln, öffentliche Formularvorschau bis 200 % Schriftgröße, erneuter Aufruf nach Buchungsabschluss, Website-Menü, Original-Logo, fremde Gastsitzung für beide PDF-Versionen, Aufgabenfilter und Exporte. Der Textvergleich beider PDF-Dateien einschließlich internationaler Gastnamen, Preis und Zahlungsplan war identisch. Der Lesedienst-Vertrag wurde lokal über Loopback geprüft. Die persönliche Safari-/VoiceOver- und Druckabnahme von 7.4 steht aus. Die geschützte VPS-Testumgebung bleibt auf 7.3.

## Paket 7.5 · Reisewünsche und Warteliste

Entwicklungsstand für die geschützte Simulation: Nur der Status „belegt“ eröffnet das freiwillige Formular. Vor Aufnahme wird die vollständige Reise nochmals über den bestehenden Angebotsleser geprüft. Die nicht vorausgewählte Einwilligung und ihre Bestätigung werden mit Zeitpunkt erfasst. Der regelmäßige Abgleich läuft alle zehn Minuten im Testdienst. Eine eindeutige verfügbare Antwort mit EUR-Preis und gültiger Onlinefrist ist Voraussetzung für die Nachricht. Unklare Antworten und Buchungsbeschränkungen lösen keine Nachricht aus. Bestätigung und Widerruf erfordern eine bewusste Aktion. Einmalige Zustandswechsel und das simulierte Postfach werden zusammen transaktional gespeichert. Nach Abschluss oder Widerruf wird der Wunsch gelöscht. Das Testpostfach ist sitzungsgebunden, akzeptiert nur example.invalid und besitzt keinen externen Versandweg. Die Hafenmeisterei zeigt Reisegruppe, Zeitraum und Bestätigungsstand ohne E-Mail-Adressen.

Die Fachlogik nutzt die zentrale Liste aller sieben Apartments. Die Testoberfläche und der vorhandene interne VPS-Leser bleiben auf Saphir begrenzt. Vor Gäste-Freischaltung erforderlich: tatsächlichen Mailtransport und Bestätigungs-/Widerrufslinks für externe Postfächer anbinden, Zustellfehler und unklare Versandquittungen im echten Transportkonzept berücksichtigen und Datenschutzfassung abnehmen. Der isolierte Test legt keine Reservierungen an. Synthetischer Datenbanktest einschließlich paralleler Zustandswechsel, Rücknahme, Ablauf, Mindestaufenthalt und Lesefehler erfolgreich. Build und Chromium-Buchungsablauf bei 1440, 390 und 320 Pixeln erfolgreich, einschließlich Bedienung der neuen Testpost in der Desktopprüfung.

## Paket 7.5 · Website-Statistik

Die Hafenmeisterei zeigt frei wählbare Berichtszeiträume bis zu 366 Tagen. Seitensummen sind nach Seite/Apartment und grober Herkunft aufschlüsselbar. Erfasst werden auch Preisabfragen, belegte Wünsche nach Apartment und gewünschtem Anreisemonat sowie bewusst geöffnete Buchungsformulare. Anzahl und Gesamtwert bestätigter Direktbuchungen stammen ausschließlich aus der zugehörigen Buchungsdatenbank als SQL-Summen. Wiederaufrufe der Bestätigung erhöhen diese Zahlen nicht. Werte zeigen Ereignisse, keine identifizierten Personen und keine Konversionspfade.

Die Entwicklungsumgebung zählt ausschließlich in der Testdatenbank. Öffentliche Pages-Vorschauen senden keine Statistik. Für den späteren statischen Produktivhost sind der explizite Build-Schalter PUBLIC_SITE_COUNTS=enabled und ein gleichnamiger Host für den Pfad /site-count vorgesehen. Das Browsersignal sendet nur einen freigegebenen Seitenpfad und eine grobe Herkunftsgruppe, ohne Cookies oder Referrer-Header. Der Lesedienst kann Tageszähler über STATISTICS_DATABASE_URL mit einer separat berechtigten Datenbankrolle schreiben. Vor Aktivierung Schema und minimale Tabellenrechte einrichten, /site-count ohne personenbezogene Zugriffsprotokolle weiterleiten, die produktive Auswertung auf die zugehörigen Statistik- und Buchungsdaten beschränken sowie die Datenschutzfassung und Aufbewahrung abstimmen. Ein simulierter Abschluss gehört ausschließlich in die Testauswertung.

Gezielt geprüft: Quellgruppen, Ablehnung freier URLs/zusätzlicher Felder und fremder Browser-Ursprünge, Trennung der Zähler, Berliner Tagesgrenze, Zeitraumfilter, Mindestaufenthalt gegenüber tatsächlicher Nichtverfügbarkeit sowie geöffnete Formulare in der Hafenmeisterei. 32 Buchungs-/Diensttests, Apartmentprüfungen, Build, isolierter Produktionsbuild mit Statistik-Opt-in und Chromium bei 1440/390/320 Pixeln erfolgreich. Persönliche Safari-Abnahme und Installation sind offen.

### Nachtrag zur Versandvorbereitung

Der separate, standardmäßig inaktive Reisewunschdienst enthält jetzt den Anschluss an SMTP über TLS. Die frühere offene Entwicklungsaufgabe „Mailtransport und externe Links anbinden“ ist damit im Code erledigt. Der öffentliche Build benötigt eine explizite Aktivierung durch PUBLIC_TRAVEL_WISHES=enabled und denselben Website-Ursprung für /reisewunsch/. Ohne Freigabe bleiben Dienst, Zugangsdaten und Website-Schalter unberührt. Für eine spätere Installation sind eine isolierte Datenbank mit server/wishes/schema.sql und eigener Rolle, ein lokaler Port, ein geschütztes SMTP-Postfach und die geschützte Anbindung der administrativen Auswertung an den richtigen Datenbestand erforderlich. Der Dienst fragt nur die bestehende lokale Verfügbarkeits-API ab. Die Prüfung umfasst den vollständigen Zeitraum und die reguläre Belegung; Kleinkinder werden für den Buchungslink mitgeführt.

Bestätigungs- und Abmeldelinks verwenden zufällige Einmalschlüssel bzw. Widerrufsschlüssel im URL-Fragment. Erst die bewusste Schaltflächenaktion löst den Zustandswechsel aus. Vor der Freimeldung erfolgt nochmals eine Angebotsprüfung. Ein dauerhafter Versandstatus verhindert parallele oder wiederholte Übermittlung nach unklarer SMTP-Quittung. In diesem Fall ist manuelle Klärung erforderlich. Eindeutige Verbindungsfehler vor der Übergabe lassen einen erneuten Versuch zu. Nach der Freimeldung wird der Reisewunsch gelöscht. Nachweis der Zustellung an echte Postfächer und Prüfung der Server-/Mailprotokolle erst nach gesonderter Betriebsfreigabe. Automatisierte Tests haben nur synthetische Nachrichten verwendet.

Abschlusstests des Versandanschlusses: 33 automatisierte Buchungs- und Diensttests erfolgreich. Fehler vor dem SMTP-Versuch, unklare Rückmeldung nach Übergabe und erfolgreiche Übermittlung wurden mit einem simulierten Transport geprüft. Öffentlicher Build mit beiden expliziten Schaltern lokal geprüft. Eine persönliche Abnahme von Paket 7.5 sowie echte SMTP-Zustellung stehen aus.

## 7.6 · Verfügbarkeitsalarm und Hafenmeisterei · 05.12.2026

Bei bestätigter Belegung und freigeschaltetem Alarm zeigt Saphir die geprüften Reisedaten, Nächte und Reisegruppe neben dem Alarmformular. Auf kleinen Bildschirmen folgen die Angaben untereinander. „Reisedaten ändern“ öffnet die vorbelegten Felder und setzt den Fokus auf die Anreise. Der zuvor automatisch geöffnete Reiseeditor führte bei einem belegten Ergebnis zu einem zusätzlichen Höhenwechsel. Die persönliche Kontrolle des Übergangs in Safari steht nach einer späteren Aktualisierung der Testumgebung aus.

Website-Statistik und Reisewünsche haben eigene aufklappbare Karten mit lesbaren Apartmentnamen. Der Browserprüffall verwendet fiktive Adressen und das simulierte Postfach und prüft auch die Tastaturbedienung sowie die Anordnung bei 1440, 390 und 320 Pixeln.

## 7.7 · Website-Statistik in der Hafenmeisterei · 05.12.2026

Die geschützte Statistik fasst sechs Kennzahlen zusammen. Der Ring zeigt die Anteile an den Aufrufen der Apartmentseiten. Die Herkunftsanteile beziehen sich auf alle erfassten Seitenaufrufe. Das Balkendiagramm gruppiert Belegtmeldungen im gewählten Auswertungszeitraum nach dem gewünschten Anreisemonat. Beschriftungen und Zahlen sind auch unabhängig von den Farben lesbar. Die sieben Apartmentfarben liegen gemeinsam mit den Anzeigenamen in `server/booking/ui/statistics.js`.

Die Schnellauswahl bezieht sich auf den Berliner Kalendertag. Sieben und 30 Tage schließen heute ein. „Dieses Jahr“ beginnt am 1. Januar. Individuelle Zeiträume und die Ereignisdetails bleiben zugänglich. Die Auswertung nutzt die vorhandenen aggregierten Daten und die bestätigten Buchungen der jeweiligen Umgebung.

Die lokale Prüfung umfasst leere, einzelne und mehrere Datenreihen, Prozentanteile, Zeitraumgrenzen, die Trennung von Test- und Betriebsdaten sowie die responsive Bedienung. Der Verfügbarkeitsalarm aus 7.6 wurde mit simuliertem Postfach abgeglichen. Die persönliche Safari-Prüfung des Übergangs folgt nach dem gesonderten VPS-Update.

## 7.8 · Saphir-Buchungsstrecke und Bestätigungen · 05.12.2026

Die vollständigen Rechtstexte öffneten bisher im Formular-Tab. Bei der Rückkehr konnte die Buchungsansicht aus den Reisedaten neu aufgebaut werden. Die Links öffnen jetzt einen eigenen Tab, sodass der bestehende Formularzustand im ursprünglichen Tab erhalten bleibt. Die beiden rechtlich bezeichneten Kurzdialoge nutzen die vorhandene Dialogsteuerung. Personenbezogene Entwürfe werden dafür nicht im Browserspeicher abgelegt.

Die Preisübersichten verwenden die Bezeichnung Unterkunftspreis und blenden entfallende Positionen aus. Die Anzeige älterer Angebote erfolgt aus ihren gespeicherten Werten. Beim geöffneten Direktbuchungsformular entfällt die erneute Buchungsaufforderung. Die Bestätigungsseite bietet zwei klar getrennte Downloads. Beide PDF-Varianten verwenden die bestätigten Preise, den vereinbarten Zahlungsplan, die gespeicherte Zahlungsart und dieselben Gästeinformationen. Historisches Logo, Originalfoto, Urlaubsanschrift mit Etage und geschäftliche Kontaktanschrift sind enthalten. Umfangreiche Preislisten können auf Folgeseiten fortgesetzt werden.

**Prüfung.** Lokaler Build, Buchungs- und Diensttests, simulierte Browserabläufe bei 1440, 390 und 320 Pixeln. Der Rechtslink-Test füllt drei Reisende aus, wählt digitale Gästekarte, Wäsche und Zahlungsart und prüft die Eingaben nach beiden Tab-Rückkehren. Die PDFs einer synthetischen Rabattbuchung enthalten denselben extrahierten Text. Zahlungsplanfälle mit 45, 30 und sieben Tagen Vorlauf, einseitige Ausgabe und mehrseitige Preislisten wurden geprüft.

**Vor einer Betriebsfreigabe.** Abschnitt 5 der vorliegenden AGB nennt den vereinbarten Unterkunftspreis. Die abschließende Abstimmung der Stornierungsbasis (insbesondere betroffene Unterkunftsbestandteile und Rabatt) bleibt offen. Der PDF-Hinweis verweist auf die vereinbarten Buchungsbedingungen. Geschützte Bankkonfiguration und Verwendungszweck für echte Überweisungen, dauerhafte Vertragsbestätigung samt vereinbarter AGB und tatsächlicher E-Mail-Versand benötigen separate Freigaben. Die persönliche Safari-Abnahme und die gemeinsame Bereitstellung von 7.6 bis 7.8 stehen aus.

## 7.9 · Feinschliff Hafenmeisterei · 06.12.2026

Die Kennzahl für den gesamten Buchungswert erhält Platz für das ungetrennte Wort „Buchungswert“ und größere Eurobeträge. Buchungsdetails, zugängliche Kopierschaltflächen und kopierte Rechnungspositionen verwenden die bereits für Bestätigungen eingesetzten Preisbezeichnungen. Die Anzeige liest bestätigte Beträge und Mengen aus dem vorhandenen Angebot.

**Statistikabgleich.** B-1 und B-2 bestanden laut Abnahme bereits vor Einführung der Formularstatistik mit 7.5. Das Dashboard zählt bestätigte Direktbuchungen aus dem Buchungsbestand nach dem Berliner Datum der letzten Buchungsaktualisierung und Formularöffnungen als getrennte Tagesereignisse. Eine nachträgliche Zuordnung einzelner Öffnungen zu Buchungen ist mit diesen Aggregaten nicht möglich.

**Offener Erfassungsfehler.** Im simulierten Browserablauf wird eine unmittelbar erfolgreiche Formularöffnung einmal gezählt. Bei gezielt verzögertem Kurabgabenergebnis blieb das Formular nach dem Buchungsklick zunächst verborgen. Nach dem gültigen Ergebnis wurde es sichtbar, ohne dass eine Formularöffnung gemeldet wurde. Ob dieser Ablauf bei der persönlichen Abnahme auftrat, ist offen. Die Erfassung und die historischen Zähler wurden in 7.9 nicht geändert.

## 7.10 · Eingabeprüfung und tatsächliche Formularöffnungen · 06.12.2026

Die Geburtsdatumsfelder einer Person werden gemeinsam geprüft, sobald die Eingabegruppe verlassen oder der Abschluss versucht wird. Unvollständige Angaben, ungültige Daten und eine unpassende Altersverteilung erhalten Hinweise an der Eingabe. Beim Abschluss öffnet sich bei Bedarf der betroffene Mitreisendenbereich. Die Angebotsbestätigung, die Gästekartenauswahl und der Verfügbarkeitsalarm zeigen fehlende Pflichtangaben am jeweiligen Feld an. Auswahlfelder in der Buchung sind 22 Pixel groß.

Das Statistikereignis entsteht beim Sichtbarwerden des angeforderten Formulars, auch wenn die Kurabgabe erst nach dem Klick vorliegt. Die Hinweise zur Zahlung und Anreise auf der Bestätigungsseite und in beiden PDFs nutzen gemeinsame Textbausteine. „Ändern“ bleibt in der fixierten Reiseübersicht zusammen.

Die persönliche Safari-Abnahme und der Papierausdruck stehen aus. Die gemeinsame Bereitstellung mit 7.9 benötigt eine eigene Freigabe.

## 7.11 · Bedienung und Bestätigungs-PDF

Bei regulärer Anreise wechselt die Datumsauswahl zur Abreise. Die vollständigen Rechtstexte sind über die gekennzeichneten Kurzdialoge im eigenen Tab erreichbar. Eingabefehler verwenden das bestehende Pink. Browser und Server prüfen das PLZ-Format anhand des angegebenen Landes. Weitere Länder können in der gemeinsamen Formattabelle ergänzt werden. Unbekannte Länder behalten die internationale Freitexteingabe.

Der Beginn der PDF-Datentabelle orientiert sich an der tatsächlichen Unterkante des Apartmentfotos. Persönliche Safari-Abnahme und Papierausdruck stehen aus. Für die spätere Hafenmeisterei sind komfortable Anmeldung mit Passwortspeicherung, Abmeldung, sichere Sitzungsverwaltung und konfliktfreie parallele Gast- und Verwaltungszugänge vorgemerkt.

## Paket 7.12 – Saphir von der Startseite bis zur Testbestätigung

Die Saphir-Seite der Pages-Vorschau übernimmt nach „Zur Buchung“ Reisedaten, Altersgruppen und Zusatzleistungen in die geschützte Gastansicht. Die reguläre Kurabgabe wird dort erneut berechnet. Wer die Kurabgabe individuell anpassen möchte, wechselt schon an dieser Stelle in den geschützten Bereich und trifft die Auswahl dort einmalig. Zugangsdaten, personenbezogene Angaben und Preise werden nicht über den Einstiegslink übertragen.

Der geschützte Dienst prüft den Zeitraum erneut und erstellt das maßgebliche Serverangebot. Der Kalender kann freie Nächte ausweisen, die durch lokale Simulationsbuchungen inzwischen belegt sind. Für Marvins Prüfung ist der 08.–15.03.2027 mit zwei Personen ein Kandidat (lesende Unterkunftsabfrage: 840,00 €). Vor der persönlichen Abnahme die Verfügbarkeit auf der aktualisierten geschützten Instanz erneut prüfen.

Geprüft mit synthetischen Daten: Startseite, Saphir, tatsächliche HTTP-Anmeldeanforderung beim Wechsel des Ursprungs, Übernahme von zwei Erwachsenen, einem Kind und je drei Wäschepaketen, abweichender neu berechneter Serverpreis, simulierter Abschluss, Wiederaufnahme, beide PDFs und Hafenmeisterei. Die Chromium-Buchungsprüfung umfasst 1440, 390 und 320 Pixel. Vorschau- und Produktionsbuild, Apartmentprüfungen, 37 Buchungstests und sechs Kontaktprüfungen erfolgreich. Gemeinsame Veröffentlichung und persönliche Safari-Abnahme stehen aus.

## 7.13-B · Startseite und Apartment-Suchergebnisse · 09.12.2026

Separater Entwicklungszweig `work/7.13-b-startseite-suche` ab `023783a`. Die vorhandene Reisesuche öffnet direkt im Einstieg. Der Apartmentvergleich sortiert bestätigte, passende Angebote zuerst und erhält die Reiseparameter auf den lokalen Wegen zwischen Einstieg, Übersicht und Detail. Einzelne Tagespreise sind an die bestätigte Basis des Apartments und aktuelle Kalenderdaten gebunden. Die fachliche Bestätigung der Basis für sechs Apartments steht aus. [Prüfstand und sechs Screenshots](docs/abnahme-713b/README.md).

## 7.13-C.4a · Gemeinsamer Reisepreis und Kurzvergleich · 13.12.2026

Separater Entwicklungszweig `work/7.13-c4a-reisepreis` ab `fb79d305ef45be6e80a79229a9538e54b7be96be`. Eine gemeinsame Aufenthaltsabfrage versorgt die sieben Preisübersichten und einen versetzbaren Kurzvergleich. Die bestehende Ergebnisübersicht verwendet dieselbe Prüfung und Gesamtsumme. [Prüfprotokoll und Abnahmebilder](docs/abnahme-713c4a/README.md). C.4b und die gemeinsame Bereitstellung stehen unter gesonderter Freigabe. Der installierte Stand bleibt C.3b.
