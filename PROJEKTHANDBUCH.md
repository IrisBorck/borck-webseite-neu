# Projekthandbuch – Haus Aquamarin

Stand: 02.12.2026 · Projekt „09.26 Webseite“
Repository: `IrisBorck/borck-webseite-neu` · Arbeitsbranch: `work/apartments-direkt`

## Einstieg und Zweck

Eigenständige, schnelle, barrierearme, gut auffindbare Website für die sieben Ferienapartments im Haus Aquamarin. Transparente Kosten, durchgängige Direktbuchung und persönliche Gästekommunikation sollen den eigenen Vertrieb stärken. Höhere Auslastung und weniger Abhängigkeit von Portalen sind Ziele, keine Garantien.

Zentrale Einstiegsdokumente: [PROJEKTHANDBUCH](PROJEKTHANDBUCH.md), [ENTSCHEIDUNGEN](ENTSCHEIDUNGEN.md), [PROJEKTSTAND](PROJEKTSTAND.md). Erste konsolidierte Fassung, keine vollständige Abschrift früherer Gespräche.

Vor jedem Arbeitsauftrag [AGENTS.md](AGENTS.md), diese drei Dokumente, aktuelle Branch-/Commitlage sowie relevante Fachberichte und Code lesen. Historische Berichte einschließlich README sind zeitgebundene Momentaufnahmen; Widersprüche anhand jüngerer bestätigter Entscheidungen und tatsächlichen Codes klären, nicht stillschweigend überschreiben.

## Zusammenarbeit und Wissenssicherung

- Schreibtisch-Chat: Diskussion, Analyse, Gestaltungsprüfung, Entscheidungen und Formulierung von Work-Aufträgen.
- Werkstatt/Work: Umsetzung und reproduzierbare technische Tests innerhalb des freigegebenen Auftrags.
- GitHub: dauerhaftes versioniertes Projektgedächtnis. Entscheidungen mit Begründung, Status und Bezug zum tatsächlichen Code dokumentieren.
- Nach abgeschlossenen Änderungspaketen Aktualisierung der zentralen Dokumente vorbereiten. Wichtige Entscheidungen frühzeitig sichern. Vorschläge, verbindliche Entscheidungen, Umsetzung, lokale Prüfung, Veröffentlichung und Endgeräteabnahme eindeutig trennen.
- Offene Aufgaben und langfristige Vorhaben erhalten; geänderte Entscheidungen nachvollziehbar ersetzen. Dokumentationsänderungen unterliegen ebenfalls den Freigaberegeln.

**Das Repository ist öffentlich.** Keine internen Buchungs-, Übernachtungs-, Auslastungs- oder Umsatzzahlen, Vertragskonditionen, Gastdaten, privaten Betriebsunterlagen, Zugangsdaten, API-Schlüssel, Rohprotokolle, Backups oder Chat-Exporte veröffentlichen. Vertrauliche Unterlagen getrennt in nicht geteilten Projektquellen bzw. geschützter privater Ablage verwahren. Noindex ist kein Zugriffsschutz.

## Arbeitsgrenzen

Die Paketfreigabe gemäß [AGENTS.md](AGENTS.md) umfasst die technische Umsetzung, Prüfungen, Korrekturen, Dokumentation, Sicherung und den Push auf den Arbeitsbranch. Nach bestandenen Prüfungen darf Work die Testwebsite über den bestehenden Pages-Workflow veröffentlichen und kontrollieren. Iris kann den Umfang einschränken. Prüfaufträge bleiben lesend. Für Eingriffe in Produktion, externe Systeme, Berechtigungen, GitHub-Konfiguration und echte Geschäftsvorgänge gilt der Freigabekatalog in AGENTS.md.

### Konzept zur Sicherung von Smoobu-Reservierungen

Ziel ist, nach einem Verlust den bestätigten Reservierungsstand je Apartment und die betroffenen Nächte zuverlässig rekonstruieren zu können. Smoobu bleibt die führende Datenquelle. Das Konzept ist ein Entwurf für die spätere Betriebsentscheidung.

1. Iris legt den maximal vertretbaren Datenverlust und die Wiederanlaufzeit fest. Daraus Sicherungsintervall und Prüfrhythmus ableiten. Vor buchungsrelevanten Eingriffen zusätzlich einen nachvollziehbaren Ausgangsstand und Rückfallweg festlegen.
2. Für die spätere Sicherung einen offiziell unterstützten Leseweg prüfen. Als Mindestumfang stabile Reservierungs- und Apartmentkennungen, Aufenthaltszeitraum, Status und Änderungsstand vorsehen, einschließlich Änderungen und Stornierungen. Personenbezogene Zusatzfelder nur bei nachgewiesenem Wiederherstellungsbedarf berücksichtigen.
3. Versionierte, verschlüsselte Kopien in geschützter privater Ablage mit getrennt verwahrtem Schlüssel vorsehen. Zugriffsrechte, Aufbewahrung, Löschung und Zuständigkeit festlegen. Vollständigkeit und Integrität prüfen, Ausfälle melden und im Prüfprotokoll nur Zeitpunkt und Ergebnis festhalten.
4. Eine isolierte Rücksicherung zunächst mit synthetischen Reservierungen erproben. Kennungen, Status und Belegung pro Apartment und Nacht vergleichen. Für einen späteren Ernstfall erst neuere Smoobu- und Portaländerungen abgleichen, Abweichungen klären und jede tatsächliche Wiederherstellung in Live-Systemen gesondert freigeben lassen. Damit werden neuere Buchungen und Stornierungen beim Rückspielen berücksichtigt.

Die Einrichtung eines Sicherungsdienstes, ein Export personenbezogener Daten und die praktische Wiederherstellungsprüfung stehen aus.

## Gestaltung und Inhalte

- Historisches Logo beibehalten, tatsächliche Unterkunfts- und Landschaftsfotos, keine generierten Unterkunftsbilder.
- Seegrün #43b5ae, Navy #1e375a, Sand #faf7f1, Aqua #eef8f7, Weiß; lokal gehostete Manrope und Source Sans 3. Dunkles Türkis #145c64 für kontrastreiche positive Preis-/Verfügbarkeitshinweise.
- Freundliche maritime Du-Ansprache, klare Bezeichnungen, norddeutsche Persönlichkeit.
- Responsive und semantisch korrekte HTML-Strukturen, eindeutige Labels, Alt-Texte, Tastatur-/Fokusbedienung und verständliche Statusmeldungen.
- H1 Startseite „Ferienwohnungen in Büsum an der Perlebucht“, Claim untergeordnet; Übersicht und sieben eigenständige Detailseiten. Persönliche Vorstellung und Lage auf Startseite, getrennte Kontakt-, Reiseführer-, Langzeit- und Rechtstextbereiche.
- Saphir als gestalterische und künftig auch technische Referenz. Gemeinsame Funktionen zentral wiederverwenden, individuelle Beschreibungen/Fotos/Ausstattung separat pflegen.
- Maritime 404-Seite: [Konzept](docs/404-FEHLERSEITE.md).

## Architektur

Bestehende Infrastruktur wiederverwenden und getrennte Funktionsmodule mit definierten Schnittstellen entwickeln. Keine unnötigen zusätzlichen Server, kostenpflichtigen Dienste oder Datenkopien. Verbindlicher Standard siehe AGENTS.md.

| Bereich | Verantwortung |
|---|---|
| Astro-Website | Inhalte, gemeinsame Darstellung, Eingaben und verständliche Statusmeldungen |
| Smoobu | Maßgebliche Quelle für Buchungen, Belegung und angebundene Unterkunftspreise |
| Buchungsdienst | Serverseitige Angebotsberechnung, Validierung, Preisstand, erneute Prüfung, bestätigter Abschluss, sichere Behandlung unklarer Ergebnisse |
| PostgreSQL | Angebots-/Buchungszustände und erforderliche Zuordnungen; weitere isolierte Datenbereiche nur bei Bedarf und Freigabe |
| Kontaktformular | Eigenständiger Dienst, unabhängig von Buchung und Smoobu |
| Gästewiedererkennung / Kommunikation | Geplant: eindeutige Zuordnung, persönliche Textvarianten, Datensparsamkeit |
| Buchhaltung | Geplant: getrennte sevdesk-Anbindung; erst bestätigte Buchung, dann idempotente Rechnungserstellung |
| Zahlungen | Geplant: getrennte Stripe-Anbindung, vorhandene Konten möglichst nutzen, keine eigene Kreditkartendatenerfassung |
| Reiseführer / Gutscheine / Statistik | Unabhängige Erweiterungen; Ausfall darf Buchung nicht beeinträchtigen |
| KI-Schnittstelle | Geplanter Lesezugriff auf öffentliche Stammdaten und frische Angebote; ausdrückliche Bestätigung vor verbindlicher Buchung |

Minimale Rechte, eigene Dienstidentitäten und geschützte Konfiguration; verschlüsselte Übertragung, Eingabevalidierung, Wiederholungsschutz, Fehler- und Wiederaufnahmezustände, regelmäßige Sicherung und Wiederherstellungsprüfung. Keine automatische Wiederholung ungeklärter Reservierungsanlage.

## Fachliche Grundregeln

- Erwachsene ab 16, Kinder 3–15, Kleinkinder bis 2. Kleinkinder zählen nicht zur regulären Belegung, bleiben aber in Reisegruppe und Kurabgabe berücksichtigt.
- Unterkunftspreis und Verfügbarkeit frisch von Smoobu; keine erfundenen Preis-/Verfügbarkeitsangaben oder irreführenden Ab-Preise.
- Kurzreise unter fünf Nächten: einmalig 85 EUR. Onlinebuchung bis einschließlich 16 Uhr Berliner Zeit am Vortag, danach persönliche Anfrage; Anreise heute immer Anfrage. Weitere Verfügbarkeits-/Mindestaufenthaltsregeln bleiben erforderlich.
- Extras und Kurabgabe transparent ausweisen; Gesamtpreis eindeutig vom Unterkunftspreis trennen. Verbindliches Angebot serverseitig speichern und unmittelbar vor Abschluss erneut prüfen; Preisänderung erfordert neue ausdrückliche Bestätigung.
- Kurabgabe separat ausweisen. Tarife und Sonderfälle in zentralen Daten/Berechnungsfunktionen; keine sensiblen Gesundheitsangaben in Gästeprofilen oder Logs. Serverseitige Behandlung von Ermäßigungen/Befreiungen im künftigen öffentlichen Checkout noch entscheiden.
- Pilotregel: Anzahlung 50 EUR innerhalb sieben Tagen, Restzahlung 30 Tage vor Anreise, ab 30 Tagen Vorlauf gesamter Betrag sofort fällig. Vor öffentlichem Checkout Texte, Fristen, Zahlungsarten und Sonderfälle gemeinsam abnehmen.
- Reisedaten, Zusatzleistungen und Rechnungsdaten nicht zweimal eingeben. Eigene integrierte Buchungsstrecke ist das Ziel; gegenwärtiger Smoobu-Frame ist Übergangslösung.

## Auffindbarkeit, Datenschutz, Betrieb

Vorschau bleibt noindex, nofollow, noarchive. Kein vorzeitiges Umschalten der Produktionsdomain oder Sitemap. Eigenständige Apartment-URLs, passende Metadaten, strukturierte Daten und konsistente sichtbare Inhalte. Google Search Console weiterverwenden; Eigentumsbestätigung beim Umzug prüfen. Alte URLs gezielt per 301 migrieren, erst wenn passende vollständige Zielseiten vorhanden sind. Keine Ranking- oder KI-Aufnahmegarantie.

Eigene datensparsame Erfolgsmessung statt Google Analytics als bevorzugtes Konzept; keine pauschale Annahme der Einwilligungsfreiheit. Analytics, Cookies, Browserablage, externe Frames, Karten, Videos und Zahlungen vor Veröffentlichung tatsächlich prüfen. Cookiebot der bisherigen Seite unverändert; falls nötig eigener barrierearmer Consent-Dialog im Hausdesign mit gleichwertigen Auswahlmöglichkeiten, korrekter Aktivierung, Speicherung/Widerruf und sachlich verständlichen maritimen Texten. Rechtstexte und tatsächlichen Datenfluss abgleichen.

Vor öffentlichem Start Sicherheits-, Datenschutz-, Buchungs-, Barrierefreiheits-, Mobil- und Endgeräteprüfung sowie Freigabe. Wartung und Sicherungen für alle produktiven Module planen.

## Fachberichte

- [SEO-ROADMAP](docs/SEO-ROADMAP.md): Vorschau/Produktionsprofil, URL-Migration, strukturierte Daten, KI.
- [Änderungspaket 1](docs/AENDERUNGSPAKET-1-2026-11-25.md), [Änderungspaket 2](docs/AENDERUNGSPAKET-2.md): Wiedereinstieg, Inhalte und Seitenstruktur.
- [BUCHUNGSWEG](docs/BUCHUNGSWEG-2026-10-01.md): durchgängige Reisegruppe und Preisabfrage.
- [SAPHIR-EIGENE-BUCHUNG](docs/SAPHIR-EIGENE-BUCHUNG-2026-10-02.md): geschützter Pilot, Zustandsmodell, Test und Quellenabgleich.
- [KURZFRISTIGE-ANFRAGEN](docs/KURZFRISTIGE-ANFRAGEN.md): Fristprüfung und Kontaktübergabe.
- [VPS-API-SETUP](docs/VPS-API-SETUP.md): Betriebsstand und Sicherung.
- [KONTAKTFORMULAR](docs/KONTAKTFORMULAR.md): getrennter Kontaktserver.
- [404-FEHLERSEITE](docs/404-FEHLERSEITE.md): abgestimmter Gestaltungswunsch.

### Tagespreiskalender

Der Monatskalender zeigt für Saphir den Smoobu-Grundpreis je Nacht für zwei Personen. Belegungsgrenzen beziehen sich auf Nächte; eine Abreise kann am Beginn einer nicht verfügbaren Nacht möglich sein. Die konkrete Zeitraumprüfung entscheidet über Verfügbarkeit, Gästezuschläge und Mindestaufenthalt. Technischer Vertrag, Gestaltung, Teststand und Installationsgrenze stehen im [Kalenderbericht](docs/TAGESPREISKALENDER.md).

## Geschützter Saphir-Buchungsabschluss

Die [Hafenmeisterei-Anleitung](docs/HAFENMEISTEREI.md) beschreibt die lokale Abnahme als Gast und als Vermieterin, die manuellen Dateiexporte und die offenen Betriebsvoraussetzungen. Der [Aktionscode-Abgleich](docs/AKTIONSCODES.md) dokumentiert Live-Befund und Supportbestätigung vom 03.12.2026.
