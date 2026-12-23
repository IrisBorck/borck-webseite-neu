# 7.14-G.3 · Buchungsbestätigung für die Direktbuchung

**Ergänzung G.4** · Vor dem echten Gastbetrieb sind auch [Migrationen 007 und 008 sowie die geschützte Bankverbindung](714G4-Bank.md) erforderlich. Die Buchungsnummer dient als Verwendungszweck. Mail und PDF verwenden dieselbe zum Angebot gehörende Kontofassung. Bei einem Wechsel vor Abschluss ist ein neues Angebot erforderlich. Die Rechnung bleibt getrennt.

**Entwicklungsstand vom 23. Dezember 2026.** Der Gastabschluss und der Versand bleiben für alle Wohnungen gesperrt. Die Muster enthalten erfundene Reisedaten. Alle Versandtests liefen lokal mit künstlichen Antworten. Der frühere Saphir-Versuch hat die damalige Smoobu-Mail belegt. Ein Zustellnachweis für Aquamarin und eine verwertbare Antwort des persönlichen Platzhalter-Endpunkts stehen noch aus.

## Eine Bestätigung pro Buchung

Der Gast sieht die bestätigten Angaben im geschützten Buchungsvorgang. Die Bestätigung aus Aquamarin besteht aus einer Nachricht mit Text, HTML und einer PDF. Sie verwendet denselben gespeicherten Preisstand wie die Bestätigungsseite und die Druckfassung. Der persönliche Check-in-Link bleibt der Mail vorbehalten. Die PDF enthält weder Link noch Zugangsdaten. Das Papier- und Digitalverfahren für die Gästekarte, AVS, Rechnungen, Überweisung und die manuelle Stornierung bleiben eigenständig. Der Dienst erzeugt weder einen zweiten Buchungsvorgang noch Zahlungs-, Storno- oder Erinnerungsmails.

Die [Migration 006](../server/booking/migrations/006.sql) ist ausschließlich für die getrennte Gästedatenbank vorgesehen. Der Gastdienst kennzeichnet jedes eigene Angebot vor der Einreichung mit Betriebsart und Check-in-Verfahren. Ein Datenbanktrigger erfasst bei eindeutiger Bestätigung nach genau einem Anlageversuch den Auftrag in derselben Transaktion. Dies gilt auch für eine spätere erfolgreiche Nachprüfung. Historische Datensätze, Pilotbuchungen und offene Fälle erzeugen keinen Auftrag.

Der [Versand](../server/booking/guest-mail.mjs) kontrolliert vor der Übergabe erneut Buchung, Nummer, fehlenden Sperrgrund, unveränderte Reise- und Gastdaten sowie die vollständig gehaltenen Nächte. Ein konkurrierender Befund aus F.1 kann die Übergabe bis zur verbindlichen Beanspruchung verhindern. Der Dienst verbucht diesen Versuch **vor** der Übergabe dauerhaft. Er hält während externer Anfragen keine Datenbanksperren. Spätere Änderungen können eine bereits ausgelöste Mail nicht zurückholen. Ein Versandproblem verändert den Buchungsstatus und die Nächte nicht.

## Persönlicher Check-in

Pro Wohnung gilt genau eines der beiden zuvor nachgewiesenen Verfahren. Ein automatischer Wechsel im Fehlerfall wäre riskant und ist ausgeschlossen.

- **`link`** nutzt lesend [Get Placeholders](https://docs.smoobu.com/#get-placeholders) für die zugeordnete Reservierung. Die Antwort muss `bookingID`, `apartmentID` und `onlineCheckInLinkDE` jeweils eindeutig enthalten. Die beiden Nummern müssen exakt passen. Zugelassen sind ein direkter Link oder die dokumentierte Ankerform mit übereinstimmendem Linktext. Erlaubt ist nur der deutsche HTTPS-Pfad von login.smoobu.com mit 40 hexadezimalen Zeichen wie im deutschen Beispiel. Sonst bleibt der Fall offen. Der allgemeine und der deutsche Platzhalter können unterschiedliche Kennungen haben. Fremdes HTML gelangt nie in die Mail. Höchstens drei Leseversuche im gemeinsamen D.1-Kontingent, mindestens 15 Sekunden Abstand und höchstens drei Minuten ab Einreihung. Bei Fristablauf oder unklarer Zuordnung ist eine persönliche Klärung erforderlich.
- **`separate`** setzt eine nachgewiesene, eigenständige Smoobu-Nachricht ausschließlich für den Online-Check-in voraus. Die Aquamarin-Mail weist auf diese Nachricht hin. Sie enthält dann keinen persönlichen Link. Ein zweiter Bestätigungstext aus Smoobu ist ausgeschlossen. Die Einstellung selbst wurde weder eingerichtet noch verändert.

Vor einer Umstellung den Link in einer berechtigten Referenz mit der richtigen deutschen Smoobu-Vorlage lokal vergleichen. Zeit bis zur Bereitstellung und Identität prüfen. Bei Unklarheit keine Freigabe. Kein Ausfüllen des Links. Keine Links, Antworten, Gastdaten, Kennungen oder Bilder privater Vorgänge in öffentlichen Protokollen.

## Sichere Umstellung durch Iris

Die Freigabedaten gehören in eine geschützte Betriebsablage. Für jede Zeile dort Vorlagennummer, tatsächlich zurückgelesenen Website-Kanal, betroffene Altwege, Ersatzversand, Check-in-Verfahren, Entscheidung und Rückweg nachvollziehbar vermerken. Keine Kennungen im öffentlichen Projekt hinterlegen. Der Sendewert für den Website-Kanal genügt als Nachweis der Rücklese-ID nicht.

| Reihenfolge | Wohnung | Vorlage „Buchungsbestätigung“ | Kanal und bisherige Wege | Gastpost |
|---|---|---|---|---|
| 1 | Saphir | Nummer aus privatem Pilotbeleg übernehmen und aktuell zuordnen | Website im Pilot belegt, gemeinsame Nutzung vor Wechsel prüfen | aus |
| 1 | Rubin | Nummer und Geltung offen | einzeln prüfen | aus |
| 2 | Opal | Nummer und Geltung offen | einzeln prüfen | aus |
| 2 | Türkis | Nummer und Geltung offen | einzeln prüfen | aus |
| 2 | Topas | Nummer und Geltung offen | einzeln prüfen | aus |
| 2 | Bernstein | Nummer und Geltung offen | einzeln prüfen | aus |
| 2 | Smaragd | Nummer und Geltung offen | einzeln prüfen | aus |

1. Vor dem Wechsel aktive Wohnungen, Kanäle, Empfänger, zeitversetzte Aufträge und bestehende Website-Formulare je Vorlage prüfen. Eine gemeinsam verwendete Vorlage kann auch weitere Wohnungen oder noch benötigte alte Buchungswege betreffen. In diesem Fall den Wechsel zurückstellen, bis alle betroffenen Wege gemeinsam umgestellt werden können oder eine getrennte Lösung freigegeben ist.
2. Nach gesonderter Freigabe Absenderkonto und Ausgabe an ein kontrolliertes Testpostfach einschließlich Anhang und Check-in nachweisen. Versandbereitschaft, erreichbare Antworten, eventuelle Rückläufer und verfügbare Zustellbelege klären. Der [Adapter](../server/booking/send-confirmation.py) ist für SMTP über TLS bei IONOS vorbereitet. Die konkrete Eignung des Postfachs und die Erreichbarkeit sind noch ungeprüft.
3. Alte Website-Abschlüsse für die betroffene Wohnung kontrolliert auslaufen lassen und offene Vorgänge einzeln zuordnen. Erst dann entfernt **Iris** ausschließlich das Häkchen „Webseite“ in der passenden Bestätigung. „Direktbuchung“, Portale, interne Hinweise und sonstige Automatisierungen bleiben unverändert. Kontrollieren, dass kein ausstehender Auftrag einen zweiten Versand auslöst.
4. Erst nach Freigabe die passende Gaststrecke aktivieren. Der [Gastdienst](../server/booking/guest-runtime.mjs) prüft seine eigene Wohnungsliste, freigegebene Bedingungen, Tarifzeitraum, Betriebsabnahme, Datenbankstand, Versandfreigabe und je Wohnung Vorlage, Kanal, Pflichtfelder, Altweg, abgeschaltete Smoobu-Bestätigung und Nachweise für Mail und Check-in. Diese Einstellungen dokumentieren die zuvor bestätigten Tatsachen. Eine unabhängige Prüfung der Häkchen durch die Software findet nicht statt.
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
