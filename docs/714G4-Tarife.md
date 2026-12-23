# 7.14-G.4 · Kurabgabe und Gästetexte

Stand 23. Dezember 2026. Nur Entwicklung und lokale Prüfungen. Die Vertragsfreigabe und der echte Abschluss bleiben gesperrt.

## Kurabgabe 2027

Für den **1. Januar bis einschließlich 31. Dezember 2027** werden auftragsgemäß die bisherigen Büsumer Sätze fortgeschrieben. Die [Büsumer Gästekarten-Seite](https://www.buesum.de/urlaub-planen/buesumer-gaestekarte) verweist auf die [Lesefassung der Gemeindesatzung vom 6. November 2025](https://www.buesum.de/fileadmin/Mediendatenbank/PDF/Dokumente/251114-Kurabgabesatzung-2026-webKA01.pdf), gültig ab 1. Januar 2026. Maßgeblich sind insbesondere §§ 3 bis 5. Für 2027 konnte ich keine konkret abweichenden Tage oder Beträge belegen. Die Lesefassung ist unverbindlich. Eine gesonderte amtliche Fassung für 2027 konnte ich nicht bestätigen. Der [Sitzungseintrag des Amtes](https://www.amt-buesum-wesselburen.de/allris/to020_r.asp?TOLFDNR=20922) war nicht abrufbar.

| Zeitraum, beide Grenzen eingeschlossen | Regulär | Ermäßigt |
| --- | ---: | ---: |
| 1.–7. Januar, 1. April–31. Oktober, 25.–31. Dezember | 4,00 € | 2,80 € |
| 8. Januar–31. März, 1. November–24. Dezember | 2,80 € | 2,00 € |
| Obergrenze je Person und Kalenderjahr | 112,00 € | 78,40 € |

Jeder Anwesenheitstag zählt einschließlich Anreise und Abreise. Am Jahreswechsel beginnt die Obergrenze neu. Für Topas ergeben sich vom 8. bis 15. März 2027 bei zwei regulär abgabepflichtigen Personen acht Tage und 44,80 €.

- Unter 16 Jahren gilt die Befreiung bei Altersnachweis. Ein 16. Geburtstag bis einschließlich Abreisetag ist vor Abschluss persönlich zu klären. Der Rechner kennt die Reisegruppe nach Alter bei Anreise und berechnet keinen Wechsel der Altersklasse während des Aufenthalts.
- Ab GdB 80 gilt der ermäßigte Tarif. Ab GdB 50 mit Schäden an den Gliedmaßen und G/aG gilt er, sofern kein anderer Träger die gesamte Kurabgabe übernimmt. Begleitpersonen erhalten die Ermäßigung bei nachgewiesener ständiger Begleitung (Merkzeichen B der berechtigten Person).
- Bei BL/H und vollständiger eigener Kostentragung für Aufenthalt und Kur sind die berechtigte Person und je eine Begleitperson befreit. Pro Person gilt die günstigste zutreffende Stufe. Die Voraussetzungen sind nachzuweisen. Medizinische Gründe oder Nachweise werden im öffentlichen Buchungsangebot nicht übermittelt. Nur die Tarifstufe geht je abgabepflichtiger bzw. befreiter erwachsener Person an den Buchungsdienst.
- Schon entrichtete Abgaben, Jahreskarten, Gegenseitigkeit mit anderen Kurorten und weitere Sonderfälle nach der Satzung müssen persönlich geklärt werden. Der Rechner hat keinen Zugriff auf frühere Aufenthalte oder kommunale Nachweise.

## Betrieb und Tarifpflege

Der Standard für `AQUAMARIN_TARIFF_THROUGH` ist **2027-12-31**, der letzte zulässige Abreisetag. Vor Freigabe auf dem VPS einen eventuell noch ausdrücklich gesetzten 2026-Wert auf `AQUAMARIN_TARIFF_THROUGH=2027-12-31` anpassen. Eine engere Grenze bleibt wirksam. Ungültige, leere oder über den hinterlegten Zeitraum hinausgehende Werte verhindern den Start der aktiven Gaststrecke. Der VPS wurde nicht geändert. Die reine Vorschau kann spätere Rechenbeispiele zeigen.

Neue Regeln in `src/data/visitor-tax.mjs` mit eigener ID und einschließlich geltendem `validFrom` ergänzen. Den Vorgänger bei Bedarf mit demselben, dort ausgeschlossenen `validUntil` beenden. Preise in Cent, Hauptsaison als Monat/Tag-Zahlenpaare mit eingeschlossenen Grenzen. Jahreswechsel in zwei Abschnitte teilen. Die Nebensaison ergibt sich aus den übrigen Tagen. Bei neuer Freigabe auch `taxThrough` und `taxNotice` abgleichen. Eine Lücke oder widersprüchliche Jahresgrenzen innerhalb eines Aufenthalts führen zu keiner Teilsumme. Bei einer Abweichung vor Einpflege die letzte zulässige Abreise vor den ersten betroffenen Tag setzen.

Neue Gastangebote speichern die Tarif-IDs in der Preisaufstellung. Die erneute Berechnung vor dem Abschluss erkennt Preis- und Versionswechsel. Bestätigte Buchungen werden aus ihren vorhandenen Preisaufstellungen gelesen. Es gibt keine nachträgliche Neuberechnung und keine Änderung bestehender Buchungen.

## Vertrag und Datenschutz

Die AGB-Datei blieb unverändert. Der Entwurfsstand vom 4. Dezember 2026 entspricht `vorschau-2026-12-04`. Er bleibt sichtbar und blockiert die echte Direktbuchung. Die Kurzfassung nennt die Fristen aus Abschnitt 5, die Bemessung mit 90 % des vereinbarten Unterkunftspreises, die Ausnahmen, Anrechnung, Rückerstattung, Nachweis eines niedrigeren oder ausgebliebenen Schadens und die gesetzlichen Rechte.

**Betreiberentscheidung**
Soll für die 90 % der Übernachtungspreis nach Aktionsrabatt zuzüglich des gegebenenfalls anfallenden Kurzreisezuschlags gelten? Empfehlung ja, da der einmalige Zuschlag bei weniger als fünf Nächten obligatorisch ist. Keine Auslegung in den Vertrag übernommen und keine automatische Stornorechnung eingerichtet.

Die Kurzinfo zum Datenschutz erläutert die Telefonnummer beim eigenen Abschluss, notwendige Daten für Smoobu und Gästekarten, die freiwillige digitale Zusendung und den Widerruf. Die Langfassung beschreibt in Abschnitten 4 und 6 bis 14 Sitzungen, Empfänger, Buchungsdaten und Gästekarten. Abschnitt 15 gilt nur bei angebotenem Alarm. Die bisherigen Erläuterungen zu Teststatistik und Testpostfach stehen ausschließlich in der Vorschau. Die Reiseführerkarte verwendet lokale Dateien. Die Abnahme von tatsächlichen Anbietern, Rechtsgrundlage und Nachweisablauf für mögliche Gesundheitsangaben, Speicher- und Löschfristen im Betrieb bleibt vor Freigabe erforderlich. Eine technische Durchsicht ersetzt keine rechtliche Freigabe.

Alle lokalen Rechtsziele und Inhaltsverzeichnisanker sind im Build geprüft. Die neun externen Verweise zu IONOS, Apple, Smoobu, sevdesk, Büsum, Google (zwei), WhatsApp und HanseMerkur-Datenschutz waren öffentlich abrufbar. Die beiden Facebook-Ziele führten zum Login. Die [ULD-Kontaktdaten](https://www.datenschutzzentrum.de/artikel/1532-unknown.html) ließen sich beim Anbieter abgleichen, die Startseite selbst und der individuelle HanseMerkur-Partnerlink ließen sich im Abruf nicht bestätigen. Diese Ziele vor Veröffentlichung im Auslieferungsnetz kontrollieren, keine Buchung oder Anmeldung auslösen.

## Lokale Nachweise

- `npm run build` einschließlich 44 Kurabgabenfällen. Saisonwechsel, Jahresgrenzen, Ermäßigungen, Befreiungen, neue Tarifversionen und explizite Lücken sind abgedeckt.
- `node --test scripts/booking/g4-tariff.test.mjs` prüft Konfigurationsgrenzen und die unverwechselbaren Tarif-IDs in einer neuen Preisaufstellung.
- `npm run build:production:check` und `node scripts/booking/check-guest.mjs` prüfen die Rechtsdialoge und Links, die Trennung von Vorschau und Gastansicht sowie die Ausgaben ohne, mit zwei und mit sieben Gastwohnungen. Die Prüfseiten unter `qa/` bleiben in der Vorschau. Alle Betreibervorgänge und Versandwege sind lokal simuliert.
- In Chromium mit 390 × 844 und 1440 × 960 Pixeln liefen je sieben simulierte Abschlüsse mit Musterbestätigung und PDF. Anschließend wurden in einer isolierten Sitzung die späteren Gästetexte einschließlich beider Rechtsdialoge und der Beschriftung „Zahlungspflichtig buchen“ geprüft. Für diese Ansichtsprüfung waren Buchungsanfragen ausdrücklich blockiert. Es gab keinen externen Versand und keinen Anbieterzugriff.
