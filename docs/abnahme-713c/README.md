# Interaktive Apartmentkalender · Entwicklungsabnahme 7.13-C

Die folgenden Aufnahmen zeigen Saphir in der isolierten Chromium-Prüfung mit synthetischen Preisen, Verfügbarkeiten und Prüfzeit. Desktop und Tablet zeigen das Apartment mit Foto, die Smartphone-Aufnahmen einen Ausschnitt mit dem Kalender.

| Desktop | Tablet | Smartphone | Kleines Smartphone |
|---|---|---|---|
| [1440 px](kalender-1440.jpg) | [768 px](kalender-768.jpg) | [390 px](kalender-390.jpg) | [320 px](kalender-320.jpg) |

Alle sieben Kalender wurden einzeln auf Belegung und Preisfreigabe sowie gemeinsam auf der Startseite geprüft. Der Browsertest deckt An- und Abreise über den Jahreswechsel, die Ablehnung einer belegten Nacht, die erlaubte Abreise am ersten belegten Tag, Mindestaufenthalt (ergänzender Regeltest), Reisegruppenwechsel, Zuschlag und reguläre Kurabgabe ab. Pro Breite waren beim ersten Seitenaufruf null Kalenderabrufe, beim Durchscrollen sieben und für den Folgemonat eine weitere Monatsabfrage erforderlich. Zurückblättern innerhalb der Gültigkeit nutzte die bereits geladenen Daten.

Weitere Prüfungen: Apartment- und Kalendertests einschließlich unbekannter, vertauschter und veralteter Daten, 37 Buchungstests, sechs Kontaktprüfungen, 40 Kurabgabenfälle, SEO und Produktions-Prüfbuild. Die isolierten Kalender- und Chromium-Prüfungen laufen im Vorschau-Build mit. Die Beträge in den Screenshots dienen ausschließlich der Funktionsprüfung.

[Live-Leseprüfung und Zuordnung der sieben Apartments](../TAGESPREISKALENDER.md). Offen sind der Smoobu-Nachweis der sechs weiteren Tagespreisgrundlagen sowie die persönliche Prüfung mit Safari, iPhone und VoiceOver. Der Entwicklungszweig wurde weder auf Pages noch auf dem VPS bereitgestellt.

Die Monatsprüfung am 09.12.2026 bestätigte für Saphir im März 2027 insgesamt 31 Tage mit zwei Referenzpersonen und EUR. Der dokumentierte Vergleich über einen Tarifwechsel bildet die Grundlage der Freigabe.

## Offene Tagespreisgrundlagen am 09.12.2026

| Apartment | Smoobu-ID | Referenzpersonenzahl der Tagesrate | Währung der Tagesrate | Tagespreis im Kalender |
|---|---:|---|---|---|
| Rubin | 133683 | offen | offen | gesperrt |
| Opal | 133658 | offen | offen | gesperrt |
| Topas | 133657 | offen | offen | gesperrt |
| Bernstein | 133660 | offen | offen | gesperrt |
| Smaragd | 133659 | offen | offen | gesperrt |
| Türkis | 133656 | offen | offen | gesperrt |

Für jede dieser Wohnungen fehlt ein eigener Beleg aus Smoobu, für wie viele Personen und in welcher Währung die Tagesrate gilt. Die Monatsprüfung für März 2027 lieferte dafür keinen Nachweis. Die maximale Belegung, ein einzelnes Aufenthaltsangebot und die für Saphir bestätigte Basis reichen dafür jeweils nicht aus.

**Bis zum Nachweis** bleibt die Preisbasis je Apartment leer (`rateBase: null`). Der Kalender kann bestätigte Belegung und Mindestaufenthalte anzeigen. Die Tagespreisfelder bleiben leer. Ein separat ermittelter Aufenthaltspreis für konkrete Reisedaten und eine konkrete Reisegruppe kann weiterhin angezeigt werden.

**Für die Freigabe einer einzelnen Wohnung** die Referenzbelegung und Währung aus ihren Smoobu-Rateneinstellungen belegen. Anschließend für dokumentierte Reisedaten die Summe der Tagesraten mit dem Unterkunftsangebot für diese Belegung vergleichen. Eine weitere zulässige Belegung und möglichst einen Tarifwechsel gegenprüfen. Zuschläge und Rabatte getrennt zuordnen. Prüfdatum, Quelle und Ergebnis bei der betreffenden Wohnung ergänzen. Bis zum erfolgreichen Abgleich bleibt ihre Sperre bestehen.

## 7.13-C.1b · Tagesgrundpreise

Die Tagesgrundpreise kommen je Wohnung und Nacht aus Smoobu. Die Kalender nennen keine feste Personenzahl. Die beiden Hinweise zur individuellen Preisabfrage und zum Kurzreisezuschlag stehen auf Start- und Detailseite in der gemeinsamen Komponente. Für Aufenthalte gilt das konkrete Angebot für die Reisegruppe einschließlich der von Smoobu berücksichtigten Zuschläge und Rabatte.

Bei einem frischen Monatsabruf für eine freigegebene Wohnung prüft der Leser zusätzlich die Währung aus den Smoobu-Apartmentdetails. Die Daten bleiben fünf Minuten gültig. Parallel laufende identische Währungsabfragen werden geteilt. Bei fehlender oder abweichender Währung bleiben die Preisfelder leer. Die Belegung kann weiterhin angezeigt werden. Im Tagesdatensatz ausdrücklich mitgelieferte Währungsfelder müssen ebenfalls passen. Der neue Antwortvertrag kennzeichnet Grundpreise mit `priceBasis: "dailyBase"`.

Saphir hat einen dokumentierten EUR-Vergleich einschließlich Tarifwechsel. Vor dem unten protokollierten VPS-Abgleich waren Rubin, Opal, Topas, Bernstein, Smaragd und Türkis noch gesperrt. Der Nachweis betrifft die Bedeutung des Tagesbetrags und seine Währung. Eine feste Referenzbelegung ist kein Freigabekriterium mehr. Unterschiedliche Erwachsenen- und Kinderaufschläge sind vor öffentlicher Freigabe anhand eines passenden Aufenthaltsangebots zu klären.

Die isolierten Apartmentprüfungen decken sieben unterschiedliche Zuordnungen, geänderte Tagespreise nach Cacheablauf, Währungsabweichungen, Tarifwechsel, Mindestaufenthalte und die Verarbeitung neuer Aufenthaltsangebote mit geänderter eingeschlossener Belegung, Personenaufschlägen und Rabatt ab. Synthetische Beträge sind kein Freigabenachweis.

### Abschluss des VPS-Leseabgleichs am 10.12.2026

Prüfbeginn 01:35:37 UTC. Die sieben Tagesgrundpreise vom 08. bis 14.03.2027 wurden je Apartment unmittelbar aus Smoobu gelesen. Die Tagesdatensätze enthalten kein Währungsfeld. Alle sieben Apartmentdetails melden EUR. Die zugehörigen Angebote für den 08.–15.03.2027 weisen € und Preispositionen in EUR aus.

| Apartment | Tagesgrundpreis | 1 oder 2 Gäste | 3 Gäste | 4 Gäste | 5 Gäste |
|---|---:|---:|---:|---:|---:|
| Saphir | 120 € | 840 € | 945 € | 1.050 € | – |
| Rubin | 92 € | 644 € | 784 € | 924 € | – |
| Opal | 75 € | 525 € | 630 € | 735 € | – |
| Topas | 90 € | 630 € | 735 € | 840 € | 945 € |
| Bernstein | 69 € | 483 € | – | – | – |
| Smaragd | 69 € | 483 € | – | – | – |
| Türkis | 120 € | 840 € | 945 € | 1.050 € | – |

Alle 49 Tageswerte stimmen in der jeweiligen Wochensumme mit den beiden ersten Belegungsangeboten überein. Zusätzliche Gäste wirken sich im gelieferten basePrice aus. Langzeitrabatt und Reinigung waren jeweils null. Diese Woche enthält keinen Tarifwechsel. Die Beträge dokumentieren die Stichprobe und werden nicht als Tarife im Programm hinterlegt.

Damit sind die Tagesgrundpreise für die sieben geprüften Smoobu-IDs im Entwicklungszweig freigegeben. Bei unbekannter oder abweichender Währung werden die Beträge beim Abruf unterdrückt. Die Klärung von ggf. unterschiedlichen Kinder- und Erwachsenenaufschlägen bleibt vor der öffentlichen Freigabe offen.
