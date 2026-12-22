import { saphirBed, saphirKitchen, apartments } from './home';
import { beddingNote, towelNote, wifi } from './amenities';

// Gerade Textabschnitte sind normal gesetzt, ungerade im sichtbaren Text hervorgehoben.
type Feature = { text: string[]; house?: boolean; note?: string };
export const saphirEquipment: { title: string; features: Feature[] }[] = [
  { title: 'Wohn- & Essbereich', features: [
    { text: ['Großzügiger ', 'Wohn- und Essbereich', ' mit offener Küche'] },
    { text: ['Vom Wohnzimmer führt die Terrassentür direkt auf deine Terrasse mit Gartenblick.'] },
  ] },
  { title: 'Außenbereich & Haus', features: [
    { text: ['', 'Terrasse mit Sitzgelegenheit'] },
    { text: ['', 'Gartenmöbel', ' von April bis Oktober'] },
    { text: ['Eigener kostenloser ', 'PKW-Stellplatz', ' direkt am Haus'] },
    { house: true, text: ['', 'Abschließbare Garage', ' für Fahrräder und Fahrradträger'] },
    { house: true, text: ['', 'Münzwaschmaschine und Münztrockner', ' zur gemeinschaftlichen Nutzung in einem separaten Raum in der Garage'] },
  ] },
  { title: 'Küche', features: [
    { text: ['Offene ', 'Einbauküche', ' im Wohn- und Essbereich'] },
    { text: ['', saphirKitchen[0]] },
    { text: ['', saphirKitchen[1]] },
    { text: ['', apartments.find(a => a.id === 'saphir')!.dishwasherLabel!] },
    { text: ['', 'Kühlschrank mit Gefrierfach'] },
    { text: ['', 'Kaffeemaschine, Wasserkocher und Toaster'] },
  ] },
  { title: 'Schlafen', features: [
    { text: ['Schlafzimmer mit ', saphirBed, ' und ', 'zwei Matratzen à 90 cm'] },
    { text: ['Zweites Schlafzimmer mit ', 'Etagenbett (2 Schlafplätze)'] },
    { text: ['', 'Kopfkissen und Bettdecken', ' für alle Betten vorhanden'], note: beddingNote },
  ] },
  { title: 'Badezimmer', features: [
    { text: ['Kleines ', 'Duschbad'] },
    { text: ['', 'Haartrockner', ' vorhanden'], note: towelNote },
  ] },
  { title: 'Unterhaltung & WLAN', features: [
    { text: wifi.equipment },
    { text: ['', 'Flachbild-TV mit SAT-Anschluss'] },
    { text: ['', 'Grundig Digitalradio (DAB+)'] },
  ] },
];
