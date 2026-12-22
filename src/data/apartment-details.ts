import { comparison } from './apartment-comparison';
import { beddingNote, towelNote, wifi } from './amenities';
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


type Paragraph = (string | { strong: string } | { link: string })[];

export type ApartmentDetail = {
  intro: string;
  description: Paragraph;
  tip: Paragraph;
  alternative: { id: string; title: string; reason: Paragraph; label: string };
  equipment: typeof saphirEquipment;
  images: ApartmentImage[];
};

// Die Kurzform enthält nur den variablen Bildnamen, der Wohnungsname wird vorangestellt.
// Die 720-Pixel-Variante zeigt denselben Ausschnitt wie das Vollbild.
type Photo = [name: string, alt: string, width?: number, height?: number];
// Je Ausstattungspunkt wechseln sich normale und hervorgehobene Textabschnitte ab.
type Room = {
  living: string[][];
  outside: string[][];
  kitchen: string[][];
  sleeping: string[][];
  bathroom: string[];
};
type Profile = Omit<ApartmentDetail, 'equipment' | 'images'> & {
  room: (apartment: (typeof comparison)[number]) => Room;
  photos: Photo[];
};

// Redaktionelle Daten ohne Preise, Anbieterkennungen oder Buchungsfreigaben.
// Zuordnung und Quellen sind in docs/714D-Wohnungen.md dokumentiert.
const profiles: Record<string, Profile> = {
  rubin: {
    intro: 'Ein bisschen mehr Platz für euch',
    description: [
      'Wenn euch im Bad ein bisschen mehr Platz wichtig ist, empfehle ich euch Rubin. Hier ist das ',
      { strong: 'Badezimmer großzügiger' },
      ' als in Saphir, Opal und Türkis.',
    ],
    tip: [
      'Auch im ',
      { strong: 'zwei Meter breiten Doppelbett' },
      ' habt ihr viel Platz. Falls ihr eure Bettwäsche selbst mitbringt, denkt an zwei Spannbettlaken für jeweils ',
      { strong: '100\u00a0cm breite Matratzen' },
      '.',
    ],
    alternative: {
      id: 'saphir',
      title: 'Passt Saphir besser zu euch?',
      reason: ['In Saphir habt ihr ebenfalls eine Terrasse im Erdgeschoss und ein eigenes Zimmer für die Kinder. Hier kocht ihr auf Induktion.'],
      label: 'Saphir ansehen',
    },
    room: a => ({
      living: [
        ['', 'Essplatz für vier', ' zwischen zwei Fenstern, Sofa und Sessel an der Terrassentür'],
        ['Alle Räume liegen im Erdgeschoss auf einer Ebene.'],
      ],
      outside: [['', 'Terrasse mit Gartenblick']],
      kitchen: [
        ['', a.fields.kitchen],
        ['Vier Kochzonen'],
        ['', a.dishwasherLabel!],
      ],
      sleeping: [
        ['', a.fields.beds],
        ['', 'Zwei Matratzen à 100 cm', ' im Doppelbett. Das Etagenbett steht im zweiten Schlafzimmer.'],
      ],
      bathroom: ['', 'Großzügigeres Duschbad', ' mit Regendusche und niedrigem Einstieg'],
    }),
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
    intro: 'Geht einfach mit der Sonne',
    description: [
      'Für die erste Prise Nordseeluft am Morgen braucht ihr nur die ',
      { strong: 'Balkontür im Schlafzimmer' },
      ' zu öffnen.',
    ],
    tip: ['Und wenn die Sonne weiterwandert? Dann nehmt ihr euren Kaffee einfach mit auf den anderen Balkon.'],
    alternative: {
      id: 'topas',
      title: 'Lieber Einzelbetten?',
      reason: [
        'Eine Etage höher, im Topas, stehen im zweiten Schlafzimmer ',
        { strong: 'drei Einzelbetten' },
        '. Das ist auch mein Tipp, wenn ihr zu fünft kommt.',
      ],
      label: 'Topas ansehen',
    },
    room: a => ({
      living: [
        ['', 'Sitzecke', ' mit Sofa und Sessel'],
        ['', 'Essplatz', ' an der offenen Küche'],
      ],
      outside: [
        ['', 'Balkon mit Blick über den Campingplatz zum Deich'],
        ['Zweiter Balkon mit ', 'seitlichem Deichblick'],
        ['Über die Treppe ins ', a.floor],
      ],
      kitchen: [
        ['', a.fields.kitchen],
        ['', a.dishwasherLabel!],
      ],
      sleeping: [
        ['', 'Doppelbett', ' mit zwei Matratzen à 90 cm'],
        ['', 'Etagenbett', ' im zweiten Schlafzimmer'],
      ],
      bathroom: ['', 'Kleines Duschbad'],
    }),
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
    intro: 'Wer holt die Brötchen?',
    description: [
      'Für frische Frühstücksbrötchen müsst ihr morgens gar nicht weit laufen. Wenn der ',
      { strong: 'Bäckerwagen' },
      ' in der Saison da ist, erreicht ihr ihn vom Haus Aquamarin aus in etwa ',
      { strong: 'vier Gehminuten' },
      '.',
    ],
    tip: ['Da fällt die Entscheidung, wer morgens loszieht, vielleicht etwas leichter. 😉'],
    alternative: {
      id: 'opal',
      title: 'Türkis oder Opal – was passt zu euch?',
      reason: [
        'Beide Apartments liegen im ersten Obergeschoss und sind ähnlich aufgeteilt. Wenn euch eine ',
        { strong: 'moderne Küche mit Induktionskochfeld' },
        ' wichtig ist, seid ihr im Türkis genau richtig. Legt ihr mehr Wert auf ',
        { strong: 'zwei Balkone' },
        ' und möchtet etwas günstiger wohnen, schaut euch auch den Opal an.',
      ],
      label: 'Apartment Opal entdecken',
    },
    room: a => ({
      living: [['Offene Küche und ', 'Essplatz für vier']],
      outside: [
        ['', 'Kleiner Balkon mit Deichblick'],
        ['Über die Treppe ins ', a.floor],
      ],
      kitchen: [
        ['', 'Moderne Einbauküche'],
        [a.fields.kitchen + ' mit vier Kochzonen'],
        ['', a.dishwasherLabel!],
      ],
      sleeping: [
        ['', a.fields.beds],
        ['Das Doppelbett hat ', 'zwei Matratzen à 90 cm', '. Im kleinen zweiten Schlafzimmer steht ein Etagenbett für zwei.'],
      ],
      bathroom: ['', 'Kleines Duschbad'],
    }),
    photos: [
      ['dining', 'Weißer Esstisch mit vier dunklen Stühlen im offenen Wohnbereich', 1600, 1055],
      ['kitchen', 'Essplatz und offene Küche mit weißen Fronten'],
      ['living-kitchen', 'Blick vom Sofa zur Küche und zum Essplatz', 1600, 2133],
      ['bedroom', 'Doppelbett unter der Dachschräge'],
      ['bunk-room', 'Etagenbett am Fenster im kleinen zweiten Schlafzimmer', 1600, 2133],
      ['living-tv', 'Fernseher und Balkontür im Wohnbereich', 1600, 2133],
    ],
  },
  topas: {
    intro: 'Fernglas nicht vergessen!',
    description: [
      'Vom kleinen Balkon aus schaut ihr über den Deich bis zur ',
      { strong: 'Nordsee' },
      '.',
    ],
    tip: [],
    alternative: {
      id: 'opal',
      title: 'Passt Opal besser zu euch?',
      reason: ['Wenn ihr zu viert reist und ein Etagenbett für euch passt, schaut euch auch Opal an. Die Wohnung liegt eine Etage tiefer und hat zwei Balkone.'],
      label: 'Opal ansehen',
    },
    room: a => ({
      living: [
        ['', 'Gemütliche Sitzecke', ' mit einem Dreisitzer, einem Zweisitzer und einem Sessel'],
        ['', 'Essecke mit Sitzbank'],
      ],
      outside: [
        ['', 'Kleiner Balkon mit Deich- und Meerblick'],
        ['Über die Treppe ins ', a.floor],
      ],
      kitchen: [
        ['', 'Mikrowelle mit Grill'],
        ['Vier Kochzonen'],
        ['', a.dishwasherLabel!],
      ],
      sleeping: [
        ['', 'Fünf Schlafplätze in zwei Schlafzimmern'],
        ['Im Doppelbett liegen zwei Matratzen à 90 cm. Die ', 'drei Einzelbetten im zweiten Schlafzimmer', ' sind jeweils 90 cm breit.'],
      ],
      bathroom: ['', 'Duschbad mit Dachfenster'],
    }),
    photos: [
      ['living-view', 'Wohnbereich mit zwei gestreiften Sofas', 1536, 1024],
      ['sea-view', 'Blick über den Campingplatz und den Deich bis zur Nordsee', 1600, 900],
      ['dining-kids', 'Essecke mit Sitzbank und Blick ins zweite Schlafzimmer', 1600, 900],
      ['bedroom', 'Doppelbett mit zwei Matratzen im ersten Schlafzimmer', 1536, 864],
      ['kids-room', 'Zwei der drei Einzelbetten im zweiten Schlafzimmer', 1600, 900],
      ['kitchen', 'Küchenzeile mit Mikrowelle, Spüle und Kaffeemaschine', 1536, 1024],
      ['bathroom', 'Waschbecken und Dachfenster im Bad', 1600, 900],
    ],
  },
  bernstein: {
    intro: 'Vor dem Frühstück ans Wasser?',
    description: [
      'Bis zum Deich sind es zu Fuß etwa ',
      { strong: 'fünf Minuten' },
      '. Wenn ihr mit eurem Hund zum ',
      { strong: 'Hundestrand Nord' },
      ' möchtet, plant für den Hin- und Rückweg zusammen rund 25 Minuten ein.',
    ],
    tip: ['Die Schnüffelpausen müsst ihr mit eurem Vierbeiner aushandeln.'],
    alternative: {
      id: 'smaragd',
      title: 'Lieber zwei Einzelbetten?',
      reason: [
        'Im Smaragd habt ihr ',
        { strong: 'zwei Einzelbetten' },
        ' und einen Balkon mit seitlichem Deichblick. Über eine offene Stahltreppe geht es zum eigenen Eingang im ersten Stock.',
      ],
      label: 'Smaragd ansehen',
    },
    room: () => ({
      living: [
        ['', 'Zweisitzer'],
        ['', 'Essplatz für zwei'],
      ],
      outside: [
        ['', 'Terrasse mit Gartenblick'],
        ['', 'Eigener Eingang', ' mit einer Stufe'],
      ],
      kitchen: [
        ['Offene Küchenzeile mit ', 'vier Kochzonen'],
        ['', 'Mikrowelle'],
        ['Kein Backofen und kein Geschirrspüler'],
      ],
      sleeping: [
        ['', 'Separates Schlafzimmer', ' mit Doppelbett'],
        ['Zwei Matratzen à 90 cm'],
      ],
      bathroom: ['', 'Duschbad mit Fenster'],
    }),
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
    intro: 'Mit dem Rad nach Büsum?',
    description: [
      'Wenn ihr zu zweit auf Radtour seid und gern in ',
      { strong: 'getrennten Betten' },
      ' schlaft, ist das Smaragd mein Tipp für euch.',
    ],
    tip: [
      'Eure Räder könnt ihr in der ',
      { strong: 'abschließbaren Garage' },
      ' abstellen. Dann müssen nur noch die Satteltaschen mit nach oben.',
    ],
    alternative: {
      id: 'bernstein',
      title: 'Lieber im Erdgeschoss?',
      reason: [
        'Wenn euer Hund ungern über offene Stufen geht, empfehle ich euch den Bernstein. Am eigenen Eingang gibt es ',
        { strong: 'nur eine Stufe' },
        '. Dazu habt ihr ein separates Schlafzimmer mit Doppelbett und eine Terrasse.',
      ],
      label: 'Bernstein ansehen',
    },
    room: a => ({
      living: [
        ['', 'Wohn- und Schlafraum', ' mit Sofa und Küchenzeile'],
        ['', 'Essplatz für zwei'],
      ],
      outside: [
        ['', 'Balkon mit seitlichem Deichblick'],
        ['Eigener Eingang im 1. Obergeschoss über eine ', 'offene Stahltreppe', ' außen am Haus'],
      ],
      kitchen: [
        ['', a.fields.kitchen],
        ['', 'Cerankochfeld', ' mit zwei Kochzonen'],
        ['', a.dishwasherLabel!],
      ],
      sleeping: [
        ['', 'Zwei Einzelbetten', ' mit je 90 × 200 cm'],
        ['Kein separates Schlafzimmer'],
      ],
      bathroom: ['', 'Duschbad'],
    }),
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

function equipment(room: Room): typeof saphirEquipment {
  const features = (rows: string[][]) => rows.map(text => ({ text }));
  return [
    { title: 'Wohn- & Essbereich', features: features(room.living) },
    { title: 'Außenbereich & Haus', features: [
      ...features(room.outside),
      { text: ['', 'Gartenmöbel', ' von April bis Oktober'] },
      { text: ['Eigener kostenloser ', 'PKW-Stellplatz', ' am Haus'] },
      { house: true, text: ['', 'Abschließbare Garage', ' für Fahrräder und Fahrradträger'] },
      { house: true, text: ['', 'Münzwaschmaschine und Münztrockner', ' zur gemeinschaftlichen Nutzung'] },
    ] },
    { title: 'Küche', features: [
      ...features(room.kitchen),
      { text: ['Kühlschrank mit Gefrierfach'] },
      { text: ['Kaffeemaschine, Wasserkocher und Toaster'] },
    ] },
    { title: 'Schlafen', features: [
      ...features(room.sleeping),
      { text: ['', 'Kissen und Decken', ' für alle Betten vorhanden'], note: beddingNote },
    ] },
    { title: 'Badezimmer', features: [
      { text: room.bathroom },
      { text: ['', 'Haartrockner', ' vorhanden'], note: towelNote },
    ] },
    { title: 'Unterhaltung & WLAN', features: [
      { text: wifi.equipment },
      { text: ['', 'Sat-TV und Radio'] },
    ] },
  ];
}

const saphir: ApartmentDetail = {
  intro: 'Wer schläft oben?',
  description: ['Wenn eure Kinder schon auf der Hinfahrt ausknobeln, wer im Etagenbett oben schlafen darf, passt Saphir wunderbar zu euch.'],
  tip: [
    'Möchte lieber jeder sein eigenes Bett auf gleicher Höhe, schaut euch auch ',
    { link: 'topas' },
    ' an. Dort stehen im zweiten Schlafzimmer drei Einzelbetten.',
  ],
  alternative: {
    id: 'rubin',
    title: 'Passt Rubin besser zu euch?',
    reason: ['Auch Rubin hat zwei Schlafzimmer und eine Terrasse mit Gartenblick. Das Bad ist dort großzügiger geschnitten und das Doppelbett 200\u00a0cm breit.'],
    label: 'Rubin ansehen',
  },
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
    return [a.id, { ...copy, equipment: equipment(room(a)), images }];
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
