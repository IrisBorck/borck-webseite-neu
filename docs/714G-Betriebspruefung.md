# 7.14-G.4 · Gemeinsame Betriebsabnahme der Direktbuchung

[Prüfergebnisse G.4 und offene Nachweise](714G4-Abnahme.md) · [Einrichtung der Bankverwaltung und getrennte Rollen](714G4-Bank.md)

**Plan für die spätere Freigabe. Alle sieben Wohnungen bleiben gesperrt.**
Der Saphir-Einzelversuch bleibt anerkannt. Er belegt weder den öffentlichen
Gastzugang noch den eigenen Versand. Für diesen Plan sind keine weiteren
Echtbuchungen erforderlich. Betriebsänderungen, Zugriffe auf das Gastgeberkonto,
Versandnachweis und Veröffentlichung erfordern jeweils die dafür vorgesehene Freigabe.

## Ein gemeinsamer Termin für D.1, F, F.1 und G

Die sechs [Abnahmekriterien von F und F.1](714F-Betriebspruefung.md) und die
[gemeinsame Steuerung D.1](714D-Steuerung.md) einmal am endgültigen Stand belegen.
Vorhandene gültige Nachweise übernehmen. Belegzuordnung und verbleibende Übergänge siehe [G.4, Nummern 01–06](714G4-Abnahme.md). Maßgeblich ist das gemeinsame private Abnahmeprotokoll vom 24. Dezember.

| Nr. | Nachweis |
|---|---|
| 01 | Programm, Konfiguration und Daten getrennt sichern. Wiederherstellung wie unten proben. UTC-Uhr, Schutz der Schlüssel und Zeitstempel nach Platzvergabe prüfen. |
| 02 | Ein gemeinsamer Vermittler, getrennte lokale Lese- und Buchungszugänge, falsche Rollen abgewiesen. Gastdatenbank mit Schema 008 getrennt von Pilot und Simulation. Nur Gastpfade unter `/buchung/` öffentlich erreichbar, Verwaltung geschützt. HTTPS, Sitzungsschutz und Begrenzung je Besucher am vorgeschalteten Server prüfen. |
| 03 | Nur mit künstlichen Antworten 401, 403, 429, erschöpftes Kontingent und Vermittlerausfall prüfen. Beide Zugänge pausieren gemeinsam. Kein direkter Ersatzabruf. |
| 04 | Neustart mit Restpause, zwei markierte Treffer, verdeckte Notiz, Abbruch, parallele Nachprüfung und späterer Einzeltreffer in der Testdatenbank. Keine zweite Anlage, Zuordnung oder Nachtfreigabe. Ein einzelner unvollständiger Treffer bleibt ungeklärt. |
| 05 | B1 als zulässige Bestandsreferenz übernehmen. Nur bei geändertem Zugang erneut abgleichen. Liste mit `from`, `to`, beiden exakten Reisetagen, Stornos und vollständiger Seitenfolge prüfen. Sammelabruf mit Einzelabfragen vergleichen. |
| 06 | Bei der Bewertung von B1 bis B3 den tatsächlichen Website-Kanal, Kennung, Typ, Notiz, Apartment, Reisegruppe, Zeitraum, E-Mail, Vor- und Nachnamen, Telefon, Währung, Preispositionen, Summe, Anzahlung, offenen Zahlungsstatus und Belegung prüfen. Keine statusändernde Nachprüfung im Betrieb auslösen. |

## Interne Prüfreihenfolge je Wohnung

| Prüfung | Wohnung | Alter Pfad | Reguläre Plätze | Vorlage, Kanal, bisheriger Weg, Ersatzversand |
|---|---|---|---:|---|
| 1 | Saphir | `/saphir` | 4 | B1 und private Vorlagenzuordnung übernommen, Wechsel offen |
| 1 | Rubin | `/rubin` | 4 | B3 und private Vorlagenzuordnung übernommen, Wechsel offen |
| 2 | Opal | `/opal` | 4 | B3 und private Vorlagenzuordnung übernommen, Wechsel offen |
| 2 | Türkis | `/tuerkis` | 4 | B3 und private Vorlagenzuordnung übernommen, Wechsel offen |
| 2 | Topas | `/topas` | 5 | B3 und private Vorlagenzuordnung übernommen, Wechsel offen |
| 2 | Bernstein | `/bernstein` | 2 | B3 und private Vorlagenzuordnung übernommen, Wechsel offen |
| 2 | Smaragd | `/smaragd` | 2 | B3 und private Vorlagenzuordnung übernommen, Wechsel offen |

1. Pro Wohnung privat Vorlage „Buchungsbestätigung“, tatsächliches `channel.id` und alle Wege mit Auswahl „Webseite“ zuordnen. Der Sendewert 70 ersetzt diesen Nachweis nicht. Bei gemeinsam genutzten Vorlagen oder parallelem Altweg erst die Zustellung für **alle** betroffenen Wege absichern. Bei ungeklärter gemeinsamer Nutzung den Gesamtwechsel zurückstellen.
2. Pflichtfelder im Konto einschließlich Telefon abgleichen. Im Gastformular ist Telefon vorläufig erforderlich. Die amtliche Kurabgabe für alle angebotenen Tage einschließlich Abreise belegen und das letzte bestätigte Datum als `AQUAMARIN_TARIFF_THROUGH` begrenzen. Vertragsversion, Datenschutz und Zahlungsplan prüfen. Die 30-Tage-Regel bleibt bestehen. Bei der Grundlage der 90-prozentigen Stornopauschale bleibt die Zuordnung des Kurzreisezuschlags gesondert zu entscheiden.
3. C2 einschließlich PDF übernehmen. Den [separaten Check-in und Ersatzversand](714G-Gastpost.md) für alle sieben nachweisen. In der Probe ausschließlich künstliche Anbieter, isolierte Datenbank und simulierte Gastpost verwenden. Kein Start des regulären Dienstes.
4. Die beiden Gruppen sind interne Prüfschritte in D. Website durchgehend mit sieben eigenen Einstiegen. In E den Wechsel für alle gemeinsam proben. Erst in F nach Freigabe gemäß [sicherer Reihenfolge](714G4-Abnahme.md) alle sieben gemeinsam umstellen. Den Altweg einschließlich bereits geöffneter Formulare abgrenzen. Nur Iris ändert „Webseite“. „Direktbuchung“, Portale, Vermieterhinweise und AVS bleiben unverändert.

## Website, Portale und Safari

- Jeden alten Wohnungspfad mit und ohne www über genau eine 301 auf `https://www.nordsee-buesum-fewo.de/apartments/{kennung}/` prüfen. Ziel 200 mit passendem Canonical. Beide Altanker an `/ueber-mich` im Browser bis `/agb/` und `/datenschutz/` verfolgen. Vorschau bleibt noindex. Keine Rückleitung zu sich selbst.
- In der Werkstatt alle sieben Wege und ihre Statuswechsel mit Testdaten prüfen. Für Iris genügt auf iMac und iPhone Topas vom 8. bis 15. März 2027, andere Terminsuche im Reiseführer, Rückweg mit ursprünglichem Preis und separate Muster-PDF.
- Für jeden tatsächlich verkaufenden Weg Sperre, Randnächte und Wiederfreigabe anhand vorhandener Belege oder eines regulären Wechsels abgleichen. Mindestaufenthalt und Portalnachricht allein belegen keine Belegung. Fehlende historische Zeitstempel allein sind kein Hindernis. Ein parallel buchbares unverbundenes Angebot, falsche Zuordnung oder ungeklärte aktuelle Sperrwirkung erfordern Klärung vor dem Wechsel.

## Sicherung und Rückweg

Vor Umstellung eine konsistente, verschlüsselte Datenbanksicherung außerhalb des VPS mit getrennt verwahrtem Schlüssel, Prüfsumme, Aufbewahrung und Zuständigkeit vorbereiten. In einer isolierten Datenbank ohne Versand und Anbieterzugang wiederherstellen. Buchungsstände, Nachtbelegung, Ereignisse, Einmalprotokoll und Versandzustände mit dem Sicherungszeitpunkt abgleichen.

Bei Abweichung neue Abschlüsse und Versand für die betroffene Wohnung anhalten. Unklare Vorgänge und Nachrichten einzeln prüfen, Sperren beibehalten. Vorherigen Programmstand und Konfiguration nur mit kompatiblem Datenbestand zurücknehmen. Keine alte Kopie über neuere Buchungen spielen. Vor Wiederaufnahme des bisherigen Weges stellt Iris die vorherige Vorlagenauswahl nach Abgleich der offenen Nachrichten wieder her. Kein automatischer Neuversand und kein Wechsel in ein Ersatzformular nach einer Übermittlung.

Im Prüfprotokoll genügen Programmstand, Zeitpunkt, Wohnung, Prüfschritt und Ergebnis. Keine Gästedaten, persönlichen Links oder privaten Kennungen ins Repository übernehmen.
