# Vorschau prüfen und veröffentlichen

Stand: Änderungspaket 2, 27.11.2026. Beide Workflows verwenden die stabilen Releases der offiziellen GitHub-Actions, gebunden an den vollständigen Commit des jeweiligen Releases. Der Kommentar am Verweis nennt die Version für die nächste Wartung.

| Action | Bisher | Jetzt | Verwendung |
|---|---|---|---|
| [checkout](https://github.com/actions/checkout/releases/tag/v7.0.1) | v4 | v7.0.1 | Checkout in beiden Builds |
| [setup-node](https://github.com/actions/setup-node/releases/tag/v7.1.0) | v4 | v7.1.0 | Installation von Node 22 und npm-Cache |
| [configure-pages](https://github.com/actions/configure-pages/releases/tag/v6.0.0) | v5 | v6.0.0 | Pages-Konfiguration lesen |
| [upload-pages-artifact](https://github.com/actions/upload-pages-artifact/releases/tag/v5.0.0) | v3 | v5.0.0 | Pages-Artefakt erzeugen |
| [upload-artifact](https://github.com/actions/upload-artifact/releases/tag/v7.0.2) | v4 | v7.0.2 | Prüfworkflow: Artefakt für 14 Tage |
| [deploy-pages](https://github.com/actions/deploy-pages/releases/tag/v5.0.1) | v4 | v5.0.1 | Pages-Artefakt veröffentlichen |

Die JavaScript-Actions deklarieren in ihren jeweiligen action.yml-Dateien Node 24. Der Pages-Upload ist eine [Composite-Action](https://github.com/actions/upload-pages-artifact/blob/v5.0.0/action.yml): intern ruft sie upload-artifact v7.0.0 (Commit bbbca2ddaa5d8feaa63e36b76fdaad77386f024f, ebenfalls Node 24) auf. Diese feste Abhängigkeit gehört zu GitHubs Release; kein eigener Nachbau des Pages-Uploads. Die gehosteten ubuntu-latest-Runner sind für Node-24-Actions vorgesehen (Mindestversion des Runners 2.327.1 für setup-node). Der Website-Build bleibt bei Node 22; keine Änderung an der VPS-Laufzeit. Keine Variable erzwingt eine Ersatzlaufzeit oder unterdrückt Warnungen.

Neben Apartmenttests und Build laufen die vorhandenen Buchungstests und der isolierte Kontakt-SMTP-Test. Optional beim Build: PUBLIC_CONTACT_URL (öffentliche HTTPS-Formularschnittstelle), PUBLIC_MAPS_EMBED_KEY (öffentlich sichtbarer, auf Embed API und zugelassene Referrer beschränkter Browser-Schlüssel). Keine SMTP-Zugangsdaten in GitHub einrichten. Ohne diese Variablen bleiben die jeweiligen Ausweichmöglichkeiten sichtbar.

Die Vorschauprüfung baut bei Pull Requests, Push auf main oder manuell; der Veröffentlichungsworkflow weiterhin ausschließlich bei Push auf main oder manuell. Berechtigungen, Pages-Umgebung und Nebenläufigkeit bleiben unverändert. Erst nach Freigabe den Veröffentlichungsworkflow mit dem Entwicklungsbranch starten und prüfen: erwartete Commit-ID, erfolgreiche Test-/Build-/Deployment-Jobs, keine Node-20-Warnung in den Protokollen, korrekte veröffentlichte Vorschau. Ein lokaler Syntaxcheck ersetzt diesen Lauf nicht.

Lokal geprüft: actionlint 1.7.12 meldet für beide YAML-Dateien keine Befunde. Ein Strukturvergleich mit dem abgenommenen Commit bestätigt unveränderte Auslöser, Nebenläufigkeit, Runner, Job-Abhängigkeiten, Umgebungen und Berechtigungen. Die Laufzeit jeder direkten und indirekten Action wurde am jeweiligen veröffentlichten Manifest geprüft.
