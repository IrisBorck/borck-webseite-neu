import { bookingApartment } from './booking-policy.mjs';

// Die Wohnungsdaten für Start, Auswahl, Details und JSON-LD teilen sich
// genau einen Eintrag je Wohnung. Belegung und Zuordnung liefert das Inventar.
// Bestätigte Besonderheiten von Rubin und Smaragd aus Iris’ Runde C.4c.
const familyBeds = 'Doppelbett und Etagenbett';
const grillMicrowave = 'Mikrowelle mit Grillfunktion';
export const saphirBed = 'Doppelbett (180 cm)';
export const saphirKitchen = ['Induktionskochfeld', 'Backofen mit Mikrowellenfunktion'] as const;
type Dishwasher = 'Ja' | 'Mini' | 'Nein' | 'Nicht bestätigt';
const dishLabels = {
  Ja: 'Geschirrspüler', Mini: 'Mini-Geschirrspüler', Nein: 'Kein Geschirrspüler', 'Nicht bestätigt': null
};
type Features = {
  beds: string; view: string; kitchen: string; dishwasher: Dishwasher; access: string;
};

const homes = [
  {
    id: 'saphir', size: '60 m²', outdoor: 'Terrasse · Gartenblick',
    image: 'saphir-living', lead: 'Terrasse, Licht, Raum', line: 'für Tage voller Glücksmomente.',
    outdoorLabel: 'Terrasse', sleeping: '2 Schlafzimmer',
    note: 'Zwei Schlafzimmer, eine offene Küche und eine eigene Terrasse mit Gartenblick.', type: 'terrasse',
    facts: {beds: saphirBed+' und Etagenbett', view: 'Garten', kitchen: saphirKitchen.join(', '), dishwasher: 'Ja', access: 'Erdgeschoss'} satisfies Features,
  },
  {
    id: 'rubin', size: '60 m²', outdoor: 'Terrasse · Gartenblick',
    image: 'rubin-living', lead: 'Familienzeit, die leicht ist', line: 'ankommen, ausbreiten, wohlfühlen.',
    outdoorLabel: 'Terrasse', sleeping: '2 Schlafzimmer',
    note: 'Zwei Schlafzimmer mit einem 200 cm breiten Doppelbett (2 × 100 cm) und einem Etagenbett.', type: 'terrasse',
    facts: {beds: 'Doppelbett (200 cm) und Etagenbett', view: 'Garten', kitchen: 'Ceranfeld und Backofen', dishwasher: 'Ja', access: 'Erdgeschoss'} satisfies Features,
  },
  {
    id: 'opal', size: '55 m²', outdoor: '2 Balkone · einer mit seitlichem Deichblick',
    detailOutdoor: '2 Balkone · Blick zum Deich',
    image: 'opal-living', lead: 'Deich-Kino in Stereo', line: 'Warum nur einen Balkon, wenn man zwei haben kann? Dein Logenplatz für doppeltes Urlaubsglück.',
    outdoorLabel: '2 Balkone', sleeping: '2 Schlafzimmer',
    note: 'Zwei Schlafzimmer mit Doppelbett und Etagenbett. Einer der beiden Balkone bietet seitlichen Deichblick.', type: 'balkon',
    facts: {beds: familyBeds, view: 'Deich, einmal seitlich', kitchen: '4-Zonen-Kochfeld', dishwasher: 'Mini', access: 'Treppe ins 1. Obergeschoss'} satisfies Features,
  },
  {
    id: 'tuerkis', size: 'ca. 57 m²', outdoor: 'Kleiner Balkon · Deichblick',
    image: 'tuerkis-dining', lead: 'Küstengold & Familienluxus', line: 'Wo Design-Schick auf Etagenbett-Abenteuer trifft. Dein Upgrade für die schönste Zeit im Jahr.',
    cardLead: 'Küstengold & Familien-Luxus',
    outdoorLabel: 'Kleiner Balkon', sleeping: '2 Schlafzimmer',
    note: 'Zwei Schlafzimmer und eine offene Küche. Ein kleiner Balkon, Deichblick und ein Etagenbett gehören dazu.', type: 'balkon',
    facts: {beds: familyBeds, view: 'Deich', kitchen: 'Induktionskochfeld', dishwasher: 'Ja', access: 'Treppe ins 1. Obergeschoss'} satisfies Features,
  },
  {
    id: 'topas', size: 'ca. 76 m²', outdoor: 'Kleiner Balkon · Deich- und Meerblick',
    image: 'topas-living-view', lead: 'Dein Logenplatz über der Brandung', line: 'Wer ganz oben wohnt, sieht das Meer zuerst. Platz für fünf Köpfe und 1.000 Träume.',
    cardLine: 'Wer ganz oben wohnt, sieht das Meer zuerst. Platz für 5 Köpfe und 1000 Träume.',
    outdoorLabel: 'Kleiner Balkon', sleeping: '2 Schlafzimmer',
    note: 'Zwei Schlafzimmer, viel Platz und ein kleiner Balkon. Deich- und Meerblick.', type: 'balkon',
    facts: {beds: 'Doppelbett und 3 Einzelbetten', view: 'Deich und Meer', kitchen: grillMicrowave, dishwasher: 'Mini', access: 'Treppe ins 2. Obergeschoss'} satisfies Features,
  },
  {
    id: 'bernstein', size: 'ca. 35 m²', outdoor: 'Terrasse · Gartenblick',
    image: 'bernstein-living-terrace', lead: 'Ankerplatz für Barfuß-Freunde', line: 'Nur eine Stufe vom Erdgeschoss-Glück entfernt. Deine eigene Terrasse für Kaffee-Momente und Meeresbrisen.',
    outdoorLabel: 'Terrasse', sleeping: '1 Schlafzimmer',
    note: 'Mit eigenem Eingang, einem Schlafzimmer und einer Terrasse mit Gartenblick.', type: 'terrasse',
    facts: {beds: 'Doppelbett', view: 'Garten', kitchen: 'Mikrowelle, kein Backofen', dishwasher: 'Nein', access: 'Eigener Eingang, eine Stufe'} satisfies Features,
  },
  {
    id: 'smaragd', size: '28 m²', outdoor: 'Balkon · seitlicher Deichblick',
    image: 'smaragd-living', lead: 'Dein Studio-Apartment unter dem Küstenhimmel', line: 'Urlaubsfeeling pur. Klein, fein und ganz für dich – mit dem Deich fest im Blick.',
    outdoorLabel: 'Balkon', sleeping: '1-Raum-Apartment',
    note: 'Ein 1-Raum-Apartment mit Balkon. Wichtig: Der Zugang erfolgt über eine offene Stahltreppe.', type: 'balkon',
    facts: {beds: '2 Einzelbetten', view: 'Seitlicher Deichblick', kitchen: grillMicrowave, dishwasher: 'Nein', access: 'Eigener Eingang über offene Stahltreppe'} satisfies Features,
  },
];
export const apartments = homes.map(apartment => {
  const {name, floor, guests, providerId} = bookingApartment(apartment.id);
  const dishwasherLabel = dishLabels[apartment.facts.dishwasher];
  return {...apartment, name, floor, guests, providerId, dishwasherLabel, petsAllowed:true};
});
