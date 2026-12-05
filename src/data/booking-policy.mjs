import { searchApartments } from './apartment-search.mjs';
const saphir = searchApartments.find(a => a.id === 'saphir');
export const bookingPolicy = {
  cutoffHour: 16,
  shortStayCents: 8500,
  shortStayBelowNights: 5,
  depositCents: 5000,
  depositDays: 7,
  balanceDays: 30,
  fourNightHint: 'Hinweis bei 4 Übernachtungen: Ab 5 Nächten entfällt der Kurzreisezuschlag von 85,00 €. Dadurch kann der Gesamtpreis für 5 Nächte günstiger sein. Vergleiche am besten beide Varianten.',
};
export const apartmentBooking = {
  saphir: {
    name: 'Saphir', floor: 'Erdgeschoss',
    apartmentId: String(saphir.providerId),
    // Exakte iframe-Adresse aus dem bestehenden Smoobu-Embed der Produktivseite.
    url: `https://booking.smoobu.com/9A40536?apartmentId=${saphir.providerId}`,
    showFourNightHint: false,
  },
};
export const euro = cents => (cents / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
