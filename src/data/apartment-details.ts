import { comparison } from './apartment-comparison';
import { wifi } from './amenities';
import { saphirEquipment } from './saphir-equipment';
import saphirImages from './saphir-images.json';

// Alle Pfade sind relativ zum Veröffentlichungsziel. Der Projektpfad kommt im Layout dazu.
export function apartmentImagePath(id: string, file: string): string {
  return '/images/' + (id === 'saphir' ? 'saphir' : 'wohnungen') + '/' + encodeURIComponent(file);
}

export type ApartmentImage = {
  file: string;
  thumb?: string;
  small?: string;
  alt: string;
  width: number;
  height: number;
};

export type ApartmentDetail = {
  intro: string;
  description: string;
  access: string;
  dog: string;
  tip: string;
  alternative: { id: string; reason: string };
  equipment: typeof saphirEquipment;
  images: ApartmentImage[];
};

// Die Kurzform enthält nur den variablen Bildnamen, der Wohnungsname wird vorangestellt.
// Die 720-Pixel-Variante zeigt denselben Ausschnitt wie das Vollbild.
type Photo = [name: string, alt: string, width?: number, height?: number];
type Room = {
  living: string;
  kitchen: string;
  sleeping: string;
  bathroom: string;
};
type Profile = Omit<ApartmentDetail, 'equipment' | 'images'> & {
  room: Room;
  photos: Photo[];
};

// Redaktionelle Daten ohne Preise, Anbieterkennungen oder Buchungsfreigaben.
// Zuordnung und Quellen sind in docs/714D-Wohnungen.md dokumentiert.
const profiles: Record<string, Profile> = {
  rubin: {
    intro: 'Frühstück zwischen zwei Fenstern',
    description: 'Am Küchentisch könnt ihr schon beim Brötchenschmieren Pläne für den Tag machen. Zum Garten hin liegt das Wohnzimmer mit der Terrasse. Wenn die Kinder abends im Etagenbett lesen, bleibt euch das Sofa für einen Film zu zweit.',
    access: 'Im Erdgeschoss liegen alle Räume auf einer Ebene. Die Regendusche hat einen niedrigen Einstieg. Wenn es auf die Höhe einer Schwelle ankommt, frag mich gern vorab.',
    dog: 'Für die erste Runde am Morgen müsst ihr mit eurem Hund kein Stockwerk hinunter. Sag mir bei der Buchung gern, wer auf vier Pfoten mitkommt.',
    tip: 'Packt euer Lieblingsspiel ein. Am Tisch zwischen den Fenstern haben alle vier Platz, auch wenn euch der Regen mal im Haus hält.',
    alternative: { id: 'saphir', reason: 'In Saphir habt ihr ebenfalls eine Terrasse im Erdgeschoss und ein eigenes Zimmer für die Kinder. Hier kocht ihr auf Induktion.' },
    room: {
      living: 'Essplatz für vier zwischen zwei Fenstern, Sofa und Sessel an der Terrassentür',
      kitchen: 'Vier Kochzonen',
      sleeping: 'Zwei Matratzen mit je 100 cm Breite im Doppelbett. Das Etagenbett steht im zweiten Schlafzimmer.',
      bathroom: 'Regendusche mit niedrigem Einstieg',
    },
    photos: [
      ['dining-kitchen', 'Esstisch zwischen zwei Fenstern an der Küche'],
      ['living', 'Kariertes Sofa und Sessel vor der Terrassentür', 1600, 900],
      ['bedroom', 'Schlafzimmer mit Doppelbett und großem Kleiderschrank'],
      ['bunk-room', 'Etagenbett aus Holz und Schrank im zweiten Schlafzimmer'],
      ['bathroom', 'Dusche neben dem weißen Waschtisch mit Spiegel'],
      ['rain-shower', 'Regendusche mit blauer Beleuchtung'],
    ],
  },
  opal: {
    intro: 'Heute auf welchem Balkon?',
    description: 'Auf einem der beiden Balkone schaust du über den Campingplatz zum Deich, auf dem anderen siehst du ihn von der Seite. Drinnen könnt ihr es euch unter der großen Weltkarte auf Sofa und Sesseln gemütlich machen.',
    access: 'Opal liegt im ersten Obergeschoss. Plane eine Treppe ein.',
    dog: 'Dein Hund ist willkommen. Falls er ungern Treppen steigt, empfehle ich dir für eure täglichen Runden eine Wohnung im Erdgeschoss.',
    tip: 'Du bist morgens schon vor den anderen wach? Vom Schlafzimmer kommst du direkt auf den Balkon und kannst in Ruhe gucken, was das Wetter macht.',
    alternative: { id: 'topas', reason: 'Wenn ihr lieber in Einzelbetten schlafen möchtet, schaut euch Topas an. Dort stehen drei Einzelbetten im zweiten Schlafzimmer.' },
    room: {
      living: 'Wohnbereich mit Sofa, Sesseln und Essplatz an der offenen Küche',
      kitchen: 'Offene Küche zum Wohnbereich',
      sleeping: 'Das Doppelbett hat zwei 90 cm breite Matratzen. Das Etagenbett steht im zweiten Schlafzimmer.',
      bathroom: 'Kleines Duschbad',
    },
    photos: [
      ['living', 'Sofa und Sessel unter der Weltkarte', 1536, 1024],
      ['balcony-view', 'Schmaler Balkon mit seitlichem Blick zum Deich', 1024, 1536],
      ['dyke-view', 'Blick vom Balkon über den Campingplatz zum Deich'],
      ['2', 'Wohnbereich mit Esstisch und offener Küche'],
      ['bedroom', 'Doppelbett unter der Dachschräge', 1536, 1024],
      ['bedroom-wardrobe', 'Kleiderschrank und Balkontür im Schlafzimmer', 1536, 1024],
      ['bunk-room', 'Etagenbett am Fenster im zweiten Schlafzimmer', 1536, 1024],
    ],
  },
  tuerkis: {
    intro: 'Brötchen unterm Dachfenster',
    description: 'Direkt unter dem Dachfenster steht der weiße Esstisch für vier. Den Kaffee kannst du in der offenen Küche gleich nebenan aufsetzen. Vom kleinen Balkon geht der Blick zum Deich.',
    access: 'Türkis liegt im ersten Obergeschoss. Zur Wohnung geht es über die Treppe.',
    dog: 'Wenn du deinen Hund mitbringst, plane die Treppe bei jeder Gassirunde mit ein. Für ältere Hunde kann das Erdgeschoss bequemer sein.',
    tip: 'Wenn ihr abends gern zusammen kocht, würde ich euch Türkis empfehlen. Hier habt ihr vier Induktionsfelder und einen großen Geschirrspüler.',
    alternative: { id: 'opal', reason: 'Opal liegt auf derselben Etage und hat zwei Balkone. Auch dort gibt es ein separates Zimmer mit Etagenbett.' },
    room: {
      living: 'Offene Küche und Essplatz für vier unter dem Dachfenster',
      kitchen: 'Vier Kochzonen',
      sleeping: 'Das Doppelbett hat zwei 90 cm breite Matratzen. Im kleinen zweiten Schlafzimmer steht ein Etagenbett für zwei.',
      bathroom: 'Kleines Duschbad',
    },
    photos: [
      ['dining', 'Weißer Esstisch mit vier dunklen Stühlen am Dachfenster', 1600, 1055],
      ['kitchen', 'Essplatz und offene Küche mit weißen Fronten'],
      ['living-kitchen', 'Blick vom Sofa zur Küche und zum Essplatz', 1600, 2133],
      ['bedroom', 'Doppelbett unter der Dachschräge'],
      ['bunk-room', 'Etagenbett am Fenster im kleinen zweiten Schlafzimmer', 1600, 2133],
      ['living-tv', 'Fernseher und Balkontür im Wohnbereich', 1600, 2133],
    ],
  },
  topas: {
    intro: 'Über den Deich aufs Meer schauen',
    description: 'Vom kleinen Balkon im zweiten Stock blickst du über den Campingplatz und den Deich bis zur Nordsee. Drinnen stehen sich zwei gestreifte Sofas gegenüber. Und wenn ihr zu fünft kommt, hat jeder einen Schlafplatz in einem der beiden Schlafzimmer.',
    access: 'Zu Topas geht es über die Treppe bis ins zweite Obergeschoss. In den Schlafzimmern gibt es Dachschrägen.',
    dog: 'Dein Hund darf mit nach ganz oben. Wenn ihm zwei Stockwerke für jede Runde zu viel sind, sprich mich gern an. Wir schauen gemeinsam, welche Wohnung zu eurer Gruppe passt.',
    tip: 'Mit größeren Kindern ist Topas mein Tipp. Im zweiten Schlafzimmer gibt es drei Einzelbetten, sodass niemand ins obere Etagenbett klettern muss.',
    alternative: { id: 'opal', reason: 'Seid ihr höchstens zu viert und kommt mit einem Etagenbett zurecht? Opal liegt eine Etage tiefer und hat zwei Balkone.' },
    room: {
      living: 'Zwei Sofas am Balkon und eine Essecke mit Sitzbank',
      kitchen: 'Vier Kochzonen',
      sleeping: 'Im Doppelbett liegen zwei 90 cm breite Matratzen. Die drei Einzelbetten im zweiten Schlafzimmer sind jeweils 90 cm breit.',
      bathroom: 'Duschbad mit Dachfenster',
    },
    photos: [
      ['living-view', 'Zwei gestreifte Sofas vor der Balkontür', 1536, 1024],
      ['sea-view', 'Blick über den Campingplatz und den Deich bis zur Nordsee', 1600, 900],
      ['dining-kids', 'Essecke mit Sitzbank und Blick ins zweite Schlafzimmer', 1600, 900],
      ['bedroom', 'Doppelbett mit zwei Matratzen unter der Dachschräge', 1536, 864],
      ['kids-room', 'Zwei der drei Einzelbetten im zweiten Schlafzimmer', 1600, 900],
      ['kitchen', 'Küchenzeile mit Mikrowelle, Spüle und Kaffeemaschine', 1536, 1024],
      ['bathroom', 'Waschbecken und Dachfenster im Bad', 1600, 900],
    ],
  },
  bernstein: {
    intro: 'Eine eigene Haustür für euch zwei',
    description: 'Gleich an der Terrassentür steht der kleine Tisch für zwei. Hier kannst du morgens bei einer Tasse Kaffee in den Garten schauen. Das Schlafzimmer ist separat, falls du abends auf dem Sofa noch ein Kapitel weiterlesen möchtest.',
    access: 'Du erreichst die Wohnung im Erdgeschoss über einen eigenen Eingang mit einer Stufe.',
    dog: 'Mit Hund ist die eigene Haustür praktisch. Für die kurze Runde zwischendurch seid ihr gleich draußen.',
    tip: 'Wenn du gern kochst, plane für Bernstein Gerichte aus Topf oder Pfanne ein. Es gibt vier Kochzonen und eine Mikrowelle. Einen Backofen und einen Geschirrspüler gibt es hier nicht.',
    alternative: { id: 'smaragd', reason: 'Wünscht ihr euch zwei getrennte Betten? Im Studio Smaragd habt ihr zwei Einzelbetten und einen Balkon. Der Zugang führt über eine offene Stahltreppe.' },
    room: {
      living: 'Sitzecke mit Sofa und Essplatz für zwei an der Terrassentür',
      kitchen: 'Offene Küchenzeile mit vier Kochzonen',
      sleeping: 'Das Doppelbett im separaten Schlafzimmer hat zwei 90 cm breite Matratzen.',
      bathroom: 'Duschbad mit Fenster',
    },
    photos: [
      ['living-terrace', 'Esstisch für zwei neben der Terrassentür', 1600, 900],
      ['entrance', 'Blick durch die eigene Eingangstür in den gefliesten Flur'],
      ['sofa', 'Kariertes Sofa neben dem Essplatz'],
      ['bedroom', 'Separates Schlafzimmer mit Doppelbett und Sonnenuntergangsbild'],
      ['kitchen', 'Weiße Küchenzeile mit Mikrowelle am Fenster'],
      ['bathroom', 'Duschbad mit Fenster und Waschbecken'],
    ],
  },
  smaragd: {
    intro: 'Ein kleines Stück Himmel für zwei',
    description: 'Unter der Dachschräge teilen sich Sofa, Küche und zwei Einzelbetten einen Raum. Auf dem Balkon stehen in der Saison zwei Sessel am kleinen Tisch. Von hier schaust du seitlich Richtung Deich.',
    access: 'Zum eigenen Eingang im ersten Obergeschoss führt eine offene Stahltreppe außen am Haus.',
    dog: 'Dein Hund ist willkommen. Manche Hunde mögen offene Stahlstufen nicht. Überlege vor der Buchung, ob dein Hund die Treppe auch mehrmals täglich gut schafft.',
    tip: 'Wenn ihr zu zweit reist und getrennte Betten mögt, passt Smaragd gut. Zum Lesen hast du auf dem Sofa direkt unter dem Dachfenster einen hellen Platz.',
    alternative: { id: 'bernstein', reason: 'Für einen Hund, der offene Treppen meidet, empfehle ich euch Bernstein. Am eigenen Eingang gibt es nur eine Stufe, und ihr habt eine Terrasse.' },
    room: {
      living: 'Ein gemeinsamer Wohn- und Schlafraum mit Sofa und Küchenzeile',
      kitchen: 'Cerankochfeld mit zwei Kochzonen',
      sleeping: 'Die beiden Einzelbetten im Studio messen je 90 × 200 cm. Es gibt kein separates Schlafzimmer.',
      bathroom: 'Duschbad',
    },
    photos: [
      ['living', 'Sitzecke unter dem Dachfenster mit Zugang zum Balkon'],
      ['balcony', 'Zwei Sessel und ein kleiner Tisch auf dem Balkon'],
      ['open-studio', 'Sofa und Küchenzeile im offenen Studio'],
      ['sleeping-area', 'Einzelbett neben der Balkontür'],
      ['kitchen', 'Kleine Küchenzeile unter der Dachschräge', 1600, 2133],
      ['bathroom', 'Duschbad mit blauer Beleuchtung'],
    ],
  },
};

function equipment(a: (typeof comparison)[number], room: Room): typeof saphirEquipment {
  const dishes = { Ja: 'Geschirrspüler', Mini: 'Mini-Geschirrspüler', Nein: 'Kein Geschirrspüler', 'Nicht bestätigt': null }[a.fields.dishwasher];
  return [
    { title: 'Wohn- & Essbereich', features: [
      { text: [room.living] },
    ] },
    { title: 'Außenbereich & Haus', features: [
      { text: ['', a.outdoor] },
      { text: ['Gartenmöbel von April bis Oktober'] },
      { text: ['Eigener kostenloser ', 'PKW-Stellplatz', ' am Haus'] },
      { house: true, text: ['', 'Abschließbare Garage', ' für Fahrräder und Fahrradträger'] },
      { house: true, text: ['', 'Münzwaschmaschine und Münztrockner', ' zur gemeinschaftlichen Nutzung'] },
    ] },
    { title: 'Küche', features: [
      { text: ['', a.fields.kitchen] },
      { text: [room.kitchen] },
      ...(dishes ? [{ text: ['', dishes] }] : []),
      { text: ['Kühlschrank mit Gefrierfach'] },
      { text: ['Kaffeemaschine, Wasserkocher und Toaster'] },
    ] },
    { title: 'Schlafen', features: [
      { text: ['', a.fields.beds] },
      { text: [room.sleeping] },
      { text: ['', 'Kissen und Decken', ' für alle Betten vorhanden'],
        note: 'Bezüge und Handtücher kannst du dazubuchen oder selbst mitbringen.' },
    ] },
    { title: 'Badezimmer', features: [
      { text: ['', room.bathroom] },
      { text: ['Haartrockner vorhanden'] },
    ] },
    { title: 'Unterhaltung & WLAN', features: [
      { text: ['', wifi.title, ' – '+wifi.description] },
      { text: ['Sat-TV und Radio'] },
    ] },
  ];
}

const saphir: ApartmentDetail = {
  intro: 'Kaffee mit Gartenblick',
  description: 'Durch die Glastür im Wohnzimmer gehst du direkt auf deine Terrasse. Wenn draußen der Wind auffrischt, könnt ihr euch am Essplatz am Fenster zusammensetzen. Von der offenen Küche aus bist du beim Kochen mit dabei.',
  access: 'Saphir liegt im Erdgeschoss. Wenn es für dich auf einzelne Schwellen ankommt, frag mich gern vor der Buchung nach den Maßen.',
  dog: 'Dein Hund ist herzlich willkommen. Für die erste Gassirunde am Morgen müsst ihr keine ganze Treppe hinunter.',
  tip: 'Mit Kindern finde ich das zweite Schlafzimmer besonders praktisch. Wenn dort schon das Licht aus ist, könnt ihr den Abend noch in Ruhe auf der Terrasse ausklingen lassen.',
  alternative: { id: 'rubin', reason: 'Auch Rubin hat zwei Schlafzimmer und eine Terrasse mit Gartenblick. Das Doppelbett ist dort 200 cm breit.' },
  equipment: saphirEquipment,
  images: saphirImages.filter(p => p.file.includes('Saphir')),
};

export const apartmentDetails: Record<string, ApartmentDetail> = Object.fromEntries(
  comparison.map(a => {
    if (a.id === 'saphir') return [a.id, saphir];
    const profile = profiles[a.id];
    if (!profile) throw Error('Fehlendes Wohnungsprofil für ' + a.id);
    const { room, photos, ...copy } = profile;
    const images = photos.map(([name, text, width = 1600, height = 1200]) => {
      const stem = a.id + '-' + name;
      const small = stem + '-720.webp';
      return { file: stem + '.webp', thumb: small, small, alt: a.name + ' · ' + text, width, height };
    });
    return [a.id, { ...copy, equipment: equipment(a, room), images }];
  }),
);

for (const [id, detail] of Object.entries(apartmentDetails)) {
  if (id === detail.alternative.id || !Object.hasOwn(apartmentDetails, detail.alternative.id)) {
    throw Error('Ungültige Alternative für ' + id);
  }
  if (!detail.images.length || detail.images.some(image => !image.alt.trim())) {
    throw Error('Unvollständige Galerie für ' + id);
  }
}
