import {apartments} from './home';

// Zusätzliche Merkmale aus den Apartmentseiten des Hauses, Stand 13.12.2026.
// Rubin und Smaragd nach Bestätigung durch Iris in C.4c. Keine Ausstattung aus
// einer fehlenden Angabe ableiten. Die Belegung kommt aus apartment-search.
const familyBeds='Doppelbett und Etagenbett';
type Details={
  beds:string; view:string; kitchen:string;
  dishwasher:'Ja'|'Mini'|'Nein'|'Nicht bestätigt';
  access?:string;
};
const details:Record<string,Details>={
  saphir:{beds:familyBeds,view:'Garten',kitchen:'Induktion, Backofen mit Mikrowelle',dishwasher:'Ja'},
  rubin:{beds:'Doppelbett (200 cm) und Etagenbett',view:'Garten',kitchen:'Ceranfeld und Backofen',dishwasher:'Ja'},
  opal:{beds:familyBeds,view:'Deich, einmal seitlich',kitchen:'4-Zonen-Kochfeld',dishwasher:'Mini'},
  tuerkis:{beds:familyBeds,view:'Deich',kitchen:'Induktionskochfeld',dishwasher:'Ja'},
  topas:{beds:'Doppelbett und 3 Einzelbetten',view:'Deich und Meer',kitchen:'Mikrowelle mit Grill',dishwasher:'Mini'},
  bernstein:{beds:'Doppelbett',view:'Garten',kitchen:'Mikrowelle, kein Backofen',dishwasher:'Nein',access:'Eigener Eingang, eine Stufe'},
  smaragd:{beds:'2 Einzelbetten',view:'Seitlicher Deichblick',kitchen:'Mikrowelle mit Backofenfunktion',dishwasher:'Nein',access:'Eigener Eingang über offene Stahltreppe'}
};
export const labels={
  size:'Wohnfläche',floor:'Etage',capacity:'Belegung ab 3 Jahren',sleeping:'Schlafzimmer',
  beds:'Betten',outside:'Draußen',view:'Blick',kitchen:'Küche',dishwasher:'Geschirrspüler',access:'Besonderer Zugang'
};
export const filters={
  ground:'Erdgeschoss',two:'2 Schlafzimmer',terrace:'Terrasse',balcony:'Balkon',
  dyke:'Deichblick',sea:'Meerblick',single:'Einzelbetten',dishwasher:'Geschirrspüler'
};
export const comparison=apartments.map(a=>{
  const d=details[a.id];
  if(!d)throw Error('Fehlende Vergleichsdaten für '+a.id);
  const fields={size:a.size,floor:a.floor,capacity:'bis '+a.guests+' Personen',sleeping:a.sleeping,
    beds:d.beds,outside:a.outdoorLabel,view:d.view,kitchen:d.kitchen,dishwasher:d.dishwasher,
    access:d.access??'Keine Angabe'};
  const matches={
    ground:a.floor==='Erdgeschoss',two:a.sleeping==='2 Schlafzimmer',
    terrace:a.type==='terrasse',balcony:a.type==='balkon',dyke:d.view.includes('Deich'),
    sea:d.view.includes('Meer'),single:d.beds.includes('Einzelbetten'),
    dishwasher:d.dishwasher==='Nicht bestätigt'?null:d.dishwasher!=='Nein'
  };
  return {...a,fields,matches,area:Number(a.size.match(/\d+/)?.[0])};
});
