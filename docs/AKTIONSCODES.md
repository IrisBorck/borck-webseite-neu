# Aktionscodes und Wertgutscheine

## Vorprüfung vom 02.12.2026

**Empfehlung für Paket 7.2:** Iris sollte ihre Werbeaktionen möglichst weiterhin in Smoobu pflegen. Die Freigabe zur verbindlichen Einlösung setzt voraus, dass der Server die Annahme des Codes und die rabattierten Preisbestandteile zuverlässig erkennen kann. Eine eigene Rabattverwaltung wird erst bei einer bestätigten Lücke oder einem konkreten betrieblichen Bedarf bewertet.

### Dokumentierte Schnittstelle

Die lesende Abfrage `POST /booking/checkApartmentAvailability` erwartet Anreise, Abreise, Apartmentliste und Kundenkennung. Die reguläre Gästezahl und der String `discountCode` sind optional. Der Dienst dokumentiert je Apartment Verfügbarkeit, Zeitraumpreis und Währung sowie Fehler bei Buchungsbeschränkungen. Ein eigener Nachweis für Codeannahme, Ausgangspreis, Rabattbetrag oder Gründe wie Ablauf und fehlende Anwendbarkeit ist in diesem Antwortschema nicht ausgewiesen. Eine erfolgreiche HTTP-Antwort allein genügt daher nicht. [Smoobu API, Smoobu Availability](https://docs.smoobu.com/#smoobu-availability)

Das Buchungssystem unterstützt Festbeträge und Prozentsätze je Unterkunft beziehungsweise Unterobjekt. Laut Hilfe gelten Datumsfenster und bei überlappenden Aufenthalten können nur einzelne Nächte begünstigt sein. Es gibt keine eigene Codebedingung für Mindestaufenthalte und kein Einlöselimit. Automatische Aufenthaltsrabatte sind gesonderte Regeln. Der Anbieter weist darauf hin, dass Steuern oder Gebühren die Rabattbasis beeinflussen können. Die konkreten Ergebnisse für unsere Konfiguration sind offen. [Smoobu-Hilfe zu Rabattcodes](https://support.smoobu.com/hc/de/articles/360012627480)

### Heutiger Projektstand und spätere Preisübernahme

Der öffentliche Lesedienst in `server/availability.mjs` und der geschützte Pilot in `server/booking/provider.mjs` fragen ohne Code an. Der Pilot verwendet einen begrenzten Testzeitraum und feste Belegung. Seine Normalisierung liefert einen Unterkunftspreis in Cent. In `server/booking/domain.mjs` kommen Kurzreisezuschlag, Wäsche, Handtücher, weitere Extras, Hunde und die personenbezogene Kurabgabe hinzu. Aus der Summe folgen die Fälligkeiten.

Für 7.2 müssen Zeitraum, reguläre Belegung und Code gemeinsam serverseitig geprüft werden. Einen nachgewiesenen Unterkunftsrabatt einmal als eigene Position ausweisen. Die vergünstigte Unterkunft darf nicht ein zweites Mal rabattiert werden. Lokale Zuschläge, Extras und Kurabgabe separat berechnen. Bei unklarer Rabattbasis keine Zusage erteilen. Nach Änderung der Daten sowie vor Abschluss erneut prüfen und einen geänderten Preis ausdrücklich bestätigen lassen. Die Fälligkeiten aus dem bestätigten Betrag ableiten.

Der geschützte Pilot überträgt bislang den gespeicherten Gesamtbetrag als `price` und die erste Fälligkeit als `prepayment`; beim Rücklesen vergleicht er unter anderem Preis, Anzahlung und Buchungsreferenz. Die Anlage-API dokumentiert außerdem `priceElements` mit dem möglichen Typ `coupon`. Eine Zuordnung zur in Smoobu verwalteten Aktion oder deren Einlösestatistik ist damit nicht belegt. Ein dokumentiertes `discountCode`-Feld bei der Reservierungsanlage fehlt. Vor Nutzung der Preisposition mit Smoobu klären, wie Vorzeichen, Endbetrag, Rücklesen und Auswertung zusammenspielen. Für die spätere Rechnungsstellung die interne Aktionsreferenz, Prüfzeitpunkt, Regelversion, Belegung, ursprünglichen und rabattierten Unterkunftspreis, Rabatt, separate Leistungen, Kurabgabe, Währung und bestätigte Zahlungssummen im geschützten Angebot festhalten. [Smoobu API, Create Booking und Price Elements](https://docs.smoobu.com/)

### Offener lesender Nachweis

In 7.1.2 erfolgte keine Live-Abfrage mit Aktionscode. Ein vorhandener gültiger Code mit bekannten Bedingungen stand für diesen Test nicht sicher zur Verfügung. Iris und Work stimmen den Testfall gesondert ab. Den Code ausschließlich im geschützten Kontext verwenden.

Für denselben verfügbaren Saphir-Zeitraum mit identischer Belegung Angebote ohne Code, mit gültigem Code und mit ungültigem Code zeitnah vergleichen. Nach Möglichkeit Fälle mit falschem Apartment, abgelaufenem Code, überlappendem Zeitraum, unterschiedlicher Gästezahl und Kurzaufenthalt einbeziehen. Nur bereinigte Ergebnisfelder dokumentieren. Eine Preisdifferenz allein beweist bei veränderlichen Raten keine Codeannahme. Akzeptanzsignale, Gebührenbasis und Rundung mit den bekannten Aktionsbedingungen abgleichen. Fehlt ein eindeutiger Nachweis, Smoobu um Klärung bitten. Die Reservierungszuordnung separat mit dokumentiertem Vertrag oder isoliertem Anbieter-Testsystem klären.

### Lokale Vorschau und späteres Wertgutscheinmodul

Das gemeinsame Eingabefeld demonstriert die Zustände ausschließlich lokal. DEMO-AKTION zieht im festen Rechenbeispiel 10 € von 100 € ab. DEMO-GUTHABEN belässt den Reisepreis bei 100 € und zeigt nach 20 € Guthaben 80 € Restzahlung. DEMO-ABGELAUFEN, DEMO-AUSFALL und unbekannte DEMO-Codes prüfen die Fehlertexte. Die Beispiele verändern weder Reiseangebot noch Zahlungsplan.

Der spätere Verkauf bezahlter Wertgutscheine ist ein eigenes Modul mit eindeutigen Gutscheinnummern, individuellen Werten, Zahlungsstatus, gestalteten PDFs, Gültigkeit, Restguthaben, geschützter Verwaltung und Versand. Die Einlösung erfordert eine transaktionale Guthabenprüfung samt Schutz vor doppelter Belastung bei Wiederholung. Die Buchungsmaschine greift über eine definierte Schnittstelle zu und weist Reisepreis und offenen Zahlbetrag getrennt aus. Die Veröffentlichung der Website kann unabhängig von diesem Modul erfolgen.

### 03.12.2026 – Lesender Live-Abgleich für Paket 7.2

Iris hat auf dem VPS für Saphir fünf verfügbare Aufenthalte über die vorhandene HMAC-Anbindung geprüft. Je Fall wurden vier Angebote unmittelbar nacheinander abgefragt: ohne Code, mit dem eingegebenen Testcode, mit einem synthetischen ungültigen Code und erneut ohne Code. Die Aktion war laut Auftrag mit 10 % vom 02. bis 20.12.2026 eingerichtet.

| Aufenthalt im Dezember 2026 | Gäste | Smoobu-Unterkunftspreis in allen vier Angeboten |
|---|---:|---:|
| 06.–14.12. | 2 | 880,00 € |
| 06.–14.12. | 4 | 1.120,00 € |
| 07.–09.12. | 2 | 220,00 € |
| 18.–23.12. | 2 | 570,00 € |
| 21.–26.12. | 2 | 600,00 € |

Die regulären Kontrollpreise blieben stabil. In den ausgewerteten Preisfeldern erschien weder eine Couponposition noch eine ausdrückliche Codeannahme. Damit ist der lesende Vergleich abgeschlossen. Eine verlässliche Einlösung über diese Angebotsabfrage bleibt unbelegt. Die Ursache ist offen. Der lokale Kurzreisezuschlag, Extras und Kurabgabe waren außerhalb der Abfrage. Eine Reservierungsanlage oder Übernahme einer Couponposition wurde nicht getestet.

Für die Direktbuchungsstrecke bleibt die verbindliche Codeeinlösung gesperrt. Vor einer Integration mit Smoobu klären, wie die Annahme eines Codes und der rabattierte Unterkunftspreis im Angebot erkennbar sind und wie ein belegter Rabatt bei der Reservierungsanlage genau einmal berücksichtigt wird.

### 03.12.2026 – Ergänzender Nachweis und abschließende Supportantwort

Für Saphir, 14.–21.12.2026 und drei Gäste, ergaben zwei unmittelbar aufeinanderfolgende lesende Anfragen HTTP 200. Ohne Code lieferte Smoobu 875,00 € Unterkunftspreis. Mit dem gültigen Code lieferte Smoobu 787,50 € und eine Position vom Typ `coupon` über −87,50 €. Der Basispreis von 875,00 € blieb in beiden Antworten als Position erhalten. Das Ergebnis stimmt mit dem Smoobu-Buchungsformular überein. Die Ursache der fünf früheren abweichenden Beobachtungen ist offen.

Smoobus Technikteam bestätigte die Zuordnung des Codes zur Unterkunft und die erforderliche Überschneidung von mindestens einer Nacht. Bei Prozentaktionen berücksichtigt Smoobu die begünstigten Nächte. Bei einem ungültigen oder unpassenden Code kann ein reguläres Angebot ohne Fehlermeldung und ohne Couponposition zurückkommen.

Die Direktstrecke sendet `discountCode` bei Angebot und Abschlussprüfung. Sie verwendet den zurückgegebenen Unterkunftspreis und die negative EUR-Couponposition. Zuschlag, eigene Extras und Kurabgabe kommen jeweils einmal hinzu. Ein nicht bestätigter Code erfordert Korrektur oder Entfernung. Für eine spätere Anlage sieht der vorbereitete Vertrag `couponCode`, die Anbieterpositionen samt Coupon, zusätzliche lokale Positionen und den entsprechenden Gesamtbetrag vor. Smoobu bestätigte, dass es bei der Anlage den Rabatt nicht erneut berechnet. Die Übergabe wurde mit synthetischen Daten geprüft. Eine echte Reservierung mit Rabatt und das anschließende Rücklesen stehen aus.
