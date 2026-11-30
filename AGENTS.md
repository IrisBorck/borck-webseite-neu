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
## Standardmodus für Work / Agenten

- Standardmäßig ausschließlich lesend arbeiten und zuerst den aktuellen Stand prüfen und berichten.
- Ohne ausdrückliche Freigabe von Iris keine Dateien verändern.
- Ohne ausdrückliche Freigabe keine Commits oder Pushes erstellen.
- Ohne ausdrückliche Freigabe keine Pull Requests verändern, mergen oder schließen.
- Ohne ausdrückliche Freigabe keine GitHub Actions, Repository-Einstellungen, Variablen, Secrets oder Deployments verändern.
- Ohne ausdrückliche Freigabe nichts veröffentlichen oder auf eine Test- oder Produktivwebsite deployen.
- Ohne ausdrückliche Freigabe keine Änderungen am VPS, an DNS, IONOS, Smoobu oder anderen externen Systemen vornehmen.
- Keine Anmeldung mit Iris' persönlichem GitHub-Konto im Cloud-Browser anfordern oder verwenden, solange dies nicht ausdrücklich freigegeben wurde.
- Ein Prüfauftrag, Statusabgleich oder technischer Bericht ist keine Änderungsfreigabe.
- Änderungen dürfen erst nach einer klaren, auf den konkreten nächsten Schritt bezogenen Freigabe von Iris umgesetzt werden.

## Verbindlicher Architekturstandard

- Buchungsmaschine mit Smoobu-Anbindung, Kontaktformular, Reiseführer mit zukünftiger Ortsdatenbank, Gutscheinsystem und Zahlungsabwicklung unabhängig voneinander entwickeln und als getrennte Funktionsbereiche betreiben. Verbindungen erfolgen ausschließlich über definierte Schnittstellen.
- Dienste erhalten nach Bedarf eigene Systemidentitäten, Konfigurationen, Zugangsdaten und API-Endpunkte. Berechtigungen auf den jeweiligen Aufgabenbereich beschränken. Das Kontaktformular arbeitet vollständig unabhängig von Smoobu und der Buchungsdatenbank.
- Datenbankgestützte Module verwenden getrennte PostgreSQL-Datenbanken oder isolierte Datenbereiche mit eigenen Datenbankbenutzern und minimalen Rechten. Zusätzliche Dienste und Datenbanken erst bei tatsächlichem Bedarf und Freigabe anlegen.
- Öffentliche Stammdaten wie Adresse, Kontakte, Ausstattung und Entfernungen zentral pflegen. Smoobu bleibt maßgeblich für Buchungen, Belegung und angebundene Unterkunftspreise.
- Die bestehende IONOS-Infrastruktur gemeinsam nutzen, sofern die Trennung gewahrt bleibt. Dienste möglichst unabhängig aktualisieren, prüfen, sichern und wiederherstellen. Unnötige Kopien von Daten, zusätzliche Server und kostenpflichtige Dienste vermeiden.
