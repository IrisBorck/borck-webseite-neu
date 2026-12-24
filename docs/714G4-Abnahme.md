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

**Abgleich vom 24. Dezember 2026** · Für die sechs [Kriterien](714F-Betriebspruefung.md) gilt das gemeinsame private Abnahmeprotokoll. Die folgenden Verweise trennen übernommene Belege von offenen Übergängen. Der Saphir-Einzelversuch vom 15. Dezember einschließlich Rückabwicklung bleibt anerkannt. Keine neue Reservierung, keine Wiederholung der historischen Vergleiche.

| Nr. | Übernommen | Verbleibender Nachweis |
|---|---|---|
| 01 | A · externe verschlüsselte Kopie und isolierte Probe am damaligen Bestand. A4 · Zeit und Signatur nach Zuteilung. | Aktuelle vollständige Kopie mit Gast- und Bankstand, Schlüssel getrennt, Wiederherstellung und Abgleich vor dem Eingriff. |
| 02 | A2, A3, A7 und A9 · getrennte Konten, geschützte Verwaltung, beide Lesewege am gemeinsamen Vermittler. | Gastrolle einschließlich eingeschränkter Zahlungsleserechte, getrennter Buchungsanschluss, HTTPS- und Sitzungsgrenzen am Ziel. |
| 03 | A2 und A7 · 401, 403, 429, Kontingent null und Ausfall mit künstlichen Antworten. | Gemeinsames Limit und Pausen auch beim Anschluss des Gastdienstes nachweisen. Keine Ersatzabrufe. Fehlende Kontingentheader allein blockieren den Wechsel nicht. |
| 04 | A2 und A6 · Restpause, konkurrierende Nachprüfung, Mehrfachtreffer, Abbruch, Neustart und unklarer Versand mit Testdaten. | Bei Anschluss den Wiederanlauf prüfen. Mindestens 60 Sekunden und jede längere Restpause einhalten. Bei Unklarheit sperren. Keine weitere Anlage, Nachtfreigabe oder automatische Wiederholung eines unklaren Versands. |
| 05 | B1 · gemeinsame und einzelne Märzkalender aller sieben, Suche mit `from`, `to`, Reisetagen, vollständiger Seite und Storno. | Kein erneuter historischer Abruf. Änderungen am eingesetzten Zugang gezielt prüfen. |
| 06 | B1 · Saphir mit allen Preispositionen und Anzahlung. B2/B3 · sechs historische Website-Fälle, erste Rate dort leer. C1 · abweichende historische Linkkennung. C2 · einmaliger Eingang und PDF bestätigt. | Je aktivem Vertriebsweg aktuelle Kalenderwirkung sichern. Preis und erste Rate für jeden neuen Vorgang strikt zurücklesen. Getrennten Check-in und genau eine Bestätigung absichern. |

## Sichere Reihenfolge nach späterer Freigabe

**Entscheidungsvorlage vom 24. Dezember. D, E und F sind gesperrt.** Die bisherige Website bleibt bis zum abgestimmten Wechsel in Betrieb. Die Altformulare werden weder erweitert noch auf der neuen Website angeboten. Ihre Preise sind kein Abnahmekriterium.

1. Ausgangsstand und laufende Zugänge erhalten. Vor jedem geplanten Eingriff den dafür aktuellen Stand von Programm, Konfiguration und Datenbank konsistent außerhalb des VPS verschlüsselt sichern. Schlüssel getrennt aufbewahren. Prüfsummen vergleichen und isoliert ohne Anbieter oder Versand wiederherstellen.
2. Buchungen, Nächte, Ereignisse, Einmalprotokoll, Nachprüfungen, Zahlungszuordnungen, Kontofassungen und Versandstände zum Sicherungszeitpunkt abgleichen. Abweichung bedeutet Stopp. Den Umgang mit neueren Vorgängen und die Rücknahme der Auslieferung vorab proben.
3. **C2 ist abgeschlossen.** Eine Musterbestätigung kam genau einmal an, die PDF wurde geöffnet. Die Freigabe ist verbraucht. Keine weitere Mail. Für den [getrennten Check-in](714G-Gastpost.md) gilt ein eigener Nachweis. Die historische Abweichung aus C1 erfordert keinen neuen Link in der Bestätigung.
4. **Ein gemeinsamer Start für alle sieben Wohnungen.** Folgende Reihenfolge steht zur Entscheidung.

   - **D · Geschützte Prüfung.** [Lokales Zielprofil](714G-Direktbuchung.md) immer mit sieben eigenen Einstiegen bauen. Nur im isolierten Testdienst erst Saphir und Rubin zulassen. Die übrigen fünf bleiben am eigenen Abschluss gesperrt und erhalten die persönliche Anfrage. Danach Opal, Türkis, Topas, Bernstein und Smaragd prüfen. Keine öffentliche Teilfreigabe.
   - **E · Gemeinsame Wechselprobe.** Für alle sieben die [Betriebsbedingungen](714G-Betriebspruefung.md), Preisrückvergleich, aktuelle Kalender, Vertrags- und Tarifstand, Check-in und Ersatzversand nachweisen. Alte Direktlinks, offene Sitzungen und geplante Nachrichten zuordnen. Rückweg proben. In D und E kein Gastprozess an echten Aufträgen. Der Prozess übernimmt auch Nachprüfungen und Versand.
   - **F · Ein gemeinsamer Wechsel.** Erst nach gesonderter Entscheidung den geprüften neuen Stand hinter geschlossener Annahme bereithalten. Alte Abschlüsse inklusive externer Formularziele kontrolliert auslaufen lassen, laufende Vorgänge abgleichen. Iris entfernt erst nach Nachweis ausschließlich „Webseite“ in den betroffenen Bestätigungen. Auswahl und Warteschlangen gegenprüfen. Genau einen Abschluss und einen Bestätigungsweg je Vorgang zulassen. Alle sieben gleichzeitig umschalten. Unmittelbar danach [Adressen und Suchzugriff](SEO-ROADMAP.md), Kalender und Preise ohne Statistik prüfen.

5. Häkchen und Website lassen sich nicht atomar schalten. Die alte Seite, Kontakt und sichere Portale bis zur Übergabe verfügbar halten. Während der kurzen Annahmesperre die persönliche Anfrage erhalten. Wenn Altabschlüsse nicht zuverlässig abgrenzbar sind oder eine unterbrechungsfreie Annahme zwingend ist, vor dem Eingriff stoppen und eine getrennte Kanalzuordnung zur Entscheidung vorlegen. Bei Rücknahme zuerst neue Übermittlungen und Versand anhalten. Unklare Vorgänge samt Nächten halten, externe Belege prüfen und laufende Fälle zuordnen. Nur kompatible Programm- und Konfigurationsstände zurücknehmen. Iris stellt die frühere Auswahl für künftige Fälle wieder her. Erst danach Altweg öffnen. Niemals einen alten Datenbestand über neuere Buchungen schreiben.
