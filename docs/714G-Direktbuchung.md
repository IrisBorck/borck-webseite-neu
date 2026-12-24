# 7.14-G · Direktbuchung für sieben Apartments

Stand 23. Dezember 2026. Entwicklung auf `work/7.14-g-direktbuchung`, gesicherter Ausgangsstand [1a3406e](https://github.com/IrisBorck/borck-webseite-neu/tree/sicherung/2026-12-23-vor-714g-1a3406e). **Keine Betriebsfreigabe.** Die Kalender, Preise und Reservierungen bleiben bei Smoobu. Der geschützte Einzelversuch und die Betriebsnachweise des künftigen Gastdienstes sind getrennt zu bewerten.

## Was ein Gast durchläuft

1. Die unveränderte Suche liefert die Reisedaten und Altersgruppen. Auf der Wohnungsseite kommen Wunschleistungen und Kurabgabe dazu. Beim Rückweg bleiben Reiseauswahl und Mengen in der aktuellen Browserhistorie erhalten. Kein Kontakt, Geburtsdatum, medizinischer Grund oder Zugangstoken darf in eine URL. Die Formularangaben bleiben bis zum Absenden im aktuellen Dokument. Bei einem vollständigen Neuladen können private Angaben und Sonderkategorien erneut erforderlich sein. Es gibt keinen gespeicherten Entwurf auf fremden Geräten.
2. Die [gemeinsamen Regeln](../src/data/booking-policy.mjs) begrenzen die reguläre Belegung. Kinder ab 3 zählen mit, Kleinkinder bis 2 werden zusätzlich erfasst. Ab 16 gilt die Kategorie Erwachsener. Das Alter bezieht sich auf die Anreise. Der Server vergleicht die Angaben beim Abschluss. Für die Kurabgabe erhält er je erwachsener Person ausschließlich die Tarifstufe. Vorherige Aufenthalte mit möglicher Jahresanrechnung und ungeklärte Sonderfälle persönlich klären.
3. Der Preis kommt aus dem aktuellen Angebot für genau diese Unterkunft und reguläre Personenzahl. Enthaltene Personenaufschläge werden übernommen. Unbekannte, doppelte, verschachtelte oder nicht auflösbare Positionen, einschließlich bereits eingebetteter lokaler Extras, verhindern den verbindlichen Abschluss. Der [Preisvergleich](../server/booking/price-readback.mjs) verwendet Centbeträge. Kurzreise unter fünf Nächten einmal 85 €, Hunde 46 € und zusätzlich 23 €, Bettwäsche 12 € je regulärem Platz, Handtücher 9 € bis acht Pakete. Babybett und Hochstuhl zu je 5 € führen zur persönlichen Anfrage. Die Kurabgabe steht gesondert im Gesamtpreis.
4. Überweisung gemäß [Zahlungsplan](../src/lib/payment-plan.mjs). Nach 16 Uhr Berliner Zeit am Vortag bleibt die persönliche Anfrage. Das Formular verlangt ein aktuelles Angebot und ausdrückliche Zustimmung. Ein geänderter Preis oder Zahlungsplan führt zu einer neuen Prüfung und Zustimmung. Die rechtlichen Zusammenfassungen verlinken auf die vollständigen Texte.
5. [Gastdienst](../server/booking/guest-http.mjs) mit eigener Sitzung und separater Datenbank. Ein neues Angebot ersetzt das vorige. Die Transaktion prüft den aktuellen Stand und sperrt die Nächte vor dem einzigen Anlageversuch. Auch ein zweiter Tab darf während einer ungeklärten Einreichung derselben Sitzung keine neue Anlage auslösen. Zwischen letzter Anbieterprüfung und Reservierung besteht keine systemübergreifende Transaktion. Eine parallele Portalbuchung bleibt ein Betriebsrisiko.
6. Auch bei sofort zurückgegebener Nummer folgen ein erneuter Abruf und der Abgleich der Identität, des Kanals, der Einzelpreise, der Gesamt- und Anzahlung, des offenen Zahlungsstatus und des Kalenders. Unklare Ausgänge behalten ihre Nächte. Im Gastbereich gibt es weder Storno, Nummernvorgabe noch Verwaltungszugriff. Die eigene [Bestätigung mit PDF](714G-Gastpost.md) wird erst nach eindeutiger Bestätigung eingeplant.

## Lokale Abnahme

**Zielprofil für D bis F, 24. Dezember.** Für jede Probe des Wechselstands `AQUAMARIN_GUEST_APARTMENTS=saphir,rubin,opal,tuerkis,topas,bernstein,smaragd` ausschließlich im lokalen Website-Build setzen. Im lokalen Test ausschließlich `PUBLIC_AVAILABILITY_URL=https://rates.example.invalid/availability` ohne Statistik verwenden. Die Testumgebung fängt die Anfragen ab. Die leere und die statische Zweierkonfiguration sind lediglich Gegenproben. Bei nur zwei im Build gesetzten Wohnungen führen fünf Tasten zu alten Formularen. Solche Builds dürfen nicht ausgeliefert werden.

Nach dem privaten Produktionsbuild `node scripts/check-guest-redirects.mjs dist-production dist` und `node scripts/booking/g2-browser.mjs dist-production` ausführen. Der Browserlauf begrenzt zuerst nur den künstlichen Dienst auf zwei Wohnungen und prüft die Ablehnung der übrigen fünf ohne Ersatzformular. Danach alle sieben mit eigener Buchung prüfen. Kein Zugriff auf produktive Schlüssel oder Aufträge. Siehe [Wechsel und Rücknahme](714G4-Abnahme.md).


`npm run build` und `npm run build:production:check` prüfen die Standardeinstellung mit den bisherigen Wegen. `npm run test:guest` prüft die neuen Funktionen mit Testdatenbanken, anschließend eine nicht indexierbare Vorschau, die gestaffelte Auswahl Saphir und Rubin sowie die lokale Produktionsfassung aller sieben Wohnungen. Der Browser kommuniziert nur mit der Testinstanz auf der lokalen Schleife. `node --test --test-concurrency=2 scripts/booking/*.test.mjs` schließt frühere Buchungstests ein. Die externe Prüfdokumentation und die private Gesamtvorschau gehören nicht ins öffentliche Repository.

| Wohnung | Reguläre Plätze | Preisprobe mit künstlichen Antworten |
|---|---:|---|
| Saphir | 4 | 7 Nächte mit Wäsche, Handtüchern und Abgabe ergeben 926,80 € |
| Rubin | 4 | 460 € mit zwei Hunden ergeben 529 € vor und 562,60 € mit Abgabe |
| Opal | 4 | Neue Reisedauer ersetzt den früheren Betrag und die Zustimmung |
| Türkis | 4 | 600 € mit zwei Hunden ergeben 669 € vor Abgabe |
| Topas | 5 | 450 € zuzüglich 75 € im Anbieterpreis ergeben 525 € für drei Personen vor Abgabe |
| Bernstein | 2 | 345 € mit zwei Hunden ergeben 414 € vor Abgabe. Hochstuhl nur auf Anfrage |
| Smaragd | 2 | 345 € mit zwei Hunden ergeben 414 € vor Abgabe. Nach Antwortverlust nur Nachprüfung |

Alle Beträge sind Rechenbeispiele. Keine Preis- oder Verfügbarkeitszusage. Maßgeblich sind beim Betrieb das tatsächliche Angebot und die vorab bestätigten Tarife.

## Voraussetzungen für den getrennten Betrieb

- Eine leere, eigene Datenbank `aquamarin_guest` mit Migrationen 001 bis 008 in Reihenfolge, getrennten Rechten und geprüfter externer Sicherung. Der bisherige Migrationsbefehl endet für Pilot und Simulation weiterhin bei 005. Kein automatischer Schemawechsel beim Gaststart. Vor dem Start Zugriffsrechte, Löschfristen, Datensparsamkeit für Mitreisende und die Ablage von Zahlungs- und Gästekartenangaben prüfen.
- Der Dienst ist ausschließlich für den freigegebenen Ursprung auf Loopback hinter HTTPS und einem begrenzenden Proxy vorbereitet. Host und Origin unverfälscht prüfen. Nur die expliziten Pfade unter `/buchung/` durchleiten. Kein Caching, keine Protokollierung von Nutzdaten, Cookies, Bestätigungsadressen oder personenbezogenen Formularfeldern. Getrennte Zugänge für Lesedienst, Gastabschluss und Verwaltung. Die gemeinsame D.1-Steuerung ist Pflicht. Eine Statistikdatenbank ist für Kalender und Preise entbehrlich.
- Der [Startschutz](../server/booking/guest-runtime.mjs) verlangt eine abgenommene Vertragsversion. Der aktuelle Stand enthält absichtlich eine Vorschauversion. Die für den Gastabschluss empfohlene Telefonnummer ist bis zum Abgleich der [Formularpflichten](https://docs.smoobu.com/#create-booking) je Wohnung erforderlich. Für Sonderfälle und angebotene Reisetage den Tarif anhand der [amtlichen Satzung](https://www.buesum.de/fileadmin/Mediendatenbank/PDF/Dokumente/251114-Kurabgabesatzung-2026-webKA01.pdf) und nachfolgender Änderungen bestätigen. Der Dienst lehnt Abreisen nach dem hinterlegten Prüfhorizont ab.
- Die Wohnungsliste `AQUAMARIN_GUEST_APARTMENTS` ist im statischen Build und im Dienst standardmäßig leer. Ein Eintrag im Build erteilt keine Schreibrechte. Nur bestätigte, privat hinterlegte Freigaben pro Wohnung berücksichtigen. Keine Zugangsdaten, Vorlagennummern oder persönlichen Links in den Build aufnehmen. Die [Betriebsabnahme](714G-Betriebspruefung.md) geht der ersten Aktivierung voraus.

## Nachprüfung auch bei geschlossenem Browser

Bei unklarer Übermittlung oder verzögerter Kalenderanzeige veranlasst der Dienst innerhalb der ersten fünf Minuten höchstens drei automatische Nachprüfungen im Abstand von mindestens 30 Sekunden. Diese lesen den Anbieter und aktualisieren ausschließlich den bestehenden Vorgang. Ein Gast kann den Stand zusätzlich über seine aktuelle Sitzung abfragen. Die Nachprüfung versendet keinen weiteren Anlageauftrag. Ein bestätigter Mehrfachtreffer bleibt gemäß F.1 gesperrt.

Eine kurze Datenbankoperation beansprucht die Nachprüfung pro Buchung für Gast, Hintergrund und Verwaltung gemeinsam. Während externer Anfragen bleibt keine Transaktion offen. Eine verwaiste Markierung in `aq_guest_checks` nach Prozessabbruch bedarf der Klärung. Vor Bereinigung die laufenden Prozesse und Buchungsereignisse abgleichen. Keine automatische Löschung, keine Freigabe von Nächten und kein neuer Anlageversuch.

Bei der Abnahme eine betriebliche Kontrolle für ungeklärte Vorgänge und ausstehende Bestätigungen vereinbaren. Nur zusammengefasste Zähler außerhalb des geschützten Arbeitsplatzes anzeigen. Frühere Zustände aus einer Sicherung dürfen keinen automatischen Neuversand auslösen.

```sql
SELECT state, count(*) FROM aq_bookings
 WHERE state IN ('uncertain','review','cancel_review')
    OR (state IN ('checking','submitting') AND updated_at < now() - interval '30 seconds')
 GROUP BY state;
SELECT count(*) FROM aq_guest_checks WHERE started_at < now() - interval '5 minutes';
SELECT state, count(*) FROM aq_guest_mail WHERE state <> 'accepted' GROUP BY state;
```
