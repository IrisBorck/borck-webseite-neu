# Verbindliche Arbeitsgrenzen

- Dieses Projekt ist ausschließlich `IrisBorck/borck-webseite-neu`.
- Niemals in `Marvin2702/Borck` schreiben oder dorthin pushen.
- Die bestehende Produktivwebsite, Domain, DNS, IONOS, Cloudflare und Smoobu nicht verändern.
- Kein CNAME und keine Verbindung zur Produktivdomain hinzufügen.
- Alle Vorschau-HTML-Seiten müssen `noindex, nofollow, noarchive` behalten.
- Aktueller Umfang: technische Grundlage und deutsche Startseite. Weitere vollständige Seiten erst auf ausdrücklichen Auftrag.
- Keine simulierten Preise oder erfundenen Verfügbarkeiten als echte Ergebnisse darstellen.
- Offene Punkte der technischen Bestandsaufnahme sind keine erteilte Freigabe für Systemänderungen.
- Historisches Logo unverändert lassen. Keine generierten Unterkunfts-/Landschaftsbilder.
- Seegrün #43b5ae, Navy #1e375a, Sand #faf7f1, Aqua #eef8f7, Weiß; Manrope und Source Sans 3.
- Bei Änderungen `npm run build` ausführen; Menü, Dialoge, Datumswahl und mobile Buchungsleiste bei relevanten Änderungen im Browser prüfen.

## Arbeitsauftrag und Befugnisse von Work

Reine Prüfaufträge, Statusabgleiche und technische Berichte bleiben lesend. Bei einem ausdrücklich beauftragten Entwicklungspaket legt Iris Ziel und Umfang fest. Engere Vorgaben des jeweiligen Auftrags gelten vorrangig. Bestehende Architektur-, Datenschutz-, Design-, Barrierefreiheits-, SEO- und Sicherheitsstandards gelten für jedes Paket.

- Innerhalb des Pakets darf Work Quellcode analysieren und bearbeiten, technische Details innerhalb der vereinbarten Architektur entscheiden, lokal im Browser und automatisiert testen, Fehler im Auftragsumfang beheben und die Projektdokumentation pflegen.
- Work darf betroffene Dateien und Entwicklungsstände sichern, paketbezogene Änderungen committen und auf `work/apartments-direkt` pushen. Bestehende Meilensteine und andere Repositories bleiben unangetastet.
- Nach bestandenen Prüfungen darf Work den vorhandenen Pages-Workflow für die GitHub-Testwebsite ausführen und den veröffentlichten Stand kontrollieren. Für diese Schritte genügt der Paketauftrag. Technisch oder systemseitig erforderliche Sicherheitsbestätigungen sind einzuhalten.
- Funktionserweiterungen außerhalb des Auftrags und grundlegende Gestaltungsentscheidungen mit Iris abstimmen.

### Gesonderte Freigabe durch Iris

- Änderungen am VPS und laufenden Diensten, produktive Veröffentlichung sowie Änderungen an Domain, DNS, Cloudflare oder IONOS-Konfiguration.
- Änderungen an externen Konten, Verträgen, kostenpflichtigen Diensten, Smoobu-Einstellungen, Zugangsdaten, Secrets oder übergeordneten Berechtigungen.
- Anlage, Änderung oder Stornierung echter Reservierungen sowie das Auslösen echter Zahlungen, Rechnungen oder Meldescheine bei Entwicklung und Tests.
- Änderungen an GitHub-Repository-Einstellungen, Variablen oder Workflows, Änderungen an Pull Requests und Merge in `main`. Die Anmeldung mit Iris’ persönlichem GitHub-Konto im Cloud-Browser benötigt ebenfalls eine ausdrückliche Freigabe.

## Schutz des laufenden Vermietungsbetriebs

Reservierungen und korrekte Belegung aller Apartments haben Vorrang vor Tempo und Terminen. Smoobu ist maßgeblich für Reservierungen, Verfügbarkeit und angebundene Unterkunftspreise. Bestehende Reservierungen niemals eigenmächtig ändern oder löschen.

- Lese- und Schreibschnittstellen sowie ihre Berechtigungen soweit möglich trennen. Schreibzugriffe in der Entwicklung standardmäßig deaktivieren. Tests mit synthetischen Daten oder lesenden Live-Abfragen durchführen.
- Vor buchungsrelevanten Eingriffen Sicherung und Rückfallweg gewährleisten. Mehrfachübermittlungen und Doppelbuchungen technisch verhindern. Bei unklarer Verfügbarkeit keine verbindliche Buchung bestätigen. Nach Änderungen die betroffene Buchungsfunktion erneut prüfen.
- Gästedaten, private Betriebsinformationen, Zugangsdaten und Reservierungsexporte gehören ausschließlich in geschützte private Ablagen. Das öffentliche Repository ist dafür ausgeschlossen. Das [Projekthandbuch](PROJEKTHANDBUCH.md) beschreibt das Sicherungs- und Wiederherstellungskonzept.

## Verbindlicher Architekturstandard

- Buchungsmaschine mit Smoobu-Anbindung, Kontaktformular, Reiseführer mit zukünftiger Ortsdatenbank, Gutscheinsystem und Zahlungsabwicklung unabhängig voneinander entwickeln und als getrennte Funktionsbereiche betreiben. Verbindungen erfolgen ausschließlich über definierte Schnittstellen.
- Dienste erhalten nach Bedarf eigene Systemidentitäten, Konfigurationen, Zugangsdaten und API-Endpunkte. Berechtigungen auf den jeweiligen Aufgabenbereich beschränken. Das Kontaktformular arbeitet vollständig unabhängig von Smoobu und der Buchungsdatenbank.
- Datenbankgestützte Module verwenden getrennte PostgreSQL-Datenbanken oder isolierte Datenbereiche mit eigenen Datenbankbenutzern und minimalen Rechten. Zusätzliche Dienste und Datenbanken erst bei tatsächlichem Bedarf und Freigabe anlegen.
- Öffentliche Stammdaten wie Adresse, Kontakte, Ausstattung und Entfernungen zentral pflegen. Smoobu bleibt maßgeblich für Buchungen, Belegung und angebundene Unterkunftspreise.
- Die bestehende IONOS-Infrastruktur gemeinsam nutzen, sofern die Trennung gewahrt bleibt. Dienste möglichst unabhängig aktualisieren, prüfen, sichern und wiederherstellen. Unnötige Kopien von Daten, zusätzliche Server und kostenpflichtige Dienste vermeiden.
