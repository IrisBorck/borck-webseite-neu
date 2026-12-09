# Interaktive Apartmentkalender · Entwicklungsabnahme 7.13-C

Die folgenden Aufnahmen zeigen Saphir in der isolierten Chromium-Prüfung mit synthetischen Preisen, Verfügbarkeiten und Prüfzeit. Desktop und Tablet zeigen das Apartment mit Foto, die Smartphone-Aufnahmen einen Ausschnitt mit dem Kalender.

| Desktop | Tablet | Smartphone | Kleines Smartphone |
|---|---|---|---|
| [1440 px](kalender-1440.jpg) | [768 px](kalender-768.jpg) | [390 px](kalender-390.jpg) | [320 px](kalender-320.jpg) |

Alle sieben Kalender wurden einzeln auf Belegung und Preisfreigabe sowie gemeinsam auf der Startseite geprüft. Der Browsertest deckt An- und Abreise über den Jahreswechsel, die Ablehnung einer belegten Nacht, die erlaubte Abreise am ersten belegten Tag, Mindestaufenthalt (ergänzender Regeltest), Reisegruppenwechsel, Zuschlag und reguläre Kurabgabe ab. Pro Breite waren beim ersten Seitenaufruf null Kalenderabrufe, beim Durchscrollen sieben und für den Folgemonat eine weitere Monatsabfrage erforderlich. Zurückblättern innerhalb der Gültigkeit nutzte die bereits geladenen Daten.

Weitere Prüfungen: Apartment- und Kalendertests einschließlich unbekannter, vertauschter und veralteter Daten, 37 Buchungstests, sechs Kontaktprüfungen, 40 Kurabgabenfälle, SEO und Produktions-Prüfbuild. Die isolierten Kalender- und Chromium-Prüfungen laufen im Vorschau-Build mit. Die Beträge in den Screenshots dienen ausschließlich der Funktionsprüfung.

[Live-Leseprüfung und Zuordnung der sieben Apartments](../TAGESPREISKALENDER.md). Offen sind der Smoobu-Nachweis der sechs weiteren Tagespreisgrundlagen sowie die persönliche Prüfung mit Safari, iPhone und VoiceOver. Der Entwicklungszweig wurde weder auf Pages noch auf dem VPS bereitgestellt.

Die Monatsprüfung am 09.12.2026 bestätigte für Saphir im März 2027 insgesamt 31 Tage mit zwei Referenzpersonen und EUR. Der dokumentierte Vergleich über einen Tarifwechsel bildet die Grundlage der Freigabe. Für die sechs weiteren Apartments lieferte die Monatsabfrage keine bestätigte Tagespreisbasis. Die neue Software kann die Belegung für diese Wohnungen gesondert darstellen. Die Preisfelder bleiben bis zur jeweiligen Bestätigung leer.
