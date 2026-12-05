# Kontaktformular: Betrieb und Abnahme

## Bestätigter Betriebsstand am 29.11.2026

Der eigenständige Kontaktdienst läuft auf dem IONOS-VPS. Der HTTPS-Endpunkt `https://api.nordsee-buesum-fewo.de/v1/contact` ist aktiv und als GitHub-Repository-Variable `PUBLIC_CONTACT_URL` für die GitHub-Pages-Testseite hinterlegt. Freigegebener Browser-Ursprung ist `https://irisborck.github.io`.

Der Versand über `smtp.ionos.de` (TLS, Port 465) war erfolgreich. Iris hat den tatsächlichen Empfang der Testnachricht im IONOS-Postfach, die Weiterleitung an Apple Mail und die korrekte Antwortadresse über Reply-To bestätigt.

## Abnahme nach dem Serverneustart am 30.11.2026

Die am Vortag noch offene Prüfung der sichtbaren Erfolgsmeldung ist abgeschlossen. Iris hat anhand von Screenshots sowohl die Erfolgsmeldung auf der GitHub-Pages-Testseite als auch den tatsächlichen E-Mail-Empfang bestätigt.

Die Produktivdomain ist für den Formularversand noch nicht freigeschaltet.

## Verhalten des Formulars

Die statische Seite `/kontakt/` ruft ausschließlich den fest konfigurierten HTTPS-Pfad `/v1/contact` ab. Ohne Build-Variable `PUBLIC_CONTACT_URL` zeigt sie die Direktkontakte, erklärt den fehlenden Versand und sperrt die Schaltfläche. Sie speichert keinen Entwurf in Cookies, Browserablage, URL oder Datenbank. Bei Fehlern bleiben die Eingaben im geöffneten Tab erhalten. Die Anzeige „Vielen Dank“ setzt HTTP 200 mit JSON `{"accepted":true}` voraus. Das bedeutet: der SMTP-Relay hat die Nachricht angenommen, nicht: sie ist bereits im Apple-Posteingang eingetroffen. Nach einem Verbindungsabbruch ohne Bestätigung erfolgt **kein automatischer Neuversand**; eine manuelle Wiederholung kann eine bereits angenommene Nachricht verdoppeln.

## Getrennte Komponenten

- `src/pages/kontakt.astro`, `src/scripts/contact.ts`: Formular und Status, lokale responsive WebP-Fassungen des gelieferten Originalbilds. `src/components/ContactPrivacy.astro`: Textbaustein für die Datenschutzerklärung.
- `server/contact/service.py`: unabhängiger Prozess, Python-Standardbibliothek (HTTP, E-Mail, TLS). Er benötigt weder Buchungsdienst noch Node-Module, PostgreSQL oder Smoobu-Zugänge. Mailbox und Server sind feste Betriebsparameter, kein POST-Feld. Authentifizierter SMTP-Versand nur per TLS auf Port 465 mit Hostnamen- und Zertifikatsprüfung. Port 587 ist hier nicht erforderlich und nicht aktiviert.
- API: `OPTIONS` (CORS) und `POST /v1/contact` (UTF-8-JSON; ausschließlich `name`, `email`, `phone`, `message`, `website`). Begrenzung 24 KiB, Feldlängen 100/254/40/4000; `website` ist das leer zu lassende Spam-Feld. Nur einfache validierte Gäste-Adresse als Reply-To, alle Gästeinhalte sonst ausschließlich im Nachrichtentext. Feste Envelope-/Nachrichtenadressen: `kontakt@nordsee-buesum-fewo.de`, Anzeigename „Iris Borck · Haus Aquamarin“. Die Weiterleitung erfolgt durch das bestehende IONOS-Postfach.
- Ratenbegrenzung (ein Prozess): fünf Versuche je IPv4 bzw. IPv6-/64 in 15 Minuten, maximal vier parallele SMTP-Verbindungen und 60 Versandversuche insgesamt je Stunde. Keine dauerhafte Speicherung. Rate-Limit-Speicher wird bei Neustart geleert. Zugelassene Origin ist kein Identitätsnachweis. GitHub Pages teilt eine Origin über alle Projekte desselben Kontos; CORS kann dort keine Unterpfade trennen.
- Fehlerstatus: 400/413/415/422 ungültige Eingabe, 403 unzulässiger Ursprung, 429 zu viele Anfragen, 503 Dienst ausgelastet oder Annahme nicht bestätigt. Keine Antwort enthält Nachrichten, Adressen, SMTP-Fehlertexte oder Geheimnisse.

## Historische Checkliste zur Erstinstallation

Die Schritte 1–5 sind für die Testseite erledigt. Der Stand der Einzelprüfungen aus Schritt 6 ist oben dokumentiert.

1. Den Dienst unter einem eigenen Systembenutzer **ohne** Zugriff auf die Konfigurationen des Buchungsdiensts betreiben. Nur den Kontaktserver und die zugehörige Dokumentation übernehmen. Kein öffentlicher Listener: der Prozess bindet fest an `127.0.0.1:8790`.
2. Unter `/etc/aquamarin-contact/` (root, 0700) eine eigene EnvironmentFile (root, 0600) im geschützten Editor einrichten. Zwei Einträge: `CONTACT_SMTP_PASSWORD` (Iris trägt ausschließlich auf dem VPS das IONOS-Postfachpasswort ein) und `CONTACT_ORIGINS` (kommagetrennte vollständige Origins ohne Slash oder Leerzeichen; für den Test nur `https://irisborck.github.io`, später nur tatsächlich verwendete Produktionsorigin). Kein Passwort im Shell-Befehl, Chat, Repository, Build, Browser oder Protokoll. Keine Vererbung bestehender Booking-/Smoobu-Konfigurationen.
3. Eigenen systemd-Dienst einrichten: `ExecStart=/usr/bin/python3 -B /opt/aquamarin-contact/service.py`, `EnvironmentFile=/etc/aquamarin-contact/contact.env`, dedizierter Benutzer, `NoNewPrivileges=true`, `ProtectSystem=strict`, `ProtectHome=true`, `PrivateTmp=true`, `UMask=0077` und leeres `CapabilityBoundingSet=`. Python 3.11+ verwenden. Ausgehendes TCP 465 zu smtp.ionos.de benötigt DNS und aktuelle CA-Zertifikate. Keine Protokollierung von Nachrichten, SMTP-Sitzungen oder Zugangsdaten einschalten.
4. Nur den **exakten** HTTPS-Pfad des bestehenden API-Hosts per nginx an diesen Dienst weitergeben. In der neuen Location `X-Real-IP` zwingend überschreiben, nicht vom Client übernehmen; keine weiteren öffentlichen Pfade oder direkten Portfreigaben. Für den geplanten direkten nginx-Eingang ohne vorgelagertes CDN:
   ```nginx
   location = /v1/contact {
       client_max_body_size 24k;
       client_body_timeout 10s;
       proxy_pass http://127.0.0.1:8790;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_request_buffering on;
       proxy_next_upstream off;
       proxy_read_timeout 40s;
       access_log off;
   }
   ```
   Im http-Kontext zusätzlich ein Verbindungslimit vorsehen (z. B. `limit_conn_zone $binary_remote_addr zone=contact_conn:1m;`, in der Location `limit_conn contact_conn 8;`). Bei Einsatz eines CDN zuerst vertrauenswürdige Proxy-IP-Weitergabe gesondert planen. Bestehende Locations und Buchungsdienste unverändert lassen.
5. Bei Freigabe der öffentlichen Testfunktion die **nicht geheime** Build-Variable `PUBLIC_CONTACT_URL` auf den tatsächlich eingerichteten HTTPS-Endpunkt setzen und die Testseite neu bauen. Beispiel: `https://api.nordsee-buesum-fewo.de/v1/contact`. Ohne diese Build-Konfiguration bleiben auch bei laufendem Dienst Direktkontakte der einzige Versandweg. Es gibt keine automatische Fallback-API.
6. Mit gesonderter Freigabe genau eine vereinbarte Testnachricht übergeben, Eingang und Weiterleitung prüfen, aus Apple Mail antworten und die validierte Reply-To-Adresse kontrollieren. Meldet die Website einen unklaren Ausgang, zuerst das Postfach prüfen. Betriebsdaten und tatsächliche Aufbewahrungs-/Löschpraxis vor Produktivfreigabe mit der Datenschutzerklärung abgleichen.

## Lokal reproduzieren

`python3 -B -m unittest discover -s scripts/contact -p 'test_*.py' -v` (Python 3.11+, OpenSSL 3). Die Suite erzeugt ein kurzlebiges lokales Zertifikat und verbindet HTTP und authentifiziertes Test-SMTP ausschließlich über Loopback; der Testclient vertraut nur dem Testzertifikat. Geprüft: SMTP-Annahme einschließlich Envelope/Reply-To, SMTP-Ablehnung ohne falsche Erfolgsmeldung, CORS/Endpunkt/Content-Type, Feldvalidierung/Honeypot, Größen- und Ratenlimit und dessen Ablauf. Sie verwendet kein reales Postfach und benötigt keine Betriebskonfiguration.

IONOS-Serverdaten: https://www.ionos.de/hilfe/index.php?id=2490 .
