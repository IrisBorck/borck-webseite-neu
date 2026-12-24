# 7.14-G.4 · Nachweise und Grenzen

23. Dezember 2026 · Entwicklung auf Grundlage von `b02ac76`. Die Sicherung `sicherung/2026-12-23-vor-714g4-b02ac76` hält den vollständigen Git-Stand fest. Sie enthält keine Betriebsdaten. Die Freigaben für alle sieben Wohnungen und den eigenen Versand bleiben aus.

## Lokal nachgewiesen

| Umfang | Ergebnis |
|---|---|
| Buchungsfunktionen | 106 bestandene Tests im Gesamtlauf. Nach den letzten Änderungen 19 gezielte Prüfungen einschließlich eines zusätzlichen Falls für sofortige Gesamtzahlung und fehlenden optionalen BIC. Die Zahlen überschneiden sich. |
| [Bankverbindung](714G4-Bank.md) | Eigene Rolle, erneute Anmeldung, Kontrollschritt, gleichzeitige Eingaben, Zugriff auf geschützte Fassungen und Sperre bei ungültigen Daten mit künstlichen Angaben geprüft. Die Gastdatenbank benötigt Schema 008. Pilot und Simulation behalten ihre bisherigen Migrationen. |
| [Tarife und Rechtstexte](714G4-Tarife.md) | 44 Kurabgabenfälle im Build sowie Prüfung der Tarifgrenze im Gastdienst. Fortschreibung bis 31.12.2027, keine Änderung an Bestandsbuchungen. Die Vertragsversion bleibt im Entwurf. Die Zuordnung des Kurzreisezuschlags ist offen. |
| Gastabschluss | Chromium und WebKit, je 390 und 1440 Pixel, je sieben simulierte Abschlüsse mit je einer Bestätigung samt PDF. Doppelklick, Antwortverlust, Datumswechsel und Rückwege mit künstlichen Anbieterdaten geprüft. Die spätere Gastansicht wurde ohne schreibende Anfrage geprüft. Kalender und Preise benötigen keine Statistik. |
| [Reiseführer](714G4-Reisefuehrer.md) | Gästefassung, Filter, Listen- und Kartenwechsel, vergangene Termine, Bedienung ohne JavaScript sowie Rückwege zu allen sieben Wohnungen geprüft. Bei Topas blieben trotz anderer Terminsuche die Reise vom 8. bis 15. März 2027, Belegung, Preis, Vergleich und Kalendermonat erhalten. |
| Lokaler Auslieferungstest | `npm run build`, `npm run build:production:check` und `node scripts/booking/check-guest.mjs` bestanden. Bestehende Wege, gestaffelte Freigabe und alle sieben Ziele im Modell. Rechtsziele, 14 Varianten der alten Adressen mit 301, Sitemap, Canonicals, strukturierte Daten und Indexierungsvorgaben geprüft. Nur die Auslieferung auf der späteren Domain kann die tatsächlichen Weiterleitungen und den Zugriff durch Suchdienste belegen. |
| Sicherungsprobe | `scripts/booking/g4-restore.test.mjs` hat einen verschlüsselten künstlichen Datenbestand in eine zweite isolierte Testdatenbank zurückgespielt und Manipulation abgewiesen. Drei Vorgänge, 21 gehaltene Nächte, Klärungsfälle, Versandstände und Kontofassungen wurden verglichen. Kein Anbieter und kein Versand angeschlossen. |

Die private Gesamtvorschau enthält ausschließlich Muster. Das Öffnen und der Download der Muster-PDF wurden getrennt in beiden Browsern geprüft. Die beiden Browser-Engines ersetzen die abschließende Geräteprobe in Safari nicht.

## Gemeinsame Betriebsprüfung mit D.1, F und F.1

Alle sechs [Betriebsnachweise](714F-Betriebspruefung.md) bleiben bis zur gesondert zugelassenen Betriebsprüfung offen. Der Saphir-Einzelversuch vom 15. Dezember bleibt für den damals geprüften Umfang anerkannt. Er belegt die Anlage, die damalige Smoobu-Bestätigung, die Stornierung und die erneute Freigabe in Smoobu und auf der Website. Es gab keinen verwertbaren API-Nachweis des persönlichen Links.

| Nr. | Vorarbeit und noch erforderlicher Nachweis |
|---|---|
| 01 | Quellstand gesichert und Wiederherstellung simuliert. Vor dem ersten Eingriff die Sicherung unten ausführen. UTC-Abweichung, Schlüsseltrennung und tatsächliche Signaturzeit prüfen. |
| 02 | Rollen und gemeinsames Anfragebudget lokal geprüft. Der Lasttest nutzte die lokale TCP-Schnittstelle. Zwei getrennte Unix-Sockets, Gruppen, abgewiesene Fremdzugriffe, HTTPS-Proxy und ausschließlich private Bankverwaltung am Ziel nachweisen. |
| 03 | 401, 403, 429, erschöpftes Kontingent, längste Wartefrist und Ausfall lokal simuliert. Beide Zugänge in der Zielinstallation mit künstlichen Antworten prüfen. Kein direkter Ersatzabruf. |
| 04 | Abbruch, konkurrierende Nachprüfung, manuelle Nummer, Mehrfachtreffer und spätere Einzeltreffer in der Testdatenbank geprüft. Nach realem Dienstneustart mindestens 60 Sekunden und jede längere Restpause einhalten. Bei unklarer Restpause Abrufe gesperrt lassen. Keine zweite Anlage, Nachtfreigabe, Ersatzweiterleitung oder automatische Wiederholung eines unklaren Versands. |
| 05 | Die Suche mit `from` und `to` einschließlich exakter Reisetage, Seiten und Stornos wurde simuliert. Am Gastgeberkonto mit einem zulässigen Bestandsfall nur lesend mit dem D.1-Sammelabruf vergleichen. |
| 06 | Vorhandene Bestandsfälle je Wohnung auf Pflichtfelder einschließlich Telefon, Notiz, tatsächlichen Website-Kanal, Preisbestandteile, Anzahlung, Zahlungsstatus und Kalender abgleichen. Je Portal Sperre und Freigabe zeitlich zuordnen. Eine interne Synchronisierungsmail genügt dafür nicht. Fehlende Nachweise bei Booking.com, Airbnb, HomeToGo oder FeWo-direkt getrennt offenhalten. |

## Sichere Reihenfolge nach späterer Freigabe

**Ergänzung vom 24. Dezember 2026.** Der Einmalversand C2 einschließlich Eingang und Öffnen der PDF ist abgeschlossen. Keine Wiederholung. Für den getrennten Check-in gilt der [Nachweis je Wohnung](714G-Gastpost.md). Die Veröffentlichung mit Verweis auf alte Formulare in Schritt 4 war eine mögliche Zwischenstufe. Nur bei einem solchen Übergang sind die Preisunterschiede dieser Formulare relevant. Ihre Anpassung ist keine Voraussetzung für die eigene Direktbuchung. Dort müssen Angebot, geprüfter Abschluss, zurückgelesene Reservierung und Bestätigung übereinstimmen. Die bisherige Website bleibt bis zum abgestimmten Wechsel erhalten.

1. Programm, Konfiguration und konsistenten Datenbankstand einschließlich Ereignissen, Einmalprotokoll und Kontofassungen sichern. Wiederherstellungsschlüssel getrennt verwahren. Vor dem ersten Eingriff verschlüsselt an ein genehmigtes Ziel außerhalb des VPS übertragen, Prüfsummen abgleichen und in eine isolierte Datenbank ohne Netz zu Anbietern oder Versand zurückspielen. Bei Abweichungen abbrechen.
2. Sperren, Buchungs- und Versandzustände zum Sicherungszeitpunkt abgleichen. Auch den Wiederanlauf mit neueren Vorgängen planen. Im Rückfall zuerst neue Abschlüsse und Versand stoppen, offene Bestätigungen und Sperren erhalten. Programm und Konfiguration nur bei kompatiblem Schema zurücknehmen. Eine alte Datenbank niemals über den laufenden Bestand schreiben.
3. [Betriebsplan](714G-Betriebspruefung.md) und [Versandplan je Wohnung](714G-Gastpost.md) gemeinsam abnehmen. Nur nach Freigabe eine kontrollierte Testmail mit PDF. Persönlichen Link ausschließlich in geschützter Sitzung am selben Datensatz mit der deutschen Vorlage vergleichen. Alternativ eine isolierte Check-in-Nachricht ohne zweite Bestätigung vorsehen. Keine Gastlinks in Prüfprotokollen.
4. Vor der Veröffentlichung alle alten Ziele und deren schleifenfreien Rückweg sichern. Nach Freigabe zunächst nur die Website mit bisherigen Buchungswegen bereitstellen. Auf der Domain alle 14 Varianten, Rechtsziele, Suchdienstzugriff, Kalender und Preise ohne Statistik sowie Safari auf iMac und iPhone kontrollieren. Danach je Wohnung den Altweg anhalten und offene Fälle abgleichen. Erst nach Versandnachweis und Auflösung gemeinsamer Vorlagen entfernt Iris selbst „Webseite“. Eigener Abschluss zuerst für Saphir und Rubin, später für die übrigen fünf. Jede Stufe bleibt zustimmungspflichtig.
5. Beim Rückweg zuerst den neuen Abschluss und den Versand sperren. Nach Abgleich offener Vorgänge stellt Iris die bisherige Vorlage wieder her. Erst dann den bisherigen Abschluss für neue Vorgänge freigeben. Keine rückwirkende Auslösung und kein automatisches Umleiten ungeklärter Fälle.
