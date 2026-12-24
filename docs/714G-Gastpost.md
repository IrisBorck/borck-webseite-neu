# 7.14-G.3 · Buchungsbestätigung für die Direktbuchung

**Ergänzung G.4** · Vor dem echten Gastbetrieb sind auch [Migrationen 007 und 008 sowie die geschützte Bankverbindung](714G4-Bank.md) erforderlich. Die Buchungsnummer dient als Verwendungszweck. Mail und PDF verwenden dieselbe zum Angebot gehörende Kontofassung. Bei einem Wechsel vor Abschluss ist ein neues Angebot erforderlich. Die Rechnung bleibt getrennt.

**Stand vom 24. Dezember 2026.** Gastabschluss und regulärer Versand bleiben für alle Wohnungen gesperrt. C2 ist abgenommen. Genau eine Musterbestätigung kam an und der Anhang ließ sich öffnen. Die einmalige Freigabe ist verbraucht. Die angepasste Vorlage wird nur mit erfundenen Daten und simuliertem Versand geprüft. Der Zustellnachweis aus C2 deckt die getrennte Check-in-Nachricht nicht ab.

## Eine Bestätigung pro Buchung

Der Gast sieht die bestätigten Angaben im geschützten Buchungsvorgang. Die Bestätigung aus Aquamarin besteht aus einer Nachricht mit Text, HTML und einer PDF. Sie verwendet denselben gespeicherten Preisstand wie die Bestätigungsseite und die Druckfassung. Im vorgesehenen getrennten Verfahren enthält allein die spätere Smoobu-Nachricht den persönlichen Link. Das Papier- und Digitalverfahren für die Gästekarte, AVS, Rechnungen, Überweisung und die manuelle Stornierung bleiben eigenständig. Der Dienst erzeugt weder einen zweiten Buchungsvorgang noch Zahlungs-, Storno- oder Erinnerungsmails.

## Nächste Zahlung

Mail und PDF heben die nächste offene Zahlung mit Betrag und Termin hervor. Die vereinbarten Raten bleiben gespeichert. Verbuchte Eingänge und Korrekturen bis zum heutigen Berliner Datum werden der jeweiligen Buchung zugeordnet und in Fälligkeitsreihenfolge verrechnet. Bei gleichem Termin zeigt die Hervorhebung die offene Summe beider Raten. Nach vollständiger Zahlung erscheint keine weitere Forderung. Eine Anbieter-Markierung genügt nicht als Zahlungsbeleg. Der Dienst fragt kein Bankkonto ab.

Vor dem Start die Rechte der Gastrolle prüfen. Für `aq_receipts` werden nur die Leserechte auf `booking_id`, `paid_on` und `amount_cents` benötigt. Die Begründung bleibt geschützt. Der Dienst benötigt keine Schreibrechte für Zahlungseingänge. Ändert sich der Stand während der Erstellung, wird die veraltete Fassung vor dem Versand verworfen. Bei späteren Änderungen zeigt eine neu heruntergeladene PDF den dann verbuchten Stand. Es wird keine neue Bestätigung versendet.

Die [Migration 006](../server/booking/migrations/006.sql) ist ausschließlich für die getrennte Gästedatenbank vorgesehen. Der Gastdienst kennzeichnet jedes eigene Angebot vor der Einreichung mit Betriebsart und Check-in-Verfahren. Ein Datenbanktrigger erfasst bei eindeutiger Bestätigung nach genau einem Anlageversuch den Auftrag in derselben Transaktion. Dies gilt auch für eine spätere erfolgreiche Nachprüfung. Historische Datensätze, Pilotbuchungen und offene Fälle erzeugen keinen Auftrag.

Der [Versand](../server/booking/guest-mail.mjs) kontrolliert vor der Übergabe erneut Buchung, Nummer, fehlenden Sperrgrund, unveränderte Reise- und Gastdaten sowie die vollständig gehaltenen Nächte. Ein konkurrierender Befund aus F.1 kann die Übergabe bis zur verbindlichen Beanspruchung verhindern. Der Dienst verbucht diesen Versuch **vor** der Übergabe dauerhaft. Er hält während externer Anfragen keine Datenbanksperren. Spätere Änderungen können eine bereits ausgelöste Mail nicht zurückholen. Ein Versandproblem verändert den Buchungsstatus und die Nächte nicht.

## Persönlicher Check-in

Für alle sieben Wohnungen ist `separate` vorgesehen. Vor dem ersten echten Versand pro Wohnung den Nachweis für dieses Verfahren erbringen. Ein automatischer Wechsel ist ausgeschlossen. Die beiden technisch vorhandenen Wege bleiben getrennt.

- **`link`** nutzt lesend [Get Placeholders](https://docs.smoobu.com/#get-placeholders) für die zugeordnete Reservierung. Die Antwort muss `bookingID`, `apartmentID` und `onlineCheckInLinkDE` jeweils eindeutig enthalten. Die beiden Nummern müssen exakt passen. Zugelassen sind ein direkter Link oder die dokumentierte Ankerform mit übereinstimmendem Linktext. Erlaubt ist nur der deutsche HTTPS-Pfad von login.smoobu.com mit 40 hexadezimalen Zeichen wie im deutschen Beispiel. Sonst bleibt der Fall offen. Der allgemeine und der deutsche Platzhalter können unterschiedliche Kennungen haben. Fremdes HTML gelangt nie in die Mail. Höchstens drei Leseversuche im gemeinsamen D.1-Kontingent, mindestens 15 Sekunden Abstand und höchstens drei Minuten ab Einreihung. Bei Fristablauf oder unklarer Zuordnung ist eine persönliche Klärung erforderlich.
- **`separate`** setzt eine nachgewiesene, eigenständige Smoobu-Nachricht ausschließlich für den Online-Check-in voraus. Die Aquamarin-Mail weist auf diese Nachricht hin. Sie enthält dann keinen persönlichen Link. Ein zweiter Bestätigungstext aus Smoobu ist ausgeschlossen. Die Einstellung selbst wurde weder eingerichtet noch verändert.

Für `separate` darf `checkInProven` erst nach folgenden Nachweisen gesetzt werden.

1. Sieben Tage vor Anreise erhält nur ein Gast mit offenem Online-Check-in die separate Nachricht mit seinem gültigen persönlichen Link.
2. Auch eine Buchung am oder nach dem regulären Versandzeitpunkt erhält bei offenem Check-in zeitnah genau eine Nachricht. Bei bereits abgeschlossenem Check-in oder stornierter Buchung entfällt die Aufforderung. Den Zustand zum Versandzeitpunkt prüfen.
3. Bestehende und geplante Nachrichten sowie gemeinsam genutzte Website-Vorlagen wurden abgeglichen. Der Gast bekommt keine zweite Buchungsbestätigung. Vor dem Nachweis ist der zeitliche Hinweis nur im Muster erlaubt.

Nur für die alternative Betriebsart `link` die abrufbare deutsche Kennung am selben berechtigten Vorgang mit der Nachricht vergleichen und die Verfügbarkeit unmittelbar nach Buchung belegen. Bei Unklarheit keine Freigabe dieses Verfahrens. Kein Ausfüllen des Links. Keine Links, Antworten, Gastdaten, Kennungen oder Bilder privater Vorgänge in öffentlichen Protokollen.

### Prüfmatrix für die gesondert zu genehmigende Einrichtung

[Smoobu beschreibt](https://support.smoobu.com/hc/de/articles/360003170840) die Bedingungen für nachträglich eingehende Buchungen, offene Check-ins und bereits vorhandene Reservierungen. Das belegt allein keine Ausführung im eigenen Konto. Vor dem Speichern die Wirkung auf den gesamten Bestand prüfen. Speichern kann bereits Nachrichten einplanen.

| Fall | Zu prüfen |
|---|---|
| Neue Website-Buchung vor dem Termin | Nur eine Aquamarin-Bestätigung mit PDF, ohne persönlichen Link. Genau eine Smoobu-Nachricht allein für den Check-in, Auslöser Ankunft minus sieben Tage, nur bei offenem Check-in. Zeitzone, richtigen Empfänger und deutschen Link kontrollieren. |
| Neue Buchung genau am oder nach dem Termin | Option für bereits verstrichenen Auslöser prüfen. Am Grenzzeitpunkt und kurzfristig genau eine zeitnahe Aufforderung. Keine zweite Vorlage für denselben Zweck. |
| Früher erledigt, zwischenzeitlich storniert oder verschoben | Kein Versand für erledigte oder stornierte Fälle. Vor und nach Änderungen Plan und Verlauf abgleichen. Nur der richtige neue Termin darf verbleiben. |
| Altbestand und vorgemerkte Aufträge | Bereits zugestellten Link und anstehende Aufgaben pro Fall zuordnen. Neue Regeln können für Bestandsbuchungen mit künftigem Termin greifen. Bereits verstrichene Alttermine werden beim Speichern nicht automatisch nachgeholt. Keine pauschale Nachsendung. Wenn bereits versorgte Gäste nicht sicher auszunehmen sind, Wechsel zurückstellen. |

Bevorzugt lesende Belege oder eine vom Anbieter bestätigte, isolierte Probe verwenden. Keine echten Nachrichten oder Testsperren. Ist eine aktive Einrichtung nötig, vorab Auswirkung, Rückweg und gesonderte Zustimmung klären. Der reguläre Gastdienst startet auch Versandabholung und Nachprüfung. Niemals für diese Probe mit echten Aufträgen verbinden.

## Sichere Umstellung durch Iris

Die Spalte „Prüfgruppe“ dient nur der geschützten Prüfung in D. Die gemeinsame Umstellung aller sieben erfolgt erst in F gemäß [Abnahmeplan](714G4-Abnahme.md).

Die Freigabedaten gehören in eine geschützte Betriebsablage. Für jede Zeile dort Vorlagennummer, tatsächlich zurückgelesenen Website-Kanal, betroffene Altwege, Ersatzversand, Check-in-Verfahren, Entscheidung und Rückweg nachvollziehbar vermerken. Keine Kennungen im öffentlichen Projekt hinterlegen. Der Sendewert für den Website-Kanal genügt als Nachweis der Rücklese-ID nicht.

| Prüfgruppe | Wohnung | Vorlage „Buchungsbestätigung“ | Kanal und bisherige Wege | Gastpost |
|---|---|---|---|---|
| 1 | Saphir | Nummer aus privatem Pilotbeleg übernehmen und aktuell zuordnen | Website im Pilot belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 1 | Rubin | Private Zuordnung übernehmen | B3 historisch belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 2 | Opal | Private Zuordnung übernehmen | B3 historisch belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 2 | Türkis | Private Zuordnung übernehmen | B3 historisch belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 2 | Topas | Private Zuordnung übernehmen | B3 historisch belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 2 | Bernstein | Private Zuordnung übernehmen | B3 historisch belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 2 | Smaragd | Private Zuordnung übernehmen | B3 historisch belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |

1. Vor dem Wechsel aktive Wohnungen, Kanäle, Empfänger, zeitversetzte Aufträge und bestehende Website-Formulare je Vorlage prüfen. Eine gemeinsam verwendete Vorlage kann auch weitere Wohnungen oder noch benötigte alte Buchungswege betreffen. In diesem Fall den Wechsel zurückstellen, bis alle betroffenen Wege gemeinsam umgestellt werden können oder eine getrennte Lösung freigegeben ist.
2. Den C2-Nachweis für die einmalige Musterzustellung einschließlich PDF übernehmen. Die getrennte Check-in-Nachricht, Versandbereitschaft des regulären Dienstes, erreichbare Antworten, eventuelle Rückläufer und verfügbare Zustellbelege gesondert klären. Der [Adapter](../server/booking/send-confirmation.py) ist für SMTP über TLS bei IONOS vorbereitet. Kein weiterer Testversand ohne eigene Freigabe.
3. Gemeinsam für alle sieben die alten Website-Abschlüsse auch über Direktadressen und offene Formulare kontrolliert auslaufen lassen. Offene Vorgänge einzeln zuordnen. Erst dann entfernt **Iris** ausschließlich das Häkchen „Webseite“ in der passenden Bestätigung. „Direktbuchung“, Portale, interne Hinweise und sonstige Automatisierungen bleiben unverändert. Kontrollieren, dass kein ausstehender Auftrag einen zweiten Versand auslöst.
4. Erst nach Freigabe und abgeglichener Auswahl alle sieben eigenen Abschlüsse zusammen aktivieren. Der [Gastdienst](../server/booking/guest-runtime.mjs) prüft seine eigene Wohnungsliste, freigegebene Bedingungen, Tarifzeitraum, Betriebsabnahme, Datenbankstand, Versandfreigabe und je Wohnung Vorlage, Kanal, Pflichtfelder, Altweg, abgeschaltete Smoobu-Bestätigung und Nachweise für Mail und Check-in. Diese Einstellungen dokumentieren die zuvor bestätigten Tatsachen. Eine unabhängige Prüfung der Häkchen durch die Software findet nicht statt.
5. Beim Rückweg neue Abschlüsse anhalten. Laufende Buchungen, Warteschlange und bereits beanspruchte Nachrichten zuerst klären. Erledigte Aufträge und Sperren unverändert erhalten. Nach Ausschluss von Doppelversand stellt Iris die alte Vorlage für zukünftige Website-Buchungen wieder her. Erst danach den ursprünglichen Buchungsweg wieder öffnen. Kein automatischer Wechsel zu einem Ersatzformular nach unklarer Übermittlung.

## Wenn eine Bestätigung fehlt

| Zustand in der privaten Warteschlange | Vorgehen |
|---|---|
| `queued` | Aufnahme belegt. Bei längerer Wartezeit Dienst, Wohnung, Modus, Frist und Sperrgrund prüfen. |
| `awaiting_link` | Abruffrist und Zähler prüfen. Nach Ausschöpfen des Fensters persönlich klären. |
| `dispatching` | Versandversuch verbindlich verbucht. Bei Unterbrechung wie einen unklaren Versand behandeln. |
| `uncertain` | Zuerst privaten Versandnachweis suchen. Keine automatische Wiederholung. |
| `accepted` | Transport hat die Nachricht angenommen. Posteingang und mögliche Rückläufer sind ein eigener Nachweis. |

Die interne Funktion `verifyGuestDelivery` nimmt einen geschützten Belegabruf entgegen. Sie prüft bei genau einem verbuchten Versuch die gespeicherte Prüfsumme über Message-ID, Absender und Empfänger. Nur genau ein passender positiver Beleg darf `dispatching` oder `uncertain` in `accepted` überführen. Fehlt der Beleg, bleibt der Fall offen. Der Belegabruf muss für den tatsächlich verfügbaren Mailnachweis eingerichtet oder durch einen kontrollierten internen Prüfschritt bereitgestellt werden. Er ist kein öffentlicher Endpunkt. Ein bestätigter Nichtversand benötigt eine gesonderte Entscheidung. Keinesfalls Zähler zurücksetzen, eine zweite Reservierung anlegen oder die Bestätigung ungeprüft nochmals senden.

Die operative Abnahme muss auch überwachen, ob alte ungeklärte Aufträge verbleiben. Der Dienst prüft nur noch zulässige Aufträge automatisch. Ausbleibende Warnungen sind kein Beleg für eine leere Warteschlange. Nach Rücksicherung vor jeder erneuten Betriebsaufnahme externe Versandbelege und neuere Buchungen abgleichen.

## Lokale Nachweise

Die [Gasttests](../scripts/booking/g2-guest.test.mjs) prüfen unter anderem ein simuliertes SMTP-Ziel, einen einzelnen Empfänger, die Sitzungszuordnung und getrennte Downloads. Die [Mailtests](../scripts/booking/g3-mail.test.mjs) prüfen alle sieben Wohnungen, gesperrte und verspätet bestätigte Vorgänge, parallele Abholung, Antwortverlust, Wiederherstellung, widersprüchliche Belege, fehlende oder abweichende Platzhalter und einen nachträglichen Mehrfachtreffer vor der Übergabe. Das [Muster](../scripts/booking/g3-sample.mjs) erzeugt privat eine HTML-Mail mit eingebetteter Beispiel-PDF und die gleiche PDF als separate Datei. Es enthält keine wirksame Check-in-Adresse.
