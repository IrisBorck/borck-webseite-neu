# Startseite und Apartmentvergleich · 7.13-B

Stand 09.12.2026, separater Zweig `work/7.13-b-startseite-suche` ab Paket 7.12. Die Aufnahmen zeigen die lokal gebaute Vorschau in Chromium. Die Ergebnisbilder verwenden ausschließlich synthetische Antworten für zwei Erwachsene und ein Kind vom 08. bis 15.03.2027. Vier verfügbare, passende Apartments stehen vor den übrigen drei. Alle sieben bleiben erreichbar.

| Breite | Einstieg | Suchergebnis |
|---|---|---|
| 1440 px | [Startseite](startseite-1440.jpg) | [Apartmentvergleich](suchergebnisse-1440.jpg) |
| 390 px | [Startseite](startseite-390.jpg) | [Apartmentvergleich](suchergebnisse-390.jpg) |
| 320 px | [Startseite](startseite-320.jpg) | [Apartmentvergleich](suchergebnisse-320.jpg) |

Der Unterkunftspreis bezieht sich auf den gewählten Aufenthalt. Die Kachel weist die zusätzlich anfallende Kurabgabe aus. Ein anfallender Kurzreisezuschlag ist im Unterkunftspreis enthalten und wird ausgewiesen. Für Saphir lässt sich vor der Wahl der Abreise ein Tagespreis mit Datum und bestätigter Basis von zwei Personen prüfen. Bei den sechs weiteren Apartments ist die Bestätigung der Tagespreisbasis offen.

Lokal geprüft wurden Vorschau- und Produktionsbuild, die Apartment-, Buchungs- und Kontaktprüfungen, die bestehenden Browserprüfungen für Startseite und Navigation sowie die neue isolierte Chromium-Prüfung bei 1440, 768, 390 und 320 px. Die neue Prüfung kontrolliert Eingabefelder im Einstieg, horizontale Überläufe, Spaltenzahl, Sortierung, Tagespreisfreigabe und Reisegruppe bei Rückkehr aus einer Apartment-Kurzseite. Für einen erneuten Durchlauf im Projektordner:

```sh
PUBLIC_AVAILABILITY_URL=https://api.example.invalid/availability npm run build
node scripts/check-home-results-browser.mjs
```
