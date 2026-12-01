# Projekthandbuch – Haus Aquamarin

Stand: 01.12.2026 · Projekt „09.26 Webseite“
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

AGENTS.md bleibt verbindlich. Ausschließlich das genannte Repository bearbeiten. Keine Änderungen an Marvins Repository, bestehender Produktivwebsite, Produktivdomain, DNS, Cloudflare, IONOS, Smoobu oder weiteren Diensten ohne konkrete Freigabe. Kein CNAME, Merge nach main, Pages-Deployment oder echte Reservierung ohne gesonderte Zustimmung. Dokumentationsfreigabe ist keine Implementierungsfreigabe.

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
