import {bookingPolicy as policy, euro} from './booking-policy.mjs';
import {extraPrices} from './extras.mjs';
import {house} from './house.mjs';
import {distances,formatDistance} from './distances.mjs';
const compactEuro = cents => (cents / 100).toLocaleString('de-DE') + ' €';
const lagoon = distances.find(d=>d.id==='lagune');
export default [
  {
    '@type':'Question',name:'Kann ich auch telefonisch buchen?',
    acceptedAnswer:{'@type':'Answer',text:`Na klar! Lieber schnacken als klicken? Du kannst deinen Nordseeurlaub selbstverständlich auch ganz persönlich bei mir buchen. <a href="tel:${house.telephone}">Ruf mich einfach an</a> – ich freue mich auf unser Gespräch!`}
  },
  {
    '@type':'Question',name:'Kann ich auch kurzfristig eine Ferienwohnung buchen?',
    acceptedAnswer:{'@type':'Answer',text:`Ja! Bei entsprechender Verfügbarkeit kannst du bis ${policy.cutoffHour} Uhr am Vortag deiner Anreise direkt online buchen. Möchtest du noch am selben Tag anreisen oder erst nach ${policy.cutoffHour} Uhr für den nächsten Tag buchen, melde dich gerne persönlich bei mir – <a href="tel:${house.telephone}">telefonisch</a>, <a href="${house.whatsapp}" target="_blank" rel="noopener noreferrer" aria-label="Per WhatsApp anfragen · Öffnet in einem neuen Tab">per WhatsApp</a> oder <a href="mailto:${house.email}">per E-Mail</a>. Vielleicht ist auch ganz spontan noch eine passende Ferienwohnung für dich frei.`}
  },
  {
    "@type": "Question",
    name: "Ist Direktbuchung möglich?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock"><strong>Ja – ganz unkompliziert</strong> und <strong>ohne Portalgebühren</strong>. Du kannst die Verfügbarkeit direkt auf der Website prüfen und online buchen. <strong>Wenn du Fragen hast, ruf gern kurz an – ich helfe sofort weiter: ${house.phoneDisplay}.</strong></p>`
    }
  },
  {
    "@type": "Question",
    name: "Wie und wann muss ich bezahlen?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p>Du kannst <strong>per Überweisung oder Kreditkarte</strong> bezahlen. Welche Zahlungsoptionen für deine Buchung angeboten werden, siehst du im Buchungsformular.</p><p>Regulär zahlst du zunächst <strong>${compactEuro(policy.depositCents)} Anzahlung innerhalb von ${policy.depositDays} Tagen nach der Buchungsbestätigung</strong>. Der <strong>Restbetrag ist ${policy.balanceDays} Tage vor Anreise</strong> fällig. Bei einer <strong>Buchung innerhalb von ${policy.balanceDays} Tagen vor Anreise</strong> ist der <strong>Gesamtbetrag sofort fällig</strong>.</p><p>Eine zusätzliche Auswahl <strong>„Gesamtbetrag jetzt bezahlen“</strong> ist für die künftige eigene Buchungsmaske vorgesehen und steht hier noch nicht als eigene Funktion bereit. Eine automatische Kartenabbuchung wird durch diese Angaben nicht ausgelöst.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Kann ich meine Bettwäsche und Handtücher selbst mitbringen?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja, sehr gern – du kannst <strong>eigene Bettwäsche und Handtücher</strong> mitbringen.</p><p class="rteBlock">Wenn du lieber <strong>bezogene Betten</strong> und <strong>Handtücher</strong> bei Ankunft möchtest, kannst du das optional dazubuchen:</p><ul class="rteBlock defaultList"><li><strong>Bettwäsche:</strong> ${euro(extraPrices.linen)} pro Person</li><li><strong>Handtücher:</strong> ${euro(extraPrices.towels)} pro Satz</li></ul>`
    }
  },
  {
    "@type": "Question",
    name: "Sind die Wohnungen für Selbstversorger geeignet?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja. <strong>Alle Apartments haben eine voll ausgestattete Küche</strong> – ideal zum Kochen und für einen entspannten Urlaub als Selbstversorger.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Können wir als Reisegruppe buchen?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja, das ist möglich. Insgesamt können <strong>bis zu 25 Personen</strong> übernachten.</p><p class="rteBlock">Bitte beachte: Von den <strong>25 Betten</strong> sind <strong>8 Etagenbetten.</strong></p>`
    }
  },
  {
    "@type": "Question",
    name: "Wo bekomme ich die Kurkarten/Gästekarten?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Deine Gästekarte wird direkt vom Haus Aquamarin ausgestellt. Du kannst selbst entscheiden, ob du sie bequem digital per E-Mail erhalten möchtest oder ob sie bei deiner Ankunft in Papierform im Apartment für dich bereitliegen soll.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Sind Hunde erlaubt?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja – <strong>Hunde sind herzlich willkommen.</strong></p><p class="rteBlock">Der erste Hund kostet<strong> ${compactEuro(extraPrices.firstDog)} pro Buchung</strong>, ein <strong>zweiter Hund ${compactEuro(extraPrices.secondDog)}</strong>.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Hat jedes Apartment Balkon oder Terrasse?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja -  <strong>jede Wohnung hat Balkon oder Terrasse.</strong></p>`
    }
  },
  {
    "@type": "Question",
    name: "Wann ist An- und Abreise?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock"><strong>Anreise ab ${house.checkIn} Uhr, Abreise bis 10:00 Uhr.</strong></p><p class="rteBlock">Andere Zeiten sind <strong>nach Absprache</strong> möglich (je nach Belegung).</p>`
    }
  },
  {
    "@type": "Question",
    name: "Kann ich auch spät anreisen?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p>Die reguläre Anreise ist <strong>ab ${house.checkIn} Uhr</strong> möglich. Dank flexibler Schlüsselübergabe kannst du <strong>auch spät am Abend</strong> anreisen.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Ist das Haus Aquamarin familienfreundlich?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja, absolut. Das Haus ist fa<strong>milien- und kinderfreundlich </strong>– mit praktischer Aufteilung, viel Platz und kurzen Wegen, z. B. zur Familienlagune Perlebucht.</p><p class="rteBlock">Wenn du etwas Spezielles brauchst, sag kurz Bescheid – dann kann ich es bestmöglich vorbereiten.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Gibt es Parkplätze am Haus?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Ja. <strong>Jedes Apartment hat einen eigenen kostenlosen Parkplatz</strong> am Haus.</p>`
    }
  },
  {
    "@type": "Question",
    name: "Wie weit ist es zur Familienlagune Perlebucht?",
    acceptedAnswer: {
      "@type": "Answer",
      text: `<p class="rteBlock">Die Familienlagune Perlebucht ist nur<strong> ein paar Gehminuten</strong> entfernt – ca.<strong> ${formatDistance(lagoon.walk.meters)}</strong>.</p>`
    }
  },
];
