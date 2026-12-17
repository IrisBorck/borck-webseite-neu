import {apartments} from './home';

export const labels={
  size:'Wohnfläche',floor:'Etage',capacity:'Belegung ab 3 Jahren',sleeping:'Schlafzimmer',
  beds:'Betten',outside:'Draußen',view:'Blick',kitchen:'Küche',dishwasher:'Geschirrspüler',access:'Zugang'
};
export const filters={
  ground:'Erdgeschoss',two:'2 Schlafzimmer',terrace:'Terrasse',balcony:'Balkon',
  dyke:'Deichblick',sea:'Meerblick',single:'Einzelbetten',dishwasher:'Geschirrspüler'
};
export const comparison=apartments.map(a=>{
  const d=a.facts;
  const fields={size:a.size,floor:a.floor,capacity:'bis '+a.guests+' Personen',sleeping:a.sleeping,
    beds:d.beds,outside:a.outdoorLabel,view:d.view,kitchen:d.kitchen,dishwasher:d.dishwasher,
    access:d.access??'Schwellen bitte erfragen'};
  const matches={
    ground:a.floor==='Erdgeschoss',two:a.sleeping==='2 Schlafzimmer',
    terrace:a.type==='terrasse',balcony:a.type==='balkon',dyke:d.view.includes('Deich'),
    sea:d.view.includes('Meer'),single:d.beds.includes('Einzelbetten'),
    dishwasher:a.dishwasherLabel===null?null:d.dishwasher!=='Nein'
  };
  return {...a,fields,matches,area:Number(a.size.match(/\d+/)?.[0])};
});
