# Individuelle 404-Fehlerseite – Haus Aquamarin

Stand: 01.12.2026
Status: Gestaltungswunsch mit Iris abgestimmt; Umsetzung und Veröffentlichung noch nicht freigegeben.
Ausgangsstand: `work/apartments-direkt`, Commit `8fd5907db7224b72cf834f5ac07cd9a3467b4302`.

## Ziel und Begründung

Die humorvolle maritime Fehlerseite der bisherigen Website soll in das neue Corporate Design übernommen werden. Das Motiv zeigt ein bewusst ungewöhnliches Zusammentreffen von Meerestieren: Nicht nur der Besucher, sondern auch die Tiere haben sich offenbar verirrt. Der Humor soll erhalten bleiben, ohne die Orientierung und Bedienbarkeit zu beeinträchtigen.

## Verbindlicher Text aus dem Screenshot

H1: **Uuups – 404: Gipfeltreffen der Verirrten**

Diese Seite gibt’s nicht.  
Aber willkommen in der kuriosesten Ecke des Ozeans.

Hier sind drei Wege zurück an Land:

- Startseite
- Apartments
- WhatsApp schreiben

## Bild

Originaldatei von Iris am 01.12.2026 im Projektchat „Projektstand gesichert“ bereitgestellt:
`404_Seite_Orca_Pottwal_Seekuh_Haus_Aquamarin_Nordsee.png`

Das vorhandene Unterwassermotiv mit Orca, walartigem Tier und weiteren Meeressäugern unverändert verwenden. Keine neue Illustration generieren. Eine technisch optimierte Ableitung (z. B. WebP) ist zulässig, ohne das Motiv zu verändern.

**Offen:** Die Originalbilddatei ist noch nicht im Repository gesichert. Sie muss bei der späteren Umsetzung aus der vorhandenen Originaldatei übernommen werden. Der Dateiname und die Gestaltungsreferenz sind hier dokumentiert. Die genaue Ursache dafür, dass das Bild auf der bisherigen Website nicht mehr erscheint, wurde nicht untersucht.

## Technische Anforderungen an die spätere Umsetzung

- Bestehende `src/pages/404.astro` gestalterisch weiterentwickeln; sie enthält derzeit nur einen kurzen Vorschautext und einen Link zur Startseite.
- Corporate Design gemäß AGENTS.md: Seegrün, Navy, Sand/Aqua, vorhandene Schriftarten; responsive, kontrastreiche und tastaturbedienbare Oberfläche.
- Lokal eingebundenes, für Ladezeit optimiertes Bild mit passendem Alternativtext; keine externen Bilddienste.
- Text und Navigation bleiben auch ohne geladenes Bild nutzbar.
- Drei eindeutig benannte und funktionierende Links zu Startseite, Apartmentübersicht und WhatsApp; bestehende zentrale Kontaktdaten und korrekte Basispfade verwenden.
- Tatsächlichen HTTP-Status 404 auch auf der späteren Produktivumgebung prüfen. Keine Weiterleitung sämtlicher unbekannter URLs auf die Startseite mit Status 200.
- Fehlerseite nicht indexieren; bestehende Vorschau-Robots-Vorgaben erhalten.
- Bekannte alte URLs bei der späteren Migration separat mit gezielten 301-Weiterleitungen auf passende neue Seiten führen, soweit sinnvoll (siehe SEO-ROADMAP.md).
- Desktop-/Mobilprüfung einschließlich Navigation von nicht vorhandenen URLs, Tastaturbedienung und Bildausfall.

## Arbeitsgrenzen

Dieser Eintrag dient ausschließlich der dauerhaften Wissenssicherung. Keine Freigabe zur Implementierung, zum Deployment, zum Merge nach main oder zu Änderungen an externen Systemen. Bei späterer Umsetzung die aktuelle AGENTS.md berücksichtigen und ausdrückliche Freigabe einholen.
