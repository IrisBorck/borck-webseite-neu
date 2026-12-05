# Änderungspaket 2 · Abnahme am 28.11.2026

Lokale Arbeitsfassung auf `work/apartments-direkt`, Ausgangscommit `ef047e22c64065974d25502d1ea930a05fa61b32`. Kein Commit, Push, Merge oder Deployment; kein Zugriff auf den Smoobu-Buchungsdienst, keine Testbuchung, kein realer Mailversand. Die mitgebrachten lokalen Änderungen am Saphir-Pilotprotokoll und den beiden Saphir-Bilddateien gehören nicht zur Abnahme. Für eine spätere Freigabe explizit nur Paketdateien auswählen; Pages aus sauberem Git-Checkout bauen.

## Auf der Website

- Iris mit Mia und der vollständige persönliche Text stehen unmittelbar auf der Startseite. Drei verlinkte Meeresschutzprojekte folgen ohne fremde Skripte. Statt Host-, Reise- und Apartment-Pop-ups normale Links. Startseiten-Einstieg, Suche, Beschreibungen und Gästebewertungen bleiben erhalten.
- Jetzt sieben crawlbare Wohnungsdetailseiten: bei Saphir bleibt die bestehende Buchungsintegration. Die sechs kompakten neuen Seiten verwenden die freigegebenen Beschreibungen und führen zur jeweiligen bestehenden Detailseite mit Buchung. In der Suche bleibt der bisherige direkte Buchungsweg erhalten. Keine erfundenen Angebotspreise oder Verfügbarkeiten.
- Kontaktseite mit Iris’ lokal optimierter maritimer Postkarte, direkt erreichbaren Telefon-/WhatsApp-/Mail-Links und verlinkten Datenschutzhinweisen. Der eigenständige Kontaktserver verwendet Python-Standardbibliothek und authentifiziertes SMTP mit TLS (465). Die Oberfläche meldet Erfolg erst nach bestätigter Annahme; unklare Ergebnisse werden nicht automatisch erneut gesendet.
- Lage & Anfahrt: 18 geprüfte Ziele in einer Quelle, acht direkt auf der Startseite, Fuß- und Fahrstrecken getrennt. Volle Kartenwerk-Farbkarte mit sichtbarer Freigabenummer und kleiner verlustbehafteter WebP-Darstellung ohne Beschnitt. Der Link öffnet die unveränderte Originaldatei. Routenplaner und Video werden ausschließlich durch Besucher aktiviert; ohne Maps-Schlüssel gibt es einen externen Routenlink. Video-ID von der bisherigen Startseite übernommen, kein externes Vorschaubild. Eigenständige Reiseführer-Vorschau statt unfertiger Redaktion.
- Klare Seitentitel, individuelle Beschreibungen, Canonicals, Open Graph, Haus-/Wohnungskennungen, Breadcrumbs und strukturierte Angaben zu Kapazität, Größe und Ausstattung. Vorschau bleibt noindex; die separat erzeugte Produktionsprobe enthält eine Sitemap für die bestehende Domain. Keine aktive Weiterleitung oder neue öffentliche KI-Schnittstelle.

## Wartung und Einrichtung

[Kontaktformular und sichere Einrichtung](KONTAKTFORMULAR.md) · [Routenplaner, Freigaben und Bildherkunft](ROUTENPLANER.md) · [SEO, Alt-URLs und KI-Roadmap](SEO-ROADMAP.md) · [GitHub Actions und Releases](GITHUB-ACTIONS.md).

Wohnungstexte/Bilder: `home.ts`, Belegungsgrenzen und Smoobu-Zuordnung: `apartment-search.mjs`; Adresse/Kontakt/Anreise: `house.mjs`; Entfernungen: `distances.mjs`; WLAN: `amenities.ts`. Gemeinsame Extras- und Zahlungsregeln in `extras.mjs` und `booking-policy.mjs` werden für Website und Pilot verwendet. Kurabgabe weiter aus dem datierten Tarifkatalog von Paket 1; keine Änderung der Beträge oder des Buchungsabschlusses. Der zentrale HTML-Kopf erzeugt Metadaten aus denselben Angaben.

## Lokale Prüfergebnisse

| Prüfung | Ergebnis |
|---|---|
| Astro-Vorschaubuild, HTML, Links und Ziele | Bestanden; 13 Inhaltsseiten plus Fehlerseite, 7 unterschiedliche Wohnungen. |
| Separate Produktionsprobe | Canonicals, JSON-LD, OG-Bilder, nie indexierbare Hilfsseiten, robots und vollständige Sitemap geprüft. Nur lokal, kein produktiver Server. Bestehende Alt-Detailseiten sind ausdrücklich Übergangsziele. |
| Regression | 40 Kurabgabenfälle einschließlich 2027/Jahreswechsel, 20 Buchungstests; Apartment-/API-, Reisesuche-, Preis- und Saphir-DOM-Prüfungen bestanden; ausschließlich simulierte Anbieter. |
| Kontaktserver | 6 Tests bestanden: HTTP → lokaler TLS-SMTP-Testserver (Annahme/Ablehnung), Absender/Empfänger/Reply-To, Eingaben, Honeypot, CORS, Größen- und Ratenbegrenzung. |
| Chromium: Desktop 1440×960, Tablet 768×1024, Mobil 390×844 | Defaultbuild und zweiter Build mit lokal simuliertem Kontaktendpunkt und Karten-Schlüssel geprüft. Menü/Escape, Sprunglink, Datumswahl, 7 Wohnungspfade, Filter, mobile Buchungsleiste, Langzeitkontakt, Reisevorschau, Kartenoriginal; keine horizontalen Überläufe nach Laden. |
| Browserfehler und Datenschutz | Keine unerwarteten JS-/Konsolenfehler. Keine fremden Anfragen vor Medienfreigabe, auch nach Scrollen. Google- und Video-Anfragen nach Aktivierung im Test abgefangen. Kontaktvalidierung, Fehler mit erhaltenem Entwurf, HTTP 200 ohne Annahme und bestätigter Erfolg geprüft. |
| Externe Links | Drei Meeresschutz-Websites, Gemeindeinfo, sechs bisherige Wohnungsseiten und bestehende Über-mich-Seite lesend mit HTTP 200 geprüft. Messenger-, Bewertungs-, Karten-, Player- und Buchungslinks statisch geprüft, ohne echte Nachricht, Navigation oder Buchung auszulösen. |
| CI | Beide Workflows mit actionlint 1.7.12 ohne Befund. Alle verwendeten JavaScript-Actions einschließlich indirektem Artefakt-Upload jetzt Node 24. Build weiter Node 22. Keine Aussage über tatsächliche GitHub-Laufzeitwarnungen vor erstem freigegebenen Lauf. |

**Wichtiger Browserbefund:** Kleine Astro-Module waren zunächst inline und wurden von der Sicherheitsrichtlinie blockiert. Sie werden jetzt als eigene Dateien geladen. Die Richtlinie bleibt restriktiv; der abschließende Build prüft auf ausführbare Inline-Skripte. Keine SMTP-Konfiguration in statischen Assets; Prüfung auf gängige Schlüssel-/Tokenmuster ohne Treffer.

**Geschwindigkeit und Layout:** Vergleich mit dem Ausgangscommit auf derselben lokalen Chromium-Umgebung. Median dreier frischer Seitenaufrufe, ohne Netzwerklimit, ohne externe Dienste. Keine Feldmessung oder verbindliche Aussage zur Ladezeit auf Mobilfunk. Die Seite liefert etwas weniger initiale Daten; zwei zusätzliche lokale Anfragen sind der Preis für getrennte Skripte. Layoutverschiebungen blieben in dieser Stichprobe gleich. Desktop-LCP lag höher, Tablet/Mobil niedriger; zur Auswertung echter Nutzer-Ladezeiten ist die spätere freigegebene Testumgebung aussagekräftiger.

| Ansicht | Startdaten vorher → nachher, Bytes | Requests | LCP, ms | CLS |
|---|---:|---:|---:|---:|
| Desktop | 1.340.881 → 1.338.470 | 16 → 18 | 108 → 204 | 0,0085 → 0,0085 |
| Tablet | 1.270.239 → 1.267.828 | 18 → 20 | 148 → 104 | 0,0090 → 0,0090 |
| Mobil | 1.055.507 → 1.053.096 | 12 → 14 | 124 → 104 | 0,0432 → 0,0432 |

**Reproduzieren:** `npm run build`, `npm run build:production:check`, `npm run test:apartments`, `npm run test:booking`, `python3 -B -m unittest discover -s scripts/contact -p 'test_*.py'`. `node scripts/package2-browser.mjs dist review` erfasst die Standardvorschau; Modus `metrics` misst die Startseite. Die Funktionsprobe verwendet einen separaten Astro-Build, z. B. `PUBLIC_MAPS_EMBED_KEY=local-fixture PUBLIC_CONTACT_URL=https://contact.invalid/v1/contact npx --no-install astro build --outDir ../aq-fixture`, danach `node scripts/package2-browser.mjs ../aq-fixture fixture`. Fremdverkehr wird im Test abgefangen; Abbildungen der Standardvorschau anschließend im Modus `review` erzeugen.

## Für die Freigabe

1. Darstellung persönlich prüfen: [Desktop Kontakt](package2-review/desktop-kontakt.jpg), [Mobil Kontakt](package2-review/mobile-kontakt.jpg), [Mobil Formular](package2-review/mobile-formular.jpg), [Iris und Mia](package2-review/desktop-iris.jpg), [Regionalkarte](package2-review/desktop-region.jpg). Echte Geräte mit Safari sowie Live-YouTube-Wiedergabe sind nicht geprüft.
2. Die statische Testseite ist ohne Versand oder Maps-Schlüssel nutzbar. Für das eingebettete Routing beschränkten Maps-Embed-Schlüssel einrichten und auf freigegebenem Host prüfen. Für den Mailversand separate VPS-Freigabe; Iris hinterlegt das Postfachpasswort selbst nur dort. Eine echte Nachricht und deren Weiterleitung/Antwort erst danach prüfen.
3. Veröffentlichung auf Pages separat freigeben, dann Commit/Workflow/erreichbare Seiten prüfen. Vor späterem Domainwechsel u. a. die sechs Übergangs-Buchungslinks ablösen, URL-Migration und Datenschutzhinweise abnehmen. Google-Teilnahme, Übersetzungen, voll ausgearbeiteter Reiseführer, KI-Buchungen und Zahlungs-/Rechnungssysteme sind nicht Teil dieses Pakets.

## Dateiliste

Paketdateien relativ zum Projektstamm (ohne vorbestehende Fremdänderungen oder generierte Buildverzeichnisse):

- `.github/workflows/pages.yml`
- `.github/workflows/preview.yml`
- `.gitignore`
- `astro.config.mjs`
- `docs/AENDERUNGSPAKET-2.md`
- `docs/GITHUB-ACTIONS.md`
- `docs/KONTAKTFORMULAR.md`
- `docs/ROUTENPLANER.md`
- `docs/SEO-ROADMAP.md`
- `docs/package2-review/desktop-iris.jpg`
- `docs/package2-review/desktop-kontakt.jpg`
- `docs/package2-review/desktop-region.jpg`
- `docs/package2-review/desktop-start.jpg`
- `docs/package2-review/mobile-formular.jpg`
- `docs/package2-review/mobile-iris.jpg`
- `docs/package2-review/mobile-kontakt.jpg`
- `docs/package2-review/mobile-region.jpg`
- `docs/package2-review/mobile-start.jpg`
- `package.json`
- `public/images/kontakt-maritim-1200.webp`
- `public/images/kontakt-maritim-640.webp`
- `public/images/kuestenkarte-kartenwerk-02401342050427.jpg`
- `public/images/kuestenkarte-kartenwerk-960.webp`
- `scripts/check-home-search.mjs`
- `scripts/check-seo.mjs`
- `scripts/contact/test_contact.py`
- `scripts/package2-browser.mjs`
- `server/booking/domain.mjs`
- `server/contact/service.py`
- `src/components/ApartmentDialogs.astro`
- `src/components/ApartmentFooter.astro`
- `src/components/ApartmentHeader.astro`
- `src/components/ContactPrivacy.astro`
- `src/components/GuideTeaser.astro`
- `src/components/HostIntroduction.astro`
- `src/components/LocationArrival.astro`
- `src/components/PageMetadata.astro`
- `src/components/apartment/BookingInformation.astro`
- `src/components/apartment/SaphirExtras.astro`
- `src/data/booking-policy.mjs`
- `src/data/distances.mjs`
- `src/data/extras.mjs`
- `src/data/faqs.json`
- `src/data/faqs.mjs`
- `src/data/home.ts`
- `src/data/house.mjs`
- `src/data/site.mjs`
- `src/layouts/ApartmentLayout.astro`
- `src/layouts/Layout.astro`
- `src/lib/saphir-travel.mjs`
- `src/pages/[productionmap].xml.ts`
- `src/pages/apartments.astro`
- `src/pages/apartments/[id].astro`
- `src/pages/apartments/saphir.astro`
- `src/pages/datenschutz.astro`
- `src/pages/index.astro`
- `src/pages/kontakt.astro`
- `src/pages/langzeitaufenthalte.astro`
- `src/pages/reisefuehrer.astro`
- `src/pages/robots.txt.ts`
- `src/scripts/contact.ts`
- `src/scripts/directory-search.ts`
- `src/scripts/saphir-booking.ts`
