export const house = Object.freeze({
  name: 'Haus Aquamarin', street: 'Große Tiefe 31', postalCode: '25761', city: 'Büsum', country: 'DE',
  email: 'kontakt@nordsee-buesum-fewo.de', telephone: '+491727952082', phoneDisplay: '+49 172 7952082',
  whatsappLabel: 'Nachricht über WhatsApp an Haus Aquamarin senden · Öffnet in einem neuen Tab',
  get whatsapp() { return 'https://wa.me/' + this.telephone.slice(1); },
  get addressLine() { return this.street + ', ' + this.postalCode + ' ' + this.city; },
  checkIn: '15:00', checkOut: '10:00',
  // Building centroid, not the viewport centre of the legacy embedded map.
  // © OpenStreetMap contributors, https://www.openstreetmap.org/way/167698959 (ODbL).
  latitude: 54.1376163, longitude: 8.8448759,
});
